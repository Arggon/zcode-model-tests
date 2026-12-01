// ============================================================================
// 90_dynamic.js — everything that moves, as pure functions of t (12 s loop):
// traffic on a fixed-step simulation recorded into a periodic table, boats and
// their wakes, pedestrians, gulls, traffic lights, animated Times Square signs.
// ============================================================================
// ---- polyline routes (closed, arc-length parameterised) -------------------------------
class Route {
  constructor(pts, y = GY + 0.02) {
    this.pts = pts; this.y = y; this.cum = [0];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; this.cum.push(this.cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    this.len = this.cum[pts.length];
  }
  at(s, out) {
    const L = this.len; s = ((s % L) + L) % L;
    let i = 0; while (i < this.pts.length - 1 && this.cum[i + 1] <= s) i++;
    const a = this.pts[i], b = this.pts[(i + 1) % this.pts.length], seg = this.cum[i + 1] - this.cum[i] || 1e-6, u = (s - this.cum[i]) / seg;
    out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.tx = (b[0] - a[0]) / seg; out.tz = (b[1] - a[1]) / seg; out.y = this.y;
    return out;
  }
}
// longest contiguous run of avenue/street cells along a lane
function longestRun(fixed, axis, isA) {
  let best = null, cur = null;
  const lo = axis === 'z' ? GRID.z0 + 1 : GRID.x0 + 1, hi = axis === 'z' ? GRID.z0 + GRID.nz - 1 : GRID.x0 + GRID.nx - 1;
  for (let v = lo; v < hi; v++) {
    const x = axis === 'z' ? fixed : v, z = axis === 'z' ? v : fixed;
    const r = ROAD[mIdx(x, z)], ok = isA ? (r === 1 || r === 2 || r === 5 || r === 6) : (r === 3 || r === 4 || r === 5 || r === 7);
    if (ok) { if (!cur) cur = [v, v]; else cur[1] = v; }
    else if (cur) { if (!best || cur[1] - cur[0] > best[1] - best[0]) best = cur; cur = null; }
  }
  if (cur && (!best || cur[1] - cur[0] > best[1] - best[0])) best = cur;
  return best;
}

const TRAFFIC_AVES = [-27, -21, -15, -9, -3, 3, 9, 15, 21];
const TRAFFIC_STREETS = [-76, -60, -44, -28, -4, 12, 26];
const SIG_CYCLE = 6;                                  // divides the 12 s loop
const PLATOON_M = 3, PLATOON_H = 0.9;                 // members per platoon, entry headway (s)
let SIGNALS = [], DIRS = [], TRAFFIC_STATS = {};
// signal state seen by a vehicle class at absolute time t: 'g' | 'y' | 'r'
const signalState = (kind, sig, t) => { const c = (((t + sig.phase) % SIG_CYCLE) + SIG_CYCLE) % SIG_CYCLE; return kind === 'ave' ? (c < 2.7 ? 'g' : c < 3.0 ? 'y' : 'r') : ((c >= 3.0 && c < 5.7) ? 'g' : c >= 5.7 ? 'y' : 'r'); };

// A direction is an open segment: vehicles enter from a tunnel portal at s=0 and leave into one at s=len.
// Platoons enter every SIG_CYCLE seconds → the flow is a 6 s-periodic steady state of identical platoons.
function makeDir(kind, len, posAt, stops, pattern, vmax) {
  return { kind, len, posAt, stops, pattern, vmax, M: pattern.length, prof: null, trip: null, maxTrip: 0 };
}
function buildTrafficRoutes() {
  const aveRun = new Map(), stRun = new Map();
  for (const A of TRAFFIC_AVES) { const r = longestRun(A, 'z', true); if (r && r[1] - r[0] >= 30) aveRun.set(A, r); }
  for (const S of TRAFFIC_STREETS) { const r = longestRun(S, 'x', false); if (r && r[1] - r[0] >= 30) stRun.set(S, r); }
  for (const [A, [zN, zS]] of aveRun) for (const [S, [xW, xE]] of stRun) {
    if (S > zS - 3 || S < zN + 3 || A < xW + 3 || A > xE - 3) continue;
    SIGNALS.push({ A, S, phase: hash2(A, S, 301) * SIG_CYCLE });
  }
  const PATTERNS = [
    [['cab', 0xffc414], ['car', 0xd8dce0], ['cab', 0xffc414]],
    [['cab', 0xffc414], ['bus', 0xe6eaee], ['cab', 0xffc414]],
    [['car', 0x9aa0a8], ['cab', 0xffc414], ['car', 0x1e3f78]],
    [['cab', 0xffc414], ['car', 0x22262c], ['cab', 0xffc414]],
    [['car', 0xa01c1c], ['cab', 0xffc414], ['car', 0xd8dce0]],
  ];
  let pi = 0;
  for (const [A, [zN, zS]] of aveRun) {
    const stops = SIGNALS.filter(g => g.A === A).map(g => ({ s: zS - (g.S + 1.5), sig: g }));
    DIRS.push(makeDir('ave', zS - zN, (s) => [A + 0.35, zS - s, 0, -1], stops, PATTERNS[pi++ % PATTERNS.length], 3.3));
    const stops2 = SIGNALS.filter(g => g.A === A).map(g => ({ s: (g.S - 1.5) - zN, sig: g }));
    DIRS.push(makeDir('ave', zS - zN, (s) => [A - 0.35, zN + s, 0, 1], stops2, PATTERNS[pi++ % PATTERNS.length], 3.3));
  }
  for (const [S, [xW, xE]] of stRun) {
    const stops = SIGNALS.filter(g => g.S === S).map(g => ({ s: (g.A - 1.5) - xW, sig: g }));
    DIRS.push(makeDir('st', xE - xW, (s) => [xW + s, S + 0.35, 1, 0], stops, PATTERNS[pi++ % PATTERNS.length], 3.0));
    const stops2 = SIGNALS.filter(g => g.S === S).map(g => ({ s: xE - (g.A + 1.5), sig: g }));
    DIRS.push(makeDir('st', xE - xW, (s) => [xE - s, S - 0.35, -1, 0], stops2, PATTERNS[pi++ % PATTERNS.length], 3.0));
  }
}
// steady-state simulation of one direction; records one platoon's trip profile (60 Hz)
function simulateDir(d) {
  const dt = 1 / 60, aAcc = 2.6, aDec = 6.0, kindOf = (k) => k === 'bus' ? 2.0 : k === 'cab' ? 3.4 : 2.9;
  const vmaxOf = d.pattern.map(p => kindOf(p[0]) * (0.9 + 0.2 * hash2(d.len, p[0].length, 7)));
  const lenOf = d.pattern.map(p => p[0] === 'bus' ? 2.6 : 1.0);
  const T_total = 420, steps = T_total * 60, warmPlatoons = 38;       // platoon 38 is recorded (warm-up ≥ 220 s)
  const events = []; for (let n = 0; n <= Math.ceil(T_total / SIG_CYCLE); n++) for (let m = 0; m < d.M; m++) events.push({ t: n * SIG_CYCLE + m * PLATOON_H, n, m });
  events.sort((a, b) => a.t - b.t); let ei = 0;
  let cars = [];                                 // kept in descending-s order (no overtaking; entrants join at the back)
  const recN = warmPlatoons, prof = d.pattern.map(() => new Float32Array(200 * 60 + 2)), trip = new Float32Array(d.M).fill(-1);
  const entryStep = new Int32Array(d.M).fill(-1);
  for (let step = 0; step < steps; step++) {
    const t = step * dt;
    while (ei < events.length && events[ei].t <= t + 1e-9) { const e = events[ei++]; const c = { s: 0.25, v: 0, m: e.m, vmax: vmaxOf[e.m], L: lenOf[e.m], n: e.n, done: false }; cars.push(c); if (e.n === recN) entryStep[e.m] = step; }
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]; if (c.done) continue;
      let target = c.vmax;
      for (const st of d.stops) {
        const dd = st.s - c.s; if (dd <= 0.05 || dd > 9) continue;
        const stt = signalState(d.kind, st.sig, t);
        if (stt === 'g') continue;
        const need = (c.v * c.v) / (2 * Math.max(0.05, dd - 0.15));
        if (stt === 'y' && need > 7.5 && dd < 2.5) continue;
        target = Math.min(target, Math.sqrt(2 * aDec * Math.max(0, dd - 0.15)));
      }
      if (i > 0) { const lead = cars[i - 1]; const gap = lead.s - c.s - (lead.L + c.L) / 2; const desired = 0.6 + 0.35 * c.v; target = Math.min(target, Math.max(0, lead.v + 2.5 * (gap - desired))); }   // queue releases with its leader
      c.v += clamp(target - c.v, -aDec * dt, aAcc * dt); if (c.v < 0.02 && target < 0.05) c.v = 0;
      c.s += c.v * dt;
      if (c.n === recN && entryStep[c.m] >= 0 && trip[c.m] < 0) { const k = step - entryStep[c.m]; if (k < prof[c.m].length) prof[c.m][k] = c.s; if (c.s >= d.len - 0.3) trip[c.m] = k * dt; }
      if (c.s >= d.len) c.done = true;
    }
    if (cars.some(c => c.done)) cars = cars.filter(c => !c.done);        // exited vehicles must not block the lane
    if (Array.from(trip).every(x => x >= 0)) break;
  }
  for (let m = 0; m < d.M; m++) if (trip[m] < 0) trip[m] = 150;      // safety: should not happen
  d.prof = prof; d.trip = trip; d.maxTrip = Math.max(...Array.from(trip));
}
function simulateTraffic() {
  const t0 = performance.now();
  for (const d of DIRS) simulateDir(d);
  // Brooklyn Bridge shuttle: closed loop, no signals → uniform speed with platoon spacing that divides the loop
  buildBridgeLoop();
  const stuck = DIRS.map((d, i) => ({ i, len: Math.round(d.len), trip: Array.from(d.trip).map(x => +x.toFixed(1)), firstStop: d.stops.length ? +(d.stops[0].s).toFixed(1) : null, start: d.posAt(0).map(v => +v.toFixed(1)) })).filter(x => x.trip.some(t => t >= 150));
  TRAFFIC_STATS = { dirs: DIRS.length, signals: SIGNALS.length, ms: Math.round(performance.now() - t0), maxTrip: Math.max(...DIRS.map(d => d.maxTrip)), stuck };
}
// ---- Brooklyn Bridge shuttle (closed loop, uniform speed, 6 s-periodic pattern) ----
let BR_LOOP = null;
function buildBridgeLoop() {
  const lane = BR.laneZ, yAt = (lx) => Math.max(GY + 1.5, BR.deckTop(lx));
  const pts = [];
  const seg = (fn, n) => { for (let i = 0; i <= n; i++) pts.push(fn(i / n)); };
  const landM = BR.toWorld(-36, 0, lane), landM2 = BR.toWorld(-36, 0, -lane), landB = BR.toWorld(36, 0, lane), landB2 = BR.toWorld(36, 0, -lane);
  const LW = (lx, lz) => { const p = BR.toWorld(lx, yAt(lx), lz); return [p.x, p.z, p.y]; };
  seg(u => [2.5 - (2.5 - landM.x) * u, -13.3 + (landM.z + 13.3) * u, GY], 3);
  seg(u => { const q = LW(lerp(-36, 36, u), lane); return q; }, 60);
  seg(u => [landB.x + (57.5 - landB.x) * u, landB.z + (43.6 - landB.z) * u, GY], 4);
  seg(u => [57.5, 43.6 - 7.1 * u, GY], 4);
  seg(u => [57.5 - 7 * u, 36.5, GY], 4);
  seg(u => [50.5, 36.5 + 7 * u, GY], 4);
  seg(u => [50.5 - 4.3 * u, 43.5 + (landB2.z - 43.5) * u, GY], 3);
  seg(u => LW(lerp(36, -36, u), -lane), 60);
  seg(u => [landM2.x - (landM2.x - 2.5) * u, landM2.z, GY], 3);
  seg(u => [2.5, landM2.z - (landM2.z + 7.5) * u, GY], 4);
  seg(u => [2.5 - 9 * u, -7.5, GY], 6);
  seg(u => [-6.5, -7.5 - 11 * u, GY], 6);
  seg(u => [-6.5 + 9 * u, -18.5, GY], 6);
  seg(u => [2.5, -18.5 + 5.2 * u, GY], 3);
  const route = new Route(pts, 0);
  const L = route.len, k = Math.max(4, Math.round(L / (3.1 * SIG_CYCLE)));      // platoons on the loop
  const v = L / (k * SIG_CYCLE);                                                  // exactly 6 s-periodic pattern
  BR_LOOP = { route, L, k, v, M: PLATOON_M, pattern: [['cab', 0xffc414], ['car', 0xd8dce0], ['cab', 0xffc414]] };
}
function routeHeight(r, s) {
  const L = r.len; s = ((s % L) + L) % L; let i = 0; while (i < r.pts.length - 1 && r.cum[i + 1] <= s) i++;
  const a = r.pts[i], b = r.pts[(i + 1) % r.pts.length], seg = r.cum[i + 1] - r.cum[i] || 1e-6, u = (s - r.cum[i]) / seg;
  return (a[2] ?? GY) + ((b[2] ?? GY) - (a[2] ?? GY)) * u;
}

