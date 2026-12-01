// ============================================================================
// 50_terrain.js — roads mask, the floating slab: strata, jagged stepped underside,
// shoreline pilings, roots. Writes into the world voxel grid.
// ============================================================================
// ROAD codes: 1 ave-west cell, 2 ave-east cell, 3 street-north cell, 4 street-south cell,
// 5 intersection, 6 crosswalk ns, 7 crosswalk ew, 8 broadway, 9 cobble, 10 other asphalt
const isAvePair = (fx) => { for (const A of AVES) if (fx === A - 1) return [A, 0]; else if (fx === A) return [A, 1]; return null; };
const isStreetPair = (fz) => { for (const S of STREETS) if (fz === S - 1) return [S, 0]; else if (fz === S) return [S, 1]; return null; };
const OPEN_ZONES = new Set([Z_PARK, Z_PLAZA, Z_BATTERY, Z_SPARK, Z_BKPARK, Z_REDSTEPS]);
function buildRoads() {
  const { nx, nz, x0, z0 } = GRID;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const id = i * nz + k, land = LAND[id];
    if (land !== 1 && land !== 2) continue;
    const fx = x0 + i, fz = z0 + k, zn = ZONE[id];
    const bk = land === 2;
    const av = bk ? (() => { for (const A of BK_AVES) if (fx === A - 1) return [A, 0]; else if (fx === A) return [A, 1]; return null; })() : isAvePair(fx);
    const st = bk ? (() => { for (const S of BK_STREETS) if (fz === S - 1) return [S, 0]; else if (fz === S) return [S, 1]; return null; })() : isStreetPair(fz);
    let r = 0;
    if (bk) {
      if (zn === Z_BKPARK) continue;
      if (av && st) r = 5; else if (av) r = av[1] ? 2 : 1; else if (st) r = st[1] ? 4 : 3;
      if (!r && fz >= 46 && fz < 48 && fx >= 40 && fx < 62) r = 9;            // cobbled DUMBO street to the water
      if (!r && fx >= 50 && fx < 52 && fz >= 0 && fz < 46) r = 9;             // cobbled Front St
      ROAD[id] = r; continue;
    }
    if (zn === Z_PARK) continue;                                              // no roads through Central Park
    if (zn === Z_LANDMARK && fx >= -29 && fx < -13) continue;                 // 1WTC superblock
    if (zn === Z_LANDMARK && fx >= -9 && fx < -2 && fz >= 33 && fz < 39) continue;   // ferry terminal
    if (zn === Z_MEMORIAL) continue;
    if (zn === Z_SPARK && fx >= -7 && fx < 3 && fz >= -19 && fz < -7) { ROAD[id] = (fx === -7 || fx === 2 || fz === -19 || fz === -8) ? 10 : 0; continue; }   // City Hall loop road
    const aveHere = av && !(av[0] === -9 && fz <= CP.z0 && fz >= CP.z1);
    const stHere = st && !(fz <= CP.z0 && fz >= CP.z1);
    if (aveHere && stHere) r = 5;
    else if (aveHere) {
      r = av[1] ? 2 : 1;
      const sn = isStreetPair(fz - 2), ss = isStreetPair(fz + 3);
      if (sn || ss) r = 6;
    } else if (stHere) {
      r = st[1] ? 4 : 3;
      const aw = isAvePair(fx - 2), ae = isAvePair(fx + 3);
      if (aw || ae) r = 7;
    } else if (!OPEN_ZONES.has(zn) && onBroadway(fx + 0.5, fz + 0.5)) r = 8;
    ROAD[id] = r;
  }
}

