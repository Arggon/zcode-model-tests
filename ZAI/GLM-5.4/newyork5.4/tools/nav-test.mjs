// Prueba del modo en vivo (navegación por teclado/ratón/panel). Abre new-york.html sin ?render=1,
// simula la entrada, registra el estado de la cámara y guarda capturas en preview/nav/.
//   node tools/nav-test.mjs
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const html = readFileSync(join(root, 'new-york.html'));
const cache = join(root, '.cache', 'three');
const OUT = process.argv[2] || join(root, 'preview', 'nav');
mkdirSync(OUT, { recursive: true });

const server = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html); });
let PORT = 0;
for (let i = 0; i < 40 && !PORT; i++) { const cand = 40000 + Math.floor(Math.random() * 10000); PORT = await new Promise(r => { const e = () => r(0); server.once('error', e); server.listen(cand, '127.0.0.1', () => { server.off('error', e); r(cand); }); }); }
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
if (existsSync(join(cache, 'manifest.json'))) {
  const man = JSON.parse(readFileSync(join(cache, 'manifest.json'), 'utf8')); const base = man.base.replace(/\/$/, '');
  await page.route(base + '/**', async (route) => { const rel = new URL(route.request().url()).pathname.slice(new URL(base).pathname.length + 1); const f = join(cache, 'files', rel); if (existsSync(f)) await route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: readFileSync(f) }); else await route.continue(); });
}
await page.goto(`http://127.0.0.1:${PORT}/new-york.html`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true && window.__nav, null, { timeout: 120000 });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const state = () => page.evaluate(() => ({ ...window.__nav.state(), focus: document.activeElement && document.activeElement.tagName + (document.activeElement.dataset && document.activeElement.dataset.act ? ':' + document.activeElement.dataset.act : '') }));
const log = async (label) => console.log(label.padEnd(28), JSON.stringify(await state()));
let n = 0; const shot = async (name) => { n++; const f = join(OUT, `${String(n).padStart(2, '0')}-${name}.png`); await page.screenshot({ path: f }); return f; };
await wait(600);
await shot('initial'); await log('inicio (recorrido en curso)');
const camA = await page.evaluate(() => window.__cam && window.__cam());
// 1) W durante 900 ms → avanza hacia el norte
await page.keyboard.down('KeyW'); await wait(900); await page.keyboard.up('KeyW'); await wait(400);
await shot('tecla-W'); await log('tras W (avanza)');
// 2) + durante 700 ms → acerca
await page.keyboard.down('Equal'); await wait(700); await page.keyboard.up('Equal'); await wait(400);
await shot('tecla-mas'); await log('tras + (acerca)');
// 3) rueda hacia atrás → aleja
await page.mouse.move(640, 420); await page.mouse.wheel(0, 600); await wait(400);
log('tras rueda abajo (aleja)');
// 4) arrastre → orbita
await page.mouse.move(640, 420); await page.mouse.down(); await page.mouse.move(780, 470, { steps: 12 }); await page.mouse.up(); await wait(300);
await shot('arrastre'); await log('tras arrastre');
// 5) panel: Puente de Brooklyn
await page.click('[data-poi="3"]'); await wait(2300); await shot('poi-puente'); await log('poi 4 puente');
// 6) tecla 1 → Estatua
await page.keyboard.press('Digit1'); await wait(2300); await shot('poi-estatua'); await log('poi 1 estatua (tecla)');
// 7) ayuda de teclas
await page.click('[data-act="keys"]'); await wait(300); await shot('ayuda-teclas'); await log('ayuda abierta');
await page.click('[data-act="keys"]'); await wait(200);
// 8) vista general
await page.click('[data-act="reset"]'); await wait(2300); await shot('vista-general'); await log('vista general');
// 9) Espacio → reanuda el recorrido (fundido) y después pausa de nuevo
await page.keyboard.press('Space'); await wait(300); await log('Espacio +300ms'); await wait(1700); await log('tras Espacio (recorrido)'); const loopOn = (await state()).active === false ? 'active=false ✓' : 'active=true ✗';
await page.keyboard.press('Space'); await wait(300); await shot('pausa'); await log('tras Espacio (pausa)'); const paused = (await state()).active === true ? 'active=true ✓' : 'active=false ✗';
// 10) ocultar panel
await page.click('[data-act="collapse"]'); await wait(450); await shot('panel-oculto'); await log('panel oculto');
await page.click('[data-act="open"]'); await wait(450);
// 11) móvil
await page.setViewportSize({ width: 390, height: 744 }); await wait(500); await shot('movil'); await log('movil');
console.log('comprobaciones:', { reanuda: loopOn, pausa: paused, errores: errors.length });
// 12) gira por todos los puntos de interés (teclas 1–0 y Esc)
await page.setViewportSize({ width: 1280, height: 800 }); await wait(400);
const names = ['estatua', 'cascadas', 'battery', 'puente', 'dumbo', '1wtc', 'esb', 'chrysler', 'times', 'park', 'vista'];
for (let i = 0; i < 11; i++) { await page.keyboard.press(i < 10 ? 'Digit' + ((i + 1) % 10) : 'Escape'); await wait(2150); await shot('tour-' + names[i]); }
await page.click('[data-act="collapse"]'); await wait(400); await page.keyboard.press('Escape'); await wait(2150); await shot('tour-vista-sin-panel');
if (errors.length) console.log(errors.map(e => '  ' + e.slice(0, 300)).join('\n'));
console.log('capturas en', OUT, '— cámara inicial:', JSON.stringify(camA));
await browser.close(); server.close();
