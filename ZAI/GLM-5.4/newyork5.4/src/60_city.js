// ============================================================================
// 60_city.js — districts, the generic block/building generator, roof & street
// props (water tanks, vents, fire escapes, lamps, trees), piers, park zoning.
// ============================================================================
const DIST = {
  fidi:     { h: [13, 30], tall: 0.18, styles: ['limestone', 'office', 'darkglass', 'glass', 'limestone'], lit: [0.4, 0.7], split: 'full' },
  tribeca:  { h: [5, 12], tall: 0.05, styles: ['warehouse', 'brown', 'brick', 'limestone'], lit: [0.5, 0.75], split: 'rows' },
  les:      { h: [4, 9], tall: 0.04, styles: ['brick', 'brown', 'brick'], lit: [0.35, 0.6], split: 'rows' },
  gramercy: { h: [8, 15], tall: 0.08, styles: ['brick', 'limestone', 'brown', 'office'], lit: [0.45, 0.7], split: 'mix' },
  garment:  { h: [8, 20], tall: 0.12, styles: ['office', 'brick', 'white', 'limestone'], lit: [0.5, 0.75], split: 'mix' },
  midtown:  { h: [12, 26], tall: 0.2, styles: ['office', 'limestone', 'glass', 'white', 'darkglass'], lit: [0.4, 0.7], split: 'full' },
  uws:      { h: [11, 19], tall: 0.05, styles: ['limestone', 'brick', 'brown'], lit: [0.45, 0.65], split: 'rows' },
  ues:      { h: [11, 19], tall: 0.05, styles: ['limestone', 'brick', 'brown', 'white'], lit: [0.45, 0.65], split: 'rows' },
  harlem:   { h: [4, 9], tall: 0.05, styles: ['brick', 'brown'], lit: [0.35, 0.6], split: 'rows' },
  dumbo:    { h: [5, 7], tall: 0.0, styles: ['warehouse', 'warehouse', 'brick'], lit: [0.5, 0.75], split: 'full' },
  bkn:      { h: [4, 9], tall: 0.12, styles: ['brick', 'brown', 'glass'], lit: [0.4, 0.65], split: 'rows' },
  bks:      { h: [3, 5], tall: 0.0, styles: ['warehouse', 'brick'], lit: [0.4, 0.6], split: 'full' },
  bkc:      { h: [4, 10], tall: 0.06, styles: ['brick', 'brown', 'white'], lit: [0.4, 0.65], split: 'rows' },
};
function districtOf(x, z, land) {
  if (land === 2) {
    if (z > 44) return DIST.bks;
    if (z > -4 && x < 66) return DIST.dumbo;
    if (x < 62) return DIST.bkn;
    return DIST.bkc;
  }
  if (z > 20) return DIST.fidi;
  if (z > 4) return DIST.tribeca;
  if (z > -36) return DIST.les;
  if (z > -52) return DIST.gramercy;
  if (z > -76) return DIST.garment;
  if (z > -100) return DIST.midtown;
  if (z > -156) return x < -17 ? DIST.uws : DIST.ues;
  return DIST.harlem;
}
const TINTS = {
  brick: [0xb0583e, 0xa8684c, 0x9c5a44, 0xc07858, 0x8a5a48, 0xb86a50],
  brown: [0x8a6a52, 0x7a5a44, 0x9c7a5c, 0x6a4e3c, 0xa07a5a],
  limestone: [0xd8d0c0, 0xe0d8c8, 0xcfc6b4, 0xd2c8b0, 0xc8bca8],
  office: [0xc8c4bc, 0xb8b4ac, 0xd4d0c8, 0xa8a49c, 0xd0ccc4],
  glass: [0xffffff, 0xf0f4ff, 0xf8fff0, 0xe8f0ff],
  darkglass: [0xffffff, 0xf0f0ff, 0xe8ecf8],
  white: [0xf4f4f0, 0xe8e8e4, 0xffffff],
  warehouse: [0x9c5a44, 0x8a4e3c, 0xa8664c, 0xb07050],
};
const ROOFS = { brick: ['roofTar0', 'roofTar1', 'roofTar2'], brown: ['roofTar1', 'roofTar0'], limestone: ['roofTar0', 'roofGravel'], office: ['roofGravel', 'roofLight', 'roofTar0'], glass: ['roofLight'], darkglass: ['roofLight'], white: ['roofGravel', 'roofLight'], warehouse: ['roofTar2', 'roofTar0'] };
const COMMERCIAL = new Set(['fidi', 'midtown', 'garment', 'tribeca', 'gramercy']);
const STEAM_SOURCES = [];        // roof vents that vent steam (filled by buildBuilding)

