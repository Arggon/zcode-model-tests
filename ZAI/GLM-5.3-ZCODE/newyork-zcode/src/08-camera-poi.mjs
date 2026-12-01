/* ============================================================
   08-camera-poi: Pose orbital del bucle de 12 s, lista de los
   10 Puntos de Interés (POIs) y cámara interactiva amortiguada
   (teclado, ratón, táctil, vuelo logarítmico y viewOffset).
   ============================================================ */

/* Pose del bucle panorámico de 12 s:
   - Barre ~40° en yaw (±20° = ±0.35 rad) alrededor del sur/puerto
   - Push-in y pullback sutil + leve alabeo de pitch
   - Velocidad y posición idénticas en t=0 y t=12 (sin costura) */
const LOOP_BASE = {
  target: [1.5, 6.5, 6.0],
  yawCenter: 0.22,     // Libertad a la izq (antorcha libre del skyline), WTC centro, Puente+DUMBO der, ESB+Chrysler atrás
  yawAmp: 0.33,        // ~38° de barrido total
  pitchCenter: 0.33,   // ~19° sobre el horizonte: muestra siluetas altas y estratos+cascadas abajo
  pitchAmp: 0.038,
  distCenter: 242,     // encuadre 1:1 con aire arriba del mástil ESB y debajo de la base rocosa + cascadas
  distAmp: 12,
};

function sampleLoopPose(t) {
  const a = (((t % LOOP_DUR) + LOOP_DUR) % LOOP_DUR) / LOOP_DUR * TAU;
  // Usamos sin(a) para yaw (barrido suave con movimiento visible desde el frame 0!)
  // y cos(a) para push-in/pullback y pitch para que describa un suave óvalo cinematográfico
  return {
    tx: LOOP_BASE.target[0] + Math.sin(a) * 2.5,
    ty: LOOP_BASE.target[1] + Math.sin(a * 2) * 0.8,
    tz: LOOP_BASE.target[2] - Math.cos(a) * 2.0,
    yaw:   LOOP_BASE.yawCenter + Math.sin(a) * LOOP_BASE.yawAmp,
    pitch: LOOP_BASE.pitchCenter - Math.cos(a) * LOOP_BASE.pitchAmp,
    dist:  LOOP_BASE.distCenter - Math.cos(a) * LOOP_BASE.distAmp,
  };
}

