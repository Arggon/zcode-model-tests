/* ============================================================
   09-ui: Panel lateral colapsable de POIs (bottom sheet en móvil),
   tarjeta del POI activo, brújula SVG animada, control Play/Pause
   de órbita y overlay compacto de atajos de teclado.
   Se monta EXCLUSIVAMENTE cuando !RENDER_MODE.
   ============================================================ */

function mountLiveUI(camCtrl, onResizeRequest) {
  if (RENDER_MODE) return null;

  const PANEL_W = 300;
  let panelOpen = window.innerWidth >= 960;
  let helpOpen = false;

  const root = document.createElement('div');
  root.id = 'ny-ui';
  root.innerHTML = `
    <!-- Barra superior izquierda: título sutil + brújula + controles -->
    <div class="ny-hud-tl">
      <div class="ny-compass" title="Compass — North points toward Central Park" aria-label="Compass">
        <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
          <g id="ny-compass-needle" transform="rotate(0 18 18)">
            <polygon points="18,5 21,18 18,16 15,18" fill="var(--accent)"/>
            <polygon points="18,31 21,18 18,20 15,18" fill="currentColor" fill-opacity="0.38"/>
            <circle cx="18" cy="18" r="1.8" fill="var(--ink)"/>
          </g>
        </svg>
        <span class="ny-compass-n">N</span>
      </div>
      <div class="ny-brand">
        <span class="ny-brand-title">New York Harbor</span>
        <span class="ny-brand-sub">Blue Hour Voxel Diorama</span>
      </div>
      <div class="ny-actions">
        <button id="ny-btn-orbit" class="ny-icon-btn" type="button" title="Pause / Resume Orbit (Space)" aria-label="Pause or resume orbit">
          <svg id="ny-ico-pause" viewBox="0 0 20 20" width="16" height="16" fill="currentColor"><rect x="4.5" y="4" width="3.8" height="12" rx="1"/><rect x="11.7" y="4" width="3.8" height="12" rx="1"/></svg>
          <svg id="ny-ico-play" viewBox="0 0 20 20" width="16" height="16" fill="currentColor" style="display:none"><polygon points="6,4 16,10 6,16"/></svg>
        </button>
        <button id="ny-btn-help" class="ny-icon-btn" type="button" title="Keyboard & Mouse Shortcuts (H)" aria-label="Shortcuts help">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
            <rect x="2.5" y="4.5" width="15" height="11" rx="2"/>
            <path d="M5.5 8.5h1.5M9.2 8.5h1.6M13 8.5h1.5M6.5 12h7"/>
          </svg>
        </button>
        <button id="ny-btn-panel" class="ny-icon-btn ny-panel-toggle" type="button" title="Toggle Landmarks Panel" aria-label="Toggle Landmarks Panel" aria-expanded="true">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
            <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h9"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Tarjeta de información del POI activo -->
    <aside id="ny-poi-card" class="ny-poi-card" aria-live="polite">
      <div class="ny-poi-card-meta">
        <span id="ny-card-tag" class="ny-tag">Harbor Loop</span>
        <span id="ny-card-orbit" class="ny-orbit-pill">Auto-Orbit</span>
      </div>
      <h2 id="ny-card-title" class="ny-card-title">Overview (Harbor)</h2>
      <p id="ny-card-desc" class="ny-card-desc"></p>
    </aside>

    <!-- Panel lateral de Puntos de Interés (bottom sheet en pantallas estrechas) -->
    <nav id="ny-panel" class="ny-panel" aria-label="Points of Interest">
      <div class="ny-panel-head">
        <div>
          <div class="ny-panel-eyebrow">Points of Interest</div>
          <div class="ny-panel-heading">Explore Landmarks</div>
        </div>
        <button id="ny-panel-close" class="ny-icon-btn" type="button" title="Collapse panel" aria-label="Collapse panel">
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 5l5 5-5 5"/>
          </svg>
        </button>
      </div>
      <div id="ny-poi-list" class="ny-poi-list" role="list"></div>
      <div class="ny-panel-foot">
        <span>Keys <kbd>1</kbd>–<kbd>0</kbd> fly · <kbd>Esc</kbd> overview · <kbd>H</kbd> help</span>
      </div>
    </nav>

    <!-- Overlay compacto de atajos de teclado (H) -->
    <div id="ny-help" class="ny-help" hidden role="dialog" aria-label="Navigation Controls">
      <div class="ny-help-head">
        <span>Navigation Controls</span>
        <button id="ny-help-close" class="ny-icon-btn" type="button" aria-label="Close help">
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M5 5l10 10M15 5L5 15"/>
          </svg>
        </button>
      </div>
      <div class="ny-help-grid">
        <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / Arrows</div><div>Pan across island</div>
        <div><kbd>Q</kbd> / <kbd>E</kbd></div><div>Orbit yaw</div>
        <div><kbd>R</kbd> / <kbd>F</kbd></div><div>Tilt pitch</div>
        <div><kbd>T</kbd> / <kbd>G</kbd></div><div>Raise / lower target</div>
        <div><kbd>+</kbd> / <kbd>-</kbd> / Wheel</div><div>Zoom in / out</div>
        <div><kbd>Shift</kbd></div><div>Boost move speed</div>
        <div><kbd>1</kbd>–<kbd>0</kbd> / <kbd>Esc</kbd></div><div>Fly to POI / Overview</div>
        <div><kbd>Space</kbd> / <kbd>H</kbd></div><div>Pause orbit / This help</div>
        <div>Left / Right drag</div><div>Orbit / Pan camera</div>
        <div>Double-click</div><div>Focus clicked landmark</div>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  const $panel = document.getElementById('ny-panel');
  const $list = document.getElementById('ny-poi-list');
  const $btnPanel = document.getElementById('ny-btn-panel');
  const $btnClose = document.getElementById('ny-panel-close');
  const $btnOrbit = document.getElementById('ny-btn-orbit');
  const $icoPause = document.getElementById('ny-ico-pause');
  const $icoPlay  = document.getElementById('ny-ico-play');
  const $btnHelp  = document.getElementById('ny-btn-help');
  const $help     = document.getElementById('ny-help');
  const $helpClose = document.getElementById('ny-help-close');
  const $cardTag  = document.getElementById('ny-card-tag');
  const $cardOrb  = document.getElementById('ny-card-orbit');
  const $cardTitle = document.getElementById('ny-card-title');
  const $cardDesc = document.getElementById('ny-card-desc');
  const $needle   = document.getElementById('ny-compass-needle');

  // Construir botones de los 10 POIs
  const poiBtns = new Map();
  for (const poi of POIS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ny-poi-btn';
    btn.dataset.poi = poi.id;
    btn.innerHTML = `
      <span class="ny-poi-key">${poi.key}</span>
      <span class="ny-poi-txt">
        <span class="ny-poi-name">${poi.name}</span>
        <span class="ny-poi-sub">${poi.tag}</span>
      </span>
      <svg class="ny-poi-arrow" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 3.5L10.5 8 6 12.5"/>
      </svg>
    `;
    btn.addEventListener('click', () => {
      camCtrl.flyToPoi(poi.id);
      if (window.innerWidth < 820) setPanelOpen(false);
    });
    $list.appendChild(btn);
    poiBtns.set(poi.id, btn);
  }

  function syncPanelLayout() {
    $panel.classList.toggle('is-closed', !panelOpen);
    $btnPanel.setAttribute('aria-expanded', String(panelOpen));
    document.body.classList.toggle('ny-panel-open', panelOpen);
    const wide = window.innerWidth >= 820;
    camCtrl.setPanelOffset(panelOpen && wide ? PANEL_W : 0);
    onResizeRequest();
  }

  function setPanelOpen(next) {
    panelOpen = !!next;
    syncPanelLayout();
  }

  function setHelpOpen(next) {
    helpOpen = !!next;
    $help.hidden = !helpOpen;
    $btnHelp.classList.toggle('is-active', helpOpen);
  }

  function updateState({ autoOrbit, activePoiId }) {
    $icoPause.style.display = autoOrbit ? '' : 'none';
    $icoPlay.style.display  = autoOrbit ? 'none' : '';
    $cardOrb.textContent = autoOrbit ? 'Auto-Orbit' : 'Free Explore';
    $cardOrb.classList.toggle('is-free', !autoOrbit);

    const poi = POIS.find(p => p.id === activePoiId) || POIS[0];
    $cardTag.textContent = poi.tag;
    $cardTitle.textContent = poi.name;
    $cardDesc.textContent = poi.desc;

    for (const [id, btn] of poiBtns) {
      btn.classList.toggle('is-active', id === poi.id);
    }
  }

  $btnPanel.addEventListener('click', () => setPanelOpen(!panelOpen));
  $btnClose.addEventListener('click', () => setPanelOpen(false));
  $btnOrbit.addEventListener('click', () => camCtrl.toggleAutoOrbit());
  $btnHelp.addEventListener('click', () => setHelpOpen(!helpOpen));
  $helpClose.addEventListener('click', () => setHelpOpen(false));
  window.addEventListener('ny:toggle-help', () => setHelpOpen(!helpOpen));
  window.addEventListener('resize', () => syncPanelLayout());

  syncPanelLayout();
  updateState({ autoOrbit: camCtrl.autoOrbit, activePoiId: camCtrl.activePoiId });

  return {
    updateState,
    updateCompass(yaw) {
      // Norte es -Z (yaw = 0 apunta hacia -Z); al rotar yaw +, el Norte gira -yaw en pantalla
      const deg = (-yaw * 180 / Math.PI).toFixed(1);
      $needle.setAttribute('transform', `rotate(${deg} 18 18)`);
    },
  };
}