function groundTile(x, z, id) {
  const r = ROAD[id], zn = ZONE[id];
  const fx = Math.floor(x), fz = Math.floor(z);
  if (LAND[id] === 3) { const dx = x - LIB.x, dz = z - LIB.z, th = Math.atan2(dz, dx), r_ = Math.hypot(dx, dz); const u = ((11 * th / TAU) + 0.5) % 1; const f = u < 0.5 ? 1 - 2 * u : 2 * u - 1; const rb = 5.6 + 1.9 * f; return (r_ > rb && r_ <= rb + 1.3) ? T.path : T['grass' + Math.floor(hash2(fx, fz, 61) * 4)]; }
  if (zn === Z_LAWN) return T.lawn;
  if (zn === Z_PATH) return T.path;
  if (r === 1) return T.roadL_ns; if (r === 2) return T.roadR_ns;
  if (r === 3) return T.roadN_ew; if (r === 4) return T.roadS_ew;
  if (r === 5 || r === 10) return T.asphalt; if (r === 6) return T.xwalk_ns; if (r === 7) return T.xwalk_ew;
  if (r === 8) return T.asphalt; if (r === 9) return T.cobble;
  if (zn === Z_PARK || zn === Z_BATTERY || zn === Z_SPARK || zn === Z_BKPARK) return T['grass' + (ri(0, 3))];
  if (zn === Z_PLAZA) return T.plaza;
  if (zn === Z_MEMORIAL) return T.plaza;
  if (zn === Z_LANDMARK) return T.sidewalk;
  if (zn === Z_REDSTEPS) return T.plaza;
  return T.sidewalk;
}

// deterministic tile pick per cell (no RNG state dependency)
const vtile = (base, x, z) => T[base + Math.floor(hash2(Math.floor(x / 3), Math.floor(z / 3), 91) * 4)];