/* 10 Puntos de Interés oficiales */
const POIS = [
  {
    id: 'overview', key: '1', name: 'Overview (Harbor)', tag: 'Harbor Loop',
    desc: 'Panoramic blue-hour view from New York Harbor: Liberty Island in front, Lower Manhattan and the Brooklyn Bridge mid-ground, Midtown spires rising behind.',
    tx: LOOP_BASE.target[0], ty: LOOP_BASE.target[1], tz: LOOP_BASE.target[2],
    yaw: LOOP_BASE.yawCenter, pitch: LOOP_BASE.pitchCenter, dist: LOOP_BASE.distCenter,
    isOverview: true,
  },
  {
    id: 'liberty', key: '2', name: 'Statue of Liberty', tag: 'Liberty Island',
    desc: 'Oxidized copper statue with seven-ray crown, sculpted robe, tablet, and lit torch atop her stone pedestal inside star-walled Fort Wood.',
    tx: LIBERTY_CX, ty: 22.5, tz: LIBERTY_CZ,
    yaw: 0.28, pitch: 0.22, dist: 38,
  },
  {
    id: 'waterfalls', key: '3', name: 'Harbor Waterfalls', tag: 'Island Lip',
    desc: 'Broad harbor ribbons spilling over layered grey schist, weathered soil, and pale fractured stone strata into glowing mist below the island lip.',
    tx: 4, ty: -14, tz: 74,
    yaw: 0.20, pitch: 0.16, dist: 64,
  },
  {
    id: 'owtc', key: '4', name: 'Lower Manhattan / One WTC', tag: 'Financial District',
    desc: 'Tapered glass faces and slender illuminated spire of One World Trade Center rising above the dense Financial District grid and dark Hudson piers.',
    tx: -6, ty: 28, tz: 16,
    yaw: -0.35, pitch: 0.30, dist: 66,
  },
  {
    id: 'bridge', key: '5', name: 'Brooklyn Bridge', tag: 'East River',
    desc: 'Twin stone towers with paired open Gothic arches, raised timber promenade, amber lamps, looping suspension cables, vertical hangers, and diagonal stays.',
    tx: 28, ty: 14, tz: 15,
    yaw: 0.42, pitch: 0.25, dist: 46,
  },
  {
    id: 'dumbo', key: '6', name: 'DUMBO Waterfront', tag: 'Brooklyn Bank',
    desc: 'Red-brick warehouses, cobbled DUMBO street, waterfront park at the bridge approach, and water taxis slicing past the piers.',
    tx: 43, ty: 8, tz: 19,
    yaw: -0.78, pitch: 0.27, dist: 42,
  },
  {
    id: 'esb', key: '7', name: 'Empire State Building', tag: 'Midtown Core',
    desc: 'Limestone shaft with vertical window bands, stepped Art Deco shoulders, warm-lit crown, and slender mooring mast anchoring Midtown.',
    tx: -5, ty: 44, tz: -34,
    yaw: 0.42, pitch: 0.24, dist: 84,
  },
  {
    id: 'chrysler', key: '8', name: 'Chrysler Building', tag: 'East Midtown',
    desc: 'Iconic silver Art Deco terraced crown with stacked luminous triangular windows, corner eagles, and narrow stainless spire.',
    tx: 14, ty: 39, tz: -37,
    yaw: 0.56, pitch: 0.24, dist: 68,
  },
  {
    id: 'timessq', key: '9', name: 'Times Square', tag: 'Broadway Diagonal',
    desc: 'Broadway cutting diagonally through Midtown with the glowing red TKTS steps, animated LED billboards, pedestrian plaza, and yellow cabs.',
    tx: -11, ty: 8, tz: -44,
    yaw: 2.86, pitch: 0.56, dist: 28,
  },
  {
    id: 'centralpark', key: '0', name: 'Central Park (Bow Bridge)', tag: 'Uptown Oasis',
    desc: 'Elongated autumn oasis framed by layered foliage, curving park paths, still lake waters, and the pale arch of Bow Bridge.',
    tx: -1, ty: 4, tz: -73,
    yaw: 2.84, pitch: 0.56, dist: 38,
  },
];

function applyPoseToCamera(camera, pose) {
  const cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
  const sy = Math.sin(pose.yaw), cy = Math.cos(pose.yaw);
  camera.position.set(
    pose.tx + pose.dist * cp * sy,
    pose.ty + pose.dist * sp,
    pose.tz + pose.dist * cp * cy
  );
  camera.lookAt(pose.tx, pose.ty, pose.tz);
}

/* Controlador de cámara interactiva (solo instanciado cuando !RENDER_MODE) */
class InteractiveCamera {
  constructor(THREE, camera, domElement, pickTargets, onChange) {
    this.THREE = THREE;
    this.camera = camera;
    this.el = domElement;
    this.pickTargets = pickTargets;
    this.onChange = onChange;

    const p0 = sampleLoopPose(0);
    this.cur = { ...p0 };
    this.dst = { ...p0 };

    this.autoOrbit = true;
    this.orbitTime = 0;
    this.orbitOffset = { tx: 0, ty: 0, tz: 0, yaw: 0, pitch: 0, dist: 0 };
    this.activePoiId = 'overview';

    // Estado de vuelo animado a POI
    this.fly = null; // { t, dur, from, to, logD0, logD1, poiId, resumeOrbit }

    // Entrada de teclado / puntero
    this.keys = new Set();
    this.pointers = new Map();
    this.dragMode = null;
    this.lastPt = null;
    this.pinchDist = 0;
    this.pinchMid = null;
    this.panelOffsetPx = 0;

    this.raycaster = new THREE.Raycaster();
    this._bindEvents();
  }

  _clampDst() {
    this.dst.tx = clamp(this.dst.tx, -46, 54);
    this.dst.ty = clamp(this.dst.ty, -28, 62);
    this.dst.tz = clamp(this.dst.tz, -90, 74);
    this.dst.pitch = clamp(this.dst.pitch, -0.35, 1.38);
    this.dst.dist = clamp(this.dst.dist, 16, 265);
  }

  _cancelAutoAndFly() {
    if (this.autoOrbit || this.fly) {
      this.autoOrbit = false;
      this.fly = null;
      this.dst = { ...this.cur };
      this._notify();
    }
  }