// forced building heights for billboard hosts and special blocks (x0,z0,x1,z1 → {h, style})
const FORCE_H = [
  { x0: -14, z0: -83, x1: -10, z1: -78, h: 20, style: 'white' },      // 42nd St north side (big signs)
  { x0: -8, z0: -83, x1: -4, z1: -78, h: 16, style: 'office' },
  { x0: -26, z0: -99, x1: -22, z1: -78, h: 17, style: 'office' },      // west side of Times Square plaza
  { x0: -26, z0: -107, x1: -17, z1: -101, h: 18, style: 'white' },     // Duffy Square north
  { x0: -14, z0: -99, x1: -10, z1: -84, h: 15, style: 'office' },      // east side of plaza
  { x0: -20, z0: -67, x1: -17, z1: -65, h: 16, style: 'office' },      // Penn towers
  { x0: -8, z0: -88, x1: -4, z1: -84, h: 20, style: 'limestone' },     // near St Patrick's
];

// ---- instanced prop registry ------------------------------------------------------
const PROP = {};
function prop(name, geometry, material, opts = {}) {
  if (!PROP[name]) PROP[name] = new Inst(geometry, material, opts);
  return PROP[name];
}
const _stdMat = (rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal });
const _emisMat = () => new THREE.MeshBasicMaterial({ toneMapped: true });
const boxGeo = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3();
function propAt(name, x, y, z, ry, sx, sy, sz, color, rx = 0, rz = 0) {
  _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  _m4.compose(_v3.set(x, y, z), _q, _s3.set(sx, sy, sz));
  PROP[name].add(_m4, colorOf(color));
}
const TREE_FALL = [0xe8792a, 0xd8552a, 0xc8402a, 0xe8b830, 0xd8902a, 0xb8582a, 0xf0a030, 0x9c4a2a, 0xe0602a, 0xc8a030, 0x6a8a3a, 0x8a9a3a];
const TREE_GREEN = [0x3f6a2e, 0x4a7a36, 0x365a28, 0x567f3c, 0x5f8a3c];