// ---- vehicle meshes (one instanced set for everything; count set per frame) ----
let CAR_INST = null;
const _o = { x: 0, z: 0, tx: 0, tz: 1, y: 0 };
function trafficCapacity() {
  let n = 0; for (const d of DIRS) n += (Math.ceil(d.maxTrip / SIG_CYCLE) + 2) * d.M;
  return n + BR_LOOP.k * BR_LOOP.M;
}
function buildVehicleMeshes(group) {
  const cap = trafficCapacity();
  const mk = (geo, mat, n, cast) => { const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = !!cast; im.receiveShadow = false; im.frustumCulled = false; group.add(im); return im; };
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const bodyMat = () => new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 });
  const headMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.6) }), tailMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.25, 0.15) });
  // cars and buses live in separate instanced sets so no index is ever shared by different part layouts
  CAR_INST = { cap, n: 0, body: mk(boxGeo(1, 1, 1), bodyMat(), cap, true), cabin: mk(boxGeo(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.2, metalness: 0.5 }), cap, false), head: mk(boxGeo(1, 1, 1), headMat(), cap * 2, false), tail: mk(boxGeo(1, 1, 1), tailMat(), cap * 2, false) };
  BUS_INST = { cap: 160, n: 0, body: mk(boxGeo(1, 1, 1), bodyMat(), 160, true), stripe: mk(boxGeo(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1f4f9a, roughness: 0.5 }), 160, false), win: mk(boxGeo(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 1.0) }), 160, false), head: mk(boxGeo(1, 1, 1), headMat(), 320, false), tail: mk(boxGeo(1, 1, 1), tailMat(), 320, false) };
  for (const S of [CAR_INST, BUS_INST]) for (const k of ['body', 'cabin', 'stripe', 'win', 'head', 'tail']) {
    const im = S[k]; if (!im) continue;
    for (let i = 0; i < im.count; i++) im.setMatrixAt(i, zero);       // unused instances are invisible regardless of count
    im.instanceMatrix.needsUpdate = true;
    if (k === 'body') { for (let i = 0; i < im.count; i++) im.setColorAt(i, colorOf(0xffffff)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  }
}
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3(), _py = new THREE.Vector3(0, 1, 0);
function putPart(im, i, x, y, z, ry, sx, sy, sz) { _pm.compose(_pv.set(x, y, z), _pq.setFromAxisAngle(_py, ry), _ps.set(sx, sy, sz)); im.setMatrixAt(i, _pm); }
function localOffset(o, fwd, right, up) { return [o.x + o.tx * fwd - o.tz * right, o.y + up, o.z + o.tz * fwd + o.tx * right]; }
function emitVehicle(x, y, z, tx, tz, kind, color) {
  const ry = Math.atan2(tx, tz), o = { x, y, z, tx, tz };
  if (kind === 'bus') {
    const S = BUS_INST; if (S.n >= S.cap) return; const i = S.n++;
    putPart(S.body, i, x, y + 0.34, z, ry, 0.68, 0.62, 2.6);
    putPart(S.stripe, i, x, y + 0.16, z, ry, 0.7, 0.1, 2.62);
    putPart(S.win, i, x, y + 0.52, z, ry, 0.7, 0.16, 2.1);
    const h1 = localOffset(o, 1.3, 0.2, 0.12), h2 = localOffset(o, 1.3, -0.2, 0.12), t1 = localOffset(o, -1.3, 0.22, 0.14), t2 = localOffset(o, -1.3, -0.22, 0.14);
    putPart(S.head, i * 2, h1[0], h1[1], h1[2], ry, 0.1, 0.07, 0.05); putPart(S.head, i * 2 + 1, h2[0], h2[1], h2[2], ry, 0.1, 0.07, 0.05);
    putPart(S.tail, i * 2, t1[0], t1[1], t1[2], ry, 0.08, 0.06, 0.05); putPart(S.tail, i * 2 + 1, t2[0], t2[1], t2[2], ry, 0.08, 0.06, 0.05);
    S.body.setColorAt(i, colorOf(color));
  } else {
    const S = CAR_INST; if (S.n >= S.cap) return; const i = S.n++;
    putPart(S.body, i, x, y + 0.13, z, ry, 0.56, 0.26, 1.0);
    putPart(S.cabin, i, x, y + 0.32, z, ry, 0.5, 0.18, 0.5);
    const h1 = localOffset(o, 0.5, 0.17, 0.1), h2 = localOffset(o, 0.5, -0.17, 0.1), t1 = localOffset(o, -0.5, 0.17, 0.1), t2 = localOffset(o, -0.5, -0.17, 0.1);
    putPart(S.head, i * 2, h1[0], h1[1], h1[2], ry, 0.08, 0.05, 0.04); putPart(S.head, i * 2 + 1, h2[0], h2[1], h2[2], ry, 0.08, 0.05, 0.04);
    putPart(S.tail, i * 2, t1[0], t1[1], t1[2], ry, 0.07, 0.045, 0.04); putPart(S.tail, i * 2 + 1, t2[0], t2[1], t2[2], ry, 0.07, 0.045, 0.04);
    S.body.setColorAt(i, colorOf(color));
  }
}
function updateVehicles(t) {
  CAR_INST.n = 0; BUS_INST.n = 0;
  for (const d of DIRS) {
    const nMax = Math.floor(t / SIG_CYCLE + 1e-6), span = Math.ceil(d.maxTrip / SIG_CYCLE) + 1;
    for (let n = nMax; n >= nMax - span; n--) {
      const th = t - n * SIG_CYCLE; if (th < 0) continue;
      for (let m = 0; m < d.M; m++) {
        const k = Math.floor((th - m * PLATOON_H) * 60 + 1e-6); if (k < 0 || k >= d.trip[m] * 60) continue;
        const s = d.prof[m][Math.min(k, d.prof[m].length - 1)];
        if (s >= d.len) continue;
        const p = d.posAt(s); emitVehicle(p[0], GY + 0.02, p[1], p[2], p[3], d.pattern[m][0], d.pattern[m][1]);
      }
    }
  }
  const B = BR_LOOP, r = B.route, o = { x: 0, z: 0, tx: 0, tz: 1, y: 0 };
  for (let p = 0; p < B.k; p++) for (let m = 0; m < B.M; m++) {
    const s = (p * B.L / B.k + m * 1.7 + B.v * t) % B.L;
    r.at(s, o); emitVehicle(o.x, routeHeight(r, s), o.z, o.tx, o.tz, B.pattern[m][0], B.pattern[m][1]);
  }
  for (const [S, per] of [[CAR_INST, 1], [BUS_INST, 1]]) {
    for (const k of ['body', 'cabin', 'stripe', 'win']) { const im = S[k]; if (!im) continue; im.count = S.n; im.instanceMatrix.needsUpdate = true; }
    for (const k of ['head', 'tail']) { S[k].count = S.n * 2; S[k].instanceMatrix.needsUpdate = true; }
    if (S.n) S.body.instanceColor.needsUpdate = true;
  }
}
// tunnel portals hide the segment ends (twin portals: one per direction)
function buildPortals(group) {
  const parts = [
    new THREE.BoxGeometry(0.14, 1.5, 2.4).translate(-1.0, 0.75, 0), new THREE.BoxGeometry(0.14, 1.5, 2.4).translate(1.0, 0.75, 0),   // side walls
    new THREE.BoxGeometry(2.14, 1.5, 0.14).translate(0, 0.75, -1.13),                                                           // back wall
    new THREE.BoxGeometry(2.3, 0.22, 2.5).translate(0, 1.55, 0),                                                                 // roof slab
  ];
  const geo = mergeGeometries(parts, false);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x6f6b64, roughness: 0.9 }), DIRS.length);
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  DIRS.forEach((d, i) => { const p = d.posAt(0.5); const ry = Math.atan2(p[2], p[3]); putPart(im, i, p[0], GY, p[1], ry, 1, 1, 1); });
  im.instanceMatrix.needsUpdate = true; im.name = 'tunnel-portals'; group.add(im);
  // far-end portals (vehicles disappear into them)
  const im2 = new THREE.InstancedMesh(geo, im.material, DIRS.length); im2.castShadow = true; im2.receiveShadow = true; im2.frustumCulled = false;
  DIRS.forEach((d, i) => { const p = d.posAt(d.len - 0.6); const ry = Math.atan2(p[2], p[3]); putPart(im2, i, p[0], GY, p[1], ry, 1, 1, 1); });
  im2.instanceMatrix.needsUpdate = true; im2.name = 'tunnel-portals-end'; group.add(im2);
}

