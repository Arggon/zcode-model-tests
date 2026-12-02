#!/usr/bin/env node
/**
 * Generador del SVG «Pelícano en bicicleta».
 *
 * Emite dos archivos:
 *   - pelican-bicycle.svg        (animado, 100 % SMIL nativo, loop perfecto de 2 s)
 *   - pelican-bicycle-static.svg (mismo dibujo, sin animación)
 *
 * La geometría de las piernas se resuelve por cinemática inversa de dos segmentos
 * precomputada (24 muestras por revolución del pedalier) y se emite como
 * keyframes del atributo `d`. Todo lo demás (ruedas, bielas, carretera, colinas,
 * nubes, cadena, polvo) se anima con <animateTransform>/<animate> de SMIL.
 */
import { writeFileSync } from 'node:fs';

/* ───────────────────────── Geometría ───────────────────────── */

// Ruedas y transmisión
const REAR = [255, 430];          // buje trasero
const FRONT = [645, 430];         // buje delantero
const WHEEL_R = 88;               // radio del neumático (centro del trazo)
const BB = [438, 434];            // pedalier (bottom bracket)
const CRANK = 32;                 // longitud de biela
const SPROCKET_R = 8;             // piñón trasero
const CHAINRING_R = 15;           // plato

// Cuadro
const SEAT_TOP = [402, 300];      // nudo del tubo de asiento
const HEAD_TOP = [598, 306];      // tubo de dirección (arriba)
const HEAD_BOT = [604, 332];      // tubo de dirección (abajo)

// Pelícano
const HIP = [418, 278];           // cadera (pierna cercana)
const HIP_FAR = [408, 274];       // cadera (pierna lejana)
const THIGH = 96;                 // muslo
const SHIN = 96;                  // canilla
const ANKLE_UP = 9;               // el tobillo flota 9 px sobre el eje del pedal

/* ─────────────────────── Cinemática inversa ─────────────────────── */

/** Rodilla de una pierna de dos segmentos con flexión hacia delante (+x). */
function knee(hip, target, l1, l2) {
  const dx = target[0] - hip[0];
  const dy = target[1] - hip[1];
  let d = Math.hypot(dx, dy);
  d = Math.max(1, Math.min(d, l1 + l2 - 0.5));
  const a = (d * d + l1 * l1 - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const ux = dx / d, uy = dy / d;
  // perpendicular elegida para que la rodilla apunte hacia delante
  let px = uy, py = -ux;
  if (px < 0) { px = -px; py = -py; }
  return [hip[0] + ux * a + px * h, hip[1] + uy * a + py * h];
}

const f = (n) => (Math.round(n * 10) / 10).toString();
const P = (p) => `${f(p[0])} ${f(p[1])}`;

/** Keyframes `d` de una pierna para una fase inicial (radianes). */
function legKeyframes(hip, phase, samples = 24) {
  const thighVals = [], shinVals = [];
  for (let i = 0; i <= samples; i++) {
    const th = phase + (i / samples) * Math.PI * 2;   // rotación horaria (y abajo)
    const pedal = [BB[0] + CRANK * Math.cos(th), BB[1] + CRANK * Math.sin(th)];
    const ankle = [pedal[0], pedal[1] - ANKLE_UP];
    const k = knee(hip, ankle, THIGH, SHIN);
    thighVals.push(`M${P(hip)} L${P(k)}`);
    shinVals.push(`M${P(k)} L${P(ankle)}`);
  }
  return { thigh: thighVals.join(';'), shin: shinVals.join(';') };
}

const PHASE0 = -0.35;                    // arranque descentrado (evita colinealidad con la vaina)
const nearLeg = legKeyframes(HIP, PHASE0);
const farLeg  = legKeyframes(HIP_FAR, PHASE0 + Math.PI);

/* ───────────────────── Piezas reutilizables ───────────────────── */

const CRANK_S = '2s';              // ciclo maestro: 1 vuelta de rueda y biela
const TIRE_TILE = (2 * Math.PI * WHEEL_R / 4).toFixed(2); // 138.23 px de asfalto por 1/4 de vuelta

/** Una rueda completa (grupo interior rotante: radios + válvula). */
function wheel(center) {
  const [x, y] = center;
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return `<line x1="${f(x + Math.cos(a) * 10)}" y1="${f(y + Math.sin(a) * 10)}" x2="${f(x + Math.cos(a) * 71)}" y2="${f(y + Math.sin(a) * 71)}"/>`;
  }).join('');
  return `
    <g class="wheel">
      <circle cx="${x}" cy="${y}" r="${WHEEL_R}" fill="none" stroke="#33404F" stroke-width="13"/>
      <circle cx="${x}" cy="${y}" r="76" fill="none" stroke="#E9EEF3" stroke-width="5"/>
      <circle cx="${x}" cy="${y}" r="71" fill="none" stroke="#C9D3DC" stroke-width="2"/>
      <g stroke="#B7C3CE" stroke-width="2.5">${spokes}
        <rect x="${x + 56}" y="${y - 3}" width="10" height="6" rx="2" fill="#6B7A8C" stroke="none"/>
        <animateTransform attributeName="transform" type="rotate" from="0 ${x} ${y}" to="360 ${x} ${y}" dur="${CRANK_S}" repeatCount="indefinite"/>
      </g>
      <circle cx="${x}" cy="${y}" r="10" fill="#6B7A8C"/>
      <circle cx="${x}" cy="${y}" r="4" fill="#4A5568"/>
    </g>`;
}

