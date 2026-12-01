#!/usr/bin/env node
// Captures preview frames (?render=1 at t=0,3,6,9 + live desktop & mobile UI + close-up POIs) into preview/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('../node_modules/playwright-core');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const previewDir = path.join(rootDir, 'preview');
fs.mkdirSync(previewDir, { recursive: true });

// Start local HTTP server on random 4xxxx port
const port = 41000 + Math.floor(Math.random() * 8000);
const server = http.createServer((req, res) => {
  const urlPath = req.url.split('?')[0];
  const filePath = path.join(rootDir, urlPath === '/' ? 'new-york.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    const mime = ext === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
const baseUrl = `http://127.0.0.1:${port}/new-york.html`;
console.log(`Preview server running at ${baseUrl}`);

const browser = await chromium.launch({
  executablePath: '/usr/sbin/chromium',
  headless: true,
  args: [
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=gl',
    '--enable-webgl',
    '--no-sandbox',
  ],
});

try {
  // 1. Render-mode inspection (?render=1) at 1080x1080
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(`${baseUrl}?render=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__sceneReady === true, { timeout: 30000 });

  const glInfo = await page.evaluate(() => {
    const c = document.getElementById('nyc-canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'unknown',
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
      childCount: document.body.children.length,
    };
  });
  console.log('Render mode WebGL:', JSON.stringify(glInfo));

  for (const t of [0, 3, 6, 9]) {
    await page.evaluate((sec) => window.renderAt(sec), t);
    const out = path.join(previewDir, `render_0${t}s.png`);
    await page.screenshot({ path: out });
    console.log('Saved', out);
  }
  await page.close();

  // 2. Live-mode Desktop (1440x900) + Key POI Close-ups
  const livePage = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  livePage.on('console', (m) => { if (m.type() === 'error') errors.push('LIVE: ' + m.text()); });
  livePage.on('pageerror', (e) => errors.push('LIVE: ' + String(e)));

  await livePage.goto(baseUrl, { waitUntil: 'networkidle' });
  await livePage.waitForFunction(() => window.__sceneReady === true, { timeout: 30000 });
  await livePage.waitForTimeout(400);
  await livePage.screenshot({ path: path.join(previewDir, 'live_desktop.png') });

  // Inspect close-up POIs: Liberty, Brooklyn Bridge, Empire State, Times Square, Central Park
  for (const poiId of ['liberty', 'brooklyn-bridge', 'empire-state', 'chrysler', 'times-square', 'central-park']) {
    await livePage.evaluate((id) => window.__nycLive.flyToPoi(id), poiId);
    await livePage.waitForTimeout(2100);
    await livePage.screenshot({ path: path.join(previewDir, `poi_${poiId}.png`) });
    console.log('Saved POI', poiId);
  }
  await livePage.close();

  // 3. Mobile layout check (390x844)
  const mobPage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  mobPage.on('console', (m) => { if (m.type() === 'error') errors.push('MOB: ' + m.text()); });
  mobPage.on('pageerror', (e) => errors.push('MOB: ' + String(e)));
  await mobPage.goto(baseUrl, { waitUntil: 'networkidle' });
  await mobPage.waitForFunction(() => window.__sceneReady === true, { timeout: 30000 });
  await mobPage.waitForTimeout(350);
  await mobPage.screenshot({ path: path.join(previewDir, 'live_mobile_closed.png') });
  await mobPage.click('#btn-panel-toggle');
  await mobPage.waitForTimeout(450);
  await mobPage.screenshot({ path: path.join(previewDir, 'live_mobile_open.png') });
  await mobPage.close();

  console.log('Console/Page errors:', errors.length, errors);
} finally {
  await browser.close();
  server.close();
}
