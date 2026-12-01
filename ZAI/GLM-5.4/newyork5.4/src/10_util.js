// ============================================================================
// 10_util.js — deterministic RNG, noise, colour + math helpers
// Everything in this file is seeded; the whole scene must rebuild identically
// on every page load so that renderAt(t) is a pure function of t.
// ============================================================================
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const LOOP = 12;                       // loop length in seconds
const OMEGA = TAU / LOOP;              // base angular frequency (all periods divide LOOP)

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let _rng = mulberry32(0x5EED2026);
const reseed = (s) => { _rng = mulberry32(s); };
const rnd = () => _rng();
const rr = (a, b) => a + (b - a) * _rng();
const ri = (a, b) => a + Math.floor(_rng() * (b - a + 1));     // inclusive
const pick = (arr) => arr[Math.floor(_rng() * arr.length)];
const chance = (p) => _rng() < p;
const gauss = () => { let u = 0, v = 0; while (u === 0) u = _rng(); while (v === 0) v = _rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };

// Position hashing — stable per-coordinate randomness (independent of call order)
function hash2(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function hash3(x, y, z, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647) + Math.imul(s | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth value noise (2D) + fbm
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function fbm(x, y, oct = 3, s = 0) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { sum += amp * vnoise(x * f, y * f, s + i * 17); norm += amp; amp *= 0.5; f *= 2.03; }
  return sum / norm;
}
// Periodic 1D noise: integral of sines whose frequencies are integer multiples of
// OMEGA, so anything driven by it is exactly LOOP-periodic.
const pwave = (t, n, phase = 0) => Math.sin(n * OMEGA * t + phase);
// smooth periodic pseudo-noise with 'oct' harmonics (all loop-periodic)
function pnoise1(t, seed = 0, oct = 3) {
  let v = 0, amp = 1, norm = 0;
  for (let i = 0; i < oct; i++) { const n = (1 + ((seed * 7 + i * 3) % 11)); v += amp * Math.sin(n * OMEGA * t + (seed * 1.7 + i * 2.3)); norm += amp; amp *= 0.55; }
  return v / norm;
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// wrap a distance-like scalar around a period (shortest signed delta)
const wrapDelta = (a, b, period) => { let d = (a - b) % period; if (d > period / 2) d -= period; if (d < -period / 2) d += period; return d; };

// ---- colours -------------------------------------------------------------
// packed colour: 0xRRGGBB with the high bit set so black is never "empty"
const packC = (r, g, b) => ((r & 255) << 16) | ((g & 255) << 8) | (b & 255) | 0x80000000;
const hex = (h) => packC((h >> 16) & 255, (h >> 8) & 255, h & 255);
const cR = (c) => (c >> 16) & 255, cG = (c) => (c >> 8) & 255, cB = (c) => (c & 255);
const hexStr = (c) => '#' + ((1 << 24) | ((cR(c) & 255) << 16) | ((cG(c) & 255) << 8) | (cB(c) & 255)).toString(16).slice(1);
function mixC(a, b, t) {
  return packC(Math.round(lerp(cR(a), cR(b), t)), Math.round(lerp(cG(a), cG(b), t)), Math.round(lerp(cB(a), cB(b), t)));
}
function jitC(c, amt, lo = 0, hi = 255) {   // multiply-brightness jitter
  const f = 1 + rr(-amt, amt);
  return packC(clamp(Math.round(cR(c) * f), lo, hi), clamp(Math.round(cG(c) * f), lo, hi), clamp(Math.round(cB(c) * f), lo, hi));
}
function shadeC(c, f) { return packC(clamp(Math.round(cR(c) * f), 0, 255), clamp(Math.round(cG(c) * f), 0, 255), clamp(Math.round(cB(c) * f), 0, 255)); }

// sRGB hex -> THREE linear colour (for lights / shaders)
const linearColor = (h) => new THREE.Color().setHex(h, THREE.SRGBColorSpace);

// catmull-rom on a 1D table of control points [[x,y],...] (monotone x)
function tableInterp(tab, x) {
  if (x >= tab[0][0]) return tab[0][1];
  const n = tab.length;
  if (x <= tab[n - 1][0]) return tab[n - 1][1];
  for (let i = 0; i < n - 1; i++) {
    const a = tab[i], b = tab[i + 1];
    if (x <= a[0] && x >= b[0]) {
      const t = (a[0] - x) / (a[0] - b[0]);
      const s = t * t * (3 - 2 * t);          // smooth (cosine) interpolation
      return a[1] + (b[1] - a[1]) * s;
    }
  }
  return tab[n - 1][1];
}