function buildTreeGeometries() {
  const canopy = mergeGeometries([
    new THREE.BoxGeometry(0.72, 0.6, 0.72).translate(0, 0.72, 0),
    new THREE.BoxGeometry(0.46, 0.42, 0.46).translate(0.06, 1.18, -0.04),
  ]);
  canopy.computeVertexNormals();
  return { canopy, trunk: new THREE.BoxGeometry(0.12, 0.5, 0.12).translate(0, 0.25, 0) };
}
let TREE_GEO = null;
function tree(x, z, y = GY, scale = 1, fall = true, colorOverride = 0) {
  if (!TREE_GEO) TREE_GEO = buildTreeGeometries();
  if (!PROP.canopy) prop('canopy', TREE_GEO.canopy, new THREE.MeshStandardMaterial({ roughness: 0.9, emissive: 0x2a1c0a, emissiveIntensity: 1 }), { cast: true });
  const c = colorOverride || (fall ? pick(TREE_FALL) : pick(TREE_GREEN));
  prop('canopy', TREE_GEO.canopy, _stdMat(0.9), { cast: true }).add(new THREE.Matrix4().compose(_v3.set(x, y, z), _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr(0, TAU)), _s3.set(scale, scale * rr(0.85, 1.15), scale)), colorOf(c));
  prop('trunk', TREE_GEO.trunk, _stdMat(0.9)).add(new THREE.Matrix4().compose(_v3.set(x, y, z), _q.identity(), _s3.set(scale, scale, scale)), colorOf(0x4a3626));
}
function lamp(x, z, y = GY, h = 1.35) {
  propAt('lampPole', x, y + h / 2, z, 0, 1, h, 1, 0x2a2c30);
  propAt('lampHead', x, y + h + 0.06, z, 0, 1, 1, 1, 0xffb866);
  prop('pools').add(new THREE.Matrix4().compose(_v3.set(x, y + 0.03, z), _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), _s3.set(3.2, 3.2, 1)), colorOf(0xffc890));
}
function waterTower(x, y, z, s = 1) {
  const w = jitC(0x7a5c42, 0.12);
  prop('tank', null, _stdMat(0.85)).add(new THREE.Matrix4().compose(_v3.set(x, y + 0.5 + 0.42 * s, z), _q.identity(), _s3.set(s, s, s)), colorOf(w));
  prop('tankRoof').add(new THREE.Matrix4().compose(_v3.set(x, y + 0.5 + 0.84 * s + 0.16 * s, z), _q.identity(), _s3.set(s, s, s)), colorOf(0x5a4a3a));
  prop('tankFrame').add(new THREE.Matrix4().compose(_v3.set(x, y, z), _q.identity(), _s3.set(s, s, s)), colorOf(0x3a3a3c));
}

