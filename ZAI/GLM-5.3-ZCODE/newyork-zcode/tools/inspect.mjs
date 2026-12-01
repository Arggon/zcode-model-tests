import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PREV = path.join(ROOT, 'preview');
fs.mkdirSync(PREV, { recursive: true });

function startServer() {
  return new Promise((resolve) => {
    const port = 43000 + Math.floor(Math.random() * 5000);
    const srv = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const file = path.join(ROOT, urlPath === '/' ? 'new-york.html' : urlPath.replace(/^\/+/, ''));
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(file);
      const mime = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' || ext === '.mjs' ? 'text/javascript' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(port, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${port}` }));
  });
}

async function launchGpuBrowser() {
  const configs = [
    ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--no-sandbox'],
    ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--no-sandbox'],
    ['--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox'],
  ];
  for (const args of configs) {
    try {
      const browser = await chromium.launch({
        executablePath: '/usr/sbin/chromium',
        headless: true,
        args,
      });
      return { browser, args };
    } catch (e) { /* try next */ }
  }
  throw new Error('Could not launch Chromium');
}

const { srv, url } = await startServer();
const { browser, args } = await launchGpuBrowser();

try {
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(`${url}/new-york.html?render=1`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForFunction(() => window.__NY_READY === true, { timeout: 25000 });

  const stats = await page.evaluate(() => window.__NY_STATS);
  const uiNodes = await page.evaluate(() => document.querySelectorAll('#ny-ui, button, nav').length);
  console.log('Launch args:', args.join(' '));
  console.log('Stats:', JSON.stringify(stats));
  console.log('UI nodes in ?render=1:', uiNodes);

  const hashes = {};
  for (const t of [0, 3, 6, 9, 12]) {
    await page.evaluate((sec) => window.renderAt(sec), t);
    const out = path.join(PREV, `render_${String(t).padStart(2, '0')}s.png`);
    const buf = await page.screenshot({ path: out, type: 'png' });
    hashes[t] = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
  }
  console.log('Frame hashes:', hashes, 't0==t12:', hashes[0] === hashes[12]);

  // Capturas de modo vivo (escritorio 1440×900 + POIs clave + móvil 390×844)
  const liveCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const livePage = await liveCtx.newPage();
  livePage.on('console', m => { if (m.type() === 'error') errors.push('live-console: ' + m.text()); });
  livePage.on('pageerror', e => errors.push('live-pageerror: ' + e.message));
  await livePage.goto(`${url}/new-york.html`, { waitUntil: 'networkidle', timeout: 30000 });
  await livePage.waitForFunction(() => window.__NY_READY === true, { timeout: 25000 });
  await livePage.waitForTimeout(400);
  await livePage.screenshot({ path: path.join(PREV, 'live_desktop.png') });

  // Capturar close-ups de hitos usando el propio sistema de POIs
  for (const poiId of ['liberty', 'bridge', 'esb', 'timessq', 'centralpark']) {
    await livePage.evaluate((id) => {
      const { camCtrl, POIS } = window.__NY_LIVE;
      const p = POIS.find(x => x.id === id);
      camCtrl.autoOrbit = false;
      camCtrl.fly = null;
      camCtrl.cur = { tx: p.tx, ty: p.ty, tz: p.tz, yaw: p.yaw, pitch: p.pitch, dist: p.dist };
      camCtrl.dst = { ...camCtrl.cur };
      camCtrl.activePoiId = id;
      camCtrl._notify();
    }, poiId);
    await livePage.waitForTimeout(180);
    await livePage.screenshot({ path: path.join(PREV, `poi_${poiId}.png`) });
  }

  // Captura móvil 390×844
  await livePage.setViewportSize({ width: 390, height: 844 });
  await livePage.evaluate(() => {
    window.__NY_LIVE.camCtrl.flyToPoi('overview');
  });
  await livePage.waitForTimeout(300);
  await livePage.screenshot({ path: path.join(PREV, 'live_mobile.png') });

  console.log('Errors:', errors.length ? errors : 'NONE');
} finally {
  await browser.close();
  srv.close();
}
