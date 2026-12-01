// ============================================================================
// render.mjs — drives the machine's Chromium (playwright-core) over the local
// file, calls window.renderAt(t) for each frame, and pipes raw RGBA frames into
// ffmpeg. new-york.html is served from a random 4xxxx port; frames are POSTed
// back to the same server so nothing touches disk until ffmpeg encodes.
//
//   node render.mjs                          # full render → new-york.mp4 (1080², 360 frames)
//   node render.mjs --preview --t 0,3,6,9    # inspection stills → preview/
//   node render.mjs --determinism            # seek-twice + endpoint equality check
//   node render.mjs --start 0 --end 59       # partial range
//
// Reliability: the page imports three@0.170.0 from jsDelivr. If .cache/three/
// exists (see tools/fetch-three.mjs) the harness answers those exact URLs from
// the cache so a flaky CDN cannot stall an unattended render; the HTML is unchanged.
// ============================================================================
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : (argv.includes('--' + name) ? true : def); };
const PREVIEW = !!arg('preview', false);
const DETERMINISM = !!arg('determinism', false);
const W = parseInt(arg('w', (PREVIEW || DETERMINISM) ? '1080' : '2160'), 10), H = parseInt(arg('h', (PREVIEW || DETERMINISM) ? '1080' : '2160'), 10);
const OUT = resolve(here, arg('out', PREVIEW || DETERMINISM ? 'preview' : 'new-york.mp4'));
const CRF = arg('crf', '16'), PRESET = arg('preset', 'slow');
const START = parseInt(arg('start', '0'), 10), END = parseInt(arg('end', '359'), 10);
const OUT_SIZE = parseInt(arg('size', '1080'), 10);
const TIMES = String(arg('t', PREVIEW || DETERMINISM ? '0,3,6,9,11.9667,12' : '0')).split(',').map(Number);
const BROWSER = arg('browser', '/usr/bin/chromium');
const PAGE = arg('page', 'new-york.html');
const SCALE = arg('scale', 'lanczos');
const HEADED = !!arg('headed', false);
const WATCHDOG_MS = parseInt(arg('watchdog', '120000'), 10);     // no frame for this long → abort

const html = readFileSync(join(here, PAGE));
const THREE_CACHE = join(here, '.cache', 'three');
let sink = null, sinkError = null;                    // current ffmpeg stdin
function onSinkError(e) { sinkError = e; }
const server = createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/frame')) {
    if (!sink) { res.writeHead(503); res.end('no sink'); return; }
    sinkError = null;
    sink.on('error', onSinkError);
    req.pipe(sink, { end: false });
    req.on('error', () => { try { res.writeHead(400); res.end(); } catch { } });
    req.on('end', () => { sink.off('error', onSinkError); if (sinkError) { try { res.writeHead(500); res.end('sink'); } catch { } return; } res.writeHead(200); res.end('ok'); });
    return;
  }
  const path = req.url.split('?')[0];
  if (path === '/' || path.endsWith('.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html); return; }
  res.writeHead(404); res.end('not found');
});
// random high port in the 4xxxx range (retry on collisions)
let PORT = 0;
for (let attempt = 0; attempt < 40 && !PORT; attempt++) {
  const cand = 40000 + Math.floor(Math.random() * 10000);
  PORT = await new Promise(res => { const onError = () => res(0); server.once('error', onError); server.listen(cand, '127.0.0.1', () => { server.off('error', onError); res(cand); }); });
}
if (!PORT) { console.error('could not bind a 4xxxx port'); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;

// ---- ffmpeg ------------------------------------------------------------------------------
const VF_COMMON = `vflip,scale=${OUT_SIZE}:${OUT_SIZE}:flags=${SCALE}`;
const ffVideo = (out, frames) => ['-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '30', '-i', '-',
  '-vf', VF_COMMON + ':out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-preset', PRESET, '-crf', String(CRF),
  '-x264-params', 'keyint=60:min-keyint=60:scenecut=0', '-g', '60', '-bf', '2', '-pix_fmt', 'yuv420p',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
  '-an', '-movflags', '+faststart', '-frames:v', String(frames), out];
const ffPng = (out) => ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', VF_COMMON, '-frames:v', '1', out];
function startFfmpeg(args, label) {
  const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'pipe'] });
  let err = '';
  proc.stderr.on('data', d => { err += d; });
  const done = new Promise((res, rej) => { proc.on('close', c => c === 0 ? res() : rej(new Error(`ffmpeg(${label}) exited ${c}\n${err}`))); proc.on('error', rej); });
  proc.stdin.on('error', () => { });                 // reported through `done`
  return { proc, done };
}
async function finishFfmpeg(ff) { if (ff.proc.stdin.writable) ff.proc.stdin.end(); await ff.done; }

