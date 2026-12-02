#!/usr/bin/env node
/**
 * Generador de `pelican-bicycle.svg` (animado, SMIL nativo) y
 * `pelican-bicycle-static.svg` (fotograma fijo en t = 0).
 *
 * La bicicleta se calcula por construcción: cuadro a partir del eje pedalier,
 * ángulos de tija y bijuta, horquilla, y la cadena como recta tangente exterior
 * entre plato y piñón. Las patas siguen los pedales con cinemática inversa de
 * dos segmentos (muslo + espinilla), muestreada N veces por pedalada y emitida
 * como keyframes de <animateTransform>. Los pies van colgados del propio pedal
 * (contra-rotación), así el contacto pie-pedal es exacto por construcción.
 *
 * Uso: node generate-pelican.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

// ─── Lienzo ──────────────────────────────────────────────────────────────────
const W = 960;
const H = 600;
const HORIZON = 372;

// ─── Paleta (nombres por función, no por matiz) ──────────────────────────────
const P = {
  ink: '#2F2A27',
  skyTop: '#C3D9DD', skyMid: '#EFDCC5', skyLow: '#F6C89D',
  sun: '#FFF5D9', sunGlow: '#FFE3A8',
  cloud: '#FBF2E4', cloudShade: '#EBD5BB',
  seaFar: '#93BFC0', seaNear: '#3F8D97', wave: '#D5ECE8',
  sand: '#EFD9B0', sandDark: '#DDBE8C',
  wall: '#D9B58D', wallCap: '#EDD6B1', wallPilaster: '#C8A078',
  road: '#8D837C', roadFar: '#9A9089', roadLine: '#F0E2C2',
  frame: '#D9472E', metal: '#4B4542', metalFar: '#393533', rim: '#D8D3CA', spoke: '#8F8B86',
  saddle: '#6B4330',
  body: '#FDF8EC', bodyShade: '#ECE1CB', wing: '#E9DCC4', primary: '#3B3633',
  beak: '#F4A52D', beakDark: '#D9861F', pouch: '#F08C3A', pouchShade: '#DD752E',
  leg: '#EE9A45', legFar: '#D6853B', eyeRing: '#F8D56E',
};

// ─── Bicicleta ───────────────────────────────────────────────────────────────
const GROUND = 528; // línea de contacto de las ruedas con el asfalto
const R = 86; // radio exterior de la cubierta
const REAR = { x: 296, y: GROUND - R };
const FRONT = { x: 576, y: GROUND - R };
const BB = { x: 416, y: 462 }; // eje pedalier
const CRANK = 46; // longitud de biela
const RING = 22; // radio de paso del plato (línea de cadena)
const COG = 15; // radio de paso del piñón
const PITCH = 6.3; // paso de eslabón
const SEAT_TOP = { x: 365, y: 284 };
const HEAD_TOP = { x: 527, y: 284 };
const HEAD_BOT = { x: 535, y: 310 };
const STEM_TOP = { x: 523, y: 262 };
const GRIP_A = { x: 506, y: 250 };
const GRIP_B = { x: 489, y: 251 };
const SADDLE_POST = { x: 362, y: 266 };

// ─── Ritmo ───────────────────────────────────────────────────────────────────
const T_CRANK = 2.0; // s por pedalada
const T_WHEEL = (T_CRANK * COG) / RING; // s por vuelta de rueda (piñón fijo)
const V_GROUND = (2 * Math.PI * R) / T_WHEEL; // unidades/s de desplazamiento
const V_CHAIN = (2 * Math.PI * RING) / T_CRANK; // unidades/s de cadena
const N = 144; // muestras de IK por pedalada (cada 2,5°)

// ─── Pelícano ────────────────────────────────────────────────────────────────
const HIP = { x: 366, y: 250 };
const ANKLE_OFF = { x: -4, y: -11 }; // tobillo respecto al eje del pedal
const L1 = 126; // muslo
const L2 = 126; // espinilla
const NECK_PIVOT = { x: 470, y: 176 };

// ─── Utilidades ──────────────────────────────────────────────────────────────
let ANIM = true;
const f1 = (v) => String(Math.round(v * 10) / 10);
const f2 = (v) => String(Math.round(v * 100) / 100);
const xy = (p) => `${f1(p.x)} ${f1(p.y)}`;
const polar = (c, r, a) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });

function pedalAt(phase) {
  return polar(BB, CRANK, phase * 2 * Math.PI);
}

/** IK de dos segmentos; la rodilla se proyecta hacia delante (+x). */
function solveIK(target) {
  const dx = target.x - HIP.x;
  const dy = target.y - HIP.y;
  const d = Math.min(Math.hypot(dx, dy), L1 + L2 - 0.05);
  const base = Math.atan2(dy, dx);
  const cosA = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const t1 = base - a;
  const knee = { x: HIP.x + L1 * Math.cos(t1), y: HIP.y + L1 * Math.sin(t1) };
  const t2 = Math.atan2(target.y - knee.y, target.x - knee.x);
  return { thigh: (t1 * 180) / Math.PI, flex: ((t2 - t1) * 180) / Math.PI };
}

/** Muestras de IK para una biela con fase dada (0 = biela derecha/cercana). */
function legSamples(phase) {
  const out = [];
  for (let i = 0; i <= N; i++) {
    const p = pedalAt(i / N + phase);
    out.push(solveIK({ x: p.x + ANKLE_OFF.x, y: p.y + ANKLE_OFF.y }));
  }
  return out;
}