// ---- generic buildings ------------------------------------------------------------
const streetSideMask = (x, z) => {
  let m = 0;
  const open = (xx, zz) => { const id = mIdx(xx, zz); if (xx < GRID.x0 || zz < GRID.z0 || xx >= GRID.x0 + GRID.nx || zz >= GRID.z0 + GRID.nz) return true; return ROAD[id] !== 0 || ZONE[id] !== Z_NONE || LAND[id] === 0; };
  if (open(x + 1, z)) m |= 1; if (open(x - 1, z)) m |= 2; if (open(x, z + 1)) m |= 4; if (open(x, z - 1)) m |= 8;
  return m;
};
function buildBuilding(V, cells, style, tint, h, litF, distKey) {
  // cells: array of [x,z]; erode for setbacks
  const key = (x, z) => (x + 512) * 2048 + (z + 512); const set = new Set(cells.map(c => key(c[0], c[1])));
  const interior = (c) => set.has(key(c[0] + 1, c[1])) && set.has(key(c[0] - 1, c[1])) && set.has(key(c[0], c[1] + 1)) && set.has(key(c[0], c[1] - 1));
  const e1 = cells.filter(interior); const s1 = new Set(e1.map(c => key(c[0], c[1])));
  const e2 = e1.filter(c => s1.has(key(c[0] + 1, c[1])) && s1.has(key(c[0] - 1, c[1])) && s1.has(key(c[0], c[1] + 1)) && s1.has(key(c[0], c[1] - 1)));
  const setback1 = h >= 15 && e1.length >= 2 ? Math.round(h * 0.7) : h, setback2 = h >= 28 && e2.length >= 1 ? Math.round(h * 0.86) : h;
  const roofTile = T[pick(ROOFS[style] || ROOFS.office)];
  const commercial = COMMERCIAL.has(distKey);
  const topCells = [];        // [x, z, topY] per cell (for props)
  for (const [x, z] of cells) {
    const lvl1 = s1.has(key(x, z)), lvl2 = e2.some(c => c[0] === x && c[1] === z);
    const hh = lvl2 ? h : lvl1 ? setback2 : setback1;
    const sm = streetSideMask(x, z);
    for (let lv = 0; lv < hh; lv++) {
      const y = GY + lv;
      let lit = litF;
      if (lv === 0 && sm && commercial) lit = 0.92;                 // bright shop fronts at street level
      const tile = facTile(style, lit);
      const g = 0.86 + 0.14 * (lv / Math.max(1, h - 1));
      V.setW(x, y, z, shadeC(tint, g), tile, roofTile, style === 'glass' || style === 'darkglass');
    }
    topCells.push([x, z, GY + hh]);
  }
  // ---- roof props ----
  const tops = topCells;
  const sample = () => tops[Math.floor(rnd() * tops.length)];
  if (style !== 'glass' && style !== 'darkglass' && h <= 24 && tops.length >= 2 && chance(style === 'warehouse' ? 0.85 : 0.45)) {
    const [x, z, y] = sample(); waterTower(x + 0.5 + rr(-0.15, 0.15), y, z + 0.5 + rr(-0.15, 0.15), rr(0.85, 1.15));
  }
  const nVent = tops.length >= 1 ? ri(1, 3) : 0;
  for (let i = 0; i < nVent; i++) {
    const [x, z, y] = sample();
    if (chance(0.3)) { propAt('ventPipe', x + rr(0.25, 0.75), y + 0.25, z + rr(0.25, 0.75), 0, 1, 1, 1, 0x6a6c70); if (h <= 22 && STEAM_SOURCES.length < 64 && chance(0.16)) STEAM_SOURCES.push([x + 0.5, y + 0.5, z + 0.5]); }           // small stack (some vent steam)
    else propAt('ventBox', x + rr(0.3, 0.7), y + 0.15, z + rr(0.3, 0.7), rr(0, TAU), rr(0.35, 0.8), rr(0.25, 0.5), rr(0.35, 0.8), jitC(0x9a9c9e, 0.1));  // HVAC box
  }
  if (tops.length >= 3 && chance(0.5)) { const [x, z, y] = sample(); propAt('bulkhead', x + 0.5, y + 0.4, z + 0.5, 0, 1, 0.8, 1, shadeC(tint, 0.75)); }
  if (h >= 10 && chance(0.3)) { const [x, z, y] = sample(); const ah = rr(1.2, 3.2); propAt('antenna', x + 0.5, y + ah / 2, z + 0.5, 0, 1, ah, 1, 0x33353a); if (chance(0.5)) propAt('beacon', x + 0.5, y + ah + 0.06, z + 0.5, 0, 1, 1, 1, 0xff2a2a); }
  // ---- fire escapes on brick facades ----
  if ((style === 'brick' || style === 'brown' || style === 'warehouse') && h >= 4 && chance(0.75)) {
    const sides = [];
    for (const [x, z] of cells) { const sm = streetSideMask(x, z); for (const b of [1, 2, 4, 8]) if (sm & b) sides.push([x, z, b]); }
    if (sides.length) {
      const [x, z, b] = pick(sides);
      const n = { 1: [1, 0, 0, Math.PI / 2], 2: [-1, 0, 0, Math.PI / 2], 4: [0, 1, 0, 0], 8: [0, -1, 0, 0] }[b];
      const fx = x + 0.5 + n[0] * 0.5, fz = z + 0.5 + n[2] * 0.5;   // face centre
      const tx = n[2] !== 0 ? 1 : 0, tz = n[0] !== 0 ? 1 : 0;         // along-face tangent
      const iron = 0x16181c;
      for (let lv = 1; lv < h; lv++) {
        const y = GY + lv + 0.02, off = (lv % 2 ? 0.18 : -0.18);
        propAt('fePlatform', fx + n[0] * 0.18 + tx * off, y, fz + n[2] * 0.18 + tz * off, n[3], 1, 1, 1, iron);
        if (lv < h - 1) {   // diagonal stair between platforms
          const y2 = GY + lv + 1 + 0.02, off2 = (lv % 2 ? -0.18 : 0.18);
          const mx = fx + n[0] * 0.18 + tx * (off + off2) / 2, mz = fz + n[2] * 0.18 + tz * (off + off2) / 2, my = (y + y2) / 2;
          const ang = Math.atan2(1, Math.abs(off2 - off));
          _q.setFromEuler(new THREE.Euler(0, n[3], tz ? -ang * Math.sign(off2 - off) : ang * Math.sign(off2 - off), 'YXZ'));
          _m4.compose(_v3.set(mx, my, mz), _q, _s3.set(1, 1, 1));
          PROP.feStair.add(_m4, colorOf(iron));
        }
      }
    }
  }
  return tops;
}

