// ============================================================
// Interactive Live UI & Input Bindings (strictly isolated from ?render=1)
// Architectural Blue-Hour HUD:
//  - Collapsible POI side panel (desktop) / bottom sheet (mobile <= 760px)
//  - Active POI info card, 1-0 numeric shortcuts, Esc -> Overview,
//    Space -> Pause/Resume orbit, H -> Keyboard shortcuts overlay
//  - Crisp inline SVG icons (zero emojis), live SVG compass indicator
//  - Keyboard (WASD/Arrows, Q/E, R/F, T/G, +/-, Shift), mouse drag/pan/wheel/dblclick,
//    and touch 1-finger orbit + 2-finger pinch/drag
// ============================================================
import * as THREE from 'three';
import { POIS } from './camera.js';

const UI_STYLES = /* css */ `
:root {
  --bg-glass: rgba(9, 15, 30, 0.78);
  --bg-glass-strong: rgba(7, 12, 25, 0.90);
  --border-subtle: rgba(164, 196, 240, 0.16);
  --border-active: rgba(246, 179, 108, 0.62);
  --text-main: #edf2fb;
  --text-muted: #98abc8;
  --accent: #f3a962;
  --accent-soft: rgba(243, 169, 98, 0.15);
  --font-ui: "Inter", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: "JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace;
  --panel-w: 288px;
  --radius: 12px;
}

.ny-hud {
  position: fixed;
  inset: 0;
  pointer-events: none;
  font-family: var(--font-ui);
  color: var(--text-main);
  z-index: 10;
  user-select: none;
  -webkit-user-select: none;
}

.ny-hud * { box-sizing: border-box; }

/* Top-left subtle title + compass cluster */
.ny-topbar {
  position: fixed;
  top: 16px;
  left: 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  pointer-events: auto;
}

.ny-compass {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--bg-glass);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: border-color 180ms ease, transform 180ms ease;
}
.ny-compass:hover { border-color: var(--border-active); }
.ny-compass svg { width: 26px; height: 26px; transition: transform 60ms linear; }

.ny-badge {
  background: var(--bg-glass);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: 10px;
  padding: 7px 12px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.ny-badge-kicker {
  font-size: 9.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
  font-weight: 600;
}
.ny-badge-title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

/* Bottom-left active POI info card */
.ny-info-card {
  position: fixed;
  left: 16px;
  bottom: 16px;
  max-width: 320px;
  background: var(--bg-glass);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-radius: var(--radius);
  padding: 12px 14px;
  pointer-events: auto;
  transition: opacity 220ms ease, transform 220ms ease;
}
.ny-info-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.ny-info-district {
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
  font-weight: 600;
}
.ny-info-key {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background: rgba(255,255,255,0.04);
}
.ny-info-name {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.015em;
  margin: 0 0 4px;
}
.ny-info-blurb {
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-muted);
  margin: 0;
}

/* Quick action toolbar (top-right when collapsed, or top of side panel) */
.ny-fab-group {
  position: fixed;
  top: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
  z-index: 20;
  transition: right 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ny-hud.panel-open .ny-fab-group {
  right: calc(var(--panel-w) + 28px);
}

.ny-icon-btn {
  height: 36px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: var(--text-main);
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background 150ms ease, border-color 150ms ease, color 150ms ease;
}
.ny-icon-btn:hover {
  border-color: var(--border-active);
  background: var(--bg-glass-strong);
}
.ny-icon-btn.is-active {
  border-color: var(--border-active);
  color: var(--accent);
}
.ny-icon-btn svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}

/* Collapsible POI Side Panel (wide viewports) */
.ny-panel {
  position: fixed;
  top: 16px;
  right: 16px;
  bottom: 16px;
  width: var(--panel-w);
  background: var(--bg-glass);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
  overflow: hidden;
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease;
}
.ny-hud:not(.panel-open) .ny-panel {
  transform: translateX(calc(100% + 24px));
  opacity: 0;
  pointer-events: none;
}

.ny-panel-head {
  padding: 14px 14px 10px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ny-panel-title {
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-muted);
  font-weight: 600;
}
.ny-panel-close {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.ny-panel-close:hover {
  color: var(--text-main);
  border-color: var(--border-subtle);
  background: rgba(255,255,255,0.05);
}

.ny-poi-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ny-poi-list::-webkit-scrollbar { width: 5px; }
.ny-poi-list::-webkit-scrollbar-thumb {
  background: rgba(164, 196, 240, 0.22);
  border-radius: 4px;
}

.ny-poi-btn {
  width: 100%;
  text-align: left;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-main);
  border-radius: 9px;
  padding: 8px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  font-family: var(--font-ui);
  transition: background 140ms ease, border-color 140ms ease;
}
.ny-poi-btn:hover {
  background: rgba(164, 196, 240, 0.08);
  border-color: rgba(164, 196, 240, 0.14);
}
.ny-poi-btn.active {
  background: var(--accent-soft);
  border-color: var(--border-active);
}
.ny-poi-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.ny-poi-name {
  font-size: 12.5px;
  font-weight: 550;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ny-poi-sub {
  font-size: 10.5px;
  color: var(--text-muted);
}
.ny-poi-btn.active .ny-poi-name { color: #ffdfb6; }
.ny-poi-btn.active .ny-poi-sub { color: var(--accent); }
.ny-poi-kbd {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
  width: 22px;
  height: 22px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.ny-poi-btn.active .ny-poi-kbd {
  border-color: var(--border-active);
  color: var(--accent);
}

.ny-panel-foot {
  padding: 10px 12px;
  border-top: 1px solid var(--border-subtle);
  font-size: 10.5px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Compact Keyboard Shortcuts Overlay (toggled with H) */
.ny-help-overlay {
  position: fixed;
  inset: 0;
  background: rgba(4, 8, 18, 0.56);
  backdrop-filter: blur(4px);
  display: none;
  place-items: center;
  pointer-events: auto;
  z-index: 40;
}
.ny-help-overlay.open { display: grid; }
.ny-help-card {
  width: min(440px, calc(100vw - 32px));
  background: var(--bg-glass-strong);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: 18px 20px;
}
.ny-help-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.ny-help-head h2 {
  font-size: 14px;
  font-weight: 600;
  margin: 0;
  letter-spacing: 0.01em;
}
.ny-help-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 14px;
  font-size: 12px;
}
.ny-help-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 0;
  border-bottom: 1px solid rgba(164, 196, 240, 0.08);
}
.ny-help-row span:first-child { color: var(--text-muted); }
.ny-kbd {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--accent);
  background: rgba(243, 169, 98, 0.1);
  border: 1px solid rgba(243, 169, 98, 0.3);
  border-radius: 4px;
  padding: 1px 6px;
  white-space: nowrap;
}

/* Narrow viewports (mobile <= 760px): Bottom Sheet layout */
@media (max-width: 760px) {
  .ny-hud.panel-open .ny-fab-group { right: 16px; }
  .ny-badge { display: none; }
  .ny-info-card {
    left: 12px;
    right: 12px;
    bottom: 12px;
    max-width: none;
  }
  .ny-hud.panel-open .ny-info-card {
    opacity: 0;
    pointer-events: none;
    transform: translateY(10px);
  }
  .ny-panel {
    top: auto;
    left: 10px;
    right: 10px;
    bottom: 10px;
    width: auto;
    height: min(52vh, 360px);
    border-radius: 16px;
  }
  .ny-hud:not(.panel-open) .ny-panel {
    transform: translateY(calc(100% + 24px));
  }
  .ny-help-grid { grid-template-columns: 1fr; }
}
`;

