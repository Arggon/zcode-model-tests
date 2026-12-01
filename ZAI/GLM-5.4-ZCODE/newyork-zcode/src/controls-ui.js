// Live-Mode Interactive Camera Controller + Editorial Blue-Hour POI Panel UI
// STRICTLY NEVER CALLED IN ?render=1 MODE!
import * as THREE from 'three';
import { clamp, lerp } from './prng.js';
import { evalHarborOrbit, applySphericalPose, POIS } from './camera-loop.js';
import { LOOP_DURATION } from './layout.js';

const TARGET_BOUNDS = {
  minX: -70, maxX: 72,
  minY: -22, maxY: 64,
  minZ: -86, maxZ: 72,
  minPitch: -0.22, maxPitch: 1.38,
  minDist: 22, maxDist: 330,
};

function shortestAngleDelta(from, to) {
  let d = ((to - from + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return d;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function mountLiveControlsAndUI({ camera, canvas, scene, cssText, onResize }) {
  // Inject live-only stylesheet (never present in ?render=1!)
  const styleEl = document.createElement('style');
  styleEl.id = 'nyc-live-styles';
  styleEl.textContent = cssText;
  document.head.appendChild(styleEl);

  // Build crisp SVG-only HUD DOM
  const hud = document.createElement('div');
  hud.className = 'hud-root';
  const isWideInit = window.innerWidth > 768;
  if (isWideInit) hud.classList.add('panel-open');

  hud.innerHTML = `
    <div class="hud-top-left">
      <button class="compass-btn" id="btn-compass" title="Align North (click)" aria-label="Compass — Align North">
        <svg id="compass-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" stroke="rgba(180,206,245,0.28)" stroke-width="1.2"/>
          <path d="M16 4.5 L19.2 16 L16 14.2 L12.8 16 Z" fill="#f4a261"/>
          <path d="M16 27.5 L19.2 16 L16 17.8 L12.8 16 Z" fill="rgba(160,185,220,0.48)"/>
          <circle cx="16" cy="16" r="1.7" fill="#eef3fb"/>
        </svg>
      </button>
      <div class="brand-pill">
        <span class="brand-title">New York City</span>
        <span class="brand-sep"></span>
        <span class="brand-sub">Blue Hour Voxel</span>
      </div>
    </div>

    <div class="hud-top-right">
      <button class="icon-pill-btn active" id="btn-orbit" title="Pause / Resume Orbit (Space)" aria-label="Toggle auto-orbit">
        <svg id="icon-orbit-pause" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <rect x="6" y="4" width="4" height="16" rx="1"/>
          <rect x="14" y="4" width="4" height="16" rx="1"/>
        </svg>
        <svg id="icon-orbit-play" viewBox="0 0 24 24" fill="currentColor" style="display:none">
          <polygon points="6,4 20,12 6,20"/>
        </svg>
        <span class="btn-label" id="lbl-orbit">Orbiting</span>
      </button>
      <button class="icon-pill-btn" id="btn-help" title="Keyboard Shortcuts (H)" aria-label="Toggle keyboard shortcuts">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2.5"/>
          <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>
        </svg>
        <span class="btn-label">Keys</span>
      </button>
      <button class="icon-pill-btn" id="btn-panel-toggle" title="Toggle Landmarks Panel" aria-label="Toggle Landmarks Panel">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 21s-6-5.3-6-10.2A6 6 0 1 1 18 10.8C18 15.7 12 21 12 21z"/>
          <circle cx="12" cy="10.5" r="2.1"/>
        </svg>
        <span class="btn-label">Landmarks</span>
      </button>
    </div>

    <aside class="poi-info-card" id="poi-info-card" aria-live="polite">
      <div class="poi-info-kicker">
        <span class="poi-info-badge" id="info-key">1</span>
        <span id="info-zone">New York Harbor</span>
      </div>
      <h2 class="poi-info-title" id="info-title">Overview (Harbor)</h2>
      <p class="poi-info-desc" id="info-desc"></p>
    </aside>

    <section class="shortcuts-overlay" id="shortcuts-overlay" role="dialog" aria-label="Keyboard Shortcuts">
      <div class="shortcuts-head">
        <span class="shortcuts-title">Navigation Controls</span>
        <button class="panel-close-btn" id="btn-help-close" aria-label="Close shortcuts">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <div class="shortcuts-grid">
        <kbd>W A S D / Arrows</kbd><span>Pan over Manhattan</span>
        <kbd>Q / E</kbd><span>Orbit yaw left / right</span>
        <kbd>R / F</kbd><span>Tilt pitch up / down</span>
        <kbd>T / G</kbd><span>Raise / lower altitude</span>
        <kbd>+ / - or Wheel</kbd><span>Zoom in / out smoothly</span>
        <kbd>Shift</kbd><span>Boost movement speed</span>
        <kbd>Left / Right Drag</kbd><span>Orbit / Pan camera</span>
        <kbd>Double-Click</kbd><span>Focus on landmark point</span>
        <kbd>1 – 9, 0</kbd><span>Fly to Point of Interest</span>
        <kbd>Space</kbd><span>Pause / resume auto-orbit</span>
        <kbd>Esc</kbd><span>Return to Harbor Overview</span>
        <kbd>H</kbd><span>Toggle this overlay</span>
      </div>
    </section>

    <nav class="poi-panel" id="poi-panel" aria-label="Points of Interest">
      <div class="poi-panel-header">
        <div class="poi-panel-heading">
          <span class="poi-panel-title">Points of Interest</span>
          <span class="poi-panel-sub">Press 1–0 or click to fly</span>
        </div>
        <button class="panel-close-btn" id="btn-panel-close" title="Collapse panel" aria-label="Collapse panel">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <div class="poi-list" id="poi-list"></div>
      <div class="poi-panel-footer">
        <span><kbd>Space</kbd> Orbit &nbsp; <kbd>H</kbd> Keys</span>
        <span><kbd>Esc</kbd> Overview</span>
      </div>
    </nav>
  `;
  document.body.appendChild(hud);

  // Elements
  const poiListEl = hud.querySelector('#poi-list');
  const infoKeyEl = hud.querySelector('#info-key');
  const infoZoneEl = hud.querySelector('#info-zone');
  const infoTitleEl = hud.querySelector('#info-title');
  const infoDescEl = hud.querySelector('#info-desc');
  const compassSvg = hud.querySelector('#compass-svg');
  const btnOrbit = hud.querySelector('#btn-orbit');
  const iconPause = hud.querySelector('#icon-orbit-pause');
  const iconPlay = hud.querySelector('#icon-orbit-play');
  const lblOrbit = hud.querySelector('#lbl-orbit');
  const btnHelp = hud.querySelector('#btn-help');
  const helpOverlay = hud.querySelector('#shortcuts-overlay');
  const btnPanelToggle = hud.querySelector('#btn-panel-toggle');
  const btnPanelClose = hud.querySelector('#btn-panel-close');
  const btnHelpClose = hud.querySelector('#btn-help-close');
  const btnCompass = hud.querySelector('#btn-compass');

  // Camera interactive state (starts synchronized to Harbor loop t=0)
  const initPose = evalHarborOrbit(0);
  const cur = {
    target: initPose.target.clone(),
    yaw: initPose.yaw,
    pitch: initPose.pitch,
    distance: initPose.distance,
  };
  const goal = {
    target: initPose.target.clone(),
    yaw: initPose.yaw,
    pitch: initPose.pitch,
    distance: initPose.distance,
  };

  let autoOrbit = true;
  let orbitCustomAnchor = null; // When resuming auto-orbit from a custom pose, orbits smoothly around current pose!
  let orbitResumeTime = 0;
  let activePoiId = 'overview';
  let panelOpen = isWideInit;
  let panelOffsetBlend = isWideInit ? 1.0 : 0.0;
  let flyAnim = null;

  // Populate POI buttons
  const poiButtons = new Map();
  for (const poi of POIS) {
    const btn = document.createElement('button');
    btn.className = 'poi-item' + (poi.id === activePoiId ? ' active' : '');
    btn.dataset.poiId = poi.id;
    btn.innerHTML = `
      <span class="poi-key">${poi.key}</span>
      <span class="poi-item-text">
        <span class="poi-item-name">${poi.name}</span>
        <span class="poi-item-meta">${poi.meta}</span>
      </span>
      <svg class="poi-item-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 12h14M13 6l6 6-6 6"/>
      </svg>
    `;
    btn.addEventListener('click', () => flyToPoi(poi.id));
    poiListEl.appendChild(btn);
    poiButtons.set(poi.id, btn);
  }

  function setActivePoiUI(poi) {
    activePoiId = poi.id;
    for (const [id, btn] of poiButtons) {
      btn.classList.toggle('active', id === poi.id);
    }
    infoKeyEl.textContent = poi.key;
    infoZoneEl.textContent = poi.zone;
    infoTitleEl.textContent = poi.name;
    infoDescEl.textContent = poi.desc;
  }
  setActivePoiUI(POIS[0]);

  function syncOrbitButtonUI() {
    btnOrbit.classList.toggle('active', autoOrbit);
    iconPause.style.display = autoOrbit ? '' : 'none';
    iconPlay.style.display = autoOrbit ? 'none' : '';
    lblOrbit.textContent = autoOrbit ? 'Orbiting' : 'Paused';
  }

  function setPanelOpen(open) {
    panelOpen = open;
    hud.classList.toggle('panel-open', open);
    btnPanelToggle.classList.toggle('active', open);
  }
  btnPanelToggle.classList.toggle('active', panelOpen);

  function clampGoal() {
    goal.target.x = clamp(goal.target.x, TARGET_BOUNDS.minX, TARGET_BOUNDS.maxX);
    goal.target.y = clamp(goal.target.y, TARGET_BOUNDS.minY, TARGET_BOUNDS.maxY);
    goal.target.z = clamp(goal.target.z, TARGET_BOUNDS.minZ, TARGET_BOUNDS.maxZ);
    goal.pitch = clamp(goal.pitch, TARGET_BOUNDS.minPitch, TARGET_BOUNDS.maxPitch);
    goal.distance = clamp(goal.distance, TARGET_BOUNDS.minDist, TARGET_BOUNDS.maxDist);
  }

  function interruptAutoOrbit() {
    if (autoOrbit) {
      autoOrbit = false;
      orbitCustomAnchor = null;
      syncOrbitButtonUI();
    }
    flyAnim = null;
  }

  function flyToPose(targetVec, yaw, pitch, distance, duration = 1.75, onDone = null) {
    autoOrbit = false;
    orbitCustomAnchor = null;
    syncOrbitButtonUI();
    flyAnim = {
      elapsed: 0,
      duration,
      fromTarget: cur.target.clone(),
      toTarget: targetVec.clone(),
      fromYaw: cur.yaw,
      dYaw: shortestAngleDelta(cur.yaw, yaw),
      fromPitch: cur.pitch,
      toPitch: pitch,
      fromLnDist: Math.log(cur.distance),
      toLnDist: Math.log(clamp(distance, TARGET_BOUNDS.minDist, TARGET_BOUNDS.maxDist)),
      onDone,
    };
  }

  function flyToPoi(id) {
    const poi = POIS.find((p) => p.id === id);
    if (!poi) return;
    setActivePoiUI(poi);
    const toTarget = new THREE.Vector3(poi.target[0], poi.target[1], poi.target[2]);
    // On mobile collapse bottom sheet after picking a POI so user enjoys the view!
    if (window.innerWidth <= 768 && panelOpen) {
      setPanelOpen(false);
    }
    flyToPose(toTarget, poi.yaw, poi.pitch, poi.distance, 1.8, () => {
      if (poi.resumeOrbit) {
        autoOrbit = true;
        orbitCustomAnchor = null;
        syncOrbitButtonUI();
      }
    });
  }

  function toggleAutoOrbit(currentSimTime) {
    flyAnim = null;
    autoOrbit = !autoOrbit;
    if (autoOrbit) {
      // Smoothly resume gentle orbit right from the current pose (no jarring snap!)
      orbitResumeTime = currentSimTime;
      orbitCustomAnchor = {
        target: cur.target.clone(),
        yaw: cur.yaw,
        pitch: cur.pitch,
        distance: cur.distance,
      };
    } else {
      goal.target.copy(cur.target);
      goal.yaw = cur.yaw;
      goal.pitch = cur.pitch;
      goal.distance = cur.distance;
    }
    syncOrbitButtonUI();
  }

  // UI Button Listeners
  let lastSimTime = 0;
  btnOrbit.addEventListener('click', () => toggleAutoOrbit(lastSimTime));
  btnPanelToggle.addEventListener('click', () => setPanelOpen(!panelOpen));
  btnPanelClose.addEventListener('click', () => setPanelOpen(false));
  btnHelp.addEventListener('click', () => {
    const vis = helpOverlay.classList.toggle('visible');
    btnHelp.classList.toggle('active', vis);
  });
  btnHelpClose.addEventListener('click', () => {
    helpOverlay.classList.remove('visible');
    btnHelp.classList.remove('active', false);
  });
  btnCompass.addEventListener('click', () => {
    flyToPose(cur.target, 0.0, cur.pitch, cur.distance, 0.9);
  });

  // Keyboard Navigation
  const keysDown = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const code = e.code;
    const key = e.key;

    if (key === ' ' || code === 'Space') {
      e.preventDefault();
      toggleAutoOrbit(lastSimTime);
      return;
    }
    if (key === 'h' || key === 'H') {
      const vis = helpOverlay.classList.toggle('visible');
      btnHelp.classList.toggle('active', vis);
      return;
    }
    if (key === 'Escape') {
      if (helpOverlay.classList.contains('visible')) {
        helpOverlay.classList.remove('visible');
        btnHelp.classList.remove('active', false);
      } else {
        flyToPoi('overview');
      }
      return;
    }
    // Numeric POI shortcuts 1..9 and 0
    if (/^[0-9]$/.test(key)) {
      const poi = POIS.find((p) => p.key === key);
      if (poi) {
        e.preventDefault();
        flyToPoi(poi.id);
      }
      return;
    }

    keysDown.add(code);
    keysDown.add(key.toLowerCase());
  });

  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
    keysDown.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => keysDown.clear());

  // Mouse & Touch Controls
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -3);

  let dragMode = null; // 'orbit' | 'pan'
  let prevX = 0, prevY = 0;

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0 && !e.shiftKey) {
      dragMode = 'orbit';
    } else if (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) {
      dragMode = 'pan';
    }
    prevX = e.clientX;
    prevY = e.clientY;
    interruptAutoOrbit();
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragMode) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;

    if (dragMode === 'orbit') {
      goal.yaw -= dx * 0.0055;
      goal.pitch += dy * 0.0048;
      clampGoal();
    } else if (dragMode === 'pan') {
      const panScale = goal.distance * 0.0014;
      const rightX = Math.cos(goal.yaw);
      const rightZ = -Math.sin(goal.yaw);
      const fwdX = -Math.sin(goal.yaw);
      const fwdZ = -Math.cos(goal.yaw);
      goal.target.x += (-dx * rightX + dy * fwdX) * panScale;
      goal.target.z += (-dx * rightZ + dy * fwdZ) * panScale;
      clampGoal();
    }
  });

  window.addEventListener('mouseup', () => { dragMode = null; });

  // Wheel Zoom toward cursor!
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    interruptAutoOrbit();
    const zoomFactor = Math.exp(clamp(e.deltaY, -240, 240) * 0.0012);
    const oldDist = goal.distance;
    const newDist = clamp(oldDist * zoomFactor, TARGET_BOUNDS.minDist, TARGET_BOUNDS.maxDist);
    goal.distance = newDist;

    // Shift focus subtly toward cursor point on ground plane when zooming in
    if (newDist < oldDist) {
      const rect = canvas.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hitPt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
        const pull = (1 - newDist / oldDist) * 0.45;
        goal.target.lerp(hitPt, clamp(pull, 0, 0.25));
      }
    }
    clampGoal();
  }, { passive: false });

  // Double-Click to Focus smoothly on clicked voxel point!
  canvas.addEventListener('dblclick', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    let focusPt = null;
    for (const h of hits) {
      if (h.object.name === 'blue-hour-sky') continue;
      if (h.object.isSprite) continue;
      focusPt = h.point.clone();
      break;
    }
    if (!focusPt) {
      focusPt = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(groundPlane, focusPt)) return;
    }
    focusPt.x = clamp(focusPt.x, TARGET_BOUNDS.minX, TARGET_BOUNDS.maxX);
    focusPt.y = clamp(focusPt.y, TARGET_BOUNDS.minY, TARGET_BOUNDS.maxY);
    focusPt.z = clamp(focusPt.z, TARGET_BOUNDS.minZ, TARGET_BOUNDS.maxZ);
    const nextDist = clamp(cur.distance * 0.65, 38, 130);
    flyToPose(focusPt, cur.yaw, Math.max(0.24, cur.pitch), nextDist, 1.35);
  });

  // Touch Controls (1-finger orbit, 2-finger pinch zoom + drag pan)
  const touches = new Map();
  let lastPinchDist = 0;
  let lastMidX = 0, lastMidY = 0;

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    interruptAutoOrbit();
    for (const t of e.changedTouches) touches.set(t.identifier, { x: t.clientX, y: t.clientY });
    if (touches.size === 2) {
      const [a, b] = Array.from(touches.values());
      lastPinchDist = Math.hypot(b.x - a.x, b.y - a.y);
      lastMidX = (a.x + b.x) * 0.5;
      lastMidY = (a.y + b.y) * 0.5;
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (touches.size === 1 && e.touches.length === 1) {
      const t = e.touches[0];
      const prev = touches.get(t.identifier);
      if (prev) {
        goal.yaw -= (t.clientX - prev.x) * 0.0062;
        goal.pitch += (t.clientY - prev.y) * 0.0052;
        clampGoal();
        prev.x = t.clientX;
        prev.y = t.clientY;
      }
    } else if (e.touches.length >= 2) {
      const a = e.touches[0], b = e.touches[1];
      const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
      const midX = (a.clientX + b.clientX) * 0.5;
      const midY = (a.clientY + b.clientY) * 0.5;
      if (lastPinchDist > 5) {
        goal.distance = clamp(goal.distance * (lastPinchDist / Math.max(5, dist)), TARGET_BOUNDS.minDist, TARGET_BOUNDS.maxDist);
      }
      const dx = midX - lastMidX;
      const dy = midY - lastMidY;
      const panScale = goal.distance * 0.0018;
      const rightX = Math.cos(goal.yaw), rightZ = -Math.sin(goal.yaw);
      const fwdX = -Math.sin(goal.yaw), fwdZ = -Math.cos(goal.yaw);
      goal.target.x += (-dx * rightX + dy * fwdX) * panScale;
      goal.target.z += (-dx * rightZ + dy * fwdZ) * panScale;
      clampGoal();
      lastPinchDist = dist;
      lastMidX = midX;
      lastMidY = midY;
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) touches.delete(t.identifier);
    lastPinchDist = 0;
  });

  // Resize Handler
  window.addEventListener('resize', () => {
    onResize(window.innerWidth, window.innerHeight);
  });

  // Per-Frame Update in Live Mode
  function update(dt, simTime) {
    lastSimTime = simTime;
    const clampedDt = Math.min(dt, 0.08);

    // 1. Process held navigation keys
    const boost = (keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || keysDown.has('shift')) ? 2.4 : 1.0;
    let panFwd = 0, panRight = 0, dYaw = 0, dPitch = 0, dAlt = 0, dZoom = 0;

    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) panFwd += 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) panFwd -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) panRight += 1;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) panRight -= 1;
    if (keysDown.has('KeyQ')) dYaw -= 1;
    if (keysDown.has('KeyE')) dYaw += 1;
    if (keysDown.has('KeyR')) dPitch += 1;
    if (keysDown.has('KeyF')) dPitch -= 1;
    if (keysDown.has('KeyT')) dAlt += 1;
    if (keysDown.has('KeyG')) dAlt -= 1;
    if (keysDown.has('Equal') || keysDown.has('NumpadAdd') || keysDown.has('+')) dZoom -= 1;
    if (keysDown.has('Minus') || keysDown.has('NumpadSubtract') || keysDown.has('-')) dZoom += 1;

    if (panFwd || panRight || dYaw || dPitch || dAlt || dZoom) {
      interruptAutoOrbit();
      const panSpeed = cur.distance * 0.56 * boost * clampedDt;
      const fwdX = -Math.sin(cur.yaw), fwdZ = -Math.cos(cur.yaw);
      const rightX = Math.cos(cur.yaw), rightZ = -Math.sin(cur.yaw);
      goal.target.x += (panFwd * fwdX + panRight * rightX) * panSpeed;
      goal.target.z += (panFwd * fwdZ + panRight * rightZ) * panSpeed;
      goal.target.y += dAlt * cur.distance * 0.28 * boost * clampedDt;
      goal.yaw += dYaw * 1.15 * boost * clampedDt;
      goal.pitch += dPitch * 0.85 * boost * clampedDt;
      if (dZoom !== 0) {
        goal.distance *= Math.exp(dZoom * 1.05 * boost * clampedDt);
      }
      clampGoal();
    }

    // 2. Update camera pose from fly-to, auto-orbit, or smooth damping
    if (flyAnim) {
      flyAnim.elapsed += clampedDt;
      const t = clamp(flyAnim.elapsed / flyAnim.duration, 0, 1);
      const k = easeInOutCubic(t);
      cur.target.lerpVectors(flyAnim.fromTarget, flyAnim.toTarget, k);
      cur.yaw = flyAnim.fromYaw + flyAnim.dYaw * k;
      cur.pitch = lerp(flyAnim.fromPitch, flyAnim.toPitch, k);
      cur.distance = Math.exp(lerp(flyAnim.fromLnDist, flyAnim.toLnDist, k));

      goal.target.copy(cur.target);
      goal.yaw = cur.yaw;
      goal.pitch = cur.pitch;
      goal.distance = cur.distance;

      if (t >= 1) {
        const done = flyAnim.onDone;
        flyAnim = null;
        if (done) done();
      }
    } else if (autoOrbit) {
      if (!orbitCustomAnchor) {
        // Standard seamless 12s Harbor loop
        const u = ((simTime % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION / LOOP_DURATION;
        const p = evalHarborOrbit(u);
        cur.target.copy(p.target);
        cur.yaw = p.yaw;
        cur.pitch = p.pitch;
        cur.distance = p.distance;
      } else {
        // Gentle resumed orbit from custom pose!
        const dtOrbit = simTime - orbitResumeTime;
        const ang = (dtOrbit / LOOP_DURATION) * Math.PI * 2;
        cur.target.copy(orbitCustomAnchor.target);
        cur.yaw = orbitCustomAnchor.yaw + Math.sin(ang) * 0.349066;
        cur.pitch = clamp(orbitCustomAnchor.pitch + Math.sin(ang) * 0.025, TARGET_BOUNDS.minPitch, TARGET_BOUNDS.maxPitch);
        cur.distance = clamp(orbitCustomAnchor.distance - Math.sin(ang) * 6.0, TARGET_BOUNDS.minDist, TARGET_BOUNDS.maxDist);
      }
      goal.target.copy(cur.target);
      goal.yaw = cur.yaw;
      goal.pitch = cur.pitch;
      goal.distance = cur.distance;
    } else {
      // Smooth exponential damping
      const damp = 1 - Math.exp(-9.5 * clampedDt);
      cur.target.lerp(goal.target, damp);
      cur.yaw += (goal.yaw - cur.yaw) * damp;
      cur.pitch += (goal.pitch - cur.pitch) * damp;
      cur.distance += (goal.distance - cur.distance) * damp;
    }

    // 3. Apply frustum view offset when side panel is open on wide viewports (> 768px)
    const wide = window.innerWidth > 768;
    const desiredBlend = (wide && panelOpen) ? 1.0 : 0.0;
    panelOffsetBlend += (desiredBlend - panelOffsetBlend) * (1 - Math.exp(-10 * clampedDt));
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (panelOffsetBlend > 0.002 && wide) {
      // Positive X viewOffset shifts the projected image LEFT into the unobstructed canvas area!
      const shiftX = Math.round(326 * 0.5 * panelOffsetBlend);
      camera.setViewOffset(w, h, shiftX, 0, w, h);
    } else {
      camera.clearViewOffset();
    }

    applySphericalPose(camera, cur.target, cur.yaw, cur.pitch, cur.distance);

    // 4. Rotate Compass SVG so N points true North (-Z)
    const deg = (cur.yaw * 180) / Math.PI;
    compassSvg.style.transform = `rotate(${deg.toFixed(2)}deg)`;
  }

  // Expose light inspection handle in live mode for automated Playwright testing
  window.__nycLive = {
    getState: () => ({
      activePoiId,
      autoOrbit,
      panelOpen,
      helpOpen: helpOverlay.classList.contains('visible'),
      target: [cur.target.x, cur.target.y, cur.target.z],
      yaw: cur.yaw,
      pitch: cur.pitch,
      distance: cur.distance,
      viewOffsetX: camera.view ? camera.view.offsetX : 0,
    }),
    flyToPoi,
  };

  return { update };
}