/** Cadena cerrada: rectas tangentes exteriores entre plato y piñón. */
function chainPath() {
  const d = Math.hypot(BB.x - REAR.x, BB.y - REAR.y);
  const phi = Math.atan2(BB.y - REAR.y, BB.x - REAR.x);
  const alpha = Math.acos((RING - COG) / d);
  const T1t = polar(BB, RING, phi - alpha); // plato, arriba
  const T1b = polar(BB, RING, phi + alpha); // plato, abajo
  const T2t = polar(REAR, COG, phi - alpha); // piñón, arriba
  const T2b = polar(REAR, COG, phi + alpha); // piñón, abajo
  const largeCog = 2 * Math.PI - 2 * alpha > Math.PI ? 1 : 0;
  const dStr = `M${xy(T2t)} L${xy(T1t)} A${RING} ${RING} 0 0 1 ${xy(T1b)} L${xy(T2b)} A${COG} ${COG} 0 ${largeCog} 1 ${xy(T2t)}Z`;
  const t = Math.sqrt(d * d - (RING - COG) ** 2);
  const len = 2 * t + RING * 2 * alpha + COG * (2 * Math.PI - 2 * alpha);
  return { d: dStr, len };
}

const chain = chainPath();
const chainCycle = chain.len / Math.round(chain.len / PITCH);

// ─── Emisión ─────────────────────────────────────────────────────────────────
const out = [];
const tiles = new Map();
const push = (...s) => out.push(...s);

function animTransform(kind, values, dur, extra = '') {
  if (!ANIM) return '';
  return `<animateTransform attributeName="transform" type="${kind}" values="${values}" dur="${f2(dur)}s" repeatCount="indefinite"${extra}/>`;
}
function animFromTo(kind, a, b, dur, extra = '') {
  if (!ANIM) return '';
  return `<animateTransform attributeName="transform" type="${kind}" from="${a}" to="${b}" dur="${f2(dur)}s" repeatCount="indefinite"${extra}/>`;
}
function anim(attr, values, dur, extra = '') {
  if (!ANIM) return '';
  return `<animate attributeName="${attr}" values="${values}" dur="${f2(dur)}s" repeatCount="indefinite"${extra}/>`;
}

/** Capa que se desplaza a la izquierda con contenido periódico (bucle perfecto). */
function scroll(id, tileMarkup, period, speed, { inner = '', attrs = '' } = {}) {
  tiles.set(id, tileMarkup);
  const copies = Math.ceil(W / period) + 1;
  const dur = period / speed;
  return [
    `  <g${attrs}>`,
    ANIM ? `    <animateTransform attributeName="transform" type="translate" from="0 0" to="${f1(-period)} 0" dur="${f2(dur)}s" repeatCount="indefinite"/>` : '',
    inner ? `    ${inner}` : '',
    ...Array.from({ length: copies }, (_, i) => `    <use href="#${id}"${i ? ` x="${f1(i * period)}"` : ''}/>`),
    '  </g>',
  ].filter(Boolean).join('\n');
}

/** Segmento de pata en coordenadas locales: del origen a (+len, 0), grosor w0 → w1. */
function limbPath(len, w0, w1) {
  const x = f1;
  const y = f1;
  return `M${x(0)} ${y(-w0)} C${x(len * 0.35)} ${y(-w0 - 2)} ${x(len * 0.72)} ${y(-w1 - 2)} ${x(len)} ${y(-w1)} L${x(len)} ${y(w1)} C${x(len * 0.72)} ${y(w1 + 2)} ${x(len * 0.35)} ${y(w0 + 2)} ${x(0)} ${y(w0)}Z`;
}

/** Muslo + espinilla. phase = 0 biela cercana, 0.5 biela lejana.
 *  La cadera es el origen del grupo: los giros SMIL son ángulos simples sobre (0,0). */
function leg(phase, far) {
  const s = legSamples(phase);
  const thighVals = s.map((k) => f2(k.thigh)).join(';');
  const flexVals = s.map((k) => f2(k.flex)).join(';');
  const fill = far ? P.legFar : P.leg;
  return [
    `  <g transform="translate(${HIP.x} ${HIP.y})">`,
    `    <g id="thigh-${far ? 'far' : 'near'}" transform="rotate(${f2(s[0].thigh)})">`,
    `      ${animTransform('rotate', thighVals, T_CRANK)}`,
    `      <path d="${limbPath(L1, 9.5, 6)}" fill="${fill}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    `      <g id="shin-${far ? 'far' : 'near'}" transform="translate(${f1(L1)} 0)${ANIM ? '' : ` rotate(${f2(s[0].flex)})`}">`,
    `        ${animTransform('rotate', flexVals, T_CRANK, ' additive="sum"')}`,
    `        <path d="${limbPath(L2, 6.5, 4)}" fill="${fill}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    '      </g>',
    '    </g>',
    '  </g>',
  ].join('\n');
}

/** Pie con membrana, en coordenadas del eje del pedal (la plataforma mira a -y). */
const FOOT_PATH =
  'M-9 -14.5C-14 -12 -16 -7 -13.5 -4.5L18 -4.5C24 -4.5 29.5 -5.2 31.5 -7.8C28.5 -8.6 25.5 -9 22.5 -8.6C24.5 -10.2 26 -11.6 25.5 -13.6C21.5 -13.8 18.5 -12.8 16.5 -11C14 -13.6 10.5 -15 6.5 -15C1 -15.5 -5.5 -15 -9 -14.5Z';
// Articulación del tobillo (grados) a lo largo de la pedalada: el tobillo es el pivote,
// así el extremo de la espinilla no se separa del pie.
const FOOT_FLEX = Array.from({ length: 25 }, (_, i) => f2(5 * Math.sin((i / 24) * 2 * Math.PI + 0.6)));

function pedalMarkup(far) {
  const metal = far ? P.metalFar : P.metal;
  return [
    `      <rect id="pedal-rect-${far ? 'far' : 'near'}" x="-13.5" y="-5" width="27" height="10" rx="2.5" fill="${metal}" stroke="${P.ink}" stroke-width="2.2"/>`,
    `      <line x1="-10" y1="-2" x2="10" y2="-2" stroke="${P.rim}" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>`,
  ].join('\n');
}