function buildBlock(V, x0, z0, x1, z1, land) {
  const cells = [];
  let forced = null;
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    if (x < GRID.x0 || z < GRID.z0 || x >= GRID.x0 + GRID.nx || z >= GRID.z0 + GRID.nz) continue;
    const id = mIdx(x, z);
    if (LAND[id] !== land || ZONE[id] !== Z_NONE || ROAD[id] !== 0) continue;
    if (!TERRAIN_FOOT[id]) continue;
    cells.push([x, z]);
  }
  if (cells.length === 0) return;
  for (const f of FORCE_H) if (x0 >= f.x0 && x1 <= f.x1 && z0 >= f.z0 && z1 <= f.z1) forced = f;
  const cx = x0 + (x1 - x0) / 2, cz = z0 + (z1 - z0) / 2;
  const d = districtOf(cx, cz, land);
  const minz = Math.min(...cells.map(c => c[1])), maxz = Math.max(...cells.map(c => c[1]));
  // split into parts
  const parts = [];
  if (forced) parts.push(cells);
  else {
    const bd = maxz - minz + 1;
    let nz = 1, nx = 1;
    if (d.split === 'rows' && bd >= 4) nz = bd >= 6 ? ri(2, 3) : 2;
    else if (d.split === 'mix') { if (bd >= 6 && chance(0.6)) nz = 2; else if (chance(0.4)) nx = 2; }
    if (cells.length <= 3) { nz = 1; nx = 1; }
    const bx0 = Math.min(...cells.map(c => c[0])), bx1 = Math.max(...cells.map(c => c[0])) + 1;
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const za = minz + Math.floor(iz * bd / nz), zb = minz + Math.floor((iz + 1) * bd / nz);
      const xa = bx0 + Math.floor(ix * (bx1 - bx0) / nx), xb = bx0 + Math.floor((ix + 1) * (bx1 - bx0) / nx);
      const sub = cells.filter(c => c[1] >= za && c[1] < zb && c[0] >= xa && c[0] < xb);
      if (sub.length) parts.push(sub);
    }
  }
  for (const sub of parts) {
    const hmax = Math.min(...sub.map(c => HMAX[mIdx(c[0], c[1])]));
    let h, style, litF;
    if (forced) { h = forced.h; style = forced.style; litF = rr(0.6, 0.85); }
    else {
      h = Math.round(rr(d.h[0], d.h[1]) * 1.2);
      if (chance(d.tall)) h = Math.round(h + rr(5, 11));
      style = pick(d.styles);
      litF = rr(d.lit[0], d.lit[1]);
    }
    h = Math.max(2, Math.min(h, Math.floor(hmax)));
    const tint = jitC(pick(TINTS[style]), 0.08);
    buildBuilding(V, sub, style, tint, h, litF, Object.keys(DIST).find(k => DIST[k] === d));
  }
}

function buildCity(V) {
  // Manhattan blocks
  for (let a = 0; a < AVES.length - 1; a++) for (let s = 0; s < STREETS.length - 1; s++) {
    const zHi = STREETS[s] - 1, zLo = STREETS[s + 1] + 1;           // zHi > zLo
    buildBlock(V, AVES[a] + 1, zLo, AVES[a + 1] - 1, zHi, 1);
  }
  // Brooklyn blocks
  for (let a = 0; a < BK_AVES.length - 1; a++) for (let s = 0; s < BK_STREETS.length - 1; s++) {
    const zHi = BK_STREETS[s] - 1, zLo = BK_STREETS[s + 1] + 1;
    buildBlock(V, BK_AVES[a] + 1, zLo, BK_AVES[a + 1] - 1, zHi, 2);
  }
}

