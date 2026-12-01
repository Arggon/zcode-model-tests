import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_MP4 = path.join(ROOT, 'new-york.mp4');
const STILLS  = path.join(ROOT, 'stills');
const PREV    = path.join(ROOT, 'preview');
fs.mkdirSync(STILLS, { recursive: true });
fs.mkdirSync(PREV, { recursive: true });

const CAPTURE_SIZE = 2160; // 2× supersampling → 1080×1080 con Lanczos
const TARGET_SIZE  = 1080;
const FPS = 30;
const TOTAL_FRAMES = 360;

function startServer() {
  return new Promise((resolve) => {
    const port = 44000 + Math.floor(Math.random() * 4000);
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

const GPU_ARGS = [
  '--enable-gpu', '--ignore-gpu-blocklist',
  '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan',
  '--no-sandbox',
];

const tStart = Date.now();
const { srv, url } = await startServer();
const browser = await chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: GPU_ARGS });

try {
  const ctx = await browser.newContext({ viewport: { width: CAPTURE_SIZE, height: CAPTURE_SIZE }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(e.message));

  await page.goto(`${url}/new-york.html?render=1`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForFunction(() => window.__NY_READY === true, { timeout: 25000 });
  const stats = await page.evaluate(() => window.__NY_STATS);
  console.log('GPU:', stats.gpuRenderer);
  if (/swiftshader/i.test(stats.gpuRenderer)) throw new Error('SwiftShader fallback detected!');

  // Lanzar ffmpeg recibiendo 360 PNGs 2160×2160 por stdin → Lanczos 1080×1080 H.264 High CRF 16
  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(FPS),
    '-i', 'pipe:0',
    '-vf', `scale=${TARGET_SIZE}:${TARGET_SIZE}:flags=lanczos`,
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-level:v', '4.2',
    '-pix_fmt', 'yuv420p',
    '-crf', '16',
    '-preset', 'slow',
    '-r', String(FPS),
    '-an',
    '-movflags', '+faststart',
    OUT_MP4,
  ];
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffStderr = '';
  ff.stderr.on('data', d => { ffStderr += d.toString(); });

  const ffDone = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffStderr.slice(-800)}`)));
  });

  // Capturar frames 0..359 a 2160×2160
  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const t = frame / FPS;
    await page.evaluate(sec => window.renderAt(sec), t);
    const png = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(png)) {
      await new Promise(r => ff.stdin.once('drain', r));
    }
    if ((frame + 1) % 60 === 0) {
      const el = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`Rendered ${frame + 1}/${TOTAL_FRAMES} frames (${el}s)`);
    }
  }
  ff.stdin.end();
  await ffDone;
  if (errs.length) throw new Error('Console errors during render: ' + errs.join('; '));

  // Extraer los 4 fotogramas oficiales del MP4 terminado + frame 359 para revisar la costura
  const extract = (frameIdx, outPath) => {
    execFileSync('ffmpeg', [
      '-y', '-i', OUT_MP4,
      '-vf', `select=eq(n\\,${frameIdx})`,
      '-vframes', '1',
      outPath,
    ], { stdio: 'ignore' });
  };
  extract(0,   path.join(STILLS, 'still_00s.png'));
  extract(90,  path.join(STILLS, 'still_03s.png'));
  extract(180, path.join(STILLS, 'still_06s.png'));
  extract(270, path.join(STILLS, 'still_09s.png'));
  extract(359, path.join(PREV,   'seam_359.png'));

  const probe = execFileSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-count_frames',
    '-show_entries', 'stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_read_frames:format=duration,size',
    '-of', 'json',
    OUT_MP4,
  ], { encoding: 'utf8' });

  const totalSec = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`Done in ${totalSec}s`);
  console.log('ffprobe:', probe.trim());
} finally {
  await browser.close();
  srv.close();
}