// ---- traffic lights ----------------------------------------------------------------------------
let PED_INST = null, GULL_INST = null, LIGHT_INST = null, BUS_INST = null;
function buildTrafficLights(group) {
  LIGHT_INST = { n: SIGNALS.length * 2, head: new THREE.InstancedMesh(boxGeo(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: true }), SIGNALS.length * 2), pole: new THREE.InstancedMesh(boxGeo(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2a2c30 }), SIGNALS.length * 2) };
  LIGHT_INST.head.geometry = new THREE.SphereGeometry(0.5, 8, 6);
  SIGNALS.forEach((sg, i) => {
    LIGHT_INST.pole.setMatrixAt(i * 2, new THREE.Matrix4().compose(new THREE.Vector3(sg.A + 1.2, GY + 0.6, sg.S + 1.2), new THREE.Quaternion(), new THREE.Vector3(0.05, 1.2, 0.05)));
    LIGHT_INST.pole.setMatrixAt(i * 2 + 1, new THREE.Matrix4().compose(new THREE.Vector3(sg.A - 1.2, GY + 0.6, sg.S - 1.2), new THREE.Quaternion(), new THREE.Vector3(0.05, 1.2, 0.05)));
    LIGHT_INST.head.setMatrixAt(i * 2, new THREE.Matrix4().compose(new THREE.Vector3(sg.A + 1.2, GY + 1.28, sg.S + 1.2), new THREE.Quaternion(), new THREE.Vector3(0.16, 0.16, 0.16)));
    LIGHT_INST.head.setMatrixAt(i * 2 + 1, new THREE.Matrix4().compose(new THREE.Vector3(sg.A - 1.2, GY + 1.28, sg.S - 1.2), new THREE.Quaternion(), new THREE.Vector3(0.16, 0.16, 0.16)));
  });
  LIGHT_INST.pole.instanceMatrix.needsUpdate = true; LIGHT_INST.head.instanceMatrix.needsUpdate = true;
  LIGHT_INST.pole.frustumCulled = LIGHT_INST.head.frustumCulled = false;
  group.add(LIGHT_INST.pole, LIGHT_INST.head);
}
const _lc = new THREE.Color();
function updateTrafficLights(t) {
  SIGNALS.forEach((sg, i) => {
    const c = (((t + sg.phase) % SIG_CYCLE) + SIG_CYCLE) % SIG_CYCLE;
    const aveCol = c < 2.7 ? 0x30ff60 : c < 3.0 ? 0xffb020 : 0xff2020, stCol = (c >= 3.0 && c < 5.7) ? 0x30ff60 : c >= 5.7 ? 0xffb020 : 0xff2020;
    // the two heads show the avenue state (both faces read the same from above); colour ×1.8 so they bloom
    _lc.setHex(aveCol, THREE.SRGBColorSpace).multiplyScalar(1.15); LIGHT_INST.head.setColorAt(i * 2, _lc);
    _lc.setHex(stCol, THREE.SRGBColorSpace).multiplyScalar(1.15); LIGHT_INST.head.setColorAt(i * 2 + 1, _lc);
  });
  LIGHT_INST.head.instanceColor.needsUpdate = true;
}

