import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function startServer() {
  return new Promise((resolve) => {
    const port = 43000 + Math.floor(Math.random() * 5000);
    const srv = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const file = path.join(ROOT, urlPath === '/' ? 'new-york.html' : urlPath.replace(/^\/+/, ''));
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(port, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${port}` }));
  });
}

const GPU_ARGS = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--no-sandbox'];
const { srv, url } = await startServer();
const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: GPU_ARGS });

const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');

try {
  /* ============================================================
     1. TEST DE DETERMINISMO EN ?render=1 (mismo sesión + 2 sesiones independientes)
     ============================================================ */
  const renderSession = async (times) => {
    const ctx = await browser.newContext({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(`${url}/new-york.html?render=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__NY_READY === true);

    const uiCount = await page.evaluate(() => document.querySelectorAll('#ny-ui, button, nav, aside').length);
    assert.equal(uiCount, 0, 'Render mode must mount zero UI nodes');
    const stats = await page.evaluate(() => window.__NY_STATS);
    assert.ok(!/swiftshader/i.test(stats.gpuRenderer), `Must use real GPU, got: ${stats.gpuRenderer}`);

    const out = {};
    for (const [label, t] of times) {
      await page.evaluate(sec => window.renderAt(sec), t);
      const buf = await page.screenshot({ type: 'png' });
      out[label] = sha(buf);
    }
    assert.equal(errs.length, 0, `Render console errors: ${errs.join('; ')}`);
    await ctx.close();
    return { out, gpu: stats.gpuRenderer };
  };

  const s1 = await renderSession([['t0_a', 0], ['t45_a', 4.5], ['t12', 12], ['t45_b', 4.5], ['t0_b', 0]]);
  const s2 = await renderSession([['t0', 0], ['t45', 4.5]]);

  assert.equal(s1.out.t0_a, s1.out.t12, 'renderAt(12) must be byte-identical to renderAt(0)');
  assert.equal(s1.out.t0_a, s1.out.t0_b, 'seeking to t=0 twice must be byte-identical');
  assert.equal(s1.out.t45_a, s1.out.t45_b, 'seeking to t=4.5 twice must be byte-identical');
  assert.equal(s1.out.t0_a, s2.out.t0, 'two independent sessions must produce byte-identical t=0');
  assert.equal(s1.out.t45_a, s2.out.t45, 'two independent sessions must produce byte-identical t=4.5');
  console.log('PASS Determinism & Render Isolation:', {
    gpu: s1.gpu,
    sha_t0: s1.out.t0_a.slice(0, 16),
    sha_t12: s1.out.t12.slice(0, 16),
    sha_t45_s1: s1.out.t45_a.slice(0, 16),
    sha_t45_s2: s2.out.t45.slice(0, 16),
  });

  /* ============================================================
     2. TEST AUTOMATIZADO DEL MODO VIVO (escritorio + teclado + POI + móvil)
     ============================================================ */
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const liveErrs = [];
  page.on('console', m => { if (m.type() === 'error') liveErrs.push(m.text()); });
  page.on('pageerror', e => liveErrs.push(e.message));

  await page.goto(`${url}/new-york.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__NY_READY === true);
  await page.waitForTimeout(250);

  // Verificar viewOffset activo cuando panel está abierto en escritorio
  const initial = await page.evaluate(() => ({
    panelClosed: document.getElementById('ny-panel').classList.contains('is-closed'),
    hasViewOffset: !!window.__NY_LIVE.camera.view?.enabled,
    poiCount: document.querySelectorAll('.ny-poi-btn').length,
    autoOrbit: window.__NY_LIVE.camCtrl.autoOrbit,
  }));
  assert.equal(initial.panelClosed, false, 'Panel should start open on 1440px');
  assert.equal(initial.hasViewOffset, true, 'camera.setViewOffset should be active when panel is open');
  assert.equal(initial.poiCount, 10, 'Must have 10 POI buttons');
  assert.equal(initial.autoOrbit, true, 'Auto-orbit should start active');

  // Colapsar y reabrir panel
  await page.click('#ny-panel-close');
  await page.waitForTimeout(100);
  const closedState = await page.evaluate(() => ({
    panelClosed: document.getElementById('ny-panel').classList.contains('is-closed'),
    hasViewOffset: !!window.__NY_LIVE.camera.view?.enabled,
  }));
  assert.equal(closedState.panelClosed, true, 'Panel should collapse on close click');
  assert.equal(closedState.hasViewOffset, false, 'camera.clearViewOffset when panel is closed');
  await page.click('#ny-btn-panel');
  await page.waitForTimeout(100);

  // Probar botón POI (Statue of Liberty) y atajo numérico 5 (Brooklyn Bridge)
  await page.click('.ny-poi-btn[data-poi="liberty"]');
  await page.waitForTimeout(450);
  let title = await page.textContent('#ny-card-title');
  assert.equal(title, 'Statue of Liberty', 'Clicking POI should update active card');

  await page.keyboard.press('5');
  await page.waitForTimeout(450);
  title = await page.textContent('#ny-card-title');
  assert.equal(title, 'Brooklyn Bridge', 'Key 5 should fly to Brooklyn Bridge');

  // Probar teclado: WASD pan + Q orbit + Plus zoom + T altitude
  const beforeKey = await page.evaluate(() => ({ ...window.__NY_LIVE.camCtrl.cur }));
  await page.keyboard.down('KeyW');
  await page.keyboard.down('KeyQ');
  await page.keyboard.down('Equal');
  await page.waitForTimeout(350);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyQ');
  await page.keyboard.up('Equal');
  await page.waitForTimeout(120);
  const afterKey = await page.evaluate(() => ({ ...window.__NY_LIVE.camCtrl.cur }));
  assert.ok(Math.hypot(afterKey.tx - beforeKey.tx, afterKey.tz - beforeKey.tz) > 0.5, 'WASD must pan target');
  assert.ok(Math.abs(afterKey.yaw - beforeKey.yaw) > 0.05, 'Q/E must orbit yaw');
  assert.ok(afterKey.dist < beforeKey.dist, '+ must zoom in');

  // Probar Space (reanudar auto-órbita sin salto + volver a pausar)
  const preSpace = await page.evaluate(() => ({ ...window.__NY_LIVE.camCtrl.cur }));
  await page.keyboard.press('Space');
  await page.waitForTimeout(60);
  const postSpace = await page.evaluate(() => ({ auto: window.__NY_LIVE.camCtrl.autoOrbit, cur: { ...window.__NY_LIVE.camCtrl.cur } }));
  assert.equal(postSpace.auto, true, 'Space should resume auto-orbit');
  assert.ok(Math.abs(postSpace.cur.dist - preSpace.dist) < 4, 'Resuming auto-orbit must be smooth from current pose');

  // Probar H (overlay de atajos) y Escape (volver a Overview)
  await page.keyboard.press('h');
  assert.equal(await page.evaluate(() => document.getElementById('ny-help').hidden), false, 'H should open help overlay');
  await page.keyboard.press('h');
  assert.equal(await page.evaluate(() => document.getElementById('ny-help').hidden), true, 'H again should close help overlay');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  assert.equal(await page.textContent('#ny-card-title'), 'Overview (Harbor)', 'Esc must return to Overview');

  // Probar layout móvil (390×844) y tablet (768×1024)
  for (const [mw, mh] of [[390, 844], [768, 1024]]) {
    await page.setViewportSize({ width: mw, height: mh });
    await page.waitForTimeout(180);
    const mob = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      hasViewOffset: !!window.__NY_LIVE.camera.view?.enabled,
    }));
    assert.equal(mob.overflowX, false, `No horizontal overflow at ${mw}x${mh}`);
    assert.equal(mob.hasViewOffset, false, `No side viewOffset on narrow viewport ${mw}x${mh}`);
  }

  assert.equal(liveErrs.length, 0, `Live mode console errors: ${liveErrs.join('; ')}`);
  console.log('PASS Live Mode Interactive Tests (Desktop, Keyboard, POIs, Pause/Resume, Help, Mobile, 0 errors)');
  await ctx.close();
} finally {
  await browser.close();
  srv.close();
}
