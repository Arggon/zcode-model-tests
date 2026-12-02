#!/usr/bin/env node
/**
 * Verificación de pelican-bicycle.svg en Chromium real, vía Chrome DevTools
 * Protocol (sin dependencias: usa el WebSocket nativo de Node).
 *
 *  1. Abre el SVG tal cual (file://) y recoge errores de consola, excepciones,
 *     peticiones de red y fallos de parseo.
 *  2. Congela el SMIL con pauseAnimations()/setCurrentTime(t) y captura
 *     fotogramas en varios instantes (screenshots/frame_*.png).
 *  3. Con la animación libre, captura dos fotogramas separados en el tiempo y
 *     mide cuántos píxeles cambian (decode PNG propio) → prueba de que anima.
 *  4. Comprueba la mecánica con getCTM(): el extremo de cada espinilla contra el
 *     tobillo de su pie, los pedales nivelados, bielas opuestas y ruedas girando.
 *  5. Repite la prueba de movimiento con el SVG dentro de un <img>.
 *
 * Uso: node scripts/verify.mjs
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DSF, H, W, decodePng, diffImages, launch, openPage } from './cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const SVG = join(ROOT, 'pelican-bicycle.svg');
const SHOTS = join(ROOT, 'screenshots');
const PREVIEW = join(ROOT, 'preview');
const CRANK = 46; // longitud de biela (unidades del SVG)
const L2 = 126; // espinilla
const ANKLE = { x: -4, y: -11 }; // tobillo respecto al eje del pedal
const BB = { x: 416, y: 462 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(SHOTS, { recursive: true });
mkdirSync(PREVIEW, { recursive: true });


// ─── 1–3. SVG abierto directamente ───────────────────────────────────────────
const browser = await launch();
const report = { file: SVG, chromium: null, problems: [], checks: {}, frames: [] };
let failed = false;
try {
  const ua = await browser.send('Browser.getVersion');
  report.chromium = `${ua.product} (${ua.jsVersion})`;
  const page = await openPage(browser, `file://${SVG}`);
  await page.settle();

  const facts = await page.evaluate(`(() => {
    const svg = document.documentElement;
    const q = (s) => document.querySelectorAll(s).length;
    const hrefs = [...document.querySelectorAll('[href], [src]')].map(e => e.getAttribute('href') || e.getAttribute('src'))
      .concat([...document.getElementsByTagNameNS('http://www.w3.org/1999/xlink', 'href')].map(e => e.textContent));
    const external = hrefs.filter(h => h && !h.startsWith('#'));
    const style = [...document.querySelectorAll('style')].map(s => s.textContent).join('');
    return {
      isSvgDocument: svg.namespaceURI === 'http://www.w3.org/2000/svg' && svg.tagName.toLowerCase() === 'svg',
      parserErrors: q('parsererror'),
      viewBox: svg.getAttribute('viewBox'),
      animate: q('animate'), animateTransform: q('animateTransform'), animateMotion: q('animateMotion'),
      scripts: q('script'), images: q('image, foreignObject'), externalRefs: external,
      cssExternal: /@import|url\\(\\s*['"]?https?:/.test(style),
      elements: q('*'),
      timeline: typeof svg.setCurrentTime === 'function' && typeof svg.pauseAnimations === 'function',
      runningAtLoad: svg.animationsPaused() === false,
    };
  })()`);
  report.checks.document = facts;
  const c1 = facts.isSvgDocument && facts.parserErrors === 0;
  const c2 = facts.externalRefs.length === 0 && !facts.cssExternal && facts.images === 0;
  const c3 = facts.animate + facts.animateTransform + facts.animateMotion > 0 && facts.timeline && facts.runningAtLoad;
  console.log(`${c1 ? 'OK ' : 'MAL'} documento SVG válido, sin parsererror (${facts.elements} elementos)`);
  console.log(`${c2 ? 'OK ' : 'MAL'} sin recursos externos: ${facts.externalRefs.length} referencias, ${facts.images} <image>/<foreignObject>`);
  console.log(`${c3 ? 'OK ' : 'MAL'} SMIL activo al cargar: ${facts.animate} <animate>, ${facts.animateTransform} <animateTransform>, ${facts.animateMotion} <animateMotion>${facts.scripts ? `, ${facts.scripts} <script> en línea` : ''}`);
  failed ||= !c1 || !c2 || !c3;

  // 2. Fotogramas con el reloj SMIL congelado en instantes exactos.
  await page.evaluate('document.documentElement.pauseAnimations()');
  for (const t of [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75]) {
    await page.evaluate(`document.documentElement.setCurrentTime(${t})`);
    await page.settle();
    const name = `frame_t${t.toFixed(2)}s.png`;
    writeFileSync(join(SHOTS, name), await page.shot());
    report.frames.push(name);
  }
  console.log(`OK  ${report.frames.length} fotogramas congelados en screenshots/ (t = 0 … 1.75 s)`);

  // 3. Movimiento real con el reloj libre: dos capturas separadas 600 ms.
  await page.evaluate('document.documentElement.setCurrentTime(0); document.documentElement.unpauseAnimations()');
  await page.settle();
  const liveA = await page.shot();
  const tA = await page.evaluate('document.documentElement.getCurrentTime()');
  await sleep(600);
  const liveB = await page.shot();
  const tB = await page.evaluate('document.documentElement.getCurrentTime()');
  writeFileSync(join(SHOTS, 'live_a.png'), liveA);
  writeFileSync(join(SHOTS, 'live_b.png'), liveB);
  const live = diffImages(decodePng(liveA), decodePng(liveB));
  writeFileSync(join(SHOTS, 'live_diff.png'), live.image);
  report.checks.live = { tA, tB, changedPx: live.changed, totalPx: live.total, fraction: live.fraction, bbox: live.bbox };
  const c4 = tB > tA && live.changed > 1000;
  console.log(`${c4 ? 'OK ' : 'MAL'} anima con reloj libre: t=${tA.toFixed(2)}s → t=${tB.toFixed(2)}s, ${live.changed.toLocaleString('en-US')} px cambiaron de ${live.total.toLocaleString('en-US')} (${(live.fraction * 100).toFixed(1)}%), bbox ${live.bbox}`);
  failed ||= !c4;

  // 4. Mecánica: IK contra pedal, pedales nivelados, bielas opuestas, ruedas.
  await page.evaluate('document.documentElement.pauseAnimations()');
  const mech = await page.evaluate(`(async () => {
    const svg = document.documentElement;
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const apply = (m, x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
    const BB = { x: ${BB.x}, y: ${BB.y} };
    const res = { samples: 0, near: { maxGap: 0, at: 0 }, far: { maxGap: 0, at: 0 }, maxOpposition: 0, maxPedalRadiusErr: 0, maxPedalTilt: 0, footOnTop: { min: 1e9, max: -1e9 } };
    let wheelPrev = null, wheelTurn = 0, chainPrev = null, chainTravel = 0;
    const T = 4.0, steps = 120;
    svg.setCurrentTime(0);
    await frame();
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * T;
      svg.setCurrentTime(t);
      await frame();
      for (const side of ['near', 'far']) {
        const mShin = document.getElementById('shin-' + side).getCTM();
        const mFoot = document.getElementById('foot-' + side).getCTM();
        const mPedal = document.getElementById('pedal-rect-' + side).getCTM();
        const shinEnd = apply(mShin, ${L2}, 0);                     // extremo de la espinilla
        const ankle = apply(mFoot, ${ANKLE.x}, ${ANKLE.y});         // tobillo del pie
        const axle = apply(mPedal, 0, 0);                           // eje del pedal
        const gap = Math.hypot(shinEnd.x - ankle.x, shinEnd.y - ankle.y);
        if (gap > res[side].maxGap) { res[side].maxGap = gap; res[side].at = t; }
        res.maxPedalRadiusErr = Math.max(res.maxPedalRadiusErr, Math.abs(Math.hypot(axle.x - BB.x, axle.y - BB.y) - ${CRANK}));
        res.maxPedalTilt = Math.max(res.maxPedalTilt, Math.abs(Math.atan2(mPedal.b, mPedal.a)));
        const sole = apply(mFoot, 0, -4.5), top = apply(mPedal, 0, -5);
        res.footOnTop.min = Math.min(res.footOnTop.min, sole.y - top.y);
        res.footOnTop.max = Math.max(res.footOnTop.max, sole.y - top.y);
      }
      const pn = apply(document.getElementById('pedal-rect-near').getCTM(), 0, 0);
      const pf = apply(document.getElementById('pedal-rect-far').getCTM(), 0, 0);
      res.maxOpposition = Math.max(res.maxOpposition, Math.hypot((pn.x + pf.x) / 2 - BB.x, (pn.y + pf.y) / 2 - BB.y));
      const wm = document.getElementById('spokes-rear').getCTM();
      const ang = Math.atan2(wm.b, wm.a);
      if (wheelPrev !== null) { let d = ang - wheelPrev; if (d < 0) d += 2 * Math.PI; wheelTurn += d; }
      wheelPrev = ang;
      const chainEl = document.getElementById('chain');
      const off = parseFloat(getComputedStyle(chainEl).strokeDashoffset);
      if (chainPrev !== null) { let d = off - chainPrev; if (d > 0) d += parseFloat(chainEl.querySelector('animate').getAttribute('to')); chainTravel += d; }
      chainPrev = off;
      res.samples++;
    }
    svg.setCurrentTime(0);
    res.wheelRevolutions = wheelTurn / (2 * Math.PI);
    res.chainTravelPerCrankRev = chainTravel / (T / 2.0);
    return res;
  })()`);
  report.checks.mechanics = mech;
  const m = mech;
  const c5 = m.near.maxGap < 1 && m.far.maxGap < 1;
  console.log(`${c5 ? 'OK ' : 'MAL'} contacto espinilla→tobillo en ${m.samples} instantes: máx ${m.near.maxGap.toFixed(3)} u (cerca, t=${m.near.at.toFixed(2)}), ${m.far.maxGap.toFixed(3)} u (lejana, t=${m.far.at.toFixed(2)})`);
  const c6 = m.maxPedalRadiusErr < 0.05 && m.maxOpposition < 0.05;
  console.log(`${c6 ? 'OK ' : 'MAL'} bielas: radio ${CRANK} ± ${m.maxPedalRadiusErr.toFixed(3)} u, oposición 180° (error máx ${m.maxOpposition.toFixed(3)} u)`);
  const c7 = m.maxPedalTilt < 0.002;
  console.log(`${c7 ? 'OK ' : 'MAL'} pedales siempre nivelados: inclinación máx ${(m.maxPedalTilt * 180 / Math.PI).toFixed(4)}°`);
  const c8 = Math.abs(m.wheelRevolutions - 2 * 22 / 15) < 0.04 && Math.abs(m.chainTravelPerCrankRev + 2 * Math.PI * 22) < 2;
  console.log(`${c8 ? 'OK ' : 'MAL'} en 2 pedaladas: rueda ${m.wheelRevolutions.toFixed(3)} vueltas (esperado ${(2 * 22 / 15).toFixed(3)}), cadena avanza ${(-m.chainTravelPerCrankRev).toFixed(1)} u/pedalada (2π·22 = ${(2 * Math.PI * 22).toFixed(1)})`);
  console.log(`    suela sobre plataforma: ${m.footOnTop.min.toFixed(2)} … ${m.footOnTop.max.toFixed(2)} u`);
  failed ||= !c5 || !c6 || !c7 || !c8;

  // 5. Contexto <img>: los scripts no corren, el SMIL sí debe animar.
  const harness = join(PREVIEW, 'harness-img.html');
  writeFileSync(harness, `<!doctype html><html><body style="margin:0;background:#222"><img id="i" src="../pelican-bicycle.svg" width="${W}" height="${H}"></body></html>`);
  const p2 = await openPage(browser, `file://${harness}`);
  await p2.evaluate(`new Promise(r => { const i = document.getElementById('i'); i.complete ? r() : (i.onload = r); })`);
  await p2.settle();
  const imgA = await p2.shot();
  await sleep(600);
  const imgB = await p2.shot();
  const imgDiff = diffImages(decodePng(imgA), decodePng(imgB));
  report.checks.imgContext = { changedPx: imgDiff.changed, fraction: imgDiff.fraction };
  const c9 = imgDiff.changed > 1000 && p2.problems.length === 0;
  console.log(`${c9 ? 'OK ' : 'MAL'} dentro de <img>: ${imgDiff.changed.toLocaleString('en-US')} px cambiaron en 600 ms (${(imgDiff.fraction * 100).toFixed(1)}%)`);
  failed ||= !c9;
  // 6. prefers-reduced-motion: el script en línea debe detener el SMIL (SVG como documento principal).
  const p3 = await openPage(browser, `file://${SVG}`, { media: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await p3.settle();
  const paused = await p3.evaluate('document.documentElement.animationsPaused()');
  const rmA = await p3.shot();
  await sleep(400);
  const rmB = await p3.shot();
  const rmDiff = diffImages(decodePng(rmA), decodePng(rmB));
  report.checks.reducedMotion = { paused, changedPx: rmDiff.changed };
  const c11 = paused === true && rmDiff.changed === 0;
  console.log(`${c11 ? 'OK ' : 'MAL'} prefers-reduced-motion: animaciones ${paused ? 'detenidas' : 'activas'}, ${rmDiff.changed} px cambiaron en 400 ms`);
  failed ||= !c11;
  // 7. La variante estática debe ser el fotograma t = 0 del animado, píxel a píxel.
  const STATIC = join(ROOT, 'pelican-bicycle-static.svg');
  const p4 = await openPage(browser, `file://${STATIC}`);
  await p4.settle();
  const staticShot = await p4.shot();
  writeFileSync(join(SHOTS, 'static_frame.png'), staticShot);
  await sleep(300);
  const staticShot2 = await p4.shot();
  const staticStill = diffImages(decodePng(staticShot), decodePng(staticShot2));
  const vsFrame0 = diffImages(decodePng(readFileSync(join(SHOTS, 'frame_t0.00s.png'))), decodePng(staticShot));
  report.checks.static = { bytes: statSync(STATIC).size, motionPx: staticStill.changed, diffVsFrame0Px: vsFrame0.changed, bbox: vsFrame0.bbox };
  const c12 = staticStill.changed === 0 && vsFrame0.changed === 0;
  console.log(`${c12 ? 'OK ' : 'MAL'} variante estática: ${staticStill.changed} px de movimiento en 300 ms; ${vsFrame0.changed} px de diferencia frente al fotograma t=0 del animado${vsFrame0.bbox ? ` (bbox ${vsFrame0.bbox})` : ''}`);
  failed ||= !c12;
  report.problems.push(...page.problems.map((p) => `svg: ${p}`), ...p2.problems.map((p) => `img: ${p}`), ...p3.problems.map((p) => `reduced: ${p}`), ...p4.problems.map((p) => `static: ${p}`));
  report.checks.networkRequests = { svg: page.requestCount(), imgHarness: p2.requestCount() };
  const c10 = page.problems.length === 0 && p2.problems.length === 0 && p3.problems.length === 0 && p4.problems.length === 0;
  console.log(`${c10 ? 'OK ' : 'MAL'} consola: ${page.problems.length + p2.problems.length + p3.problems.length + p4.problems.length} errores/avisos; peticiones de red: ${page.requestCount()} (svg) + ${p2.requestCount()} (img) + ${p3.requestCount()} (reduced)`);
  failed ||= !c10;
} catch (err) {
  report.problems.push(`fallo del verificador: ${err.stack || err}`);
  failed = true;
} finally {
  await browser.cleanup();
}

report.ok = !failed;
report.bytes = statSync(SVG).size;
writeFileSync(join(SHOTS, 'verify-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(failed ? '\nResultado: FALLA' : '\nResultado: OK');
process.exit(failed ? 1 : 0);