const browser = await chromium.launch({
  executablePath: BROWSER, headless: !HEADED,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--window-size=${W},${H}`],
});
const page = await browser.newPage({ viewport: { width: Math.min(W, 2160), height: Math.min(H, 2160) }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { const tx = m.text(); if (m.type() === 'error' || m.type() === 'warning' || m.type() === 'log') console.log('[page ' + m.type() + ']', tx.slice(0, 700)); });
page.on('pageerror', e => { errors.push(String(e)); console.log('[pageerror]', String(e.stack || e).slice(0, 1500)); });
page.on('crash', () => { errors.push('page crashed'); console.log('[crash] page crashed'); });

// serve the pinned three.js module graph from the local cache when present
if (existsSync(join(THREE_CACHE, 'manifest.json'))) {
  const manifest = JSON.parse(readFileSync(join(THREE_CACHE, 'manifest.json'), 'utf8'));
  const base = manifest.base.replace(/\/$/, '');                       // https://cdn.jsdelivr.net/npm/three@0.170.0
  let hits = 0;
  await page.route(base + '/**', async (route) => {
    const rel = new URL(route.request().url()).pathname.slice(new URL(base).pathname.length + 1);
    const file = join(THREE_CACHE, 'files', rel);
    if (existsSync(file)) { hits++; await route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: readFileSync(file) }); }
    else await route.continue();
  });
  console.log(`[cache] three.js ${manifest.version} available locally (${manifest.files} modules)`);
  page.__cacheHits = () => hits;
}

async function shutdown(code) { try { await browser.close(); } catch { } server.close(); process.exit(code); }
const t0 = Date.now();
const EXTRA_Q = arg('q', '');
await page.goto(`${BASE}/${PAGE}?render=1&w=${W}&h=${H}${EXTRA_Q ? '&' + EXTRA_Q : ''}`, { waitUntil: 'load', timeout: 120000 });
await Promise.race([
  page.waitForFunction(() => window.__ready === true, null, { timeout: 300000 }),
  new Promise((_, rej) => { const iv = setInterval(() => { if (errors.length) { clearInterval(iv); rej(new Error('page error before ready: ' + errors[0])); } }, 200); }),
]).catch(async (e) => { console.error('[fatal]', e.message); await shutdown(4); });

const info = await page.evaluate(() => ({ ...window.__info, log: window.__log, boot: window.__boot }));
console.log(`[browser] ${BROWSER}`);
console.log(`[gpu] WebGL renderer: ${info.renderer}  | vendor: ${info.vendor}`);
console.log(`[gpu] GL ${info.version} | maxTex ${info.maxTexture} | maxSamples ${info.maxSamples} | aniso ${info.aniso}`);
if (/swiftshader|llvmpipe|software/i.test(info.renderer)) { console.error('[gpu] CHECK FAILED: software renderer in use'); await shutdown(3); }
console.log('[gpu] hardware renderer verified via WEBGL_debug_renderer_info');
console.log('[build]', JSON.stringify(info.log));
console.log('[boot]', (info.boot || []).join(' → '));
if (page.__cacheHits) console.log(`[cache] ${page.__cacheHits()} module requests answered locally`);
const postUrl = `${BASE}/frame?i=`;

let lastFrameAt = Date.now();
const watchdog = setInterval(() => { if (Date.now() - lastFrameAt > WATCHDOG_MS) { console.error('[fatal] watchdog: no frame completed in ' + WATCHDOG_MS + ' ms'); shutdown(5); } }, 5000);
async function grab(t, i) {
  const a = Date.now();
  await page.evaluate(([t, u]) => window.grabFrame(t, u), [t, postUrl + i]);
  lastFrameAt = Date.now();
  return Date.now() - a;
}

try {
  if (DETERMINISM) {
    // render each time twice (second pass in reverse order) and compare PNG hashes; also 0 vs LOOP
    const { createHash } = await import('node:crypto');
    mkdirSync(OUT, { recursive: true });
    const hashes = new Map();
    for (const pass of [0, 1]) for (const t of (pass ? [...TIMES].reverse() : TIMES)) {
      const out = join(OUT, `det${pass}_${t.toFixed(4)}.png`);
      const ff = startFfmpeg(ffPng(out), 'det'); sink = ff.proc.stdin; await grab(t, 'det'); sink = null; await finishFfmpeg(ff);
      hashes.set(t, (hashes.get(t) || []).concat(createHash('sha256').update(readFileSync(out)).digest('hex')));
    }
    let ok = true;
    for (const [t, hs] of hashes) { const same = hs.length === 2 && hs[0] === hs[1]; ok &&= same; console.log(`[det] t=${t}: ${same ? 'MATCH' : 'DIFF ' + hs.join(' ')}`); }
    const h0 = hashes.get(0)?.[0], hL = hashes.get(12)?.[0];
    if (h0 && hL) { const same = h0 === hL; ok &&= same; console.log(`[det] renderAt(0) vs renderAt(12): ${same ? 'IDENTICAL' : 'DIFFERENT'}`); }
    console.log(`[det] ${ok ? 'PASS' : 'FAIL'}`);
    if (!ok) process.exitCode = 6;
  } else if (PREVIEW) {
    mkdirSync(OUT, { recursive: true });
    for (let ti = 0; ti < TIMES.length; ti++) {
      const t = TIMES[ti];
      const out = join(OUT, `f${String(ti).padStart(2, '0')}_${t.toFixed(3).padStart(6, '0')}.png`);
      const ff = startFfmpeg(ffPng(out), 'png'); sink = ff.proc.stdin; const ms = await grab(t, 'pv'); sink = null; await finishFfmpeg(ff);
      console.log(`[preview] t=${t}s → ${out}  (${ms} ms frame)`);
    }
  } else {
    const frames = END - START + 1;
    const ff = startFfmpeg(ffVideo(OUT, frames), 'video'); sink = ff.proc.stdin;
    const times = [];
    for (let f = START; f <= END; f++) {
      times.push(await grab(f / 30, f));
      if (f % 20 === 0 || f === END) {
        const avg = times.reduce((x, y) => x + y, 0) / times.length;
        console.log(`[render] frame ${f}/${END}  avg ${avg.toFixed(0)} ms/frame  elapsed ${((Date.now() - t0) / 1000).toFixed(0)}s  eta ${(avg * (END - f) / 1000).toFixed(0)}s`);
      }
    }
    sink = null; await finishFfmpeg(ff);
    console.log(`[render] wrote ${OUT}  frames ${frames}  in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
} catch (e) { console.error('[fatal]', e.stack || e.message); process.exitCode = 7; }
clearInterval(watchdog);
if (errors.length) { console.log(`[warn] ${errors.length} page error(s) during run`); process.exitCode ||= 8; }
await shutdown(process.exitCode || 0);