function footMarkup(far) {
  return [
    `      <g id="foot-${far ? 'far' : 'near'}" transform="rotate(${ANIM ? '0' : FOOT_FLEX[0]} ${ANKLE_OFF.x} ${ANKLE_OFF.y})">`,
    `        ${animTransform('rotate', FOOT_FLEX.map((a) => `${a} ${ANKLE_OFF.x} ${ANKLE_OFF.y}`).join(';'), T_CRANK, ' additive="sum"')}`,
    `        <path d="${FOOT_PATH}" fill="${far ? P.legFar : P.leg}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    `        <path d="M22.5 -8.6C24.5 -10.2 26 -11.6 25.5 -13.6" fill="none" stroke="${P.beakDark}" stroke-width="1.4" stroke-linecap="round" opacity="0.8"/>`,
    '      </g>',
  ].join('\n');
}

/** Grupo que orbita el pedalier con la biela y contra-rota: su contenido queda nivelado. */
function pedalFollower(far, inner) {
  const start = far ? 180 : 0;
  const p0 = pedalAt(0);
  return [
    `  <g transform="rotate(${start} ${BB.x} ${BB.y})">`,
    `    ${animFromTo('rotate', `${start} ${BB.x} ${BB.y}`, `${start + 360} ${BB.x} ${BB.y}`, T_CRANK)}`,
    `    <g transform="translate(${f1(p0.x)} ${f1(p0.y)})${ANIM ? '' : ` rotate(${-start})`}">`,
    `      ${animFromTo('rotate', `${-start} 0 0`, `${-start - 360} 0 0`, T_CRANK, ' additive="sum"')}`,
    inner,
    '    </g>',
    '  </g>',
  ].join('\n');
}

/** Biela (y plato en el lado de la transmisión, que es el cercano). */
function crankArm(far) {
  const start = far ? 180 : 0;
  const p0 = pedalAt(0);
  const metal = far ? P.metalFar : P.metal;
  const ring = far ? [] : [
    // Dientes: guion con el mismo paso que la cadena, girando con la biela.
    `    <circle cx="${BB.x}" cy="${BB.y}" r="25.2" fill="none" stroke="${P.ink}" stroke-width="3.6" stroke-dasharray="${f2(chainCycle / 2)} ${f2(chainCycle / 2)}" stroke-dashoffset="${f2(chainCycle / 4)}"/>`,
    `    <circle cx="${BB.x}" cy="${BB.y}" r="20.2" fill="${P.rim}" stroke="${P.ink}" stroke-width="2.4"/>`,
    `    <circle cx="${BB.x}" cy="${BB.y}" r="14.5" fill="none" stroke="${P.metal}" stroke-width="1.8" opacity="0.6"/>`,
    ...Array.from({ length: 5 }, (_, i) => {
      const c = polar(BB, 11, (i / 5) * 2 * Math.PI + 0.3);
      return `    <circle cx="${f1(c.x)}" cy="${f1(c.y)}" r="3.2" fill="${P.road}"/>`;
    }),
  ];
  return [
    `  <g id="crank-${far ? 'far' : 'near'}" transform="rotate(${start} ${BB.x} ${BB.y})">`,
    `    ${animFromTo('rotate', `${start} ${BB.x} ${BB.y}`, `${start + 360} ${BB.x} ${BB.y}`, T_CRANK)}`,
    ...ring,
    `    <line x1="${BB.x}" y1="${BB.y}" x2="${f1(p0.x)}" y2="${f1(p0.y)}" stroke="${P.ink}" stroke-width="10.5" stroke-linecap="round"/>`,
    `    <line x1="${BB.x}" y1="${BB.y}" x2="${f1(p0.x)}" y2="${f1(p0.y)}" stroke="${metal}" stroke-width="6" stroke-linecap="round"/>`,
    '  </g>',
  ].join('\n');
}

function wheel(c, id) {
  const spokes = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    return `      <line x1="${f1(c.x + 9 * Math.cos(a))}" y1="${f1(c.y + 9 * Math.sin(a))}" x2="${f1(c.x + 70 * Math.cos(a))}" y2="${f1(c.y + 70 * Math.sin(a))}"/>`;
  }).join('\n');
  const spin = animFromTo('rotate', `0 ${c.x} ${c.y}`, `360 ${c.x} ${c.y}`, T_WHEEL);
  return [
    `  <g id="${id}">`,
    `    <circle cx="${c.x}" cy="${c.y}" r="${R - 5.5}" fill="none" stroke="${P.ink}" stroke-width="11"/>`,
    `    <circle cx="${c.x}" cy="${c.y}" r="${R - 9.5}" fill="none" stroke="#4A4441" stroke-width="2" opacity="0.8"/>`,
    `    <circle cx="${c.x}" cy="${c.y}" r="${R - 40}" fill="${P.spoke}" opacity="0.1"/>`,
    `    <g id="spokes-${id === 'wheel-rear' ? 'rear' : 'front'}" stroke="${P.spoke}" stroke-width="1.5" stroke-linecap="round">`,
    `      ${spin}`,
    spokes,
    '    </g>',
    '    <g>',
    `      ${spin}`,
    `      <rect x="${f1(c.x + 34)}" y="${f1(c.y - 4.5)}" width="16" height="9" rx="2" fill="${P.beak}" stroke="${P.ink}" stroke-width="1.6"/>`,
    `      <rect x="${f1(c.x - 1.4)}" y="${f1(c.y - 71)}" width="2.8" height="9" rx="1.2" fill="${P.metal}"/>`,
    '    </g>',
    `    <circle cx="${c.x}" cy="${c.y}" r="${R - 13.5}" fill="none" stroke="${P.ink}" stroke-width="8.4"/>`,
    `    <circle cx="${c.x}" cy="${c.y}" r="${R - 13.5}" fill="none" stroke="${P.rim}" stroke-width="4.6"/>`,
    `    <circle cx="${c.x}" cy="${c.y}" r="9" fill="${P.ink}"/>`,
    `    <circle cx="${c.x}" cy="${c.y}" r="5.5" fill="${P.rim}"/>`,
    '  </g>',
  ].join('\n');
}

function frame() {
  const tri = `M${xy(BB)} L${xy(SEAT_TOP)} L${xy(HEAD_TOP)} L${xy(HEAD_BOT)}Z`;
  const stays = `M${xy(BB)} L${xy(REAR)} M${xy({ x: SEAT_TOP.x + 4, y: SEAT_TOP.y + 16 })} L${xy(REAR)}`;
  const fork = `M${xy(HEAD_BOT)} C540 362 556 414 ${xy(FRONT)}`;
  const post = `M${xy(SEAT_TOP)} L${xy(SADDLE_POST)}`;
  const bar = `M${xy(HEAD_TOP)} L${xy(STEM_TOP)} C521 254 514 250 ${xy(GRIP_A)}`;
  const tube = (d, wOutline, wColor, color) =>
    `<path d="${d}" fill="none" stroke="${P.ink}" stroke-width="${wOutline}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${wColor}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return [
    tube(fork, 10.5, 6.5, P.frame),
    tube(stays, 8.6, 4.6, P.frame),
    tube(tri, 10.5, 6.5, P.frame),
    `<line x1="${HEAD_TOP.x}" y1="${HEAD_TOP.y}" x2="${HEAD_BOT.x}" y2="${HEAD_BOT.y}" stroke="${P.ink}" stroke-width="13" stroke-linecap="round"/>`,
    `<line x1="${HEAD_TOP.x}" y1="${HEAD_TOP.y}" x2="${HEAD_BOT.x}" y2="${HEAD_BOT.y}" stroke="${P.frame}" stroke-width="9" stroke-linecap="round"/>`,
    tube(post, 8, 4.6, P.metal),
    tube(bar, 8.6, 5, P.metal),
    `<line x1="${GRIP_A.x}" y1="${GRIP_A.y}" x2="${GRIP_B.x}" y2="${GRIP_B.y}" stroke="${P.ink}" stroke-width="11.5" stroke-linecap="round"/>`,
    `<line x1="${GRIP_A.x}" y1="${GRIP_A.y}" x2="${GRIP_B.x}" y2="${GRIP_B.y}" stroke="${P.saddle}" stroke-width="7.5" stroke-linecap="round"/>`,
    // Piñón: gira con la rueda trasera.
    '  <g>',
    `    ${animFromTo('rotate', `0 ${REAR.x} ${REAR.y}`, `360 ${REAR.x} ${REAR.y}`, T_WHEEL)}`,
    `    <circle cx="${REAR.x}" cy="${REAR.y}" r="17.6" fill="none" stroke="${P.ink}" stroke-width="3.4" stroke-dasharray="${f2(chainCycle / 2)} ${f2(chainCycle / 2)}"/>`,
    '  </g>',
    `  <circle cx="${REAR.x}" cy="${REAR.y}" r="12.6" fill="${P.rim}" stroke="${P.ink}" stroke-width="2.2"/>`,
    // Cadena: recorrido cerrado; los eslabones avanzan en el sentido real de la transmisión.
    `  <path d="${chain.d}" fill="none" stroke="${P.ink}" stroke-width="4.6"/>`,
    `  <path id="chain" d="${chain.d}" fill="none" stroke="${P.rim}" stroke-width="2.4" stroke-dasharray="${f2(chainCycle * 0.62)} ${f2(chainCycle * 0.38)}"${ANIM ? `><animate attributeName="stroke-dashoffset" from="0" to="${f2(-chainCycle * 12)}" dur="${f2((chainCycle * 12) / V_CHAIN)}s" repeatCount="indefinite"/></path>` : '/>'}`,
    // Sillín
    `  <path d="M326 257C330 250 352 248 368 252C382 256 396 258 407 260C399 267 382 268.5 368 267.5C352 270 332 269 326 264Z" fill="${P.saddle}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    `  <path d="M334 256C346 253 360 253 372 256" fill="none" stroke="#8C6249" stroke-width="2" stroke-linecap="round"/>`,
    // Eje pedalier
    `  <circle cx="${BB.x}" cy="${BB.y}" r="6" fill="${P.ink}"/>`,
  ].join('\n');
}

// Curvas del pelícano --------------------------------------------------------
const bodyPath = 'M340 244C346 190 380 150 430 146C468 144 496 170 498 206C500 236 484 262 456 268C428 276 392 274 364 264C346 258 332 254 340 244Z';
const neckHeadPath = 'M456 186C462 150 480 124 506 110C514 96 540 92 552 104C562 116 558 138 544 146C530 156 512 154 500 166C486 178 480 200 478 226Z';
const beakPath = 'M546 110C610 108 672 126 702 146C711 151 711 163 700 165C650 158 600 150 546 142C540 136 540 118 546 110Z';
const wingPath = 'M420 158C460 156 490 190 502 226C506 236 508 244 506 248C500 253 492 253 487 247C481 253 473 254 468 247C462 253 454 253 449 246C443 252 435 251 431 244C414 240 396 228 390 212C386 190 400 164 420 158Z';
const tailPath = 'M350 234C326 228 302 236 291 249C286 255 290 261 299 261C318 263 336 262 352 260Z';

/** Bolsa: cuelga de la línea del pico; `s` es cuánto se estira (u). */
const POUCH_A = { x: 544, y: 140 };
const POUCH_B = { x: 700, y: 165 };
const pouchBottom = (s) => [
  POUCH_A,
  { x: 564 + s * 0.3, y: 192 + s },
  { x: 618 + s * 0.5, y: 216 + s },
  { x: 662 + s * 0.3, y: 194 + s * 0.8 },
  { x: 680, y: 184 },
  { x: 692, y: 172 },
  POUCH_B,
];
const pouchPath = (s) => {
  const [p0, c1, c2, p1, c3, c4, p2] = pouchBottom(s);
  return `M${p0.x} ${p0.y}C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p1.x)} ${f1(p1.y)}C${c3.x} ${c3.y} ${c4.x} ${c4.y} ${p2.x} ${p2.y}C650 158 600 150 546 142Z`;
};

/** Utilidades Bézier para la sombra plana del tercio inferior de la bolsa. */
const lerp = (a, b, t) => a + (b - a) * t;
const bezPoint = (p0, p1, p2, p3, t) => {
  const m = 1 - t;
  return { x: m * m * m * p0.x + 3 * m * m * t * p1.x + 3 * m * t * t * p2.x + t * t * t * p3.x, y: m * m * m * p0.y + 3 * m * m * t * p1.y + 3 * m * t * t * p2.y + t * t * t * p3.y };
};
/** Catmull-Rom → cúbicas: curva suave por una lista de puntos. */
const smoothThrough = (pts) => {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p2.x)} ${f1(p2.y)}`;
  }
  return d;
};
/** Sombra de la bolsa: mismo borde inferior y, de vuelta, una curva al 62 % de la altura. */
function pouchShadePath(s, depth = 0.62) {
  const [p0, c1, c2, p1, c3, c4, p2] = pouchBottom(s);
  // borde superior = línea del pico, de la punta (p2) a la base (546,142)
  const topA = { x: 650, y: 158 };
  const topB = { x: 600, y: 150 };
  const base = { x: 546, y: 142 };
  const inner = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    // punto del borde inferior (dos tramos: cúbica larga p0→p1 y corta p1→p2)
    const low = t <= 0.72 ? bezPoint(p0, c1, c2, p1, t / 0.72) : bezPoint(p1, c3, c4, p2, (t - 0.72) / 0.28);
    // mismo x sobre la línea del pico (x decrece de forma monótona hacia la base)
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (bezPoint(p2, topA, topB, base, mid).x > low.x) lo = mid;
      else hi = mid;
    }
    const high = bezPoint(p2, topA, topB, base, (lo + hi) / 2);
    inner.push({ x: lerp(high.x, low.x, depth), y: lerp(high.y, low.y, depth) });
  }
  const last = inner[inner.length - 1];
  return `M${p0.x} ${p0.y}C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p1.x)} ${f1(p1.y)}C${c3.x} ${c3.y} ${c4.x} ${c4.y} ${p2.x} ${p2.y}L${f1(last.x)} ${f1(last.y)}${smoothThrough(inner.slice().reverse())}Z`;
}

