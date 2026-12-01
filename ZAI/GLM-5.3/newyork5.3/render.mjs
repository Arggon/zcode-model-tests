import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname);
const args = process.argv.slice(2);
const mode = args.includes('--video') ? 'video' : 'inspect';
const CAPTURE_SIZE = Number(args.find(a => a.startsWith('--size='))?.split('=')[1] || (mode === 'video' ? 1620 : 1080));
const OUT_SIZE = 1080;
const FPS = 30;
const TOTAL_FRAMES = 360;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json',
};

function startServer() {
  return new Promise((resolve) => {
    const port = 41000 + Math.floor(Math.random() * 8000);
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = urlPath === '/' ? 'new-york.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function main() {
  const { server, port } = await startServer();
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: [
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=vulkan',
      '--enable-features=Vulkan',
      '--no-sandbox',
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: CAPTURE_SIZE, height: CAPTURE_SIZE },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const errors = [];
    page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`CONSOLE_ERROR: ${msg.text()}`);
    });

    const url = `http://127.0.0.1:${port}/new-york.html?render=1`;
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForFunction(() => window.__NYC_READY === true && typeof window.renderAt === 'function', { timeout: 30000 });

    // Verify GPU renderer via WEBGL_debug_renderer_info
    const glInfo = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return { error: 'No WebGL context' };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        version: gl.getParameter(gl.VERSION),
        vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      };
    });
    console.log('WebGL Info:', JSON.stringify(glInfo));
    if (glInfo.renderer && /swiftshader|llvmpipe|software/i.test(glInfo.renderer)) {
      throw new Error(`Software renderer detected: ${glInfo.renderer}`);
    }

    if (errors.length > 0) {
      console.error('Page errors detected:\n', errors.join('\n'));
    }

    const captureFrame = async (t) => {
      await page.evaluate((time) => {
        window.renderAt(time);
      }, t);
      return await page.screenshot({ type: 'png' });
    };

    if (mode === 'inspect') {
      const outDir = path.join(ROOT, 'inspect');
      fs.mkdirSync(outDir, { recursive: true });
      const times = [0, 3, 6, 9, 12];
      const hashes = {};
      for (const t of times) {
        const buf = await captureFrame(t);
        const h = sha256(buf);
        hashes[t] = h;
        const fname = path.join(outDir, `frame_t${String(t).padStart(2, '0')}.png`);
        fs.writeFileSync(fname, buf);
        console.log(`Saved ${fname} (sha256=${h.slice(0, 12)})`);
      }

      // Determinism verification: seek to t=3 again after t=12, and compare t=0 vs t=12
      const reSeek3 = await captureFrame(3);
      const h3b = sha256(reSeek3);
      console.log(`Determinism check t=3: ${hashes[3] === h3b ? 'PASS (bit-identical)' : 'FAIL'} (${hashes[3].slice(0,12)} vs ${h3b.slice(0,12)})`);
      console.log(`Loop seam check t=0 vs t=12: ${hashes[0] === hashes[12] ? 'PASS (bit-identical)' : 'FAIL'} (${hashes[0].slice(0,12)} vs ${hashes[12].slice(0,12)})`);
    } else {
      const outVideo = path.join(ROOT, 'new-york.mp4');
      console.log(`Rendering ${TOTAL_FRAMES} frames at ${CAPTURE_SIZE}x${CAPTURE_SIZE} -> downscaling to ${OUT_SIZE}x${OUT_SIZE} (${outVideo})...`);
      const t0 = Date.now();

      const ffmpeg = spawn('ffmpeg', [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-r', String(FPS),
        '-i', '-',
        '-vf', `scale=${OUT_SIZE}:${OUT_SIZE}:flags=lanczos`,
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-pix_fmt', 'yuv420p',
        '-crf', '16',
        '-preset', 'slow',
        '-movflags', '+faststart',
        '-an',
        outVideo,
      ], { stdio: ['pipe', 'inherit', 'inherit'] });

      const ffExit = new Promise((res, rej) => {
        ffmpeg.on('close', (code) => code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`)));
        ffmpeg.on('error', rej);
      });

      for (let f = 0; f < TOTAL_FRAMES; f++) {
        const t = f / FPS;
        const png = await captureFrame(t);
        if (!ffmpeg.stdin.write(png)) {
          await new Promise((r) => ffmpeg.stdin.once('drain', r));
        }
        if (f % 30 === 0 || f === TOTAL_FRAMES - 1) {
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
          console.log(`Frame ${f + 1}/${TOTAL_FRAMES} (t=${t.toFixed(2)}s) [${elapsed}s]`);
        }
      }
      ffmpeg.stdin.end();
      await ffExit;
      console.log(`Finished encoding ${outVideo} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