// ---- park zoning (lake, reservoir, lawns, paths) — must run before terrain ----------
function pathCells(pts, w) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az), steps = Math.ceil(L * 2) + 1;
    const seen = new Set();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const cx = Math.floor(px) + dx, cz = Math.floor(pz) + dz, id = mIdx(cx, cz);
        if (seen.has(id)) continue; seen.add(id);
        if (Math.hypot(cx + 0.5 - px, cz + 0.5 - pz) <= w && ZONE[id] === Z_PARK) ZONE[id] = Z_PATH;
      }
    }
  }
}
const inEllipse = (x, z, cx, cz, rx, rz) => ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 <= 1;
function buildParkZones() {
  // Central Park water bodies
  for (let x = CP.x0; x < CP.x1; x++) for (let z = CP.z0; z < CP.z1; z++) {
    const cx = x + 0.5, cz = z + 0.5, id = mIdx(x, z);
    const lake = inEllipse(cx, cz, -10.5, -117.5, 2.7, 1.9) || inEllipse(cx, cz, -9.2, -121.3, 1.6, 2.3) || inEllipse(cx, cz, -11.6, -126, 2.1, 2.6) || (cx > -11.6 && cx < -9.8 && cz < -123 && cz > -124.6);
    if (lake) ZONE[id] = Z_WATER;
    if (cx > RES.x0 && cx < RES.x1 && cz > RES.z0 && cz < RES.z1) ZONE[id] = Z_WATER;
    if (inEllipse(cx, cz, -5.8, -103.2, 1.5, 1.1)) ZONE[id] = Z_WATER;                       // the Pond
    if (cx > -13 && cx < -7 && cz > -112.5 && cz < -108.5) ZONE[id] = Z_LAWN;                  // Sheep Meadow
    if (cx > -13.2 && cx < -5.2 && cz > -140.5 && cz < -134) ZONE[id] = Z_LAWN;                // Great Lawn
  }
  pathCells([[-13.2, -102], [-13.2, -154], [-4.8, -154], [-4.8, -102], [-13.2, -102]], 0.5);  // perimeter loop
  pathCells([[-6.5, -111], [-6.5, -121]], 0.7);                                              // the Mall
  pathCells([[-5, -102.5], [-6.2, -107], [-6.5, -111]], 0.45);
  pathCells([[-6.5, -121], [-6.2, -125], [-6.6, -129], [-8.5, -132], [-9, -134]], 0.45);
  pathCells([[-13.3, -123.4], [-8.2, -123.4]], 0.4);                                          // Bow Bridge approaches
  pathCells([[-13.3, -116.5], [-12.4, -119.5], [-13.2, -121.5]], 0.4);                       // Ramble
  pathCells([[-13.2, -125], [-12.4, -128], [-13.1, -130.5]], 0.4);
  pathCells([[-9, -134], [-9.4, -137.5], [-9.2, -141.5]], 0.45);
  pathCells([[-13.4, -141.8], [-4.6, -141.8], [-4.6, -151.2], [-13.4, -151.2], [-13.4, -141.8]], 0.45);   // reservoir loop
  pathCells([[-4.8, -136], [-13.2, -136]], 0.45);
  pathCells([[-9.3, -151.5], [-9, -154]], 0.45);
}