// ---- boats -------------------------------------------------------------------------------------
function litWindowsMesh(w, h, d, x, y, z, col = 0xffd9a0, k = 1.6) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHex(col, THREE.SRGBColorSpace).multiplyScalar(k) }));
  m.position.set(x, y, z); return m;
}
function makeFerry() {
  const g = new THREE.Group(); g.name = 'staten-island-ferry';
  const orange = new THREE.MeshStandardMaterial({ color: 0xff5a14, roughness: 0.55 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2ece4, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.5 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(3.2, 0.9, 7.6), orange, 0, 0.45, 0);                       // hull
  add(new THREE.BoxGeometry(2.26, 0.9, 2.26).rotateY(Math.PI / 4), orange, 0, 0.45, 3.8);       // pointed prow (double-ended ferry)
  add(new THREE.BoxGeometry(2.26, 0.9, 2.26).rotateY(Math.PI / 4), orange, 0, 0.45, -3.8);
  add(new THREE.BoxGeometry(3.6, 0.14, 9.4), white, 0, 0.97, 0);                         // main deck lip
  add(new THREE.BoxGeometry(3.0, 0.7, 7.2), orange, 0, 1.4, -0.2);                       // deck house
  add(new THREE.BoxGeometry(3.2, 0.12, 7.6), white, 0, 1.82, -0.2);                      // upper deck lip
  add(new THREE.BoxGeometry(2.6, 0.65, 5.6), orange, 0, 2.2, -0.4);                      // upper cabin
  add(new THREE.BoxGeometry(2.8, 0.12, 5.9), white, 0, 2.6, -0.4);
  add(new THREE.BoxGeometry(1.8, 0.5, 1.6), white, 0, 2.9, 1.6);                        // pilothouse
  add(new THREE.BoxGeometry(0.5, 1.0, 0.6), orange, 0, 3.1, -2.2); add(new THREE.BoxGeometry(0.52, 0.15, 0.62), dark, 0, 3.65, -2.2);   // stacks
  add(new THREE.BoxGeometry(0.5, 0.8, 0.6), orange, 0, 3.0, -1.0); add(new THREE.BoxGeometry(0.52, 0.15, 0.62), dark, 0, 3.45, -1.0);
  add(new THREE.CylinderGeometry(0.03, 0.04, 1.6, 6), dark, 0, 3.9, 1.6);              // mast
  g.add(litWindowsMesh(3.06, 0.3, 6.4, 0, 1.5, -0.2), litWindowsMesh(2.66, 0.28, 5.0, 0, 2.3, -0.4), litWindowsMesh(1.84, 0.3, 1.2, 0, 3.0, 1.6, 0xfff2dc, 1.8));
  const nav = litWindowsMesh(0.1, 0.1, 0.1, -1.0, 3.95, 1.6, 0xff3030, 3.0); g.add(nav); const nav2 = litWindowsMesh(0.1, 0.1, 0.1, 1.0, 3.95, 1.6, 0x30ff60, 3.0); g.add(nav2);
  const top = litWindowsMesh(0.12, 0.12, 0.12, 0, 4.75, 1.6, 0xffffff, 3.5); g.add(top);
  return g;
}
function makeTaxiBoat() {
  const g = new THREE.Group(); g.name = 'water-taxi';
  const white = new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: 0.5 }), blue = new THREE.MeshStandardMaterial({ color: 0x1f5fb8, roughness: 0.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x1a1c22 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(1.4, 0.5, 3.4), blue, 0, 0.25, 0);
  add(new THREE.BoxGeometry(0.98, 0.5, 0.98).rotateY(Math.PI / 4), blue, 0, 0.25, 1.7);
  add(new THREE.BoxGeometry(1.5, 0.08, 3.9), white, 0, 0.54, 0);
  add(new THREE.BoxGeometry(1.3, 0.55, 2.6), white, 0, 0.85, -0.3);
  add(new THREE.BoxGeometry(1.1, 0.35, 1.0), white, 0, 1.3, 0.9);
  add(new THREE.CylinderGeometry(0.02, 0.03, 0.8, 5), dark, 0, 1.85, 0.9);
  g.add(litWindowsMesh(1.34, 0.26, 2.2, 0, 0.95, -0.3), litWindowsMesh(1.14, 0.22, 0.6, 0, 1.36, 0.9, 0xfff2dc, 1.8));
  g.add(litWindowsMesh(0.08, 0.08, 0.08, 0, 2.28, 0.9, 0xffffff, 3.0));
  return g;
}
const BOATS = [];
function makeCurve(points, y = WATER_Y) { return new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], y, p[1])), true, 'centripetal'); }
function buildBoats(group) {
  const ferryCurve = makeCurve([[-44.5, 100], [-49, 110.5], [-62, 111], [-68, 100], [-63, 89.5], [-50, 88], [-38, 80], [-40, 92]]);
  const ferry = makeFerry(); group.add(ferry);
  const fWake = new Wake(scene, 40); HIDE_IN_REFLECTION.push(fWake.mesh);
  BOATS.push({ mesh: ferry, curve: ferryCurve, laps: 1, u0: 0.0, wake: fWake, width: 1.9, y: WATER_Y });
  const taxiCurve = makeCurve([[14, 26], [22, 22], [30, 20], [34, 28], [30, 42], [18, 46], [11, 36]]);
  const taxi = makeTaxiBoat(); group.add(taxi);
  const tWake = new Wake(scene, 30); HIDE_IN_REFLECTION.push(tWake.mesh);
  BOATS.push({ mesh: taxi, curve: taxiCurve, laps: 1, u0: 0.45, wake: tWake, width: 0.9, y: WATER_Y });

}
const _bp = new THREE.Vector3(), _bt = new THREE.Vector3();
function updateBoats(t) {
  for (const b of BOATS) {
    const u = ((b.u0 + t / LOOP * b.laps) % 1 + 1) % 1;
    b.curve.getPointAt(u, _bp); b.curve.getTangentAt(u, _bt);
    // gentle roll/heave, loop-periodic
    const roll = 0.02 * Math.sin(OMEGA * 9 * t + b.u0 * 7), heave = 0.03 * Math.sin(OMEGA * 7 * t + 1.0);
    b.mesh.position.set(_bp.x, b.y + heave, _bp.z);
    b.mesh.rotation.set(0, Math.atan2(_bt.x, _bt.z), roll);
    if (b.wake) b.wake.update(b.curve, u, b.width);
  }
}

