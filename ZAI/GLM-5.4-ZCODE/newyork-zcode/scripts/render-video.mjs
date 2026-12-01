#!/usr/bin/env node
// Renders 360 deterministic frames (t = frame / 30, frame 0..359) of new-york.html?render=1
// at 2160x2160 (2x supersampling) on hardware GPU Chromium, piped straight into ffmpeg
// with Lanczos downscale to 1080x1080, H.264 High, yuv420p, CRF 16, -movflags +faststart, silent.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('../node_modules/playwright-core');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outMp4 = path.join(rootDir, 'new-york.mp4');

const CAPTURE_SIZE = 2160;
const OUT_SIZE = 1080;
const FPS = 30;
const TOTAL_FRAMES = 360;

// Local HTTP server on random 4xxxx port
const port = 43000 + Math.floor(Math.random() * 6000);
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
const renderUrl = `http://127.0.0.1:${port}/new-york.html?render=1`;

const tStart = Date.now();
console.log(`Starting ${TOTAL_FRAMES}-frame render (${CAPTURE_SIZE}x${CAPTURE_SIZE} -> ${OUT_SIZE}x${OUT_SIZE} Lanczos @ ${FPS}fps)`);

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

const ffmpegArgs = [
  '-y',
  '-f', 'image2pipe',
  '-vcodec', 'png',
  '-framerate', String(FPS),
  '-i', '-',
  '-vf', `scale=${OUT_SIZE}:${OUT_SIZE}:flags=lanczos`,
  '-c:v', 'libx264',
  '-profile:v', 'high',
  '-pix_fmt', 'yuv420p',
  '-crf', '16',
  '-preset', 'slow',
  '-movflags', '+faststart',
  '-an',
  outMp4,
];

const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'inherit', 'pipe'] });
let ffStderr = '';
ffmpeg.stderr.on('data', (d) => { ffStderr += d.toString(); });

const ffDone = new Promise((resolve, reject) => {
  ffmpeg.on('close', (code) => {
    if (code === 0) resolve();
    else reject(new Error(`ffmpeg exited ${code}:\n${ffStderr.slice(-1200)}`));
  });
});

try {
  const page = await browser.newPage({
    viewport: { width: CAPTURE_SIZE, height: CAPTURE_SIZE },
    deviceScaleFactor: 1,
  });

  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(renderUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__sceneReady === true, { timeout: 30000 });

  const glInfo = await page.evaluate(() => {
    const c = document.getElementById('nyc-canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      width: c.width,
      height: c.height,
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'unknown',
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
    };
  });
  console.log('Hardware WebGL verified:', JSON.stringify(glInfo));
  if (/swiftshader/i.test(glInfo.renderer)) {
    throw new Error('Refusing SwiftShader fallback: ' + glInfo.renderer);
  }

  // Capture raw PNG frames directly from canvas / page and pipe to ffmpeg
  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const t = frame / FPS;
    await page.evaluate((sec) => window.renderAt(sec), t);
    const pngBuf = await page.screenshot({ type: 'png' });

    if (!ffmpeg.stdin.write(pngBuf)) {
      await new Promise((r) => ffmpeg.stdin.once('drain', r));
    }

    if ((frame + 1) % 60 === 0 || frame === 0) {
      const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`Rendered frame ${frame + 1}/${TOTAL_FRAMES} (t=${t.toFixed(2)}s) [${elapsed}s elapsed]`);
    }
  }

  ffmpeg.stdin.end();
  await ffDone;
  await page.close();

  if (errors.length > 0) {
    throw new Error('Console errors during render: ' + JSON.stringify(errors));
  }

  const totalSec = ((Date.now() - tStart) / 1000).toFixed(1);
  const bytes = fs.statSync(outMp4).size;
  console.log(`Done! Wrote ${outMp4} (${(bytes / (1024 * 1024)).toFixed(2)} MiB) in ${totalSec}s`);
} finally {
  await browser.close();
  server.close();
}