function buildTerrain(V) {
  const { nx, ny, nz, x0, y0, z0 } = GRID;
  const foot = new Uint8Array(nx * nz), dist = new Float32Array(nx * nz);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) foot[i * nz + k] = inFootprint(x0 + i + 0.5, z0 + k + 0.5) ? 1 : 0;
  // chamfer distance to the slab edge (in cells)
  const INF = 1e6; dist.fill(INF);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (!foot[i * nz + k]) dist[i * nz + k] = 0;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const id = i * nz + k; if (!foot[id]) continue; let d = dist[id];
    if (i > 0) d = Math.min(d, dist[id - nz] + 1); if (k > 0) d = Math.min(d, dist[id - 1] + 1);
    if (i > 0 && k > 0) d = Math.min(d, dist[id - nz - 1] + 1.414); if (i > 0 && k < nz - 1) d = Math.min(d, dist[id - nz + 1] + 1.414);
    dist[id] = d;
  }
  for (let i = nx - 1; i >= 0; i--) for (let k = nz - 1; k >= 0; k--) {
    const id = i * nz + k; if (!foot[id]) continue; let d = dist[id];
    if (i < nx - 1) d = Math.min(d, dist[id + nz] + 1); if (k < nz - 1) d = Math.min(d, dist[id + 1] + 1);
    if (i < nx - 1 && k < nz - 1) d = Math.min(d, dist[id + nz + 1] + 1.414); if (i < nx - 1 && k > 0) d = Math.min(d, dist[id + nz - 1] + 1.414);
    dist[id] = d;
  }
  TERRAIN_DIST = dist; TERRAIN_FOOT = foot;

  const ny_ = ny;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const id = i * nz + k; if (!foot[id]) continue;
    const land = LAND[id], zn = ZONE[id];
    const cx = x0 + i + 0.5, cz = z0 + k + 0.5, X = x0 + i, Z = z0 + k;
    // ---- underside depth (world y of the lowest cell) ----
    const edgeD = cz > 40 ? 20 : cz > -130 ? 14 : 10;
    let d = edgeD + 1.25 * dist[id];
    d = Math.min(d, 44);
    if (zn === Z_PARK) d = Math.min(48, d + 5);                           // Central Park bulge
    const n = (fbm(cx * 0.09, cz * 0.09, 3, 5) - 0.5) * 8 + (vnoise(cx * 0.35, cz * 0.35, 9) - 0.5) * 2.5;
    d = Math.floor((d + n) / 3) * 3; d = Math.max(3, d);
    let yb = -Math.round(d);
    // roots: thin strands hanging below parks
    let rootLen = 0;
    if ((zn === Z_BATTERY || zn === Z_BKPARK || zn === Z_SPARK || zn === Z_PARK) && hash2(X, Z, 3) < 0.14) rootLen = 1 + Math.floor(hash2(X, Z, 4) * 4);
    const topY = (zn === Z_WATER || land === 0) ? 0 : 1;                  // top solid cell
    const gt = land === 0 ? T.stone0 : groundTile(cx, cz, id);
    const isWaterCol = land === 0 || zn === Z_WATER;
    // shoreline?
    let shore = false;
    if (land && !isWaterCol) {
      if (i > 0) shore ||= !foot[id - nz] || LAND[id - nz] === 0 || ZONE[id - nz] === Z_WATER;
      if (i < nx - 1) shore ||= !foot[id + nz] || LAND[id + nz] === 0 || ZONE[id + nz] === Z_WATER;
      if (k > 0) shore ||= !foot[id - 1] || LAND[id - 1] === 0 || ZONE[id - 1] === Z_WATER;
      if (k < nz - 1) shore ||= !foot[id + 1] || LAND[id + 1] === 0 || ZONE[id + 1] === Z_WATER;
    }
    const edgeCol = dist[id] < 1.5;
    if (zn === Z_PATH && land === 1) V.setGlowW(cx, 1, cz, GLOW(0.16, 0.13, 0.09));
    const wob = (fbm(cx * 0.045, cz * 0.045, 2, 11) - 0.5) * 9 + (vnoise(cx * 0.16, cz * 0.16, 13) - 0.5) * 3;
    const tintN = 0.86 + 0.28 * fbm(cx * 0.06, cz * 0.06, 2, 23);
    for (let y = yb - rootLen; y <= topY; y++) {
      const j = y - y0; if (j < 0 || j >= ny_) continue;
      const cid = V.idx(i, j, k);
      let col, side, top;
      if (y === topY && land !== 0 && zn !== Z_WATER) {
        col = 0xd8d8d8; side = shore ? (land === 3 ? T.stone1 : (OPEN_ZONES.has(zn) ? T.stone2 : T.pilings)) : T.sidewalk; top = gt;
        if (zn === Z_PARK || zn === Z_SPARK || zn === Z_BATTERY || zn === Z_BKPARK) side = T.soil0;
        V.col[cid] = packC(200, 200, 200); V.til[cid] = (side & TIL_MASK) | ((top & TIL_MASK) << TOP_SHIFT);
        continue;
      }
      if (y >= topY && isWaterCol) {            // bed under water: top face skipped (water plane shows)
        col = 0x6a6a6a; side = T.wet0;
        V.col[cid] = packC(120, 120, 120); V.til[cid] = (side & TIL_MASK) | ((side & TIL_MASK) << TOP_SHIFT) | SKIP_TOP;
        continue;
      }
      if (y < yb) { col = 0x6a4a30; side = T.roots0; V.col[cid] = packC(106, 74, 48); V.til[cid] = side | (side << TOP_SHIFT); continue; }
      // strata by depth from the top
      const yy = y + wob;
      let tile, c;
      if (yy > -1.2) { tile = vtile('soil', X, Z); c = 0xa07858; }
      else if (yy > -5.5) { tile = vtile('stone', X, Z); c = 0xf0e8d8; }
      else if (yy > -12.5) { tile = vtile('schist', X, Z); c = 0xb0b2ba; }
      else if (yy > -13.6) { tile = vtile('soil', X, Z); c = 0xa07858; }
      else if (yy > -16.5) { tile = vtile('stone', X, Z); c = 0xe8e0d0; }
      else { tile = vtile('schist', X, Z); c = 0xa8aab2; if (hash3(X, y, Z, 21) < 0.08) { tile = vtile('stone', X, Z); c = 0xdcd4c4; } }
      // wet dark band near the waterline on exposed cliff faces
      if (y >= -2 && y <= 0 && edgeCol) { tile = T.wet0; c = 0x707070; }
      // dark pilings just below shoreline streets
      if (shore && y <= 0 && y >= -3 && land !== 3 && !OPEN_ZONES.has(zn)) { tile = T.pilings; c = 0x6a6a6a; }
      V.col[cid] = packC(Math.min(255, cR(c) * tintN), Math.min(255, cG(c) * tintN), Math.min(255, cB(c) * tintN));
      V.til[cid] = (tile & TIL_MASK) | ((tile & TIL_MASK) << TOP_SHIFT);
    }
  }
}
let TERRAIN_DIST = null, TERRAIN_FOOT = null;