/** Biela (rotante) + pedal contrarrotante con pie palmeado encima. */
function crankPedal(phaseRad, footColor) {
  const th = (phaseRad * 180) / Math.PI;
  const [bx, by] = BB;
  const px = bx + CRANK * Math.cos(phaseRad);
  const py = by + CRANK * Math.sin(phaseRad);
  return `
    <g>
      <line x1="${bx}" y1="${by}" x2="${f(px)}" y2="${f(py)}" stroke="#A93A49" stroke-width="7" stroke-linecap="round">
        <animateTransform attributeName="transform" type="rotate" from="0 ${bx} ${by}" to="360 ${bx} ${by}" dur="${CRANK_S}" repeatCount="indefinite"/>
      </line>
      <g transform="rotate(${th} ${bx} ${by})">
        <animateTransform attributeName="transform" type="rotate" from="${th} ${bx} ${by}" to="${th - 360} ${bx} ${by}" dur="${CRANK_S}" repeatCount="indefinite"/>
        <rect x="${bx - 14}" y="${by + CRANK - 5}" width="28" height="10" rx="3" fill="#3A4656"/>
        <path d="M${bx - 14} ${by + CRANK - 5} L${bx + 17} ${by + CRANK - 5} L${bx + 22} ${by + CRANK - 14}
                 C${bx + 16} ${by + CRANK - 10} ${bx + 8} ${by + CRANK - 14} ${bx + 2} ${by + CRANK - 11}
                 C${bx - 4} ${by + CRANK - 14} ${bx - 10} ${by + CRANK - 10} ${bx - 14} ${by + CRANK - 13} Z"
              fill="${footColor}"/>
      </g>
    </g>`;
}

/** N copias lado a lado de un tile dibujado en [0, w]. */
function tiled(width, copies, body) {
  let out = '';
  for (let i = 0; i < copies; i++) out += `<g transform="translate(${f(i * width)} 0)">${body}</g>`;
  return out;
}

/* ───────────────────────── Escena ───────────────────────── */

const HILL_FAR = `
    <path d="M0 505 L0 470 Q60 442 130 468 Q170 481 214 470 Q262 458 320 476 Q380 492 430 478 Q458 470 480 470 L480 505 Z" fill="#C7E3AF"/>`;
const HILL_MID = `
    <path d="M0 505 L0 486 Q48 460 108 478 Q156 491 208 480 Q260 468 316 486 Q372 502 420 492 Q456 486 480 486 L480 505 Z" fill="#A9D488"/>
    <ellipse cx="70" cy="494" rx="34" ry="12" fill="#98CB74"/>
    <ellipse cx="330" cy="498" rx="44" ry="10" fill="#98CB74"/>`;

