// Exporta pelican-bicycle.mp4 desde el SVG animado con SMIL determinista:
// se pausa el reloj de animaciones y se captura frame a frame con setCurrentTime.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PREV = path.join(ROOT, 'preview');
fs.mkdirSync(PREV, { recursive: true });
fs.rmSync(path.join(PREV, 'frames'), { recursive: true, force: true });
fs.mkdirSync(path.join(PREV, 'frames'), { recursive: true });

const FPS = 30;
const DUR = 4.4;               // 2 ciclos completos de biela (T_crank = 2.2 s)
const TOTAL = Math.round(FPS * DUR);

const port = 44600 + Math.floor(Math.random() * 300);
const srv = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, ''));
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => srv.listen(port, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: '/usr/sbin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto(`http://127.0.0.1:${port}/pelican-bicycle.svg`, { waitUntil: 'load' });
await page.evaluate(() => document.querySelector('svg').pauseAnimations());

const t0 = Date.now();
for (let f = 0; f < TOTAL; f++) {
  await page.evaluate((tt) => document.querySelector('svg').setCurrentTime(tt), f / FPS);
  await page.screenshot({ path: path.join(PREV, 'frames', `frame-${String(f).padStart(4, '0')}.png`) });
}
await browser.close();
srv.close();
console.log(`${TOTAL} frames en ${((Date.now() - t0) / 1000).toFixed(1)} s`);

const out = path.join(ROOT, 'pelican-bicycle.mp4');
const r = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-framerate', String(FPS), '-i', path.join(PREV, 'frames', 'frame-%04d.png'),
  '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', out,
], { stdio: ['ignore', 'inherit', 'inherit'] });
if (r.status !== 0) process.exit(1);
fs.rmSync(path.join(PREV, 'frames'), { recursive: true, force: true });
console.log('OK', out);