// Plumas primarias (puntas oscuras del ala) que envuelven el puño del manillar.
const primaries = [
  { d: 'M493 226C506 233 513 250 512 266C511 278 503 280 498 272C491 261 487 240 493 230Z', shaft: 'M496 234C501 244 504 256 504 266' },
  { d: 'M484 230C494 243 499 259 497 274C495 285 486 286 482 277C477 264 476 244 482 232Z', shaft: 'M486 238C490 248 492 260 491 272' },
  { d: 'M475 234C482 247 484 261 481 272C478 282 470 282 468 273C465 261 467 246 472 237Z', shaft: 'M475 242C477 250 478 260 476 268' },
];
const CREST_PIVOT = { x: 512, y: 112 };
// Ciclo de una oscilación que empieza y termina en el valor neutro (t = 0 = pose estática).
const OSC = ' keyTimes="0;0.25;0.75;1"';

function pelican() {
  const nod = animTransform('rotate', `0 ${NECK_PIVOT.x} ${NECK_PIVOT.y};1.3 ${NECK_PIVOT.x} ${NECK_PIVOT.y};-1.3 ${NECK_PIVOT.x} ${NECK_PIVOT.y};0 ${NECK_PIVOT.x} ${NECK_PIVOT.y}`, T_CRANK, OSC);
  const flutter = animTransform('rotate', `0 ${CREST_PIVOT.x} ${CREST_PIVOT.y};5 ${CREST_PIVOT.x} ${CREST_PIVOT.y};-4 ${CREST_PIVOT.x} ${CREST_PIVOT.y};0 ${CREST_PIVOT.x} ${CREST_PIVOT.y}`, 0.5, OSC);
  const sway = animTransform('translate', '0 0;0 -1.3;0 0;0 1.3;0 0', T_CRANK / 2, ' keyTimes="0;0.25;0.5;0.75;1"');
  return [
    // Cola corta (detrás del cuerpo)
    '  <g transform="rotate(0 346 248)">',
    `    ${animTransform('rotate', '0 346 248;3 346 248;-3 346 248;0 346 248', T_CRANK, OSC)}`,
    `    <path d="${tailPath}" fill="${P.bodyShade}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    `    <path d="M340 240C322 240 306 246 297 252M342 250C324 250 310 254 300 257" fill="none" stroke="${P.body}" stroke-width="2" stroke-linecap="round"/>`,
    '  </g>',
    // Torso + cuello + ala oscilan juntos (las patas no: la cadera queda fija en el sillín)
    `  <g${ANIM ? ' id="torso"' : ''}>`,
    `    ${sway}`,
    // Cuello + cabeza (detrás del cuerpo; la base queda oculta bajo el torso)
    `    <g transform="rotate(0 ${NECK_PIVOT.x} ${NECK_PIVOT.y})">`,
    `      ${nod}`,
    `      <path d="${neckHeadPath}" fill="${P.body}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    // Cresta: mechón redondeado hacia la nuca
    `      <g transform="rotate(0 ${CREST_PIVOT.x} ${CREST_PIVOT.y})">`,
    `        ${flutter}`,
    `        <path d="M516 104C506 96 494 92 484 95C492 99 502 105 512 112Z" fill="${P.body}" stroke="${P.ink}" stroke-width="2.4" stroke-linejoin="round"/>`,
    `        <path d="M514 110C503 105 491 104 482 108C491 111 501 114 512 117Z" fill="${P.bodyShade}" stroke="${P.ink}" stroke-width="2.4" stroke-linejoin="round"/>`,
    `        <path d="M511 116C501 115 490 118 483 124C492 124 501 123 510 122Z" fill="${P.body}" stroke="${P.ink}" stroke-width="2.4" stroke-linejoin="round"/>`,
    '      </g>',
    // Bolsa (cuelga del pico; ondula con la pedalada) con sombra plana en su tercio inferior
    `      <path d="${pouchPath(0)}" fill="${P.pouch}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"${ANIM ? `>${anim('d', `${pouchPath(0)};${pouchPath(6)};${pouchPath(0)}`, T_CRANK / 2)}</path>` : '/>'}`,
    `      <path d="${pouchShadePath(0)}" fill="${P.pouchShade}"${ANIM ? `>${anim('d', `${pouchShadePath(0)};${pouchShadePath(6)};${pouchShadePath(0)}`, T_CRANK / 2)}</path>` : '/>'}`,
    `      <path d="M556 150C566 160 578 168 592 172" fill="none" stroke="${P.beakDark}" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>`,
    // Pico superior con gancho terminal
    `      <path d="${beakPath}" fill="${P.beak}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    `      <path d="M552 118C610 116 660 130 690 146" fill="none" stroke="${P.beakDark}" stroke-width="2.4" stroke-linecap="round"/>`,
    `      <path d="M702 146C711 151 711 163 700 165C696 160 694 154 696 149Z" fill="${P.beakDark}"/>`,
    // Ojo: anillo desnudo amarillo, pupila, brillo y párpado
    `      <circle cx="538" cy="118" r="8.2" fill="${P.eyeRing}"/>`,
    `      <circle cx="538.5" cy="118.5" r="5.4" fill="${P.ink}"/>`,
    `      <circle cx="540.5" cy="116.5" r="1.8" fill="${P.body}"/>`,
    `      <ellipse cx="538" cy="118" rx="8.6" ry="0.01" fill="${P.body}">${anim('ry', '0.01;0.01;9.5;9.5;0.01;0.01', 3.7, ' keyTimes="0;0.955;0.972;0.988;0.996;1"')}</ellipse>`,
    '    </g>',
    // Torso
    `    <path d="${bodyPath}" fill="${P.body}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    `    <path d="M300 238C360 262 420 272 470 250L510 272L510 300L300 300Z" fill="${P.bodyShade}" clip-path="url(#cp-body)"/>`,
    `    <path d="M356 252C380 262 412 266 446 256" fill="none" stroke="${P.body}" stroke-width="2.4" stroke-linecap="round"/>`,
    // Ala cercana: del hombro al puño del manillar, con borde de plumas
    `    <path d="${wingPath}" fill="${P.wing}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>`,
    `    <path d="M412 206C436 210 458 222 470 238M404 226C420 228 436 232 448 238" fill="none" stroke="${P.bodyShade}" stroke-width="2.2" stroke-linecap="round"/>`,
    ...primaries.map(({ d, shaft }) => `    <path d="${d}" fill="${P.primary}" stroke="${P.ink}" stroke-width="2.4" stroke-linejoin="round"/><path d="${shaft}" fill="none" stroke="#6F6964" stroke-width="1.3" stroke-linecap="round"/>`),
    '  </g>',
  ].join('\n');
}

function scenery() {
  const gull = (x, y, s, dur) =>
    `  <g transform="translate(${x} ${y}) scale(${s})"><path d="M-12 0Q-6 -7 0 0Q6 -7 12 0" fill="none" stroke="${P.ink}" stroke-width="2" stroke-linecap="round"${ANIM ? `>${anim('d', 'M-12 0Q-6 -7 0 0Q6 -7 12 0;M-12 3Q-6 4 0 0Q6 4 12 3;M-12 0Q-6 -7 0 0Q6 -7 12 0', dur)}</path>` : '/>'}</g>`;
  const cloud = (x, y, s, shade = true) => {
    const lobes = [[0, 0, 34, 20], [30, -12, 40, 26], [70, -4, 36, 20], [100, 4, 28, 15]];
    const base = lobes.map(([dx, dy, rx, ry]) => `<ellipse cx="${f1(x + dx * s)}" cy="${f1(y + dy * s)}" rx="${f1(rx * s)}" ry="${f1(ry * s)}"/>`).join('');
    const top = shade ? lobes.map(([dx, dy, rx, ry]) => `<ellipse cx="${f1(x + dx * s)}" cy="${f1(y + (dy - 5) * s)}" rx="${f1(rx * s * 0.92)}" ry="${f1(ry * s * 0.8)}"/>`).join('') : '';
    return `<g fill="${P.cloudShade}">${base}</g>${top ? `<g fill="${P.cloud}">${top}</g>` : ''}`;
  };
  const L = [];
  // Cielo y sol
  L.push(`  <rect width="${W}" height="${HORIZON}" fill="url(#g-sky)"/>`);
  L.push(`  <circle cx="784" cy="300" r="120" fill="url(#g-sun)"/>`);
  L.push(`  <circle cx="784" cy="300" r="34" fill="${P.sun}"/>`);
  // Nubes lejanas y cercanas
  L.push(scroll('tile-clouds-far', cloud(60, 84, 0.55, false) + cloud(520, 56, 0.4, false) + cloud(980, 100, 0.6, false) + cloud(1320, 70, 0.45, false), 1600, 5));
  L.push(scroll('tile-clouds-near', cloud(120, 150, 1) + cloud(1060, 120, 0.85) + cloud(1500, 170, 0.7), 1920, 11));
  // Gaviotas
  L.push(`  <g opacity="0.75">${gull(150, 232, 0.8, 0.62)}${gull(196, 214, 0.6, 0.71)}${gull(700, 60, 0.7, 0.79)}</g>`);
  // Mar
  L.push(`  <rect y="${HORIZON}" width="${W}" height="${444 - HORIZON}" fill="url(#g-sea)"/>`);
  L.push(`  <line x1="0" y1="${HORIZON}" x2="${W}" y2="${HORIZON}" stroke="${P.seaNear}" stroke-width="1.4"/>`);
  // Cabo lejano con faro
  L.push(scroll('tile-headland', `<path d="M200 372C260 346 330 338 400 350C450 358 470 366 500 372Z" fill="#7FA7A8"/><rect x="352" y="326" width="7" height="22" fill="#EDE3D3"/><rect x="352" y="326" width="7" height="6" fill="${P.frame}"/>`, 2400, 3));
  // Velero
  L.push(scroll('tile-boat', `<g transform="translate(520 366)"><path d="M-16 0L16 0L10 6L-11 6Z" fill="${P.ink}"/><path d="M0 -34L0 -2" stroke="${P.ink}" stroke-width="1.6"/><path d="M1.5 -32L18 -3L1.5 -3Z" fill="${P.cloud}"/><path d="M-1.5 -26L-13 -3L-1.5 -3Z" fill="${P.cloudShade}"/></g>`, 1800, 16, { inner: animTransform('translate', '0 0;0 1.4;0 0', 2.6, ' additive="sum"') }));
  // Olas, destellos
  L.push(scroll('tile-waves-far', `<g stroke="${P.wave}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.7"><path d="M60 380h28"/><path d="M230 376h36"/><path d="M390 384h22"/></g>`, 480, 22));
  L.push(scroll('tile-waves', `<g stroke="${P.wave}" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M20 392h46"/><path d="M150 404h34"/><path d="M260 386h30"/><path d="M330 416h52"/><path d="M80 430h40"/><path d="M210 438h28"/><path d="M400 396h26"/></g>`, 480, 46));
  L.push(scroll('tile-glitter', `<g stroke="${P.sunGlow}" stroke-width="3" stroke-linecap="round"><path d="M770 382h20"/><path d="M792 392h14"/><path d="M766 404h24"/><path d="M796 418h12"/><path d="M772 432h30"/></g>`, 960, 30, { attrs: ` opacity="0.85"`, inner: anim('opacity', '0.85;0.85;0.3;0.85', 1.9, ' keyTimes="0;0.3;0.65;1"') }));
  // Pez que salta
  if (ANIM) {
    L.push(
      '  <g>',
      `    <g opacity="0">${anim('opacity', '0;0;1;1;0;0', 8, ' keyTimes="0;0.6;0.615;0.76;0.775;1"')}`,
      '      <animateMotion dur="8s" repeatCount="indefinite" rotate="auto" calcMode="linear" keyPoints="0;0;1;1" keyTimes="0;0.6;0.775;1" path="M640 424C670 362 740 362 770 424"/>',
      `      <path d="M-13 0C-6 -7 6 -7 13 0C6 7 -6 7 -13 0ZM-13 0L-22 -7L-20 0L-22 7Z" fill="#9FD3D8" stroke="${P.ink}" stroke-width="2" stroke-linejoin="round"/>`,
      `      <circle cx="7" cy="-1.5" r="1.4" fill="${P.ink}"/>`,
      '    </g>',
      `    <ellipse cx="640" cy="426" rx="4" ry="1.2" fill="none" stroke="${P.wave}" stroke-width="2" opacity="0">${anim('opacity', '0;0;0.9;0;0', 8, ' keyTimes="0;0.6;0.63;0.72;1"')}${anim('rx', '4;4;28;28', 8, ' keyTimes="0;0.6;0.72;1"')}${anim('ry', '1.2;1.2;7;7', 8, ' keyTimes="0;0.6;0.72;1"')}</ellipse>`,
      '  </g>',
    );
  }
  // Arena
  L.push(`  <rect y="444" width="${W}" height="${478 - 444}" fill="${P.sand}"/>`);
  L.push(scroll('tile-sand', `<g fill="${P.sandDark}"><ellipse cx="90" cy="458" rx="7" ry="2"/><ellipse cx="250" cy="468" rx="5" ry="1.6"/><ellipse cx="420" cy="456" rx="9" ry="2.2"/><ellipse cx="600" cy="470" rx="6" ry="1.8"/></g><path d="M660 462l6 -8l6 8l8 2l-8 3l-2 8l-4 -7l-8 -1Z" fill="${P.beak}" opacity="0.8"/>`, 720, 110));
  // Muro del paseo
  L.push(`  <rect y="478" width="${W}" height="${522 - 478}" fill="${P.wall}"/>`);
  L.push(scroll('tile-wall', `<rect x="-7" y="474" width="14" height="48" fill="${P.wallPilaster}"/><rect x="-11" y="470" width="22" height="7" rx="1.5" fill="${P.wallCap}"/>`, 240, V_GROUND * 0.62));
  L.push(`  <rect y="478" width="${W}" height="7" fill="${P.wallCap}"/>`);
  L.push(`  <rect y="484" width="${W}" height="1.6" fill="${P.wallPilaster}" opacity="0.6"/>`);
  return L.join('\n');
}

function road() {
  const L = [];
  L.push(`  <rect y="522" width="${W}" height="${H - 522}" fill="${P.road}"/>`);
  L.push(`  <rect y="522" width="${W}" height="10" fill="${P.roadFar}"/>`);
  // Línea central discontinua; velocidad = velocidad del suelo a esa profundidad.
  const vDash = V_GROUND * ((566 - HORIZON) / (GROUND - HORIZON));
  const dashCycle = 180;
  L.push(`  <line x1="-400" y1="566" x2="${W + 400}" y2="566" stroke="${P.roadLine}" stroke-width="5" stroke-dasharray="70 110"${ANIM ? `><animate attributeName="stroke-dashoffset" from="0" to="${dashCycle * 4}" dur="${f2((dashCycle * 4) / vDash)}s" repeatCount="indefinite"/></line>` : '/>'}`);
  L.push(scroll('tile-road', `<g fill="${P.roadFar}"><ellipse cx="60" cy="548" rx="9" ry="2"/><ellipse cx="200" cy="588" rx="12" ry="2.4"/><ellipse cx="330" cy="572" rx="7" ry="1.8"/><ellipse cx="410" cy="540" rx="6" ry="1.6"/></g><path d="M140 596l22 -10l14 2" fill="none" stroke="#7A706A" stroke-width="2" stroke-linecap="round"/>`, 480, V_GROUND * 1.32));
  // Sombras de contacto
  for (const c of [REAR, FRONT]) {
    L.push(`  <ellipse cx="${c.x}" cy="${GROUND + 1.5}" rx="62" ry="6.5" fill="${P.ink}" opacity="0.2"/>`);
  }
  return L.join('\n');
}

function speedLines() {
  if (!ANIM) return '';
  // Cada línea vive en una franja distinta del ciclo: todas arrancan invisibles en t = 0.
  const lines = [[250, 310, 166, 0], [236, 296, 206, 0.27], [262, 322, 246, 0.52], [222, 280, 330, 0.77]];
  const span = 0.23;
  return lines
    .map(([x1, x2, y, start]) => {
      const m = start + span / 2;
      const e = start + span;
      const kt = ` keyTimes="0;${f2(start)};${f2(m)};${f2(e)};1"`;
      return `  <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${P.ink}" stroke-width="3" stroke-linecap="round" opacity="0">${anim('opacity', '0;0;0.55;0;0', 1.1, kt)}${animTransform('translate', '16 0;16 0;-16 0;-48 0;-48 0', 1.1, kt)}</line>`;
    })
    .join('\n');
}

function build(anim) {
  ANIM = anim;
  out.length = 0;
  tiles.clear();
  const scene = scenery();
  const ground = road();
  const lines = speedLines();
  const cast = [
    crankArm(true),
    leg(0.5, true),
    pedalFollower(true, `${pedalMarkup(true)}\n${footMarkup(true)}`),
    wheel(REAR, 'wheel-rear'),
    wheel(FRONT, 'wheel-front'),
    frame(),
    crankArm(false),
    pedalFollower(false, pedalMarkup(false)),
    leg(0, false),
    pelican(),
    pedalFollower(false, footMarkup(false)),
  ].join('\n');

  push('<?xml version="1.0" encoding="UTF-8"?>');
  push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">`);
  push('  <title id="t">Pelícano en bicicleta</title>');
  push('  <desc id="d">Un pelícano blanco pedalea por un paseo marítimo al atardecer: las ruedas giran, la cadena avanza y sus pies con membrana siguen los pedales.</desc>');
  push('  <defs>');
  push(`    <linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.skyTop}"/><stop offset="0.55" stop-color="${P.skyMid}"/><stop offset="1" stop-color="${P.skyLow}"/></linearGradient>`);
  push(`    <linearGradient id="g-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.seaFar}"/><stop offset="1" stop-color="${P.seaNear}"/></linearGradient>`);
  push(`    <radialGradient id="g-sun"><stop offset="0" stop-color="${P.sunGlow}" stop-opacity="0.9"/><stop offset="0.5" stop-color="${P.sunGlow}" stop-opacity="0.35"/><stop offset="1" stop-color="${P.sunGlow}" stop-opacity="0"/></radialGradient>`);
  push(`    <clipPath id="cp-body"><path d="${bodyPath}"/></clipPath>`);
  for (const [id, markup] of tiles) push(`    <g id="${id}">${markup}</g>`);
  push('  </defs>');
  push(scene);
  push(ground);
  push(lines);
  push('  <g id="bicycle-and-pelican">');
  cast.split('\n').forEach((l) => push(l ? `  ${l}` : l));
  push('  </g>');
  if (anim) {
    // Accesibilidad: con «reducir movimiento», detener el SMIL cuando el SVG es el documento principal.
    push(
      '  <script type="text/javascript"><![CDATA[',
      // Chromium ignora pauseAnimations() hasta que termina el evento load: se difiere un tick.
      '(function(){try{var m=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)");if(!m||!m.matches){return;}var p=function(){document.documentElement.pauseAnimations();};p();addEventListener("load",function(){setTimeout(p,0);});}catch(e){}})();',
      '  ]]></script>',
    );
  }
  push('</svg>');
  return out.join('\n') + '\n';
}

const animated = build(true);
const staticSvg = build(false);
writeFileSync(join(HERE, 'pelican-bicycle.svg'), animated);
writeFileSync(join(HERE, 'pelican-bicycle-static.svg'), staticSvg);
console.log(`pelican-bicycle.svg        ${(Buffer.byteLength(animated) / 1024).toFixed(1)} KB`);
console.log(`pelican-bicycle-static.svg ${(Buffer.byteLength(staticSvg) / 1024).toFixed(1)} KB`);
console.log(`cadena: longitud ${chain.len.toFixed(1)}, ciclo ${chainCycle.toFixed(2)} (paso nominal ${PITCH}); v suelo ${V_GROUND.toFixed(1)} u/s; rueda ${T_WHEEL.toFixed(3)} s`);
