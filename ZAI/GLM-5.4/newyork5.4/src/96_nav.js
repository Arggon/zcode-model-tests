// ============================================================================
// 96_nav.js — Navegación interactiva. Solo existe en el modo en vivo: con ?render=1
// no se crea ni el panel ni los listeners, y renderAt(t) queda exactamente como estaba.
//
// Modelo: cámara orbital alrededor de un punto de mira sobre la ciudad.
//   W A S D · flechas   desplazar el punto de mira        Q / E      orbitar
//   R / F               subir o bajar el ángulo           T / G      subir o bajar el punto de mira
//   + / − · rueda       zoom                              1 … 0      puntos de interés
//   Espacio             pausar o reanudar el recorrido    Esc        vista general
//   Ratón: arrastrar orbita · botón derecho desplaza · doble clic centra · rueda zoom
//   Mayús triplica la velocidad · H muestra u oculta la ayuda de teclas
// ============================================================================
NAV = RENDER_MODE ? null : createNavigation();
if (NAV) window.__nav = NAV;                  // inspección desde la consola y desde las pruebas

function createNavigation() {
  const BOUNDS = { x: [-118, 118], y: [1, 70], z: [-232, 158] };      // límites del punto de mira
  const DIST = [22, 950], PITCH = [3.5 * DEG, 83 * DEG];
  const SPEED = { pan: 0.34, yaw: 1.1, pitch: 0.7, zoom: 1.25, lift: 0.09, boost: 3 };  // por segundo
  const TAU_V = 0.1;                                                  // constante de tiempo del suavizado
  const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const OVERVIEW = { name: 'Vista general', text: 'La isla al completo desde el puerto: la Estatua en primer término, el puente a la derecha y Midtown al fondo.', T: [-14, 4.5, 21], yaw: -3, pitch: 14, dist: 341 };

  // Puntos de interés: punto de mira, rumbo de la cámara (0 = al sur del punto), inclinación y distancia
  const POIS = [
    { name: 'Estatua de la Libertad', sub: 'Fort Wood · antorcha y tablilla', T: [-56, 15, 100], yaw: 14, pitch: 10, dist: 64,
      text: '93 m con el pedestal. La figura de cobre oxidado, corona de siete rayos y antorcha en alto, se alza sobre un fuerte en forma de estrella de once puntas.' },
    { name: 'Cascadas del puerto', sub: 'el borde del acantilado', T: [-4, -8, 118], yaw: -4, pitch: 7, dist: 105,
      text: 'El puerto se derrama por el borde de la losa en cintas anchas; las cascadas finas caen por los costados y se disuelven en niebla bajo la roca.' },
    { name: 'The Battery', sub: 'terminal del ferry de Staten Island', T: [-6, 4, 40], yaw: -8, pitch: 17, dist: 54,
      text: 'Castle Clinton, el parque de The Battery y la terminal de Whitehall, de donde zarpa el ferry naranja que rodea la Estatua.' },
    { name: 'Puente de Brooklyn', sub: 'arcos góticos y cables con luces', T: [25.5, 10, 14.5], yaw: 20, pitch: 12, dist: 98,
      text: 'Dos torres de granito con arcos góticos pareados, cables de suspensión con luces en collar, tirantes diagonales y un paseo peatonal elevado sobre la calzada.' },
    { name: 'DUMBO', sub: 'almacenes y paseo marítimo', T: [46, 6, 36], yaw: -38, pitch: 19, dist: 62,
      text: 'Almacenes de ladrillo con tanques de agua, una calle adoquinada y el parque ribereño con el pabellón del tiovivo, bajo el viaducto de acceso al puente.' },
    { name: 'One World Trade Center', sub: '541 m con la antena', T: [-20, 26, 34], yaw: -18, pitch: 13, dist: 106,
      text: '541 m con la antena. La base cuadrada se transforma en un cuadrado girado 45° mediante ocho caras de cristal que se estrechan hacia el remate.' },
    { name: 'Empire State Building', sub: 'corona iluminada y mástil', T: [-6, 30, -64], yaw: 4, pitch: 13, dist: 96,
      text: '443 m con el mástil. Fustes verticales de caliza, hombros Art Déco escalonados y una corona iluminada que cambia de color cada noche.' },
    { name: 'Chrysler Building', sub: 'corona de acero inoxidable', T: [18, 24, -80.5], yaw: 28, pitch: 13, dist: 76,
      text: '319 m. Los arcos apilados de la corona son de acero inoxidable, con ventanas triangulares en cada tramo y una aguja fina como remate.' },
    { name: 'Times Square', sub: 'Broadway · escaleras rojas', T: [-18, 11, -88], yaw: 8, pitch: 21, dist: 52,
      text: 'Broadway cruza en diagonal la cuadrícula; la plaza peatonal rodea las escaleras rojas de TKTS bajo las pantallas que cambian sin descanso.' },
    { name: 'Central Park', sub: 'el lago y Bow Bridge', T: [-10.5, 2, -123], yaw: -14, pitch: 38, dist: 88,
      text: '4 km de largo: bosque de hoja caducifera en otoño, caminos curvos iluminados y el lago, cruzado por el arco pálido de Bow Bridge.' },
  ];

  // ---- estado ---------------------------------------------------------------------------------------
  const st = { T: new THREE.Vector3(OVERVIEW.T[0], OVERVIEW.T[1], OVERVIEW.T[2]), yaw: OVERVIEW.yaw * DEG, pitch: OVERVIEW.pitch * DEG, dist: OVERVIEW.dist };
  const vel = { pan: 0, strafe: 0, yaw: 0, pitch: 0, lift: 0, zoom: 0 };
  const want = { pan: 0, strafe: 0, yaw: 0, pitch: 0, lift: 0, zoom: 0, boost: 1 };
  const keys = new Set();
  let active = false, fly = null, blend = null, poiIndex = -1, keysOpen = false;
  const tmpPos = new THREE.Vector3(), tmpLook = new THREE.Vector3(), tmpObj = new THREE.Object3D();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const snap = () => ({ T: st.T.clone(), yaw: st.yaw, pitch: st.pitch, dist: st.dist });
  const clampState = () => {
    st.T.set(clamp(st.T.x, ...BOUNDS.x), clamp(st.T.y, ...BOUNDS.y), clamp(st.T.z, ...BOUNDS.z));
    st.pitch = clamp(st.pitch, ...PITCH); st.dist = clamp(st.dist, ...DIST);
  };
  function lerpState(a, b, s, out) {
    out.T.lerpVectors(a.T, b.T, s); out.yaw = lerp(a.yaw, b.yaw, s); out.pitch = lerp(a.pitch, b.pitch, s);
    out.dist = Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), s));           // el zoom se interpola en logaritmo
  }

  // ---- interfaz -------------------------------------------------------------------------------------
  const CSS = `
  :root{--ny-accent:#ffb35c;--ny-accent-2:#ff8f5a;--ny-bg:rgba(9,14,32,.74);--ny-bg-strong:rgba(13,19,42,.92);--ny-border:rgba(150,170,220,.16);
    --ny-text:#e9edf7;--ny-muted:#9aa7c6;--ny-radius:14px;--ny-radius-s:9px;--ny-font:"Inter","Noto Sans","Adwaita Sans",system-ui,-apple-system,"Segoe UI",sans-serif;
    --ny-dur:220ms;--ny-ease:cubic-bezier(.2,.7,.2,1);--ny-shadow:0 12px 40px rgba(0,0,0,.38)}
  .ny-nav,.ny-caption,.ny-hint{font-family:var(--ny-font);color:var(--ny-text);box-sizing:border-box}
  .ny-nav *{box-sizing:border-box}
  .ny-nav{position:fixed;top:16px;right:16px;bottom:16px;width:282px;display:flex;flex-direction:column;gap:12px;padding:16px 14px 12px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(150,170,220,.3) transparent;
    background:linear-gradient(180deg,var(--ny-bg-strong),var(--ny-bg));backdrop-filter:blur(14px) saturate(1.25);-webkit-backdrop-filter:blur(14px) saturate(1.25);
    border:1px solid var(--ny-border);border-radius:var(--ny-radius);box-shadow:var(--ny-shadow);transition:transform 320ms var(--ny-ease),opacity 320ms var(--ny-ease);z-index:10}
  .ny-nav--collapsed{transform:translateX(calc(100% + 32px));opacity:0;pointer-events:none}
  .ny-nav__head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
  .ny-nav__overline{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--ny-muted);margin-bottom:4px}
  .ny-nav__title{margin:0;font-size:17px;font-weight:600;line-height:1.2}
  .ny-nav__headtools{display:flex;flex-direction:column;align-items:center;gap:6px}
  .ny-nav__compass{flex:0 0 auto;width:40px;height:40px;color:var(--ny-muted)}
  .ny-nav__hide{display:grid;place-items:center;width:26px;height:26px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--ny-muted);cursor:pointer;transition:background var(--ny-dur),color var(--ny-dur)}
  .ny-nav__hide:hover{background:rgba(255,255,255,.08);color:var(--ny-text)}
  .ny-nav__hide:focus-visible{outline:2px solid var(--ny-accent);outline-offset:2px}
  .ny-nav__hide svg{width:14px;height:14px}
  .ny-nav__compass .needle{color:var(--ny-accent);transform-origin:20px 20px;transition:transform 120ms linear}
  .ny-nav__actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .ny-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:54px;padding:7px 6px 8px;border-radius:var(--ny-radius-s);border:1px solid var(--ny-border);
    background:rgba(255,255,255,.04);color:var(--ny-text);font:500 12px/1 var(--ny-font);white-space:nowrap;cursor:pointer;transition:background var(--ny-dur) var(--ny-ease),border-color var(--ny-dur) var(--ny-ease),transform var(--ny-dur) var(--ny-ease)}
  .ny-btn:hover{background:rgba(255,179,92,.12);border-color:rgba(255,179,92,.4)}
  .ny-btn:active{transform:scale(.98)}
  .ny-btn:focus-visible,.ny-poi:focus-visible,.ny-nav__keys-toggle:focus-visible,.ny-nav__open:focus-visible{outline:2px solid var(--ny-accent);outline-offset:2px}
  .ny-btn svg{width:16px;height:16px;flex:0 0 auto}
  .ny-btn--primary{background:linear-gradient(135deg,rgba(255,179,92,.22),rgba(255,143,90,.14));border-color:rgba(255,179,92,.38)}
  .ny-btn--primary:hover{background:linear-gradient(135deg,rgba(255,179,92,.3),rgba(255,143,90,.2))}
  .ny-nav__label{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--ny-muted);padding:0 4px}
  .ny-nav__label span{letter-spacing:.04em;text-transform:none;font-size:12px}
  .ny-nav::-webkit-scrollbar{width:6px}.ny-nav::-webkit-scrollbar-thumb{background:rgba(150,170,220,.3);border-radius:3px}
  .ny-nav__list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;flex:0 0 auto}
  .ny-poi{position:relative;display:flex;align-items:center;gap:10px;width:100%;padding:7px 8px 7px 10px;border:0;border-radius:var(--ny-radius-s);background:transparent;color:var(--ny-text);
    text-align:left;cursor:pointer;transition:background var(--ny-dur) var(--ny-ease)}
  .ny-poi::before{content:"";position:absolute;left:0;top:9px;bottom:9px;width:3px;border-radius:2px;background:transparent;transition:background var(--ny-dur) var(--ny-ease)}
  .ny-poi:hover{background:rgba(255,179,92,.1)}
  .ny-poi[aria-current="true"]{background:rgba(255,179,92,.14)}
  .ny-poi[aria-current="true"]::before{background:linear-gradient(180deg,var(--ny-accent),var(--ny-accent-2))}
  .ny-poi__key{flex:0 0 auto;width:22px;height:22px;border-radius:7px;border:1px solid var(--ny-border);background:rgba(255,255,255,.04);
    font:600 12px/22px var(--ny-font);text-align:center;color:var(--ny-muted);transition:color var(--ny-dur),border-color var(--ny-dur)}
  .ny-poi:hover .ny-poi__key,.ny-poi[aria-current="true"] .ny-poi__key{color:var(--ny-accent);border-color:rgba(255,179,92,.5)}
  .ny-poi__text{display:flex;flex-direction:column;min-width:0}
  .ny-poi__name{font-size:13.5px;font-weight:500;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ny-poi__sub{font-size:12px;color:var(--ny-muted);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ny-nav__keys-toggle{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:32px;margin-top:auto;padding:0 6px;border:0;border-top:1px solid var(--ny-border);
    background:transparent;color:var(--ny-muted);font:500 12px/1 var(--ny-font);cursor:pointer}
  .ny-nav__keys-toggle:hover{color:var(--ny-text)}
  .ny-nav__keys-toggle svg{width:14px;height:14px;transition:transform var(--ny-dur) var(--ny-ease)}
  .ny-nav__keys-toggle[aria-expanded="true"] svg{transform:rotate(180deg)}
  .ny-nav__keys{margin:0;padding:4px 6px 6px;display:grid;grid-template-columns:1fr;gap:7px;font-size:12px;flex:0 0 auto}
  .ny-nav__keys[hidden]{display:none}
  .ny-nav__keys div{display:grid;grid-template-columns:118px 1fr;align-items:center;gap:8px}
  .ny-nav__keys dt{display:flex;flex-wrap:wrap;gap:3px;margin:0}
  .ny-nav__keys dd{margin:0;color:var(--ny-muted);line-height:1.3}
  .ny-nav kbd{display:inline-block;min-width:20px;padding:2px 5px;border-radius:5px;border:1px solid var(--ny-border);background:rgba(255,255,255,.06);
    font:600 12px/1.2 var(--ny-font);color:var(--ny-text);text-align:center}
  .ny-nav__open{position:fixed;top:16px;right:16px;z-index:11;display:flex;align-items:center;gap:8px;min-height:36px;padding:0 12px 0 10px;border-radius:999px;
    border:1px solid var(--ny-border);background:var(--ny-bg-strong);color:var(--ny-text);font:500 13px/1 var(--ny-font);cursor:pointer;box-shadow:var(--ny-shadow);
    opacity:0;pointer-events:none;transform:translateX(12px);transition:opacity var(--ny-dur) var(--ny-ease),transform var(--ny-dur) var(--ny-ease),background var(--ny-dur)}
  .ny-nav__open svg{width:14px;height:14px;color:var(--ny-accent)}
  .ny-nav__open:hover{background:rgba(255,179,92,.16)}
  .ny-nav--collapsed ~ .ny-nav__open{opacity:1;pointer-events:auto;transform:none}
  .ny-caption{position:fixed;left:16px;bottom:16px;z-index:9;max-width:400px;padding:12px 14px 12px 16px;border-left:3px solid var(--ny-accent);border-radius:var(--ny-radius-s);
    background:var(--ny-bg-strong);border-top:1px solid var(--ny-border);border-right:1px solid var(--ny-border);border-bottom:1px solid var(--ny-border);box-shadow:var(--ny-shadow);
    opacity:0;transform:translateY(8px);transition:opacity 260ms var(--ny-ease),transform 260ms var(--ny-ease);pointer-events:none}
  .ny-caption--shown{opacity:1;transform:none}
  .ny-caption[hidden]{display:none}
  .ny-caption__name{font-size:14.5px;font-weight:600;line-height:1.25;margin-bottom:4px}
  .ny-caption__text{font-size:13.5px;line-height:1.45;color:#c4cde2}
  .ny-hint{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:8;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;max-width:min(640px,calc(100% - 320px));
    padding:8px 14px;border-radius:999px;background:rgba(9,14,32,.62);border:1px solid var(--ny-border);font-size:12px;color:var(--ny-muted);
    transition:opacity 500ms var(--ny-ease);pointer-events:none}
  .ny-hint kbd{margin-right:4px}
  .ny-hint[hidden]{display:none}
  .ny-hint--hidden{opacity:0;visibility:hidden;transition:opacity 500ms var(--ny-ease),visibility 0s 500ms}
  @media (max-width:760px){
    .ny-nav{top:auto;left:12px;right:12px;bottom:12px;width:auto;max-height:46vh;padding:12px}
    .ny-caption{left:12px;right:12px;bottom:calc(46vh + 24px);max-width:none}
    .ny-hint{display:none}
  }
  @media (prefers-reduced-motion:reduce){.ny-nav,.ny-caption,.ny-hint,.ny-btn,.ny-nav__open{transition:none}}`;

  const ICON = {
    play: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>',
    pause: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="2.5" width="3.5" height="11" rx="1"/><rect x="9.5" y="2.5" width="3.5" height="11" rx="1"/></svg>',
    frame: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M6 2.5H3.5A1 1 0 0 0 2.5 3.5V6M10 2.5h2.5a1 1 0 0 1 1 1V6M6 13.5H3.5a1 1 0 0 1-1-1V10M10 13.5h2.5a1 1 0 0 0 1-1V10"/></svg>',
    chevron: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',
    close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4l4 4-4 4"/></svg>',
    pin: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 14s4.5-4.1 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 9.9 8 14 8 14z"/><circle cx="8" cy="6.5" r="1.6"/></svg>',
  };
  const COMPASS = `<svg class="ny-nav__compass" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="rgba(255,255,255,.03)" stroke="currentColor" stroke-opacity=".35"/>
    <g stroke="currentColor" stroke-opacity=".55" stroke-width="1.2"><path d="M20 2.5v4M20 33.5v4M2.5 20h4M33.5 20h4"/></g>
    <path d="M17.6 10.6v-4.2l4.8 4.2v-4.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="needle"><path d="M20 11.5L23 21h-6z" fill="currentColor"/><path d="M20 33.5L17 21h6z" fill="currentColor" fill-opacity=".35"/></g></svg>`;

  // ---- construir el DOM ------------------------------------------------------------------------------
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div');
  root.innerHTML = `
  <nav class="ny-nav" id="nyNav" aria-label="Explorar la ciudad">
    <div class="ny-nav__head">
      <div><div class="ny-nav__overline">Nueva York · hora azul</div><h1 class="ny-nav__title">Explorar la ciudad</h1></div>
      <div class="ny-nav__headtools">${COMPASS}<button type="button" class="ny-nav__hide" data-act="collapse" title="Ocultar el panel" aria-label="Ocultar el panel">${ICON.close}</button></div>
    </div>
    <div class="ny-nav__actions">
      <button type="button" class="ny-btn ny-btn--primary" data-act="loop">${ICON.pause}<span data-label="loop">Pausar recorrido</span></button>
      <button type="button" class="ny-btn" data-act="reset" title="Esc">${ICON.frame}<span>Vista general</span></button>
    </div>
    <div class="ny-nav__label">Puntos de interés <span>teclas 1–0</span></div>
    <ul class="ny-nav__list" role="list">
      ${POIS.map((p, i) => `<li role="listitem"><button type="button" class="ny-poi" data-poi="${i}" title="Tecla ${(i + 1) % 10}">
        <span class="ny-poi__key">${(i + 1) % 10}</span><span class="ny-poi__text"><span class="ny-poi__name">${p.name}</span><span class="ny-poi__sub">${p.sub}</span></span>
      </button></li>`).join('')}
    </ul>
    <button type="button" class="ny-nav__keys-toggle" data-act="keys" aria-expanded="false" aria-controls="nyKeys">Teclas y ratón ${ICON.chevron}</button>
    <dl class="ny-nav__keys" id="nyKeys" hidden>
      <div><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> · flechas</dt><dd>desplazarse por la ciudad</dd></div>
      <div><dt><kbd>Q</kbd> · <kbd>E</kbd></dt><dd>orbitar a izquierda o derecha</dd></div>
      <div><dt><kbd>R</kbd> · <kbd>F</kbd></dt><dd>subir o bajar el ángulo de visión</dd></div>
      <div><dt><kbd>T</kbd> · <kbd>G</kbd></dt><dd>subir o bajar el punto de mira</dd></div>
      <div><dt><kbd>+</kbd> · <kbd>−</kbd> · rueda</dt><dd>acercar o alejar</dd></div>
      <div><dt><kbd>1</kbd> … <kbd>0</kbd></dt><dd>ir al punto de interés</dd></div>
      <div><dt><kbd>Espacio</kbd></dt><dd>pausar o reanudar el recorrido</dd></div>
      <div><dt><kbd>Esc</kbd></dt><dd>vista general</dd></div>
      <div><dt><kbd>Mayús</kbd></dt><dd>triple velocidad</dd></div>
      <div><dt>Ratón</dt><dd>arrastrar orbita · botón derecho desplaza · doble clic centra</dd></div>
      <div><dt><kbd>H</kbd></dt><dd>mostrar u ocultar esta ayuda</dd></div>
    </dl>
  </nav>
  <button type="button" class="ny-nav__open" data-act="open">${ICON.pin}<span>Explorar</span></button>
  <aside class="ny-caption" id="nyCaption" aria-live="polite" hidden><div class="ny-caption__name"></div><div class="ny-caption__text"></div></aside>
  <div class="ny-hint" id="nyHint" aria-hidden="true"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> moverse</span><span><kbd>+</kbd><kbd>−</kbd> · rueda zoom</span><span>arrastra para orbitar</span><span><kbd>Espacio</kbd> recorrido</span></div>`;
  document.body.appendChild(root);
  const q = (sel) => root.querySelector(sel), qa = (sel) => [...root.querySelectorAll(sel)];
  const nav = q('.ny-nav'), caption = q('.ny-caption'), hint = q('.ny-hint'), needle = q('.needle'), loopBtn = q('[data-act="loop"]'), keysBox = q('.ny-keys, #nyKeys'), keysToggle = q('[data-act="keys"]');

  // ---- cámara ---------------------------------------------------------------------------------------
  function takeControl(distHint) {
    if (active && !blend) return;                 // ya manda el usuario: el estado orbital es válido
    const fromBlend = !!blend;
    active = true; blend = null; fly = null;
    // partir de la pose actual para que no haya salto: la distancia es la del recorrido (o la que se indique)
    const d = fromBlend ? st.dist : (distHint ?? (CAM.look.lengthSq() ? camera.position.distanceTo(CAM.look) : st.dist));
    camera.getWorldDirection(tmpLook);
    st.T.copy(camera.position).addScaledVector(tmpLook, d);
    st.dist = d; st.yaw = Math.atan2(-tmpLook.x, -tmpLook.z); st.pitch = clamp(Math.asin(clamp(-tmpLook.y, -1, 1)), ...PITCH);
    clampState(); refreshUI();
  }
  function flyTo(preset, index) {
    takeControl();
    const from = snap();
    const to = { T: new THREE.Vector3(...preset.T), yaw: preset.yaw * DEG, pitch: preset.pitch * DEG, dist: preset.dist };
    to.yaw = from.yaw + wrapDelta(to.yaw, from.yaw, TAU);                     // siempre por el arco más corto
    fly = { t: 0, dur: 1.8, from, to };
    poiIndex = index ?? -1;
    if (index === undefined || index < 0) hideCaption(); else showCaption(preset);
    refreshUI();
  }
  function resumeLoop() {
    if (!active) return;
    fly = null; poiIndex = -1; hideCaption();
    blend = { t: 0, dur: 1.6, fromPos: camera.position.clone(), fromQuat: camera.quaternion.clone() };
    refreshUI();
  }
  function toggleLoop() { if (!active || blend) takeControl(); else resumeLoop(); }   // pausa donde esté / reanuda con fundido
  function zoomBy(factor, clientX, clientY) {
    takeControl();
    if (clientX !== undefined) {                     // zoom hacia el cursor: acerca también el punto de mira
      const r = canvas.getBoundingClientRect();
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera); plane.constant = -clamp(st.T.y, 2, 60);
      if (ray.ray.intersectPlane(plane, hit) && Math.abs(hit.x) < 140 && hit.z > -240 && hit.z < 170) st.T.lerp(hit, 0.22);
    }
    st.dist = clamp(st.dist * factor, ...DIST); clampState();
  }
  function panBy(dx, dy) {                            // píxeles → mundo en el plano del punto de mira
    const worldPerPixel = 2 * st.dist * Math.tan(camera.fov * 0.5 * DEG) / canvas.clientHeight;
    const f = { x: -Math.sin(st.yaw), z: -Math.cos(st.yaw) }, r = { x: Math.cos(st.yaw), z: -Math.sin(st.yaw) };
    st.T.x += (-r.x * dx + f.x * dy) * worldPerPixel; st.T.z += (-r.z * dx + f.z * dy) * worldPerPixel; clampState();
  }
  const pointers = new Map(); let dragMode = 'orbit', pinch = null;
  function onDown(e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMode = (e.button === 2 || e.button === 1 || e.ctrlKey) ? 'pan' : 'orbit';
    pinch = null; if (pointers.size === 1) takeControl();
    hideHint();
  }
  function onMove(e) {
    const p = pointers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 1) {
      if (dragMode === 'orbit') { st.yaw -= dx * 0.0055; st.pitch = clamp(st.pitch + dy * 0.0045, ...PITCH); }
      else panBy(dx, dy);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pinch) { st.dist = clamp(st.dist * (pinch.d / Math.max(1, d)), ...DIST); panBy(mx - pinch.x, my - pinch.y); }
      pinch = { d, x: mx, y: my };
    }
    clampState();
  }
  function onUp(e) { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; }
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), e.clientX, e.clientY); }, { passive: false });
  canvas.addEventListener('dblclick', (e) => {          // centrar el punto de mira donde se hace doble clic
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); plane.constant = -clamp(st.T.y, 2, 60);
    if (!ray.ray.intersectPlane(plane, hit)) return;
    takeControl(); const from = snap(), to = snap(); to.T.set(clamp(hit.x, ...BOUNDS.x), st.T.y, clamp(hit.z, ...BOUNDS.z));
    fly = { t: 0, dur: 0.8, from, to }; poiIndex = -1; hideCaption(); refreshUI();
  });

  // ---- teclado --------------------------------------------------------------------------------------
  const NAV_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyT', 'KeyG', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'Space']);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
    if (e.code === 'Space' || e.code === 'Enter') { if (onButton) return; if (e.code === 'Enter') return; }
    const digit = /^(Digit|Numpad)(\d)$/.exec(e.code);
    if (digit) { flyTo(POIS[(+digit[2] + 9) % 10], (+digit[2] + 9) % 10); e.preventDefault(); return; }
    if (e.code === 'Escape') { flyTo(OVERVIEW, -1); e.preventDefault(); return; }
    if (e.code === 'Space') { toggleLoop(); e.preventDefault(); return; }
    if (e.code === 'KeyH') { toggleKeys(); e.preventDefault(); return; }
    if (!NAV_KEYS.has(e.code)) return;
    e.preventDefault(); keys.add(e.code);
    takeControl(); hideHint();                         // interrumpe vuelos y fundidos y toma el control
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  function readIntents() {
    const k = keys, has = (...c) => c.some((x) => k.has(x));
    want.pan = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
    want.strafe = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    want.yaw = (has('KeyQ') ? 1 : 0) - (has('KeyE') ? 1 : 0);                 // Q → la cámara gira hacia el oeste
    want.pitch = (has('KeyR') ? 1 : 0) - (has('KeyF') ? 1 : 0);
    want.lift = (has('KeyT') ? 1 : 0) - (has('KeyG') ? 1 : 0);
    want.zoom = (has('Equal', 'NumpadAdd') ? 1 : 0) - (has('Minus', 'NumpadSubtract') ? 1 : 0);
    want.boost = has('ShiftLeft', 'ShiftRight') ? SPEED.boost : 1;
  }

  // ---- interfaz: estado ------------------------------------------------------------------------------
  function showCaption(p) { caption.hidden = false; caption.querySelector('.ny-caption__name').textContent = p.name; caption.querySelector('.ny-caption__text').textContent = p.text; requestAnimationFrame(() => caption.classList.add('ny-caption--shown')); }
  function hideCaption() { caption.classList.remove('ny-caption--shown'); caption.hidden = true; }
  function refreshUI() {
    const playing = !active;
    loopBtn.querySelector('svg').outerHTML = playing ? ICON.pause : ICON.play;
    loopBtn.querySelector('[data-label="loop"]').textContent = playing ? 'Pausar recorrido' : 'Reanudar recorrido';
    loopBtn.setAttribute('aria-pressed', String(playing));
    qa('.ny-poi').forEach((b) => b.setAttribute('aria-current', String(+b.dataset.poi === poiIndex)));
  }
  function toggleKeys(force) { keysOpen = force ?? !keysOpen; keysBox.hidden = !keysOpen; keysToggle.setAttribute('aria-expanded', String(keysOpen)); }
  let collapsed = false;
  function setCollapsed(c) { collapsed = c; nav.classList.toggle('ny-nav--collapsed', c); layout(); }
  const PANEL_W = 314;                                // panel + margen derecho, en px
  function layout(w, h) {                             // en pantallas anchas la escena se centra en la zona libre a la izquierda del panel
    w = w || innerWidth; h = h || innerHeight;
    if (!collapsed && w > 760) { camera.aspect = (w + PANEL_W) / h; camera.setViewOffset(w + PANEL_W, h, 0, 0, w, h); }
    else { camera.aspect = w / h; camera.clearViewOffset(); }
  }
  let hintTimer = setTimeout(() => hint.classList.add('ny-hint--hidden'), 12000);
  function hideHint() { clearTimeout(hintTimer); hint.classList.add('ny-hint--hidden'); setTimeout(() => { hint.hidden = true; }, 600); }
  qa('[data-poi]').forEach((b) => b.addEventListener('click', () => { flyTo(POIS[+b.dataset.poi], +b.dataset.poi); b.blur(); }));
  q('[data-act="reset"]').addEventListener('click', (e) => { flyTo(OVERVIEW, -1); e.currentTarget.blur(); });
  loopBtn.addEventListener('click', (e) => { toggleLoop(); e.currentTarget.blur(); });
  keysToggle.addEventListener('click', (e) => { toggleKeys(); e.currentTarget.blur(); });
  q('[data-act="open"]').addEventListener('click', (e) => { setCollapsed(false); e.currentTarget.blur(); });
  q('[data-act="collapse"]').addEventListener('click', (e) => { setCollapsed(true); e.currentTarget.blur(); });
  refreshUI();

  // ---- por fotograma --------------------------------------------------------------------------------
  function update(dt) {
    if (!active) return;
    if (blend) { blend.t += dt; if (blend.t >= blend.dur) { active = false; blend = null; refreshUI(); } return; }
    if (fly) {
      fly.t += dt; lerpState(fly.from, fly.to, ease(Math.min(1, fly.t / fly.dur)), st); clampState();
      if (fly.t >= fly.dur) fly = null;
    }
    readIntents();
    const moving = want.pan || want.strafe || want.yaw || want.pitch || want.lift || want.zoom;
    if (moving && fly) { fly = null; poiIndex = -1; refreshUI(); }
    const a = 1 - Math.exp(-dt / TAU_V);
    for (const k of ['pan', 'strafe', 'yaw', 'pitch', 'lift', 'zoom']) vel[k] += (want[k] * want.boost - vel[k]) * a;
    const scale = st.dist / OVERVIEW.dist;
    st.yaw -= vel.yaw * SPEED.yaw * dt;
    st.pitch = clamp(st.pitch + vel.pitch * SPEED.pitch * dt, ...PITCH);
    st.dist = clamp(st.dist * Math.exp(-vel.zoom * SPEED.zoom * dt), ...DIST);
    st.T.y += vel.lift * SPEED.lift * st.dist * dt;
    const f = { x: -Math.sin(st.yaw), z: -Math.cos(st.yaw) }, r = { x: Math.cos(st.yaw), z: -Math.sin(st.yaw) }, v = SPEED.pan * OVERVIEW.dist * scale * dt;
    st.T.x += (f.x * vel.pan + r.x * vel.strafe) * v; st.T.z += (f.z * vel.pan + r.z * vel.strafe) * v;
    clampState();
  }
  function apply(cam, t) {
    if (blend) {                                       // vuelta suavizada a la órbita automática
      cinematicPose(t, tmpPos, tmpLook);
      const s = ease(Math.min(1, blend.t / blend.dur));
      cam.position.lerpVectors(blend.fromPos, tmpPos, s);
      tmpObj.position.copy(tmpPos); tmpObj.lookAt(tmpLook);
      cam.quaternion.slerpQuaternions(blend.fromQuat, tmpObj.quaternion, s);
      return;
    }
    const cp = Math.cos(st.pitch);
    cam.position.set(st.T.x + st.dist * Math.sin(st.yaw) * cp, st.T.y + st.dist * Math.sin(st.pitch), st.T.z + st.dist * Math.cos(st.yaw) * cp);
    cam.lookAt(st.T);
    const deg = Math.round(st.yaw / DEG);
    if (deg !== apply._deg) { apply._deg = deg; needle.setAttribute('transform', `rotate(${deg} 20 20)`); }
  }
  layout();
  return { update, apply, flyTo, resumeLoop, toggleLoop, layout, get active() { return active; }, state: () => ({ active, T: st.T.toArray().map((v) => +v.toFixed(2)), yaw: +(st.yaw / DEG).toFixed(1), pitch: +(st.pitch / DEG).toFixed(1), dist: +st.dist.toFixed(1), poi: poiIndex, flying: !!fly, blending: !!blend }) };
}
