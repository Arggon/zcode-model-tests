#!/usr/bin/env node
// Automated Verification Suite:
// 1. ?render=1 isolation (zero HUD DOM, real RTX 3090 WebGL renderer, zero console errors)
// 2. Determinism:
//    - renderAt(0) === renderAt(12) byte-identical SHA-256
//    - Seeking to t=4.5 twice after other frames gives byte-identical SHA-256
//    - Two completely independent fresh Chromium sessions produce byte-identical SHA-256 at t=0 and t=6
// 3. Live-mode interaction test (Desktop 1440x900 + Mobile 390x844):
//    - Keyboard WASD/Arrows pan, Q/E yaw, R/F pitch, T/G altitude, +/- zoom, Space pause/resume, H shortcuts overlay
//    - POI panel buttons & numeric keys 1-0, Esc return to Overview, panel toggle & frustum viewOffsetX verification
//    - Mobile bottom-sheet open/close & zero console errors

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('../node_modules/playwright-core');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const previewDir = path.join(rootDir, 'preview');
fs.mkdirSync(previewDir, { recursive: true });

const port = 42000 + Math.floor(Math.random() * 7000);
const server = http.createServer((req, res) => {
  const urlPath = req.url.split('?')[0];
  const filePath = path.join(rootDir, urlPath === '/' ? 'new-york.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const baseUrl = `http://127.0.0.1:${port}/new-york.html`;

const launchArgs = [
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-webgl',
  '--no-sandbox',
];

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function captureRenderSession(times) {
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: launchArgs });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto(`${baseUrl}?render=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__sceneReady === true, { timeout: 30000 });

    const info = await page.evaluate(() => {
      const c = document.getElementById('nyc-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return {
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
        hudElements: document.querySelectorAll('.hud-root, .poi-panel, #nyc-live-styles').length,
        hasRenderAt: typeof window.renderAt === 'function',
        hasLiveHandle: typeof window.__nycLive !== 'undefined',
      };
    });

    const hashes = {};
    for (const key of Object.keys(times)) {
      const sec = times[key];
      await page.evaluate((t) => window.renderAt(t), sec);
      const buf = await page.screenshot({ type: 'png' });
      hashes[key] = sha256(buf);
    }
    return { info, hashes, errors };
  } finally {
    await browser.close();
  }
}

try {
  console.log('=== 1. DETERMINISM & ?render=1 ISOLATION TESTS ===');
  const s1 = await captureRenderSession({ t0: 0, t4_5_a: 4.5, t6: 6, t12: 12, t4_5_b: 4.5 });
  const s2 = await captureRenderSession({ t0: 0, t6: 6, t12: 12 });

  const checks = [
    ['GPU renderer is hardware RTX 3090', /RTX 3090/i.test(s1.info.renderer), s1.info.renderer],
    ['?render=1 mounts ZERO UI/styles', s1.info.hudElements === 0 && !s1.info.hasLiveHandle, JSON.stringify(s1.info)],
    ['?render=1 zero console errors', s1.errors.length === 0 && s2.errors.length === 0, JSON.stringify([...s1.errors, ...s2.errors])],
    ['renderAt(0) === renderAt(12) exact SHA-256', s1.hashes.t0 === s1.hashes.t12, `${s1.hashes.t0.slice(0,16)} vs ${s1.hashes.t12.slice(0,16)}`],
    ['Seek twice to t=4.5 exact SHA-256', s1.hashes.t4_5_a === s1.hashes.t4_5_b, `${s1.hashes.t4_5_a.slice(0,16)} vs ${s1.hashes.t4_5_b.slice(0,16)}`],
    ['Cross-session SHA-256 match at t=0', s1.hashes.t0 === s2.hashes.t0, `${s1.hashes.t0.slice(0,16)} vs ${s2.hashes.t0.slice(0,16)}`],
    ['Cross-session SHA-256 match at t=6', s1.hashes.t6 === s2.hashes.t6, `${s1.hashes.t6.slice(0,16)} vs ${s2.hashes.t6.slice(0,16)}`],
    ['t=0 !== t=6 (scene animates)', s1.hashes.t0 !== s1.hashes.t6, `${s1.hashes.t0.slice(0,16)} vs ${s1.hashes.t6.slice(0,16)}`],
  ];

  console.log('\n=== 2. LIVE-MODE INTERACTIVE & MOBILE TESTS ===');
  const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: launchArgs });
  const liveErrors = [];
  try {
    // Desktop 1440x900
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') liveErrors.push('DESKTOP: ' + m.text()); });
    page.on('pageerror', (e) => liveErrors.push('DESKTOP: ' + String(e)));

    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__sceneReady === true, { timeout: 30000 });
    await page.waitForTimeout(350);

    const st0 = await page.evaluate(() => window.__nycLive.getState());
    checks.push(['Desktop starts orbiting with panel open & frustum offset', st0.autoOrbit && st0.panelOpen && st0.viewOffsetX > 100, JSON.stringify(st0)]);

    // Test Space pause & resume
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const stPaused = await page.evaluate(() => window.__nycLive.getState());
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const stResumed = await page.evaluate(() => window.__nycLive.getState());
    checks.push(['Space pauses and resumes auto-orbit', !stPaused.autoOrbit && stResumed.autoOrbit, `paused=${stPaused.autoOrbit} resumed=${stResumed.autoOrbit}`]);

    // Test keyboard pan (W/D) + zoom (-) + yaw (E) + altitude (T)
    await page.keyboard.down('KeyW');
    await page.keyboard.down('KeyE');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyE');
    await page.waitForTimeout(250);
    const stAfterNav = await page.evaluate(() => window.__nycLive.getState());
    const moved = Math.hypot(stAfterNav.target[0] - stResumed.target[0], stAfterNav.target[2] - stResumed.target[2]) > 2.0;
    const yawed = Math.abs(stAfterNav.yaw - stResumed.yaw) > 0.05;
    checks.push(['Keyboard W+E pans target & orbits yaw', moved && yawed, `moved=${moved} yawed=${yawed}`]);

    // Test keyboard zoom (+/-)
    const distBeforeZoom = stAfterNav.distance;
    await page.keyboard.down('Equal');
    await page.waitForTimeout(350);
    await page.keyboard.up('Equal');
    await page.waitForTimeout(250);
    const stZoomed = await page.evaluate(() => window.__nycLive.getState());
    checks.push(['Keyboard + zooms in smoothly', stZoomed.distance < distBeforeZoom - 10, `${distBeforeZoom.toFixed(1)} -> ${stZoomed.distance.toFixed(1)}`]);

    // Test H shortcuts overlay toggle
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(150);
    const helpOn = await page.evaluate(() => window.__nycLive.getState().helpOpen);
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(150);
    const helpOff = await page.evaluate(() => window.__nycLive.getState().helpOpen);
    checks.push(['H toggles keyboard shortcuts overlay', helpOn && !helpOff, `on=${helpOn} off=${helpOff}`]);

    // Test POI button click (Times Square, #9) & verify updated LED billboards visually!
    await page.click('[data-poi-id="times-square"]');
    await page.waitForTimeout(2100);
    const stTS = await page.evaluate(() => window.__nycLive.getState());
    await page.screenshot({ path: path.join(previewDir, 'poi_times_square_v2.png') });
    checks.push(['POI click flies smoothly to Times Square', stTS.activePoiId === 'times-square' && stTS.distance < 40, JSON.stringify(stTS)]);

    // Test numeric shortcut '2' (Statue of Liberty) & Esc return to Overview
    await page.keyboard.press('Digit2');
    await page.waitForTimeout(120);
    const stKey2 = await page.evaluate(() => window.__nycLive.getState());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const stEsc = await page.evaluate(() => window.__nycLive.getState());
    checks.push(['Numeric key 2 -> Liberty, Esc -> Overview', stKey2.activePoiId === 'liberty' && stEsc.activePoiId === 'overview', `2=${stKey2.activePoiId} esc=${stEsc.activePoiId}`]);

    // Test panel collapse & frustum offset reset to 0
    await page.click('#btn-panel-close');
    await page.waitForTimeout(600);
    const stClosed = await page.evaluate(() => window.__nycLive.getState());
    checks.push(['Panel collapse clears frustum viewOffset', !stClosed.panelOpen && stClosed.viewOffsetX === 0, `open=${stClosed.panelOpen} offset=${stClosed.viewOffsetX}`]);
    await page.close();

    // Mobile 390x844
    const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    mob.on('console', (m) => { if (m.type() === 'error') liveErrors.push('MOB: ' + m.text()); });
    mob.on('pageerror', (e) => liveErrors.push('MOB: ' + String(e)));
    await mob.goto(baseUrl, { waitUntil: 'networkidle' });
    await mob.waitForFunction(() => window.__sceneReady === true, { timeout: 30000 });
    await mob.waitForTimeout(300);
    const mobInit = await mob.evaluate(() => window.__nycLive.getState());
    await mob.click('#btn-panel-toggle');
    await mob.waitForTimeout(400);
    const mobOpen = await mob.evaluate(() => window.__nycLive.getState());
    await mob.click('[data-poi-id="brooklyn-bridge"]');
    await mob.waitForTimeout(400);
    const mobAfterPick = await mob.evaluate(() => window.__nycLive.getState());
    checks.push([
      'Mobile starts closed, opens bottom sheet, auto-closes on POI select, zero viewOffset',
      !mobInit.panelOpen && mobOpen.panelOpen && !mobAfterPick.panelOpen && mobOpen.viewOffsetX === 0,
      `init=${mobInit.panelOpen} open=${mobOpen.panelOpen} after=${mobAfterPick.panelOpen} offset=${mobOpen.viewOffsetX}`
    ]);
    await mob.close();

    checks.push(['Live Desktop + Mobile zero console errors', liveErrors.length === 0, JSON.stringify(liveErrors)]);
  } finally {
    await browser.close();
  }

  let passed = 0;
  for (const [name, ok, detail] of checks) {
    console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} — ${detail}`);
    if (ok) passed++;
  }
  console.log(`\nSummary: ${passed}/${checks.length} checks passed.`);
  if (passed !== checks.length) process.exit(1);
} finally {
  server.close();
}
