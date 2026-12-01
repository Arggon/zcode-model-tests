import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const DIR = path.dirname(new URL(import.meta.url).pathname);
const args = new Set(process.argv.slice(2));
const MODE_INSPECT = args.has('--inspect');
const MODE_VIDEO = args.has('--video');

// Supersampled capture resolution (downscaled to 1080x1080 via Lanczos for razor-sharp edges)
const CAPTURE_SIZE = 1620;
const OUT_SIZE = 1080;
const FPS = 30;
const TOTAL_FRAMES = 360;

function startStaticServer() {
  return new Promise((resolve) => {
    const port = 41000 + Math.floor(Math.random() * 8000);
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const filePath = path.join(DIR, urlPath === '/' ? 'new-york.html' : urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath);
        const mime = ext === '.html' ? 'text/html; charset=utf-8'
          : ext === '.js' || ext === '.mjs' ? 'application/javascript'
          : ext === '.png' ? 'image/png'
          : 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

async function launchPage(port) {
  const browser = await chromium.launch({
    executablePath: '/usr/sbin/chromium',
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=vulkan',
      '--enable-features=Vulkan',
      '--ignore-gpu-blocklist',
      '--enable-gpu',
      '--no-sandbox',
    ],
  });

  const context = await browser.newContext({
    viewport: { width: CAPTURE_SIZE, height: CAPTURE_SIZE },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });

  const url = `http://127.0.0.1:${port}/new-york.html?render=1`;
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__NYC_READY__ === true && typeof window.renderAt === 'function', { timeout: 30000 });

  // Verify real hardware GPU WebGL renderer
  const glInfo = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : (gl ? gl.getParameter(gl.VENDOR) : 'none'),
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? gl.getParameter(gl.RENDERER) : 'none'),
      width: canvas.width,
      height: canvas.height,
    };
  });

  console.log('WebGL GPU Info:', JSON.stringify(glInfo));
  if (/swiftshader|llvmpipe|software/i.test(glInfo.renderer)) {
    throw new Error(`Software WebGL fallback detected: ${glInfo.renderer}`);
  }
  if (errors.length > 0) {
    console.warn('Page errors detected:', errors);
  }

  return { browser, page, errors };
}

async function captureFramePNG(page, t) {
  await page.evaluate((time) => {
    window.renderAt(time);
  }, t);
  return await page.screenshot({ type: 'png' });
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function run() {
  const { server, port } = await startStaticServer();
  const { browser, page, errors } = await launchPage(port);

  try {
    if (MODE_INSPECT || !MODE_VIDEO) {
      const inspectDir = path.join(DIR, 'inspect');
      fs.mkdirSync(inspectDir, { recursive: true });

      const times = [0, 3, 6, 9, 12];
      const hashes = {};
      for (const t of times) {
        const buf = await captureFramePNG(page, t);
        const outPath = path.join(inspectDir, `t_${String(t).padStart(2, '0')}.png`);
        fs.writeFileSync(outPath, buf);
        hashes[t] = sha256(buf);
        console.log(`Captured t=${t}s -> ${outPath} (sha256: ${hashes[t].slice(0, 12)})`);
      }

      // Determinism check: seek to t=3 again after t=12 and verify exact byte identity!
      const buf3Again = await captureFramePNG(page, 3);
      const h3Again = sha256(buf3Again);
      console.log(`Determinism check t=3s: ${hashes[3] === h3Again ? 'EXACT MATCH' : 'MISMATCH!'} (${h3Again.slice(0, 12)})`);
      console.log(`Seam check t=0s vs t=12s: ${hashes[0] === hashes[12] ? 'EXACT MATCH' : 'MISMATCH!'}`);
    }

    if (MODE_VIDEO) {
      const outMp4 = path.join(DIR, 'new-york.mp4');
      console.log(`Rendering ${TOTAL_FRAMES} frames at ${CAPTURE_SIZE}x${CAPTURE_SIZE} -> ${OUT_SIZE}x${OUT_SIZE} (${FPS} fps, H.264 High CRF 17)...`);

      const ffArgs = [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(FPS),
        '-i', '-',
        '-vf', `scale=${OUT_SIZE}:${OUT_SIZE}:flags=lanczos`,
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-pix_fmt', 'yuv420p',
        '-crf', '17',
        '-preset', 'slow',
        '-movflags', '+faststart',
        '-an',
        outMp4,
      ];

      const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
      const ffDone = new Promise((res, rej) => {
        ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`))));
        ff.on('error', rej);
      });

      const tStart = Date.now();
      for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
        const t = frame / FPS;
        const buf = await captureFramePNG(page, t);
        if (!ff.stdin.write(buf)) {
          await new Promise((r) => ff.stdin.once('drain', r));
        }
        if (frame % 30 === 0 || frame === TOTAL_FRAMES - 1) {
          const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
          console.log(`Frame ${frame + 1}/${TOTAL_FRAMES} (t=${t.toFixed(3)}s) [${elapsed}s]`);
        }
      }
      ff.stdin.end();
      await ffDone;
      console.log(`Video encoded successfully -> ${outMp4}`);
    }

    if (errors.length > 0) {
      console.error('Encountered runtime errors:', errors);
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