// ---- pedestrians ------------------------------------------------------------------------------
const PED_COLORS = [0x1c2230, 0x2c3a5a, 0x8a1c1c, 0xd8d8d0, 0x3a3e44, 0xc8a030, 0x204a30, 0x5a2a6a, 0xe07020, 0x101216];
let PEDS = [];
function pedPath(points, y) { return new Route(points, y); }
function buildPedestrians(group) {
  PEDS = [];
  // Brooklyn Bridge promenade: out-and-back loops along the boardwalk (both lanes)
  for (let i = 0; i < 44; i++) {
    const x0 = rr(-20, 14), len = rr(4, 6), side = chance(0.5) ? 1 : -1;
    const pts = []; const n = 3;
    for (let k = 0; k <= n; k++) pts.push(BR.toWorld(lerp(x0, x0 + len, k / n), 0, BR.promZ * side).toArray().filter((_, j) => j !== 1));
    for (let k = n; k >= 0; k--) pts.push(BR.toWorld(lerp(x0, x0 + len, k / n), 0, -BR.promZ * side).toArray().filter((_, j) => j !== 1));
    PEDS.push(makePed(pedPath(pts, 10.5 + 0.05), rr(0, 1), 0.9));
  }
  // Times Square plaza: small loops
  for (let i = 0; i < 40; i++) {
    const cx = rr(-21, -18), cz = rr(-97, -80), r = rr(0.8, 2.0);
    const pts = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + rr(-0.3, 0.3); pts.push([clamp(cx + Math.cos(a) * r, -22, -17), clamp(cz + Math.sin(a) * r * 1.4, -99, -78)]); }
    PEDS.push(makePed(pedPath(pts, GY + 0.02), rr(0, 1), 0.7));
  }
  // Central Park paths (Mall, perimeter, lakeside)
  const parkLoops = [[[-7.4, -111], [-7.4, -121], [-5.6, -121], [-5.6, -111]], [[-13.2, -130], [-13.2, -142], [-9.5, -142], [-9.5, -136], [-13.2, -136]], [[-12.8, -104], [-12.8, -114], [-5.2, -114], [-5.2, -104]], [[-13.2, -146], [-13.2, -153], [-5, -153], [-5, -146]]];
  for (let i = 0; i < 36; i++) { const L = parkLoops[i % parkLoops.length]; PEDS.push(makePed(pedPath(L.map(p => [p[0] + rr(-0.3, 0.3), p[1] + rr(-0.3, 0.3)]), GY + 0.02), rr(0, 1), 1.0)); }
  // Brooklyn Bridge Park + the Battery
  for (let i = 0; i < 20; i++) { const bk = i < 12; const cx = bk ? rr(39, 45) : rr(-26, -8), cz = bk ? rr(8, 44) : rr(46, 52); const r = rr(1.0, 2.5); const pts = []; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + rr(-0.3, 0.3); pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } PEDS.push(makePed(pedPath(pts, GY + 0.02), rr(0, 1), 0.8)); }
  // mesh
  const geo = mergeGeometries([new THREE.BoxGeometry(0.16, 0.34, 0.11).translate(0, 0.17, 0), new THREE.BoxGeometry(0.11, 0.11, 0.1).translate(0, 0.42, 0)]);
  PED_INST = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), PEDS.length);
  PEDS.forEach((p, i) => PED_INST.setColorAt(i, colorOf(pick(PED_COLORS))));
  PED_INST.instanceColor.needsUpdate = true; PED_INST.frustumCulled = false; PED_INST.castShadow = false; group.add(PED_INST);
}
function makePed(route, phase, speed) {
  const k = Math.max(1, Math.round(route.len / LOOP * speed));
  return { route, phase, v: route.len * k / LOOP, laps: k };
}
function updatePedestrians(t) {
  PEDS.forEach((p, i) => {
    const s = (p.phase * p.route.len + p.v * t) % p.route.len;
    const o = p.route.at(s, _o);
    const bob = 0.025 * Math.abs(Math.sin(t * OMEGA * 40 * p.laps + p.phase * 20));
    putPart(PED_INST, i, o.x, o.y + bob, o.z, Math.atan2(o.tx, o.tz), 1, 1, 1);
  });
  PED_INST.instanceMatrix.needsUpdate = true;
}