// ---- static props that need the full city context ------------------------------------
function buildStreetProps() {
  // geometries
  const g = {
    lampPole: boxGeo(0.06, 1, 0.06), lampHead: boxGeo(0.16, 0.12, 0.16),
    pools: new THREE.PlaneGeometry(1, 1),
    tank: new THREE.CylinderGeometry(0.42, 0.42, 0.84, 10).translate(0, 0, 0), tankRoof: new THREE.ConeGeometry(0.5, 0.32, 10),
    tankFrame: mergeGeometries([
      boxGeo(0.05, 0.5, 0.05).translate(0.3, 0.25, 0.3), boxGeo(0.05, 0.5, 0.05).translate(-0.3, 0.25, 0.3), boxGeo(0.05, 0.5, 0.05).translate(0.3, 0.25, -0.3), boxGeo(0.05, 0.5, 0.05).translate(-0.3, 0.25, -0.3),
      boxGeo(0.95, 0.05, 0.95).translate(0, 0.5, 0),
    ]),
    ventPipe: new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), ventBox: boxGeo(1, 1, 1), bulkhead: boxGeo(1, 1, 1), antenna: boxGeo(0.05, 1, 0.05), beacon: boxGeo(0.1, 0.1, 0.1),
    fePlatform: boxGeo(0.9, 0.05, 0.34), feStair: boxGeo(0.34, 0.05, 1.2), piling: boxGeo(0.16, 1, 0.16),
    crate: boxGeo(1, 1, 1), bench: boxGeo(1, 0.12, 0.3),
  };
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  prop('lampPole', g.lampPole, _stdMat(0.6, 0.4), { cast: false });
  prop('lampHead', g.lampHead, _emisMat(), { cast: false });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffc890, opacity: 0.16, toneMapped: true });
  prop('pools', g.pools, poolMat, { cast: false });
  prop('tank', g.tank, _stdMat(0.85), { cast: true }); prop('tankRoof', g.tankRoof, _stdMat(0.8), { cast: true }); prop('tankFrame', g.tankFrame, _stdMat(0.6, 0.5), { cast: false });
  prop('ventPipe', g.ventPipe, _stdMat(0.6, 0.3)); prop('ventBox', g.ventBox, _stdMat(0.8)); prop('bulkhead', g.bulkhead, _stdMat(0.85), { cast: true }); prop('antenna', g.antenna, _stdMat(0.5, 0.5)); prop('beacon', g.beacon, _emisMat());
  prop('fePlatform', g.fePlatform, _stdMat(0.7, 0.3)); prop('feStair', g.feStair, _stdMat(0.7, 0.3));
  prop('piling', g.piling, _stdMat(0.9)); prop('crate', g.crate, _stdMat(0.8), { cast: true }); prop('bench', g.bench, _stdMat(0.8));
  // street lamps + trees along avenues and streets
  for (let x = GRID.x0; x < GRID.x0 + GRID.nx; x++) for (let z = GRID.z0; z < GRID.z0 + GRID.nz; z++) {
    const id = mIdx(x, z), r = ROAD[id], land = LAND[id];
    if (!r || (land !== 1 && land !== 2) || r === 9) continue;
    const d = districtOf(x, z, land), dk = Object.keys(DIST).find(k => DIST[k] === d);
    const residential = ['les', 'harlem', 'uws', 'ues', 'bkn', 'bkc', 'gramercy'].includes(dk);
    if (r === 1 || r === 2) {                       // avenue: sidewalk at outer edge
      const sx = r === 1 ? x + 0.16 : x + 0.84;
      const k = ((z % 4) + 4) % 4; if (k === 0 || k === 2) lamp(sx, z + 0.5);
      if (residential && k === 1) tree(sx, z + 0.5, GY, rr(0.6, 0.85));
    } else if (r === 3 || r === 4) {                // street
      const sz = r === 3 ? z + 0.16 : z + 0.84;
      const k = ((x % 5) + 5) % 5; if (k === 1) lamp(x + 0.5, sz);
      if (residential && k === 3) tree(x + 0.5, sz, GY, rr(0.6, 0.85));
    }
  }
}
function buildParkTrees() {
  // Central Park: layered fall foliage, denser in the Ramble and the North Woods
  for (let x = CP.x0; x < CP.x1; x++) for (let z = CP.z0; z < CP.z1; z++) {
    const id = mIdx(x, z);
    if (ZONE[id] !== Z_PARK) continue;
    const cx = x + 0.5, cz = z + 0.5;
    const ramble = cz > -129 && cz < -115 && cx < -7 ? 0.3 : 0;
    const dens = 0.3 + 0.25 * fbm(cx * 0.25, cz * 0.25, 3, 41) + ramble;
    if (hash2(x, z, 43) > dens) continue;
    const n = hash2(x, z, 44);
    const s = 0.7 + hash2(x, z, 45) * 0.6;
    // the Mall: paired elms
    tree(cx + (hash2(x, z, 46) - 0.5) * 0.5, cz + (hash2(x, z, 47) - 0.5) * 0.5, GY, s, n > 0.12);
  }
  for (let z = -111; z >= -121; z -= 1) { tree(-7.7, z + 0.5, GY, 1.05, false, 0x8a6a2a); tree(-5.3, z + 0.5, GY, 1.05, false, 0x8a6a2a); }
  // Riverside Park, Battery, small parks, Brooklyn park
  for (let x = GRID.x0; x < GRID.x0 + GRID.nx; x++) for (let z = GRID.z0; z < GRID.z0 + GRID.nz; z++) {
    const id = mIdx(x, z), zn = ZONE[id];
    if (zn !== Z_SPARK && zn !== Z_BATTERY && zn !== Z_BKPARK) continue;
    if (ROAD[id]) continue;
    const dens = zn === Z_BATTERY ? 0.3 : zn === Z_BKPARK ? 0.22 : 0.25;
    if (hash2(x, z, 48) > dens) continue;
    tree(x + 0.5 + (hash2(x, z, 49) - 0.5) * 0.5, z + 0.5 + (hash2(x, z, 50) - 0.5) * 0.5, GY, 0.65 + hash2(x, z, 51) * 0.5, hash2(x, z, 52) < 0.6);
  }
  // Liberty Island trees (small, dark)
  for (let x = LIB.x - 10; x <= LIB.x + 10; x++) for (let z = LIB.z - 9; z <= LIB.z + 9; z++) {
    if (LAND[mIdx(x, z)] !== 3) continue;
    const r = Math.hypot((x + 0.5 - LIB.x) / LIB.rx, (z + 0.5 - LIB.z) / LIB.rz);
    if (r < 0.78 || r > 0.98) continue;
    if (hash2(x, z, 53) < 0.45) tree(x + 0.5, z + 0.5, GY, 0.5 + hash2(x, z, 54) * 0.25, false);
  }
}
// piers: deck cells at y=1 over water, pilings below, optional shed
function buildPier(V, x0, z0, x1, z1, shed, shedCol) {
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    if (LAND[mIdx(x, z)] !== 0) continue;
    V.setW(x, 1, z, packC(150, 146, 140), T.pierConc, T.pier);
    ZONE[mIdx(x, z)] = Z_PIER;
    // pilings along the perimeter
    const per = (x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1);
    if (per && ((x + z) % 2 === 0)) propAt('piling', x + 0.5, 0.2, z + 0.5, 0, 1, 1.6, 1, 0x2a2018);
  }
  if (shed) {
    const cells = [];
    for (let x = x0; x < x1; x++) for (let z = z0 + 0; z < z1; z++) if (ZONE[mIdx(x, z)] === Z_PIER) cells.push([x, z]);
    if (cells.length >= 2) {
      const h = ri(2, 3);
      buildBuilding(V, cells, 'warehouse', shedCol, h, 0.35, 'tribeca');
    }
  }
}
function buildPiers(V) {
  // Hudson piers (west shore, Lower/Midtown)
  for (const z0 of [-78, -64, -50, -36, -22, -8]) buildPier(V, -39, z0, -30, z0 + 3, chance(0.6), jitC(0xc8b89c, 0.08));
  // South Street Seaport piers (east shore)
  for (const z0 of [16, 22, 28, 34]) { const xs = Math.ceil(manXe(z0 + 1)); buildPier(V, xs, z0, xs + 6, z0 + 2, z0 !== 22, jitC(0xb89a84, 0.08)); }
  // Brooklyn Bridge Park piers
  for (const z0 of [10, 22, 42]) { const xs = Math.floor(brookXs(z0 + 1)); buildPier(V, xs - 6, z0, xs, z0 + 2, false); }
  // Staten Island Ferry terminal piers
  buildPier(V, 1, 32, 9, 34, false); buildPier(V, -5, 38, 4, 40, false);
}
function finalizeProps(group) {
  for (const [name, inst] of Object.entries(PROP)) {
    if (!inst.geometry) continue;
    const m = inst.build('prop-' + name);
    if (m) { if (name === 'pools' || name === 'lampHead' || name === 'beacon') m.castShadow = false; group.add(m); }
  }
}