const ROAD_TILE = `
    <rect x="0" y="519" width="54" height="5" rx="2.5" fill="#F4F7FA"/>
    <path d="M96 560 q4 -10 8 0 q4 -9 8 0 q4 -10 8 0 l0 4 l-24 0 Z" fill="#7CB757"/>
    <path d="M52 578 q4 -11 8 0 q4 -9 8 0 q4 -11 8 0 l0 5 l-24 0 Z" fill="#79B354"/>`;

const GRASS_TUFTS = `
    <path d="M60 594 q3 -16 7 0 q3 -14 7 0 q3 -15 7 0 l0 6 l-14 0 Z" fill="#7CB757"/>
    <path d="M870 600 q3 -18 7 0 q3 -14 7 0 q3 -16 7 0 Z" fill="#7CB757"/>
    <path d="M430 596 q3 -12 6 0 q3 -10 6 0 q3 -12 6 0 Z" fill="#7CB757"/>`;

function bird(delay) {
  return `
    <g>
      <path d="M-9 0 Q-4.5 -6 0 0 Q4.5 -6 9 0" fill="none" stroke="#5E7A93" stroke-width="2.4" stroke-linecap="round">
        <animateTransform attributeName="transform" type="scale" values="1 1;1 0.5;1 1" dur="0.6s" begin="${delay}s" repeatCount="indefinite"/>
      </path>
      <animateTransform attributeName="transform" type="translate" values="1010 108;-160 108" dur="36s" begin="${delay}s" repeatCount="indefinite"/>
    </g>`;
}

function dust(anim) {
  if (!anim) return '';
  let out = '<g class="dust">';
  [0, -0.4, -0.8].forEach((b, i) => {
    out += `
      <g>
        <circle cx="${252 + i * 10}" cy="${512 + i * 2}" r="${5.5 + i * 1.5}" fill="#D8D2C4">
          <animate attributeName="opacity" values="0;0.5;0" keyTimes="0;0.2;1" dur="1.2s" begin="${b}s" repeatCount="indefinite"/>
        </circle>
        <animateTransform attributeName="transform" type="translate" values="0 0;-80 -18" dur="1.2s" begin="${b}s" repeatCount="indefinite"/>
      </g>`;
  });
  return out + '\n    </g>';
}

/* ───────────────────────── SVG completo ───────────────────────── */