// ---- gulls -------------------------------------------------------------------------------------
let GULLS = [];
function buildGulls(group) {
  const body = new THREE.BoxGeometry(0.22, 0.07, 0.08), wing = new THREE.BoxGeometry(0.34, 0.015, 0.1).translate(0.17, 0, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a3c42, roughness: 0.8 });
  GULL_INST = { body: new THREE.InstancedMesh(body, mat, 14), wingL: new THREE.InstancedMesh(wing, dark, 14), wingR: new THREE.InstancedMesh(wing, dark, 14) };
  const centers = [[-34, 12, 20], [-30, 10, 60], [-38, 14, -20], [6, 11, 36], [-52, 13, 104], [42, 10, 30]];
  GULLS = [];
  for (let i = 0; i < 14; i++) {
    const c = centers[i % centers.length];
    GULLS.push({ cx: c[0] + rr(-3, 3), cz: c[2] + rr(-3, 3), y: c[1] + rr(-2, 2), r: rr(3, 7), laps: pick([1, 1, 2]), dir: chance(0.5) ? 1 : -1, ph: rr(0, 1), flap: pick([16, 18, 20]), bob: rr(0.3, 0.9) });
  }
  for (const k of ['body', 'wingL', 'wingR']) { GULL_INST[k].frustumCulled = false; group.add(GULL_INST[k]); }
}
const _gq = new THREE.Quaternion(), _ge = new THREE.Euler();
function updateGulls(t) {
  GULLS.forEach((g, i) => {
    const a = (g.ph + t / LOOP * g.laps * g.dir) * TAU;
    const x = g.cx + Math.cos(a) * g.r, z = g.cz + Math.sin(a) * g.r, y = g.y + g.bob * Math.sin(a * 2 + 1);
    const ry = Math.atan2(-Math.sin(a) * g.dir, Math.cos(a) * g.dir);         // heading = circle tangent
    const flap = Math.sin(OMEGA * g.flap * t + g.ph * 9) * 0.75;                 // 16–20 flaps per loop (loop-periodic)
    _gq.setFromEuler(_ge.set(0, ry, 0, 'YXZ')); _pm.compose(_pv.set(x, y, z), _gq, _ps.set(1, 1, 1)); GULL_INST.body.setMatrixAt(i, _pm);
    _gq.setFromEuler(_ge.set(0, ry, flap, 'YXZ')); _pm.compose(_pv.set(x, y, z), _gq, _ps.set(1, 1, 1)); GULL_INST.wingL.setMatrixAt(i, _pm);
    _gq.setFromEuler(_ge.set(0, ry + Math.PI, flap, 'YXZ')); _pm.compose(_pv.set(x, y, z), _gq, _ps.set(1, 1, 1)); GULL_INST.wingR.setMatrixAt(i, _pm);
  });
  GULL_INST.body.instanceMatrix.needsUpdate = GULL_INST.wingL.instanceMatrix.needsUpdate = GULL_INST.wingR.instanceMatrix.needsUpdate = true;
}