  _notify() {
    if (this.onChange) this.onChange({
      autoOrbit: this.autoOrbit,
      activePoiId: this.activePoiId,
      yaw: this.cur.yaw,
    });
  }

  /* Vuela suavemente (1.75 s) a un POI por id con yaw más corto y zoom logarítmico */
  flyToPoi(id) {
    const poi = POIS.find(p => p.id === id);
    if (!poi) return;
    this.activePoiId = poi.id;
    const to = poi.isOverview ? sampleLoopPose(this.orbitTime) : {
      tx: poi.tx, ty: poi.ty, tz: poi.tz,
      yaw: poi.yaw, pitch: poi.pitch, dist: poi.dist,
    };
    this.autoOrbit = false;
    this.fly = {
      t: 0,
      dur: 1.75,
      from: { ...this.cur },
      to,
      dYaw: shortestArc(this.cur.yaw, to.yaw),
      logD0: Math.log(Math.max(10, this.cur.dist)),
      logD1: Math.log(Math.max(10, to.dist)),
      resumeOrbit: !!poi.isOverview,
    };
    this._notify();
  }

  /* Pausa o reanuda suavemente la auto-órbita desde la pose actual sin saltos */
  toggleAutoOrbit() {
    if (this.autoOrbit) {
      this.autoOrbit = false;
      this.dst = { ...this.cur };
    } else {
      this.fly = null;
      const base = sampleLoopPose(this.orbitTime);
      // Guardar desplazamiento respecto a la órbita base para continuar desde la pose actual sin tirón
      this.orbitOffset = {
        tx: this.cur.tx - base.tx,
        ty: this.cur.ty - base.ty,
        tz: this.cur.tz - base.tz,
        yaw: shortestArc(base.yaw, this.cur.yaw),
        pitch: this.cur.pitch - base.pitch,
        dist: this.cur.dist - base.dist,
      };
      this.autoOrbit = true;
    }
    this._notify();
  }

  setPanelOffset(px) {
    this.panelOffsetPx = px;
  }

  applyViewOffset(width, height) {
    if (this.panelOffsetPx > 0 && width >= 820) {
      // Desplazar el centro visual de la cámara hacia la mitad del área despejada a la izquierda del panel
      this.camera.setViewOffset(width, height, this.panelOffsetPx * 0.5, 0, width, height);
    } else {
      this.camera.clearViewOffset();
    }
  }

