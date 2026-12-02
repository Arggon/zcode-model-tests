// Verificación del SVG animado en Chromium real (playwright-core).
// - carga pelican-bicycle.svg como documento directo (no embebido)
// - exige: parse OK, reloj SMIL avanzando, 0 errores de consola
// - captura frames deterministas (pauseAnimations + setCurrentTime) en screenshots/
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHOTS = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const port = 44100 + Math.floor(Math.random() * 500);
const srv = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, ''));
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, {
    'Content-Type': file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => srv.listen(port, '127.0.0.1', r));
const url = `http://127.0.0.1:${port}/pelican-bicycle.svg`;

const browser = await chromium.launch({
  executablePath: '/usr/sbin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });

const consoleErrors = [];
// el fetch automático de /favicon.ico es ruido del navegador, no del SVG
await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204, body: '' }));
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e)));

await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(700); // deja correr el reloj SMIL

const report = await page.evaluate(() => {
  const svg = document.querySelector('svg');
  if (!svg) return { ok: false, reason: 'sin <svg>' };
  const anims = document.getElementsByTagName('animate').length
    + document.getElementsByTagName('animateTransform').length;
  return {
    ok: true,
    currentTime: svg.getCurrentTime(),
    animCount: anims,
    docTitle: document.contentType,
  };
});

// frames deterministas en momentos distintos del ciclo de biela (T=2.2 s)
const times = [0.05, 0.60, 1.15, 1.70, 2.15];
const frames = [];
for (const t of times) {
  await page.evaluate((tt) => {
    const svg = document.querySelector('svg');
    svg.pauseAnimations();
    svg.setCurrentTime(tt);
  }, t);
  await page.waitForTimeout(80);
  const shot = path.join(SHOTS, `frame-t${String(t).replace('.', '_')}.png`);
  await page.screenshot({ path: shot });
  frames.push(fs.readFileSync(shot));
}

// ¿animan? todos los pares de frames consecutivos deben diferir
let allDiffer = true;
for (let i = 1; i < frames.length; i++) {
  if (frames[i].equals(frames[i - 1])) { allDiffer = false; break }
}

// recorte de la rueda delantera: los radios deben moverse
await page.evaluate(() => {
  const svg = document.querySelector('svg');
  svg.pauseAnimations(); svg.setCurrentTime(0.05);
});
await page.waitForTimeout(60);
await page.screenshot({ path: path.join(SHOTS, 'wheel-t0_05.png'), clip: { x: 516, y: 342, width: 200, height: 200 } });
await page.evaluate(() => { document.querySelector('svg').setCurrentTime(0.35); });
await page.waitForTimeout(60);
await page.screenshot({ path: path.join(SHOTS, 'wheel-t0_35.png'), clip: { x: 516, y: 342, width: 200, height: 200 } });

// recorte del contacto pie-pedal para inspección visual
await page.evaluate(() => { document.querySelector('svg').setCurrentTime(1.15); });
await page.waitForTimeout(60);
await page.screenshot({ path: path.join(SHOTS, 'pedal-t1_15.png'), clip: { x: 360, y: 330, width: 260, height: 220 } });

await browser.close();
srv.close();

console.log(JSON.stringify({
  url, report, consoleErrors, allDiffer,
  verdict: report.ok && report.currentTime > 0.3 && consoleErrors.length === 0 && allDiffer
    ? 'PASS' : 'FAIL',
}, null, 2));