const SVG_ICONS = {
  compass: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
    <circle cx="14" cy="14" r="11" stroke-opacity="0.35"/>
    <path d="M14 5 L17 14 L14 12.2 L11 14 Z" fill="#f3a962" stroke="none"/>
    <path d="M14 23 L17 14 L14 15.8 L11 14 Z" fill="#8ca6cc" fill-opacity="0.55" stroke="none"/>
  </svg>`,
  play: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.5 3.2 L12.8 8 L4.5 12.8 Z"/></svg>`,
  pause: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="3" width="3.2" height="10" rx="0.8"/><rect x="9.3" y="3" width="3.2" height="10" rx="0.8"/></svg>`,
  list: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.2 H13.5 M2.5 8 H13.5 M2.5 11.8 H9.5"/></svg>`,
  keys: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><rect x="1.8" y="3.5" width="12.4" height="9" rx="1.8"/><path d="M4.5 6.5 H5.5 M7.5 6.5 H8.5 M10.5 6.5 H11.5 M5 9.8 H11"/></svg>`,
  close: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4 L12 12 M12 4 L4 12"/></svg>`,
};

export function mountLiveUI(canvas, controller, raycastTargets) {
  // Inject scoped CSS only in live mode
  const styleEl = document.createElement('style');
  styleEl.id = 'ny-live-ui-styles';
  styleEl.textContent = UI_STYLES;
  document.head.appendChild(styleEl);

  const isWide = () => window.innerWidth > 760;
  let panelOpen = isWide();
  let helpOpen = false;

  const hud = document.createElement('div');
  hud.className = 'ny-hud' + (panelOpen ? ' panel-open' : '');
  hud.innerHTML = `
    <div class="ny-topbar">
      <button class="ny-compass" id="ny-compass-btn" title="Reset orientation to Overview (Esc)" aria-label="Compass — click for Overview">
        ${SVG_ICONS.compass}
      </button>
      <div class="ny-badge">
        <span class="ny-badge-kicker">Blue Hour · Voxel Diorama</span>
        <span class="ny-badge-title">New York Harbor</span>
      </div>
    </div>

    <div class="ny-fab-group">
      <button class="ny-icon-btn is-active" id="ny-orbit-btn" title="Pause / Resume Orbit (Space)" aria-label="Toggle auto-orbit">
        <span id="ny-orbit-ico">${SVG_ICONS.pause}</span>
        <span id="ny-orbit-lbl">Orbit</span>
      </button>
      <button class="ny-icon-btn" id="ny-help-btn" title="Keyboard Shortcuts (H)" aria-label="Keyboard shortcuts">
        ${SVG_ICONS.keys}
        <span>H</span>
      </button>
      <button class="ny-icon-btn" id="ny-panel-toggle" title="Toggle Landmarks Panel" aria-label="Toggle landmarks panel">
        ${SVG_ICONS.list}
        <span>Landmarks</span>
      </button>
    </div>

    <aside class="ny-panel" id="ny-poi-panel" aria-label="Points of Interest">
      <div class="ny-panel-head">
        <span class="ny-panel-title">Points of Interest</span>
        <button class="ny-panel-close" id="ny-panel-close" aria-label="Close panel">${SVG_ICONS.close}</button>
      </div>
      <div class="ny-poi-list" id="ny-poi-list"></div>
      <div class="ny-panel-foot">
        <span>Keys 1–0 · Esc Overview</span>
        <span>Shift to boost</span>
      </div>
    </aside>

    <div class="ny-info-card" id="ny-info-card">
      <div class="ny-info-meta">
        <span class="ny-info-district" id="ny-info-district"></span>
        <span class="ny-info-key" id="ny-info-key"></span>
      </div>
      <h1 class="ny-info-name" id="ny-info-name"></h1>
      <p class="ny-info-blurb" id="ny-info-blurb"></p>
    </div>

    <div class="ny-help-overlay" id="ny-help-overlay" role="dialog" aria-modal="true" aria-label="Navigation Controls">
      <div class="ny-help-card">
        <div class="ny-help-head">
          <h2>Navigation & Shortcuts</h2>
          <button class="ny-panel-close" id="ny-help-close" aria-label="Close shortcuts">${SVG_ICONS.close}</button>
        </div>
        <div class="ny-help-grid">
          <div class="ny-help-row"><span>Pan city</span><span class="ny-kbd">W A S D / Arrows</span></div>
          <div class="ny-help-row"><span>Orbit yaw</span><span class="ny-kbd">Q / E</span></div>
          <div class="ny-help-row"><span>Adjust pitch</span><span class="ny-kbd">R / F</span></div>
          <div class="ny-help-row"><span>Target altitude</span><span class="ny-kbd">T / G</span></div>
          <div class="ny-help-row"><span>Zoom in / out</span><span class="ny-kbd">+ / − / Wheel</span></div>
          <div class="ny-help-row"><span>Speed boost</span><span class="ny-kbd">Hold Shift</span></div>
          <div class="ny-help-row"><span>Fly to landmark</span><span class="ny-kbd">1 – 9, 0</span></div>
          <div class="ny-help-row"><span>Return Overview</span><span class="ny-kbd">Esc</span></div>
          <div class="ny-help-row"><span>Pause / Resume</span><span class="ny-kbd">Space</span></div>
          <div class="ny-help-row"><span>Shortcuts</span><span class="ny-kbd">H</span></div>
          <div class="ny-help-row"><span>Mouse orbit / pan</span><span class="ny-kbd">L-Drag / R-Drag</span></div>
          <div class="ny-help-row"><span>Focus point</span><span class="ny-kbd">Double-Click</span></div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(hud);

  const poiListEl = hud.querySelector('#ny-poi-list');
  const infoDistrictEl = hud.querySelector('#ny-info-district');
  const infoKeyEl = hud.querySelector('#ny-info-key');
  const infoNameEl = hud.querySelector('#ny-info-name');
  const infoBlurbEl = hud.querySelector('#ny-info-blurb');
  const compassSvg = hud.querySelector('#ny-compass-btn svg');
  const orbitBtn = hud.querySelector('#ny-orbit-btn');
  const orbitIco = hud.querySelector('#ny-orbit-ico');
  const orbitLbl = hud.querySelector('#ny-orbit-lbl');
  const helpOverlay = hud.querySelector('#ny-help-overlay');
  const helpBtn = hud.querySelector('#ny-help-btn');
  const panelToggleBtn = hud.querySelector('#ny-panel-toggle');

  const poiButtons = new Map();

  function syncInfoCard(poi) {
    infoDistrictEl.textContent = poi.district;
    infoKeyEl.textContent = `Key ${poi.key}`;
    infoNameEl.textContent = poi.name;
    infoBlurbEl.textContent = poi.blurb;
    for (const [id, btn] of poiButtons) {
      btn.classList.toggle('active', id === poi.id);
    }
  }

  function syncOrbitButton() {
    orbitBtn.classList.toggle('is-active', controller.autoOrbit);
    orbitIco.innerHTML = controller.autoOrbit ? SVG_ICONS.pause : SVG_ICONS.play;
    orbitLbl.textContent = controller.autoOrbit ? 'Orbit' : 'Paused';
  }

  function syncPanelOffset() {
    const px = panelOpen && isWide() ? 288 : 0;
    controller.setPanelOffset(px);
  }

  function setPanelOpen(open) {
    panelOpen = open;
    hud.classList.toggle('panel-open', panelOpen);
    panelToggleBtn.classList.toggle('is-active', panelOpen);
    syncPanelOffset();
  }

  function setHelpOpen(open) {
    helpOpen = open;
    helpOverlay.classList.toggle('open', helpOpen);
    helpBtn.classList.toggle('is-active', helpOpen);
  }

  function selectPoi(poi) {
    controller.flyToPoi(poi);
    syncInfoCard(poi);
    syncOrbitButton();
    if (!isWide()) setPanelOpen(false);
  }

  // Populate POI buttons
  for (const poi of POIS) {
    const btn = document.createElement('button');
    btn.className = 'ny-poi-btn';
    btn.dataset.poi = poi.id;
    btn.innerHTML = `
      <span class="ny-poi-text">
        <span class="ny-poi-name">${poi.name}</span>
        <span class="ny-poi-sub">${poi.district}</span>
      </span>
      <span class="ny-poi-kbd">${poi.key}</span>
    `;
    btn.addEventListener('click', () => selectPoi(poi));
    poiListEl.appendChild(btn);
    poiButtons.set(poi.id, btn);
  }

  syncInfoCard(POIS[0]);
  syncOrbitButton();
  setPanelOpen(panelOpen);

  // Topbar / button events
  hud.querySelector('#ny-compass-btn').addEventListener('click', () => selectPoi(POIS[0]));
  orbitBtn.addEventListener('click', () => {
    controller.toggleAutoOrbit();
    syncOrbitButton();
  });
  panelToggleBtn.addEventListener('click', () => setPanelOpen(!panelOpen));
  hud.querySelector('#ny-panel-close').addEventListener('click', () => setPanelOpen(false));
  helpBtn.addEventListener('click', () => setHelpOpen(!helpOpen));
  hud.querySelector('#ny-help-close').addEventListener('click', () => setHelpOpen(false));
  helpOverlay.addEventListener('click', (e) => {
    if (e.target === helpOverlay) setHelpOpen(false);
  });

  // ============================================================
  // Keyboard navigation state
  // ============================================================
  const keysDown = new Set();
  const keyMap = new Map(POIS.map((p) => [p.key, p]));

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key;

    if (k === 'Escape') {
      if (helpOpen) setHelpOpen(false);
      else selectPoi(POIS[0]);
      return;
    }
    if (k === 'h' || k === 'H') {
      setHelpOpen(!helpOpen);
      return;
    }
    if (k === ' ') {
      e.preventDefault();
      controller.toggleAutoOrbit();
      syncOrbitButton();
      return;
    }
    if (keyMap.has(k) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      selectPoi(keyMap.get(k));
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      e.preventDefault();
    }
    keysDown.add(e.code);
  });

  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
  });
  window.addEventListener('blur', () => keysDown.clear());
  window.addEventListener('resize', () => syncPanelOffset());

  // ============================================================
  // Mouse & Touch Controls (left-orbit, right-pan, wheel-to-cursor,
  // double-click raycast focus, touch 1-finger orbit & 2-finger pinch/pan)
  // ============================================================
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -4);
  const hitPt = new THREE.Vector3();

  function cursorToGround(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, controller.camera);
    groundPlane.constant = -controller.goal.targetY;
    return raycaster.ray.intersectPlane(groundPlane, hitPt) ? hitPt.clone() : null;
  }

  let dragMode = null; // 'orbit' | 'pan'
  let lastX = 0, lastY = 0;

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) dragMode = 'orbit';
    else if (e.button === 2 || e.button === 1) dragMode = 'pan';
    else return;
    lastX = e.clientX;
    lastY = e.clientY;
    controller.breakAutoOrbit();
    syncOrbitButton();
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragMode) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (dragMode === 'orbit') {
      controller.orbitDelta(-dx * 0.0055, dy * 0.0045);
    } else if (dragMode === 'pan') {
      const scale = controller.goal.dist * 0.0014;
      controller.panLocal(-dx * scale, -dy * scale);
    }
  });

  window.addEventListener('mouseup', () => { dragMode = null; });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0011);
    const pt = cursorToGround(e.clientX, e.clientY);
    controller.zoomFactor(factor, pt);
    syncOrbitButton();
  }, { passive: false });

  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, controller.camera);
    const hits = raycaster.intersectObjects(raycastTargets, true);
    if (hits.length > 0) {
      controller.flyToPoint(hits[0].point);
      syncOrbitButton();
    } else {
      const gp = cursorToGround(e.clientX, e.clientY);
      if (gp) {
        controller.flyToPoint(gp);
        syncOrbitButton();
      }
    }
  });

  // Touch controls
  let touchPrevDist = 0;
  let touchPrevMid = { x: 0, y: 0 };
  let touchSingle = { x: 0, y: 0 };

  canvas.addEventListener('touchstart', (e) => {
    controller.breakAutoOrbit();
    syncOrbitButton();
    if (e.touches.length === 1) {
      touchSingle = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2) {
      const a = e.touches[0], b = e.touches[1];
      touchPrevDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      touchPrevMid = { x: (a.clientX + b.clientX) * 0.5, y: (a.clientY + b.clientY) * 0.5 };
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length === 1) {
      const dx = e.touches[0].clientX - touchSingle.x;
      const dy = e.touches[0].clientY - touchSingle.y;
      touchSingle = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      controller.orbitDelta(-dx * 0.006, dy * 0.005);
    } else if (e.touches.length === 2) {
      const a = e.touches[0], b = e.touches[1];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const mid = { x: (a.clientX + b.clientX) * 0.5, y: (a.clientY + b.clientY) * 0.5 };
      if (touchPrevDist > 10 && d > 10) {
        controller.zoomFactor(touchPrevDist / d);
      }
      const scale = controller.goal.dist * 0.0015;
      controller.panLocal(-(mid.x - touchPrevMid.x) * scale, -(mid.y - touchPrevMid.y) * scale);
      touchPrevDist = d;
      touchPrevMid = mid;
    }
  }, { passive: false });

  // ============================================================
  // Per-frame keyboard polling + compass rotation update
  // ============================================================
  function step(dt) {
    if (keysDown.size > 0) {
      const boost = (keysDown.has('ShiftLeft') || keysDown.has('ShiftRight')) ? 2.4 : 1.0;
      const panSpeed = controller.cur.dist * 0.55 * boost * dt;
      const rotSpeed = 1.25 * boost * dt;
      const altSpeed = 32.0 * boost * dt;

      let right = 0, fwd = 0;
      if (keysDown.has('KeyW') || keysDown.has('ArrowUp'))    fwd += 1;
      if (keysDown.has('KeyS') || keysDown.has('ArrowDown'))  fwd -= 1;
      if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) right += 1;
      if (keysDown.has('KeyA') || keysDown.has('ArrowLeft'))  right -= 1;
      if (right !== 0 || fwd !== 0) {
        controller.panLocal(right * panSpeed, fwd * panSpeed);
        syncOrbitButton();
      }

      if (keysDown.has('KeyQ')) { controller.orbitDelta(-rotSpeed, 0); syncOrbitButton(); }
      if (keysDown.has('KeyE')) { controller.orbitDelta( rotSpeed, 0); syncOrbitButton(); }
      if (keysDown.has('KeyR')) { controller.orbitDelta(0,  rotSpeed * 0.8); syncOrbitButton(); }
      if (keysDown.has('KeyF')) { controller.orbitDelta(0, -rotSpeed * 0.8); syncOrbitButton(); }
      if (keysDown.has('KeyT')) { controller.elevateDelta( altSpeed); syncOrbitButton(); }
      if (keysDown.has('KeyG')) { controller.elevateDelta(-altSpeed); syncOrbitButton(); }
      if (keysDown.has('Equal') || keysDown.has('NumpadAdd')) {
        controller.zoomFactor(Math.exp(-1.2 * boost * dt));
        syncOrbitButton();
      }
      if (keysDown.has('Minus') || keysDown.has('NumpadSubtract')) {
        controller.zoomFactor(Math.exp( 1.2 * boost * dt));
        syncOrbitButton();
      }
    }

    // Rotate subtle compass indicator to track camera yaw (North = -Z = yaw 0)
    const deg = (controller.cur.yaw * 180) / Math.PI;
    compassSvg.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    syncOrbitButton();
  }

  return { step, setPanelOpen, selectPoi };
}