  _bindEvents() {
    const el = this.el;
    el.addEventListener('contextmenu', e => e.preventDefault());

    // Ratón y táctil con Pointer Events unificados
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        this.dragMode = (e.button === 2 || e.button === 1 || e.ctrlKey || e.shiftKey) ? 'pan' : 'orbit';
        this.lastPt = { x: e.clientX, y: e.clientY };
      } else if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        this.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        this.dragMode = 'pinch';
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.dragMode === 'pinch' && this.pointers.size === 2) {
        this._cancelAutoAndFly();
        const pts = [...this.pointers.values()];
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        if (this.pinchDist > 4) {
          this.dst.dist *= clamp(this.pinchDist / Math.max(4, d), 0.75, 1.35);
        }
        this._panScreenDelta(mid.x - this.pinchMid.x, mid.y - this.pinchMid.y);
        this.pinchDist = d;
        this.pinchMid = mid;
        this._clampDst();
        return;
      }

      if (!this.lastPt) return;
      const dx = e.clientX - this.lastPt.x;
      const dy = e.clientY - this.lastPt.y;
      this.lastPt = { x: e.clientX, y: e.clientY };
      if (Math.abs(dx) + Math.abs(dy) < 0.5) return;

      this._cancelAutoAndFly();
      if (this.dragMode === 'orbit') {
        this.dst.yaw -= dx * 0.0052;
        this.dst.pitch += dy * 0.0046;
      } else if (this.dragMode === 'pan') {
        this._panScreenDelta(dx, dy);
      }
      this._clampDst();
    });

    const endPtr = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2 && this.dragMode === 'pinch') this.dragMode = null;
      if (this.pointers.size === 0) { this.dragMode = null; this.lastPt = null; }
    };
    el.addEventListener('pointerup', endPtr);
    el.addEventListener('pointercancel', endPtr);

    // Rueda del ratón: zoom suave hacia el cursor
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this._cancelAutoAndFly();
      const factor = Math.exp(clamp(e.deltaY, -180, 180) * 0.0014);
      const oldDist = this.dst.dist;
      const newDist = clamp(oldDist * factor, 16, 265);
      // Empujar sutilmente el objetivo hacia el punto bajo el cursor al acercar
      if (newDist < oldDist) {
        const hit = this._pickPlaneOrMesh(e.clientX, e.clientY, false);
        if (hit) {
          const blend = clamp((1 - newDist / oldDist) * 0.38, 0, 0.25);
          this.dst.tx = lerp(this.dst.tx, hit.x, blend);
          this.dst.ty = lerp(this.dst.ty, hit.y, blend * 0.5);
          this.dst.tz = lerp(this.dst.tz, hit.z, blend);
        }
      }
      this.dst.dist = newDist;
      this._clampDst();
    }, { passive: false });

    // Doble clic: enfocar el punto del diorama bajo el cursor
    el.addEventListener('dblclick', (e) => {
      const hit = this._pickPlaneOrMesh(e.clientX, e.clientY, true);
      if (!hit) return;
      this.autoOrbit = false;
      const targetDist = clamp(this.cur.dist * 0.62, 26, 130);
      this.fly = {
        t: 0, dur: 1.15,
        from: { ...this.cur },
        to: {
          tx: clamp(hit.x, -46, 54),
          ty: clamp(hit.y + 4, -24, 58),
          tz: clamp(hit.z, -90, 74),
          yaw: this.cur.yaw,
          pitch: clamp(this.cur.pitch, 0.16, 0.8),
          dist: targetDist,
        },
        dYaw: 0,
        logD0: Math.log(this.cur.dist),
        logD1: Math.log(targetDist),
        resumeOrbit: false,
      };
      this._notify();
    });

    // Teclado global
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key;
      const code = e.code;

      // Atajos numéricos 1..9, 0 → POIs
      if (k >= '0' && k <= '9' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const poi = POIS.find(p => p.key === k);
        if (poi) { e.preventDefault(); this.flyToPoi(poi.id); }
        return;
      }
      if (k === 'Escape') { e.preventDefault(); this.flyToPoi('overview'); return; }
      if (code === 'Space') { e.preventDefault(); this.toggleAutoOrbit(); return; }
      if (k === 'h' || k === 'H') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('ny:toggle-help'));
        return;
      }

      const navCodes = new Set([
        'KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
        'KeyQ','KeyE','KeyR','KeyF','KeyT','KeyG','Equal','Minus','NumpadAdd','NumpadSubtract',
        'ShiftLeft','ShiftRight',
      ]);
      if (navCodes.has(code)) {
        if (code.startsWith('Arrow')) e.preventDefault();
        this.keys.add(code);
        if (code !== 'ShiftLeft' && code !== 'ShiftRight') this._cancelAutoAndFly();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  _panScreenDelta(dx, dy) {
    const scale = this.dst.dist * 0.00145;
    const sy = Math.sin(this.dst.yaw), cy = Math.cos(this.dst.yaw);
    // Vector derecha (cy, -sy) y adelante proyectado en XZ (-sy, -cy)
    this.dst.tx += (-dx * cy - dy * sy) * scale;
    this.dst.tz += ( dx * sy - dy * cy) * scale;
  }

  _pickPlaneOrMesh(clientX, clientY, useMesh) {
    const r = this.el.getBoundingClientRect();
    const nx = ((clientX - r.left) / r.width) * 2 - 1;
    const ny = -((clientY - r.top) / r.height) * 2 + 1;
    this.raycaster.setFromCamera({ x: nx, y: ny }, this.camera);
    if (useMesh && this.pickTargets.length) {
      const hits = this.raycaster.intersectObjects(this.pickTargets, false);
      if (hits.length) return hits[0].point;
    }
    const plane = new this.THREE.Plane(new this.THREE.Vector3(0, 1, 0), -this.cur.ty);
    const out = new this.THREE.Vector3();
    return this.raycaster.ray.intersectPlane(plane, out);
  }

  update(dt, sceneTime) {
    this.orbitTime = sceneTime;
    const safeDt = Math.min(dt, 0.06);

    if (this.fly) {
      this.fly.t += safeDt;
      const p = clamp(this.fly.t / this.fly.dur, 0, 1);
      const e = easeInOut(p);
      const to = this.fly.resumeOrbit ? sampleLoopPose(sceneTime) : this.fly.to;
      const dYaw = this.fly.resumeOrbit ? shortestArc(this.fly.from.yaw, to.yaw) : this.fly.dYaw;
      this.cur.tx = lerp(this.fly.from.tx, to.tx, e);
      this.cur.ty = lerp(this.fly.from.ty, to.ty, e);
      this.cur.tz = lerp(this.fly.from.tz, to.tz, e);
      this.cur.yaw = this.fly.from.yaw + dYaw * e;
      this.cur.pitch = lerp(this.fly.from.pitch, to.pitch, e);
      this.cur.dist = Math.exp(lerp(this.fly.logD0, Math.log(Math.max(10, to.dist)), e));
      this.dst = { ...this.cur };
      if (p >= 1) {
        const res = this.fly.resumeOrbit;
        this.fly = null;
        if (res) {
          this.orbitOffset = { tx: 0, ty: 0, tz: 0, yaw: 0, pitch: 0, dist: 0 };
          this.autoOrbit = true;
          this._notify();
        }
      }
      applyPoseToCamera(this.camera, this.cur);
      return;
    }

    if (this.autoOrbit) {
      const b = sampleLoopPose(sceneTime);
      this.cur.tx = b.tx + this.orbitOffset.tx;
      this.cur.ty = b.ty + this.orbitOffset.ty;
      this.cur.tz = b.tz + this.orbitOffset.tz;
      this.cur.yaw = b.yaw + this.orbitOffset.yaw;
      this.cur.pitch = clamp(b.pitch + this.orbitOffset.pitch, -0.35, 1.38);
      this.cur.dist = clamp(b.dist + this.orbitOffset.dist, 16, 265);
      this.dst = { ...this.cur };
      applyPoseToCamera(this.camera, this.cur);
      return;
    }

    // Procesar teclado continuo (velocidad proporcional a distancia; Shift ×2.4)
    const boost = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? 2.4 : 1.0;
    const panSpd = this.dst.dist * 0.58 * boost * safeDt;
    const altSpd = this.dst.dist * 0.36 * boost * safeDt;
    const rotSpd = 1.05 * boost * safeDt;
    const zoomSpd = 0.85 * boost * safeDt;

    const sy = Math.sin(this.dst.yaw), cy = Math.cos(this.dst.yaw);
    let fwd = 0, right = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp'))    fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown'))  fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft'))  right -= 1;
    if (fwd !== 0 || right !== 0) {
      this.dst.tx += (-sy * fwd + cy * right) * panSpd;
      this.dst.tz += (-cy * fwd - sy * right) * panSpd;
    }
    if (this.keys.has('KeyQ')) this.dst.yaw -= rotSpd;
    if (this.keys.has('KeyE')) this.dst.yaw += rotSpd;
    if (this.keys.has('KeyR')) this.dst.pitch += rotSpd * 0.72;
    if (this.keys.has('KeyF')) this.dst.pitch -= rotSpd * 0.72;
    if (this.keys.has('KeyT')) this.dst.ty += altSpd;
    if (this.keys.has('KeyG')) this.dst.ty -= altSpd;
    if (this.keys.has('Equal') || this.keys.has('NumpadAdd'))      this.dst.dist *= Math.exp(-zoomSpd);
    if (this.keys.has('Minus') || this.keys.has('NumpadSubtract')) this.dst.dist *= Math.exp( zoomSpd);

    this._clampDst();

    // Amortiguación exponencial suave
    const damp = 1 - Math.exp(-9.5 * safeDt);
    this.cur.tx = lerp(this.cur.tx, this.dst.tx, damp);
    this.cur.ty = lerp(this.cur.ty, this.dst.ty, damp);
    this.cur.tz = lerp(this.cur.tz, this.dst.tz, damp);
    this.cur.yaw += shortestArc(this.cur.yaw, this.dst.yaw) * damp;
    this.cur.pitch = lerp(this.cur.pitch, this.dst.pitch, damp);
    this.cur.dist = Math.exp(lerp(Math.log(this.cur.dist), Math.log(this.dst.dist), damp));

    applyPoseToCamera(this.camera, this.cur);
  }
}
