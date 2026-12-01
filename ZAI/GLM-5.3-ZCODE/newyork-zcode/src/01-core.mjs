/* ============================================================
   01-core: constantes, PRNG determinista, helpers matemáticos.
   Nada de Math.random() en toda la app: todo usa semillas.
   ============================================================ */
const LOOP_DUR = 12;                       // duración del bucle en segundos (30 fps × 12 s = 360 frames)
const TAU = Math.PI * 2;

const QP = new URLSearchParams(location.search);
const RENDER_MODE = QP.has('render');      // ?render=1 → sin UI, sin listeners, expone window.renderAt(t)

/* PRNG mulberry32: determinista y rápido */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* Hash espacial estable: devuelve [0,1) a partir de coords enteras */
function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function hash2(x, z) { return hash3(x, 0, z); }

/* Ruido de valor 2D con suavizado (para relieve del subsuelo) */
function valueNoise2(x, z, seed) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash3(xi, seed, zi), b = hash3(xi + 1, seed, zi);
  const c = hash3(xi, seed, zi + 1), d = hash3(xi + 1, seed, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm2(x, z, seed, oct = 3) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * valueNoise2(x * f, z * f, seed + i * 31); amp *= 0.5; f *= 2; }
  return s; // ~[0,1)
}

const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = t => t * t * (3 - 2 * t);
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
/* Interpola ángulos por el camino corto */
function lerpAngle(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
  return a + d * t;
}
function shortestArc(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
  return d;
}

/* Marcadores de tiempo de construcción activo (para NOTES.md) */
const BUILD_T0 = 1796149519; // epoch de inicio del proyecto