// ---- Times Square billboards -------------------------------------------------------------------
const BILLBOARDS = [
  { x: -12, y: 7.5, z: -76.96, w: 3.6, h: 5.5, face: 'z+', art: 'nyc', cycles: 3 },
  { x: -12, y: 14.5, z: -76.96, w: 3.6, h: 6.5, face: 'z+', art: 'gradient', cycles: 2 },
  { x: -13.3, y: 19.6, z: -76.96, w: 1.2, h: 2.4, face: 'z+', art: 'tkts', cycles: 4 },
  { x: -6, y: 8.5, z: -76.96, w: 3.2, h: 5.0, face: 'z+', art: 'broadway', cycles: 2 },
  { x: -13.5, y: 5.3, z: -72.96, w: 0.9, h: 4.6, face: 'z+', art: 'stack', cycles: 6 },
  { x: -13.5, y: 10.6, z: -72.96, w: 0.9, h: 4.6, face: 'z+', art: 'stack2', cycles: 5 },
  { x: -21.96, y: 6.5, z: -85, w: 5.0, h: 5.0, face: 'x+', art: 'gradient2', cycles: 2 },
  { x: -21.96, y: 12.3, z: -95, w: 5.0, h: 5.0, face: 'x+', art: 'nyc', cycles: 3 },
  { x: -14.04, y: 5.5, z: -92, w: 5.0, h: 4.5, face: 'x-', art: 'tkts', cycles: 4 },
  { x: -14.04, y: 10.3, z: -87, w: 4.0, h: 4.0, face: 'x-', art: 'broadway', cycles: 2 },
  { x: -21.5, y: 6.0, z: -100.96, w: 4.0, h: 4.0, face: 'z+', art: 'nyc', cycles: 3 },
  { x: -18.5, y: 12.5, z: -100.96, w: 4.5, h: 5.5, face: 'z+', art: 'gradient', cycles: 2 },
  { x: -10.2, y: 6.0, z: -8.96, w: 3.0, h: 2.0, face: 'z+', art: 'macys', cycles: 1, static: true },       // Herald Sq
];
const AD_WORDS = ['NEW YORK', 'BROADWAY', 'TIMES SQ', 'HELLO', '2026', 'EMPIRE', 'DUMBO', 'NYC'];
function drawAd(ctx, W, H, art, frame, nFrames) {
  const hue = (frame * 137 + art.length * 50) % 360;
  const pal = [`hsl(${hue} 85% 55%)`, `hsl(${(hue + 40) % 360} 90% 60%)`, `hsl(${(hue + 300) % 360} 80% 50%)`];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (art === 'nyc' || art === 'gradient' || art === 'gradient2') {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, pal[0]); g.addColorStop(1, `hsl(${(hue + 200) % 360} 90% 40%)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(W * (0.2 + 0.6 * frame / nFrames), H * 0.3, W * 0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.round(H * 0.26)}px "Liberation Sans", "Noto Sans", sans-serif`;
    const word = art === 'nyc' ? 'NYC' : AD_WORDS[(frame * 3 + art.length) % AD_WORDS.length];
    ctx.fillText(word, W / 2, H * 0.52, W * 0.9);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = `bold ${Math.round(H * 0.07)}px "Liberation Sans", sans-serif`;
    ctx.fillText(['THE CITY THAT NEVER SLEEPS', 'NOW SHOWING', 'VISIT · EXPLORE · repeat', 'ONE NIGHT · ONE CITY'][frame % 4], W / 2, H * 0.72, W * 0.9);
  } else if (art === 'tkts') {
    ctx.fillStyle = `hsl(${(hue + 180) % 360} 70% 35%)`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e3262a'; ctx.beginPath(); ctx.arc(W / 2, H * 0.46, Math.min(W, H) * 0.34, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.round(H * 0.17)}px "Liberation Sans", sans-serif`; ctx.fillText('TKTS', W / 2, H * 0.46, W * 0.7);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = `bold ${Math.round(H * 0.06)}px "Liberation Sans", sans-serif`; ctx.fillText(['RED STEPS · 47TH ST', 'TODAY’S TICKETS', '50% OFF', 'THE STEPS'][frame % 4], W / 2, H * 0.88, W * 0.9);
  } else if (art === 'broadway') {
    ctx.fillStyle = '#0c0f1a'; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 14; k++) { ctx.fillStyle = `hsl(${(hue + k * 25) % 360} 95% ${55 + 20 * Math.sin(k + frame)}%)`; ctx.fillRect(0, k * H / 14, W, H / 40); }
    ctx.fillStyle = pal[1]; ctx.fillRect(W * 0.08, H * 0.2, W * 0.84, H * 0.6);
    ctx.fillStyle = '#0c0f1a'; ctx.font = `bold ${Math.round(H * 0.15)}px "Liberation Sans", sans-serif`; ctx.fillText(AD_WORDS[(frame * 5 + 1) % AD_WORDS.length], W / 2, H * 0.42, W * 0.8); ctx.fillText('NOW', W / 2, H * 0.6, W * 0.8);
  } else if (art === 'stack' || art === 'stack2') {
    ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = `hsl(${(hue + k * 90 + frame * 30) % 360} 90% 55%)`; ctx.fillRect(W * 0.08, H * (0.04 + k * 0.24), W * 0.84, H * 0.2); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.font = `bold ${Math.round(H * 0.07)}px "Liberation Sans", sans-serif`; ctx.fillText(AD_WORDS[(k + frame) % AD_WORDS.length], W / 2, H * (0.14 + k * 0.24), W * 0.8); }
  } else if (art === 'macys') {
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.round(H * 0.7)}px "Liberation Serif", serif`;; ctx.fillText('MACY’S', W / 2, H * 0.5, W * 0.9);
  }
}
const BB_TEXTURES = [];
function buildBillboards(group) {
  for (const b of BILLBOARDS) {
    const N = b.static ? 1 : 4, S = 256;
    const c = document.createElement('canvas'); c.width = S * N; c.height = S; const ctx = c.getContext('2d');
    for (let i = 0; i < N; i++) { ctx.save(); ctx.translate(i * S, 0); drawAd(ctx, S, S, b.art, i, N); ctx.restore(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(1 / N, 1); tex.offset.set(0, 0); tex.anisotropy = MAX_ANISO;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, color: new THREE.Color(1.35, 1.35, 1.35) });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), mat);
    m.position.set(b.x, b.y, b.z); if (b.face === 'x+') m.rotation.y = Math.PI / 2; if (b.face === 'x-') m.rotation.y = -Math.PI / 2;
    m.name = 'billboard'; group.add(m);
    BB_TEXTURES.push({ tex, N, cycles: b.cycles || 1, phase: hash2(Math.round(b.x * 10), Math.round(b.z * 10), 401) });
  }
}
function updateBillboards(t) {
  for (const b of BB_TEXTURES) { const i = Math.floor(t / LOOP * b.cycles * b.N + b.phase * b.N) % b.N; b.tex.offset.x = i / b.N; }
}

// ---- assembly ------------------------------------------------------------------------------------
function buildDynamics() {
  const g = new THREE.Group(); g.name = 'dynamic'; scene.add(g);
  timed('traffic-routes', buildTrafficRoutes);
  timed('traffic-sim', simulateTraffic);
  const sk = (n) => FX_FLAGS.has('no' + n);           // debug bisect: ?fx=novehicles,nolights,noboats,nopeds,nogulls,nobillboards,nowakes
  if (!sk('vehicles')) buildVehicleMeshes(g); if (!sk('portals')) buildPortals(g); if (!sk('lights')) buildTrafficLights(g); if (!sk('boats')) buildBoats(g); if (!sk('peds')) buildPedestrians(g); if (!sk('gulls')) buildGulls(g); if (!sk('billboards')) buildBillboards(g);
  console.log('[traffic] ' + JSON.stringify(TRAFFIC_STATS));
  return {
    update(t) {
      if (!sk('vehicles')) updateVehicles(t); if (!sk('lights')) updateTrafficLights(t); if (!sk('boats')) updateBoats(t); if (!sk('peds')) updatePedestrians(t); if (!sk('gulls')) updateGulls(t); if (!sk('billboards')) updateBillboards(t);
    },
    stats: () => ({ ...TRAFFIC_STATS, capacity: trafficCapacity(), peds: PEDS.length, gulls: GULLS.length }),
  };
}