function buildSvg(anim) {
  const A = (inner) => (anim ? inner : '');

  const bodyBob = A(`<animateTransform attributeName="transform" type="translate" values="0 0;0 3;0 0" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.42 0 0.58 1;0.42 0 0.58 1" dur="1s" repeatCount="indefinite"/>`);
  const headSway = A(`<animateTransform attributeName="transform" type="rotate" values="0 434 214;1.8 434 214;0 434 214;-1.4 434 214;0 434 214" keyTimes="0;0.25;0.5;0.75;1" calcMode="spline" keySplines="0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1" dur="2s" repeatCount="indefinite"/>`);
  const wingBreath = A(`<animateTransform attributeName="transform" type="rotate" values="0 430 226;1.2 430 226;0 430 226" dur="2s" repeatCount="indefinite"/>`);

  const legAnims = (kf) => A(`<animate attributeName="d" values="${kf.thigh}" dur="${CRANK_S}" repeatCount="indefinite"/>`);
  const shinAnims = (kf) => A(`<animate attributeName="d" values="${kf.shin}" dur="${CRANK_S}" repeatCount="indefinite"/>`);
  const first = (s) => s.split(';')[0];   // estado estático = primer keyframe

  const speedLines = A(`
    <g stroke="#FFFFFF" stroke-width="4" stroke-linecap="round">
      <g>
        <line x1="150" y1="238" x2="212" y2="238"/>
        <animateTransform attributeName="transform" type="translate" values="20 0;-95 0" dur="1s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.55;0" dur="1s" repeatCount="indefinite"/>
      </g>
      <g>
        <line x1="128" y1="300" x2="206" y2="300"/>
        <animateTransform attributeName="transform" type="translate" values="20 0;-95 0" dur="1s" begin="-0.5s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.55;0" dur="1s" begin="-0.5s" repeatCount="indefinite"/>
      </g>
    </g>`);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600" role="img" aria-labelledby="pt pd">
  <title id="pt">Pelícano en bicicleta</title>
  <desc id="pd">Un pelícano blanco pedalea una bicicleta de cuadro rojo por una carretera de campaña: las ruedas giran, las bielas rotan y sus patas siguen los pedales con cinemática inversa precomputada.</desc>
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#BFE3F7"/>
      <stop offset="0.72" stop-color="#DFF0EA"/>
      <stop offset="1" stop-color="#EFF6E8"/>
    </linearGradient>
    <linearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#75839B"/>
      <stop offset="1" stop-color="#5F6D82"/>
    </linearGradient>
  </defs>

  <!-- Cielo y sol -->
  <rect width="960" height="600" fill="url(#sky)"/>
  <circle cx="112" cy="96" r="58" fill="#FFE9A8">${A(`<animate attributeName="opacity" values="0.55;0.85;0.55" dur="4s" repeatCount="indefinite"/>`)}</circle>
  <circle cx="112" cy="96" r="36" fill="#FFD87C"/>

  <!-- Nubes -->
  <g fill="#FFFFFF" opacity="0.92">
    <g>
      <ellipse cx="0" cy="0" rx="46" ry="18"/><ellipse cx="34" cy="-10" rx="34" ry="16"/><ellipse cx="66" cy="0" rx="40" ry="15"/>
      ${A(`<animateTransform attributeName="transform" type="translate" values="990 118;-170 118" dur="60s" repeatCount="indefinite"/>`)}
    </g>
    <g>
      <ellipse cx="0" cy="0" rx="36" ry="14"/><ellipse cx="28" cy="-8" rx="26" ry="13"/><ellipse cx="54" cy="0" rx="30" ry="12"/>
      ${A(`<animateTransform attributeName="transform" type="translate" values="1120 74;-150 74" dur="72s" repeatCount="indefinite"/>`)}
    </g>
    <g opacity="0.8">
      <ellipse cx="0" cy="0" rx="28" ry="11"/><ellipse cx="22" cy="-6" rx="20" ry="10"/>
      ${A(`<animateTransform attributeName="transform" type="translate" values="620 168;-120 168" dur="90s" repeatCount="indefinite"/>`)}
    </g>
  </g>
  ${A(anim ? bird('-4s') + bird('-18s') : '')}

  <!-- Colinas en parallax (dos capas con desfile continuo) -->
  <g>${tiled(480, 3, HILL_FAR)}${A(`<animateTransform attributeName="transform" type="translate" from="0 0" to="-480 0" dur="15s" repeatCount="indefinite"/>`)}</g>
  <g>${tiled(480, 3, HILL_MID)}${A(`<animateTransform attributeName="transform" type="translate" from="0 0" to="-480 0" dur="9s" repeatCount="indefinite"/>`)}</g>

  <!-- Suelo y carretera -->
  <rect x="0" y="505" width="960" height="95" fill="#8FC765"/>
  <rect x="0" y="592" width="960" height="8" fill="#7CB757"/>
  <rect x="0" y="508" width="960" height="32" fill="url(#asphalt)"/>
  <line x1="0" y1="509" x2="960" y2="509" stroke="#55636F" stroke-width="2"/>
  <line x1="0" y1="539" x2="960" y2="539" stroke="#55636F" stroke-width="2"/>
  <g>${tiled(Number(TIRE_TILE), 10, ROAD_TILE)}${A(`<animateTransform attributeName="transform" type="translate" from="0 0" to="-${TIRE_TILE} 0" dur="0.5s" repeatCount="indefinite"/>`)}</g>
  ${GRASS_TUFTS}

  <!-- Sombra proyectada -->
  <ellipse cx="479" cy="525" rx="215" ry="9" fill="#1B2A4A" opacity="0.14"/>

  <g transform="translate(34 -6)">
    ${speedLines}

    <!-- Pierna lejana (detrás de todo el conjunto) -->
    <g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="${first(farLeg.thigh)}" stroke="#C97B2E" stroke-width="13">${legAnims(farLeg)}</path>
      <path d="${first(farLeg.shin)}" stroke="#B36D26" stroke-width="10">${shinAnims(farLeg)}</path>
    </g>

    <!-- Biela y pedal lejanos -->
    ${crankPedal(PHASE0 + Math.PI, '#C97B2E')}

    <!-- Ruedas -->
    ${wheel(REAR)}
    ${wheel(FRONT)}

    <!-- Transmisión: piñón, cadena y plato -->
    <circle cx="${REAR[0]}" cy="${REAR[1]}" r="${SPROCKET_R}" fill="none" stroke="#8B98A5" stroke-width="2.5"/>
    <g stroke="#55606E" stroke-width="3.5" fill="none" stroke-dasharray="7 4">
      <path d="M${REAR[0] + 4} ${REAR[1] - SPROCKET_R} L${BB[0] - 4} ${BB[1] - CHAINRING_R}">
        ${A(`<animate attributeName="stroke-dashoffset" from="0" to="-11" dur="0.4s" repeatCount="indefinite"/>`)}
      </path>
      <path d="M${REAR[0] + 4} ${REAR[1] + SPROCKET_R} L${BB[0] - 4} ${BB[1] + CHAINRING_R}">
        ${A(`<animate attributeName="stroke-dashoffset" from="0" to="11" dur="0.4s" repeatCount="indefinite"/>`)}
      </path>
    </g>
    <circle cx="${BB[0]}" cy="${BB[1]}" r="${CHAINRING_R}" fill="#C9D3DC" stroke="#8B98A5" stroke-width="2.5"/>
    <circle cx="${BB[0]}" cy="${BB[1]}" r="5" fill="#8B98A5"/>

    <!-- Cuadro -->
    <g stroke-linecap="round" fill="none">
      <line x1="${REAR[0]}" y1="${REAR[1]}" x2="${BB[0]}" y2="${BB[1]}" stroke="#A93A49" stroke-width="6"/>
      <line x1="${REAR[0]}" y1="${REAR[1]}" x2="${SEAT_TOP[0]}" y2="${SEAT_TOP[1]}" stroke="#A93A49" stroke-width="6"/>
      <line x1="${SEAT_TOP[0]}" y1="${SEAT_TOP[1]}" x2="${HEAD_TOP[0]}" y2="${HEAD_TOP[1]}" stroke="#D9485B" stroke-width="7.5"/>
      <line x1="${BB[0]}" y1="${BB[1]}" x2="${HEAD_BOT[0]}" y2="${HEAD_BOT[1]}" stroke="#D9485B" stroke-width="7.5"/>
      <line x1="${BB[0]}" y1="${BB[1]}" x2="${SEAT_TOP[0]}" y2="${SEAT_TOP[1]}" stroke="#D9485B" stroke-width="7.5"/>
      <line x1="${HEAD_BOT[0]}" y1="${HEAD_BOT[1]}" x2="${FRONT[0]}" y2="${FRONT[1]}" stroke="#A93A49" stroke-width="6"/>
      <line x1="${HEAD_TOP[0]}" y1="${HEAD_TOP[1]}" x2="592" y2="290" stroke="#A93A49" stroke-width="6"/>
      <path d="M592 290 C596 283 605 281 613 285" stroke="#D9485B" stroke-width="6.5"/>
    </g>
    <!-- Tija y sillín (asoma por detrás de la panza) -->
    <line x1="402" y1="300" x2="396" y2="286" stroke="#8B98A5" stroke-width="5"/>
    <path d="M348 282 C360 274 396 273 420 279 C423 285 416 289 402 289 C384 289 360 288 348 282 Z" fill="#3A4656"/>
    <!-- Puño del manillar -->
    <rect x="606" y="281" width="16" height="9" rx="4.5" fill="#3A4656"/>

    <!-- Biela y pedal cercanos -->
    ${crankPedal(PHASE0, '#F09A3E')}

    <!-- Pierna cercana -->
    <g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="${first(nearLeg.thigh)}" stroke="#F09A3E" stroke-width="15">${legAnims(nearLeg)}</path>
      <path d="${first(nearLeg.shin)}" stroke="#D98A26" stroke-width="11">${shinAnims(nearLeg)}</path>
    </g>

    <!-- Pelícano (cuerpo con balanceo sutil) -->
    <g class="pelican">
      ${bodyBob}
      <!-- cola -->
      <path d="M334 214 C316 204 300 198 286 200 C298 211 310 223 332 232 Z" fill="#E4E9EE"/>
      <!-- cuerpo -->
      <ellipse cx="392" cy="236" rx="72" ry="50" transform="rotate(-8 392 236)" fill="#FDFDF7"/>
      <path d="M330 258 Q380 292 446 276 Q420 290 386 288 Q352 284 330 258 Z" fill="#E4E9EE"/>
      <!-- ala plegada -->
      <g>${wingBreath}
        <path d="M430 216 C400 226 372 242 356 266 C380 273 414 262 438 241 C438 230 436 220 430 216 Z" fill="#E6EDF3"/>
        <path d="M366 262 Q392 252 414 236 M376 268 Q400 258 424 242" fill="none" stroke="#D3DDE6" stroke-width="2.5" stroke-linecap="round"/>
      </g>
      <!-- ala-brazo hasta el puño -->
      <path d="M446 220 C494 232 544 254 596 274 L600 289 C550 273 498 254 450 242 C442 236 442 226 446 220 Z" fill="#EAF0F5"/>
      <path d="M450 242 C498 254 550 273 600 289 L598 292 C550 278 500 260 452 248 Z" fill="#D5DFE8"/>
      <path d="M590 278 L604 288 M581 272 L598 284" stroke="#D5DFE8" stroke-width="2.5" stroke-linecap="round"/>
      <!-- cuello y cabeza (grupo con vaivén) -->
      <g>${headSway}
        <path d="M424 228 C450 208 474 196 490 176 L506 188 C492 210 474 226 452 242 Z" fill="#FDFDF7"/>
        <circle cx="502" cy="168" r="17" fill="#FDFDF7"/>
        <path d="M490 153 L476 140 L496 148 Z" fill="#E4E9EE"/>
        <!-- bolsa gular sólida con lóbulo colgante -->
        <path d="M504 178 C510 208 530 228 558 227 C596 224 628 212 644 196 L510 172 C506 174 504 176 504 178 Z" fill="#F28C33"/>
        <path d="M516 196 C528 214 548 224 572 222 C600 219 626 208 642 196" fill="none" stroke="#E27B26" stroke-width="2" opacity="0.55"/>
        <!-- mandíbula superior clara, sobresale con gancho en la punta -->
        <path d="M509 161 C558 169 614 181 650 190 L656 191 L658 199 L650 194 L644 193 C604 185 554 175 509 170 Z" fill="#F8B84E"/>
        <path d="M509 170 C554 175 604 185 644 193" fill="none" stroke="#D98A26" stroke-width="2"/>
        <!-- ojo -->
        <circle cx="509" cy="163" r="3.4" fill="#2B2B33"/>
        <circle cx="510.3" cy="161.6" r="1.1" fill="#FFFFFF"/>
        <path d="M503 157 Q509 154 515 156" fill="none" stroke="#C9D3DC" stroke-width="1.8" stroke-linecap="round"/>
      </g>
    </g>

    ${dust(anim)}
  </g>
</svg>
`;
}

const outDir = new URL('.', import.meta.url).pathname;
writeFileSync(outDir + 'pelican-bicycle.svg', buildSvg(true));
writeFileSync(outDir + 'pelican-bicycle-static.svg', buildSvg(false));
console.log('OK: pelican-bicycle.svg + pelican-bicycle-static.svg');
