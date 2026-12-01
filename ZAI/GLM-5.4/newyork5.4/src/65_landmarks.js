// ============================================================================
// 65_landmarks.js — hero buildings at half-voxel resolution (0.5 units):
// Empire State, Chrysler, One WTC, Woolworth, Municipal, Met Life, 30 Rock,
// St Patrick's, Grand Central, MSG/Penn, ferry terminal, red steps, and the
// Statue of Liberty (star fort, pedestal, sculpted figure).
// ============================================================================
// ---- half-resolution helpers ------------------------------------------------------
function hgrid(x0, y0, z0, w, h, d) {
  const V = new Vox(Math.floor(x0 * 2) / 2, Math.floor(y0 * 2) / 2, Math.floor(z0 * 2) / 2, Math.ceil(w * 2) + 1, Math.ceil(h * 2) + 1, Math.ceil(d * 2) + 1, 0.5);
  V.outside = (i, j, k) => j < 0;                     // below the grid is solid ground
  return V;
}
// fill 0.5-cells in [x0,x1)×[y0,y1)×[z0,z1); fn(cx,cy,cz) → [col, tile, topTile?, glow?] | null
function hfill(V, x0, y0, z0, x1, y1, z1, fn) {
  const nx = Math.round((x1 - x0) * 2), ny = Math.round((y1 - y0) * 2), nz = Math.round((z1 - z0) * 2);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    const x = x0 + i * 0.5, y = y0 + j * 0.5, z = z0 + k * 0.5;
    const r = fn(x + 0.25, y + 0.25, z + 0.25); if (!r) continue;
    V.setW(x, y, z, r[0], r[1], r[2] ?? r[1], !!r[4]);
    if (r[3]) V.setGlowW(x, y, z, r[3]);
  }
}
const htile = (tiles, frac, x, y, z, spread = 1) => tiles[clamp(Math.round(frac * (tiles.length - 1) + (hash3(Math.floor(x * 2), Math.floor(y * 2), Math.floor(z * 2), 71) - 0.5) * 2 * spread), 0, tiles.length - 1)];
const GLOW = (r, g, b) => packC(clamp(Math.round(r * 255), 0, 255), clamp(Math.round(g * 255), 0, 255), clamp(Math.round(b * 255), 0, 255));
// line of 0.5-cells between two points (world coords), optional radius in cells
function hline(V, a, b, r, fn) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.ceil(L / 0.2) + 1;
  for (let s = 0; s <= n; s++) {
    const t = s / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
    hfill(V, x - r, y - r, z - r, x + r + 0.25, y + r + 0.25, z + r + 0.25, fn);
  }
}
// add a sub-grid as static meshes
function addHalf(V, group, name, pos, rotY) {
  const r = meshVox(V);
  for (const [key, mat] of [['matte', voxelMat], ['glossy', voxelMatGlossy]]) {
    if (!r[key]) continue;
    const m = new THREE.Mesh(r[key], mat); m.castShadow = true; m.receiveShadow = true; m.name = name + '-' + key;
    if (pos) m.position.copy(pos); if (rotY) m.rotation.y = rotY;
    group.add(m);
  }
}
// simple full-res tower with per-floor facade tiles
function simpleTower(V, x0, z0, x1, z1, h, style, tint, litF, roof, glowFn) {
  const roofTile = T[roof || ROOFS[style][0]];
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) for (let lv = 0; lv < h; lv++) {
    const y = GY + lv;
    V.setW(x, y, z, shadeC(tint, 0.86 + 0.14 * lv / Math.max(1, h - 1)), facTile(style, litF), roofTile, style === 'glass' || style === 'darkglass');
    if (glowFn) { const g = glowFn(lv, x, z); if (g) V.setGlowW(x, y, z, g); }
  }
}
// thin non-voxel parts (masts, antennae, beacons)
const DETAIL_GEOS = { matte: [], glossy: [], glow: [] };
function detail(geo, kind = 'matte') { DETAIL_GEOS[kind].push(geo); }
const cyl = (r0, r1, h, seg = 8) => new THREE.CylinderGeometry(r0, r1, h, seg);
const sphere = (r, seg = 10) => new THREE.SphereGeometry(r, seg, seg);
function finalizeDetails(group) { addDetailMeshes(DETAIL_GEOS, group, 'detail'); }
// emissive detail: vertex-coloured basic material so beacons can be any colour
function glowGeo(geo, hexColor, intensity = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color().setHex(hexColor, THREE.SRGBColorSpace).multiplyScalar(intensity);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const glowMeshMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true });

// convex polygon (hull of points) containment
function convexHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = []; for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  const up = []; for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
const inConvex = (poly, x, z) => { for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; } return true; };

// ---- landmarks -----------------------------------------------------------------------
function lmEmpireState(group) {
  const { x: cx, z: cz } = LM.esb;
  const V = hgrid(cx - 3, GY, cz - 4, 6, 57, 8);
  const levels = [[0, 10, 2.0, 3.0, 0.28], [10, 20, 2.0, 2.5, 0.4], [20, 38, 1.25, 2.0, 0.5], [38, 40, 1.0, 1.5, 0.45], [40, 42, 0.75, 1.0, 0.4], [42, 44, 0.5, 0.75, 0.3], [44, 45, 0.35, 0.5, 0.2]];
  for (const [y0, y1, hx, hz, lit] of levels) {
    const crown = y0 >= 42, shoulder = y0 >= 38 && y0 < 42;
    hfill(V, cx - hx, GY + y0, cz - hz, cx + hx, GY + y1, cz + hz, (x, y, z) => {
      const glow = crown ? GLOW(1.05, 0.98, 0.82) : shoulder ? GLOW(0.32, 0.3, 0.26) : (y1 >= 20 && y0 < 20) ? GLOW(0.08, 0.08, 0.07) : 0;
      return [crown ? 0xf0e8d8 : jitC(0xdcd4c4, 0.04, 200, 255), htile(HFAC.esb, lit, x, y, z), T.roofGravel, glow];
    });
  }
  // mast + beacon
  detail(cyl(0.09, 0.24, 11, 10).translate(cx, GY + 45 + 5.5, cz), 'glossy');
  detail(cyl(0.3, 0.42, 0.6, 10).translate(cx, GY + 45.3, cz), 'glossy');
  detail(glowGeo(sphere(0.34, 10).translate(cx, GY + 56.3, cz), 0xfff4dc, 3.2), 'glow');
  detail(glowGeo(sphere(0.16, 8).translate(cx, GY + 47.2, cz), 0xff3030, 2.4), 'glow');
  addHalf(V, group, 'esb');
}

function lmChrysler(group) {
  const { x: cx, z: cz } = LM.chrysler;
  const V = hgrid(cx - 3, GY, cz - 3.5, 6, 35, 7);
  hfill(V, cx - 2, GY, cz - 2.5, cx + 2, GY + 8, cz + 2.5, (x, y, z) => [jitC(0x8e8e92, 0.05), htile(HFAC.chrysler, 0.55, x, y, z), T.roofTar0, 0]);
  hfill(V, cx - 1.5, GY + 8, cz - 2, cx + 1.5, GY + 26, cz + 2, (x, y, z) => [jitC(0x949498, 0.05), htile(HFAC.chrysler, 0.5, x, y, z), T.roofTar0, 0]);
  // crown: 8 stacked tiers, silver arches with dark triangular windows
  for (let k = 0; k < 8; k++) {
    const y0 = GY + 26 + k, hx = 1.5 - k * 0.17, hz = 2.0 - k * 0.2;
    hfill(V, cx - hx, y0, cz - hz, cx + hx, y0 + 1, cz + hz, (x, y, z) => {
      const shell = Math.abs(x - cx) >= hx - 0.3 || Math.abs(z - cz) >= hz - 0.3;
      const lower = y < y0 + 0.5;
      if (!shell) return [0x2a3038, T.black, T.silver, GLOW(0.08, 0.1, 0.12), true];
      if (lower) return [0xe4e8ec, T.silver, T.silver, GLOW(0.5, 0.56, 0.64), true];
      return [0x232a32, T.black, T.silver, GLOW(0.14, 0.17, 0.2), true];
    });
  }
  detail(cyl(0.04, 0.22, 7.5, 8).translate(cx, GY + 34 + 3.75, cz), 'glossy');
  detail(glowGeo(sphere(0.22, 8).translate(cx, GY + 41.8, cz), 0xffffff, 2.6), 'glow');
  addHalf(V, group, 'chrysler');
}

function lmOneWTC(group) {
  const { x: cx, z: cz } = LM.owtc;
  const V = hgrid(cx - 5, GY, cz - 5, 10, 46, 10);
  // podium
  hfill(V, cx - 4.5, GY, cz - 4.5, cx + 4.5, GY + 6, cz + 4.5, (x, y, z) => [0xd4d8dc, htile(HFAC.wt, 0.7, x, y, z), T.roofLight, GLOW(0.05, 0.06, 0.08), true]);
  // morphing glass tower: square base → octagon → rotated square
  for (let y = 6; y < 44; y += 0.5) {
    const h = (y - 6) / 38, A = 4.5 * (1 - h), D = 4.5 - 1.8 * h;
    const poly = convexHull([[cx - A, cz - A], [cx + A, cz - A], [cx - A, cz + A], [cx + A, cz + A], [cx - D, cz], [cx + D, cz], [cx, cz - D], [cx, cz + D]]);
    hfill(V, cx - 5, GY + y, cz - 5, cx + 5, GY + y + 0.5, cz + 5, (x, yy, z) => {
      if (!inConvex(poly, x, z)) return null;
      // brighter toward the top (sky reflection) and on the west/south faces
      const g = 0.82 + 0.3 * h;
      return [jitC(packC(Math.round(150 * g), Math.round(170 * g), Math.round(190 * g)), 0.04), htile(HFAC.wt, 0.5, x, yy, z), T.roofLight, GLOW(0.03, 0.04, 0.06), true];
    });
  }
  // parapet + antenna
  hfill(V, cx - 2.75, GY + 44, cz - 2.75, cx + 2.75, GY + 45, cz + 2.75, (x, y, z) => (Math.abs(x - cx) + Math.abs(z - cz) <= 2.75) ? [0x5c646c, T.steel, T.roofLight, 0, true] : null);
  detail(cyl(0.06, 0.22, 13, 8).translate(cx, GY + 45 + 6.5, cz), 'glossy');
  detail(glowGeo(sphere(0.3, 10).translate(cx, GY + 58.4, cz), 0xffffff, 3.0), 'glow');
  detail(glowGeo(sphere(0.12, 8).translate(cx, GY + 52.5, cz), 0xffffff, 2.0), 'glow');
  addHalf(V, group, 'owtc');
  // memorial pools: two dark voids with warm light rims
  for (const [px, pz] of [[-25, 43], [-19, 43]]) {
    for (let x = px - 2; x < px + 2; x++) for (let z = pz - 2; z < pz + 2; z++) {
      if (LAND[mIdx(x, z)] !== 1) continue;
      WORLD.col[WORLD.idx(WORLD.ci(x), WORLD.cj(1), WORLD.ck(z))] = 0;      // void
      const below = WORLD.idx(WORLD.ci(x), WORLD.cj(0), WORLD.ck(z));
      WORLD.col[below] = packC(8, 10, 14); WORLD.til[below] = T.poolBlack | (T.poolBlack << TOP_SHIFT) | SKIP_TOP;
    }
    for (let x = px - 3; x <= px + 2; x++) for (let z = pz - 3; z <= pz + 2; z++) {
      if ((x !== px - 3 && x !== px + 2 && z !== pz - 3 && z !== pz + 2) || LAND[mIdx(x, z)] !== 1) continue;
      WORLD.setGlowW(x, 1, z, GLOW(0.42, 0.3, 0.14));
      WORLD.til[WORLD.idx(WORLD.ci(x), WORLD.cj(1), WORLD.ck(z))] = (T.sidewalk & TIL_MASK) | ((T.sidewalk & TOP_MASK) << TOP_SHIFT);
    }
  }
}

function lmWoolworth(group) {
  const { x: cx, z: cz } = LM.woolworth, Y = GY;
  const V = hgrid(cx - 3, Y, cz - 3.5, 6, 28, 7);
  const stone = (lit) => (x, y, z) => [jitC(0xd8d0c0, 0.04, 200, 255), htile(HFAC.stone, lit, x, y, z), T.roofTar0, 0];
  hfill(V, cx - 2, Y, cz - 2.5, cx + 2, Y + 16, cz + 2.5, stone(0.45));
  hfill(V, cx - 1.5, Y + 16, cz - 2, cx + 1.5, Y + 22, cz + 2, stone(0.5));
  hfill(V, cx - 1, Y + 22, cz - 1.5, cx + 1, Y + 25, cz + 1.5, (x, y, z) => [jitC(0x6fb090, 0.06), T.copper, T.copper, GLOW(0.22, 0.28, 0.22)]);
  hfill(V, cx - 0.5, Y + 25, cz - 0.75, cx + 0.5, Y + 26, cz + 0.75, (x, y, z) => [0x6fb090, T.copper, T.copper, GLOW(0.2, 0.25, 0.2)]);
  hfill(V, cx - 0.25, Y + 26, cz - 0.4, cx + 0.25, Y + 27, cz + 0.4, (x, y, z) => [0x6fb090, T.copper, T.copper, GLOW(0.2, 0.25, 0.2)]);
  for (const sx of [-1.75, 1.75]) for (const sz of [-2.25, 2.25]) {    // corner turrets
    hfill(V, cx + sx - 0.25, Y + 18, cz + sz - 0.25, cx + sx + 0.25, Y + 24, cz + sz + 0.25, (x, y, z) => [y > Y + 22.5 ? 0x6fb090 : 0xd8d0c0, y > Y + 22.5 ? T.copper : HFAC.stone[3], T.copper, y > Y + 22.5 ? GLOW(0.2, 0.25, 0.2) : 0]);
  }
  addHalf(V, group, 'woolworth');
}

function lmMunicipal(group) {
  const { x: cx, z: cz } = LM.municipal, Y = GY;
  const V = hgrid(cx - 3, Y, cz - 3.5, 6, 22, 7);
  const stone = (lit, glow) => (x, y, z) => [jitC(0xd4ccbc, 0.04, 200, 255), htile(HFAC.stone, lit, x, y, z), T.roofTar0, glow];
  hfill(V, cx - 2, Y, cz - 2.5, cx + 2, Y + 8, cz + 2.5, (x, y, z) => {   // base with a giant open arch through it
    const dy = y - Y, dx = Math.abs(x - cx);
    if (dx < 0.75 && (dy < 3.5 || (dy < 4.5 && dx < 0.25))) return null;
    return stone(0.55, 0)(x, y, z);
  });
  hfill(V, cx - 1.25, Y + 8, cz - 1.5, cx + 1.25, Y + 17, cz + 1.5, stone(0.55, 0.1));
  hfill(V, cx - 1, Y + 17, cz - 1.25, cx + 1, Y + 19, cz + 1.25, stone(0.5, 0.2));
  hfill(V, cx - 0.75, Y + 19, cz - 0.9, cx + 0.75, Y + 20, cz + 0.9, stone(0.4, 0.25));
  detail(glowGeo(cyl(0.14, 0.18, 1.1, 8).translate(cx, Y + 20.55, cz), 0xe8c060, 1.2), 'glow');
  addHalf(V, group, 'municipal');
}

function lmMetLife(group) {
  const { x: cx, z: cz } = LM.metlife, Y = GY;
  const V = hgrid(cx - 2.5, Y, cz - 2.5, 5, 23, 5);
  hfill(V, cx - 1.5, Y, cz - 1.5, cx + 1.5, Y + 16, cz + 1.5, (x, y, z) => [jitC(0xdcd4c4, 0.04, 200, 255), htile(HFAC.stone, 0.5, x, y, z), T.roofTar0, 0]);
  hfill(V, cx - 1.25, Y + 16, cz - 1.25, cx + 1.25, Y + 18, cz + 1.25, (x, y, z) => {
    const shell = Math.abs(x - cx) >= 1.0 || Math.abs(z - cz) >= 1.0;
    return [0xdcd4c4, HFAC.stone[0], T.roofTar0, shell ? GLOW(0.9, 0.85, 0.7) : GLOW(0.2, 0.2, 0.16)];    // lit clock stage
  });
  const cop = (hx, y0, y1) => hfill(V, cx - hx, Y + y0, cz - hx, cx + hx, Y + y1, cz + hx, (x, y, z) => [0x6fb090, T.copper, T.copper, GLOW(0.15, 0.2, 0.16)]);
  cop(1.0, 18, 19); cop(0.5, 19, 19.5); cop(0.25, 19.5, 20.6);
  detail(cyl(0.03, 0.1, 1.6, 6).translate(cx, Y + 21.4, cz), 'glossy');
  addHalf(V, group, 'metlife');
}

function lmRockefeller(group) {
  const { x: cx, z: cz } = LM.rock, Y = GY;
  const V = hgrid(cx - 3, Y, cz - 3, 6, 29, 6);
  const lv = [[0, 5, 2, 2, 0.45, 0], [5, 24, 1.5, 1.75, 0.55, 0.06], [24, 26, 1.0, 1.25, 0.5, 0.25], [26, 28, 0.75, 1.0, 0.45, 0.45]];
  for (const [y0, y1, hx, hz, lit, g] of lv) hfill(V, cx - hx, Y + y0, cz - hz, cx + hx, Y + y1, cz + hz, (x, y, z) => [jitC(0xd8d0c0, 0.04, 200, 255), htile(HFAC.stone, lit, x, y, z), T.roofGravel, g ? GLOW(g, g * 0.95, g * 0.8) : 0]);
  addHalf(V, group, 'rock');
}

function lmStPatricks(group) {
  const { x: cx, z: cz } = LM.patricks, Y = GY;
  const V = hgrid(cx - 3, Y, cz - 2.5, 6, 13, 5);
  const marble = (x, y, z) => [jitC(0xece8e0, 0.03, 220, 255), htile(HFAC.stone, 0.6, x, y, z), T.roofLight, GLOW(0.3, 0.28, 0.24)];
  hfill(V, cx - 1.2, Y, cz - 1.5, cx + 1.2, Y + 3, cz + 1.5, marble);
  hfill(V, cx - 0.75, Y + 3, cz - 1.5, cx + 0.75, Y + 3.5, cz + 1.5, (x, y, z) => [0x7a8a8a, T.steel, T.steel, GLOW(0.12, 0.14, 0.14)]);
  hfill(V, cx - 0.3, Y + 3.5, cz - 1.5, cx + 0.3, Y + 4, cz + 1.5, (x, y, z) => [0x7a8a8a, T.steel, T.steel, 0]);
  for (const sz of [-1.2, 1.2]) {
    hfill(V, cx + 0.9, Y, cz + sz - 0.25, cx + 1.4, Y + 9, cz + sz + 0.25, marble);
    hfill(V, cx + 0.9, Y + 9, cz + sz - 0.25, cx + 1.4, Y + 10.5, cz + sz + 0.25, (x, y, z) => [0xece8e0, T.steel, T.steel, GLOW(0.35, 0.33, 0.28)]);
    hfill(V, cx + 1.0, Y + 10.5, cz + sz - 0.15, cx + 1.3, Y + 11.5, cz + sz + 0.15, (x, y, z) => [0xece8e0, T.steel, T.steel, GLOW(0.35, 0.33, 0.28)]);
    detail(glowGeo(sphere(0.08, 6).translate(cx + 1.15, Y + 11.6, cz + sz), 0xffe0a0, 2.0), 'glow');
  }
  addHalf(V, group, 'stpatricks');
}

function lmGrandCentral(group) {
  const { x: cx, z: cz } = LM.grandcentral, Y = GY;
  const V = hgrid(cx - 3, Y, cz - 3.5, 6, 7, 7);
  hfill(V, cx - 2, Y, cz - 2.5, cx + 2, Y + 5, cz + 2.5, (x, y, z) => {
    const south = z >= cz + 2.0, dy = y - Y, dx = Math.abs(x - cx);
    const win = south && dy > 1.5 && dy < 4.5 && dx < 1.25 && (dy < 3.5 || dx < 0.5);
    return [jitC(0xd8d0c0, 0.04, 200, 255), win ? T.black : htile(HFAC.stone, 0.7, x, y, z), T.roofGravel, win ? GLOW(0.9, 0.72, 0.45) : 0];
  });
  hfill(V, cx - 2.25, Y + 5, cz - 2.75, cx + 2.25, Y + 5.5, cz + 2.75, (x, y, z) => [0xc8c0b0, T.roofGravel, T.roofGravel, 0]);
  addHalf(V, group, 'grandcentral');
}

function lmCityHall(group) {
  const { x: cx, z: cz } = LM.cityhall, Y = GY;
  const V = hgrid(cx - 1.5, Y, cz - 1.5, 3, 6, 3);
  hfill(V, cx - 1, Y, cz - 1, cx + 1, Y + 3, cz + 1, (x, y, z) => [jitC(0xe0d8c8, 0.04, 200, 255), htile(HFAC.stone, 0.6, x, y, z), T.roofLight, GLOW(0.2, 0.18, 0.14)]);
  hfill(V, cx - 0.4, Y + 3, cz - 0.4, cx + 0.4, Y + 4.2, cz + 0.4, (x, y, z) => [0x6fb090, T.copper, T.copper, GLOW(0.12, 0.16, 0.13)]);
  hfill(V, cx - 0.2, Y + 4.2, cz - 0.2, cx + 0.2, Y + 4.8, cz + 0.2, (x, y, z) => [0x6fb090, T.copper, T.copper, 0]);
  addHalf(V, group, 'cityhall');
}

function lmCastleClinton(group) {
  const { x: cx, z: cz } = LM.castleclinton, Y = GY;
  const V = hgrid(cx - 2.5, Y, cz - 2.5, 5, 3.5, 5);
  hfill(V, cx - 2.2, Y, cz - 2.2, cx + 2.2, Y + 3, cz + 2.2, (x, y, z) => (Math.hypot(x - cx, z - cz) <= 2.1) ? [jitC(0xc8b090, 0.05), T.granitePed, T.roofGravel, GLOW(0.14, 0.11, 0.07)] : null);
  addHalf(V, group, 'castleclinton');
}

function lmFerryTerminal(group) {
  const V = hgrid(-9, GY, 33, 8, 4, 6);
  hfill(V, -8.5, GY, 34, -2.5, GY + 3, 38, (x, y, z) => [jitC(0xf0f4f8, 0.03, 220, 255), FAC.glass[29], T.roofLight, GLOW(0.5, 0.42, 0.3), true]);
  addHalf(V, group, 'ferry-terminal');
  // orange canopies over the two ferry slips
  for (const zc of [33, 39]) detail(new THREE.BoxGeometry(7, 0.12, 1.6).translate(2.5, GY + 2.2, zc + 0.5), 'matte');
}

function lmMSGAndPenn(group) {
  // round arena
  const { x: cx, z: cz, r } = LM.msg;
  for (let x = Math.floor(cx - r); x <= Math.floor(cx + r); x++) for (let z = Math.floor(cz - r); z <= Math.floor(cz + r); z++) {
    if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > r + 0.2) continue;
    for (let lv = 0; lv < 6; lv++) {
      const y = GY + lv, top = lv === 5;
      WORLD.setW(x, y, z, 0x8c8e92, top ? T.roofLight : (lv === 4 ? FAC.office[30] : T.steel), T.roofLight, false);
      if (lv === 4) WORLD.setGlowW(x, y, z, GLOW(0.3, 0.32, 0.34));
    }
  }
  simpleTower(WORLD, -20, -67, -17, -65, 16, 'office', 0xc0bcb4, 0.7);    // Penn towers
  simpleTower(WORLD, -14, -75, -13, -73, 14, 'white', 0x5a5c62, 0.35, 'roofTar0');   // One Times Square (signs attach in 90_dynamic)
}

function lmRedSteps(group) {
  for (let z = -93; z >= -95; z--) for (let x = -21; x < -18; x++) {
    const n = -92 - z;                       // 1,2,3
    for (let lv = 0; lv < n; lv++) { WORLD.setW(x, GY + lv, z, 0xd8282a, T.redStep, T.redStep); WORLD.setGlowW(x, GY + lv, z, GLOW(0.22, 0.02, 0.02)); }
  }
}

function lmCarousel(group) {
  const V = hgrid(42.5, GY, 43, 3, 2.5, 3);
  hfill(V, 43, GY, 43.5, 44.5, GY + 1.2, 45, (x, y, z) => [0xffffff, FAC.glass[31], T.roofLight, GLOW(0.9, 0.62, 0.3), true]);
  hfill(V, 43.25, GY + 1.2, 43.75, 44.25, GY + 1.7, 44.75, (x, y, z) => [0x9a9ca0, T.steel, T.steel, 0]);
  addHalf(V, group, 'carousel');
}

// ---- Statue of Liberty --------------------------------------------------------------------
function lmLiberty(group) {
  // Fort Wood: eleven-pointed star of granite
  for (let x = LIB.x - 10; x <= LIB.x + 10; x++) for (let z = LIB.z - 10; z <= LIB.z + 10; z++) {
    if (LAND[mIdx(x, z)] !== 3) continue;
    const dx = x + 0.5 - LIB.x, dz = z + 0.5 - LIB.z, th = Math.atan2(dz, dx), r = Math.hypot(dx, dz);
    const u = ((11 * th / TAU) + 0.5) % 1, f = u < 0.5 ? 1 - 2 * u : 2 * u - 1, rb = 5.6 + 1.9 * f;
    if (r > rb - 1.25 && r <= rb) for (let lv = 0; lv < 3; lv++) { WORLD.setW(x, GY + lv, z, jitC(0xb6a898, 0.06), T.granitePed, T.granitePed); WORLD.setGlowW(x, GY + lv, z, GLOW(0.12, 0.1, 0.07)); }
  }
  // pedestal (half-res, world-aligned)
  const P = hgrid(LIB.x - 4, GY, LIB.z - 4, 8, 10, 8), X = LIB.x, Z = LIB.z, Y = GY;
  const gran = (g) => (x, y, z) => [jitC(0xc0b0a0, 0.05, 180, 240), T.granitePed, T.granitePed, GLOW(0.36 * g, 0.3 * g, 0.22 * g)];
  hfill(P, X - 3.5, Y, Z - 3.5, X + 3.5, Y + 1, Z + 3.5, gran(0.8));
  hfill(P, X - 2.5, Y + 1, Z - 2.5, X + 2.5, Y + 6, Z + 2.5, gran(1.0));
  hfill(P, X - 2.75, Y + 4, Z - 2.75, X + 2.75, Y + 5, Z + 2.75, gran(1.1));             // loggia band
  hfill(P, X - 3, Y + 6, Z - 3, X + 3, Y + 6.5, Z + 3, gran(0.9));
  hfill(P, X - 2, Y + 6.5, Z - 2, X + 2, Y + 9, Z + 2, gran(0.9));
  hfill(P, X - 2.25, Y + 9, Z - 2.25, X + 2.25, Y + 9.5, Z + 2.25, gran(0.8));
  addHalf(P, group, 'pedestal');
  // the figure, built in a local frame (feet at origin, facing +z, her right side at -x)
  const S = new Vox(-4, 0, -3, 16, 40, 12, 0.5); S.outside = (i, j, k) => false;      // 8 × 20 × 6 units
  const copper = (light) => jitC(light ? 0x7cc2a4 : 0x62a68a, 0.07);
  const glowAt = (y, k = 1) => { const g = (0.36 - 0.016 * y) * k; return GLOW(0.36 * g, 0.5 * g, 0.44 * g); };
  // robe with vertical drapery folds
  for (let y = 0; y < 11.3; y += 0.5) {
    const u = y / 11.3, w0 = lerp(1.75, 1.05, Math.pow(u, 0.8)), d0 = lerp(1.4, 0.8, Math.pow(u, 0.8));
    hfill(S, -2.2, y, -1.7, 2.2, y + 0.5, 1.7, (x, yy, z) => {
      const flare = u < 0.14 ? 0.35 * (1 - u / 0.14) : 0;
      const th = Math.atan2(z, x), fold = 0.1 * Math.sin(7 * th + 1.3) + 0.07 * Math.sin(11 * th + 0.4) + 0.04 * Math.sin(4 * th);
      const w = w0 + flare, d = d0 + flare;
      const e = (x / w) ** 2 + (z / d) ** 2;
      if (e > 1 + fold) return null;
      const ridge = e > 1 + fold - 0.12;                 // outer cells of each fold catch the light
      return [copper(ridge), T.mottle, T.mottle, glowAt(yy)];
    });
  }
  // shoulders, neck, head, crown band
  hfill(S, -1.45, 11.3, -0.9, 1.45, 12.3, 0.9, (x, y, z) => (Math.abs(x) <= 1.05 || y < 11.8) ? [copper(true), T.mottle, T.mottle, glowAt(y)] : null);
  hfill(S, -0.35, 12.3, -0.35, 0.35, 12.75, 0.35, (x, y, z) => [copper(false), T.mottle, T.mottle, glowAt(y)]);
  hfill(S, -0.55, 12.75, -0.5, 0.55, 14.1, 0.5, (x, y, z) => { const face = z > 0.25 && Math.abs(x) < 0.45 && y > 12.9 && y < 13.95; return [face ? 0xb4dfc9 : copper(true), T.mottle, T.mottle, glowAt(y, face ? 1.7 : 1.2)]; });
  hfill(S, -0.75, 13.8, -0.7, 0.75, 14.2, 0.7, (x, y, z) => [0xaad8c4, T.mottle, T.mottle, glowAt(y, 1.3)]);
  // seven-ray crown (in the frontal plane)
  const rays = [[0, 2.9], [-25, 2.5], [25, 2.5], [-50, 2.15], [50, 2.15], [-75, 1.8], [75, 1.8]];
  for (const [deg, len] of rays) {
    const a = deg * DEG;
    hline(S, [Math.sin(a) * 0.45, 14.0 + Math.cos(a) * 0.45, -0.1], [Math.sin(a) * len, 14.0 + Math.cos(a) * len, -0.1], 0.1, (x, y, z) => [0x9ccbbe, T.mottle, T.mottle, GLOW(0.3, 0.37, 0.33)]);
  }
  // raised right arm, torch, flame
  hline(S, [-1.05, 11.9, 0.15], [-1.9, 16.4, 0.3], 0.22, (x, y, z) => [copper(true), T.mottle, T.mottle, glowAt(y, 1.25)]);
  hfill(S, -2.2, 16.4, 0.0, -1.6, 16.9, 0.6, (x, y, z) => [copper(true), T.mottle, T.mottle, glowAt(y, 1.3)]);
  hfill(S, -2.05, 16.9, 0.15, -1.75, 17.4, 0.45, (x, y, z) => [0x6a9080, T.mottle, T.mottle, GLOW(0.5, 0.42, 0.22)]);
  hfill(S, -2.3, 17.4, -0.1, -1.5, 17.8, 0.7, (x, y, z) => [0xffd890, T.white, T.white, GLOW(2.6, 1.7, 0.6)]);
  hfill(S, -2.05, 17.8, 0.15, -1.75, 18.15, 0.45, (x, y, z) => [0xffe8b0, T.white, T.white, GLOW(2.8, 2.0, 0.8)]);
  hfill(S, -1.95, 18.15, 0.25, -1.85, 18.4, 0.35, (x, y, z) => [0xfff4d0, T.white, T.white, GLOW(2.6, 2.2, 1.0)]);
  // left arm holding the tablet
  hline(S, [1.05, 11.9, 0.15], [1.35, 10.6, 0.55], 0.2, (x, y, z) => [copper(false), T.mottle, T.mottle, glowAt(y)]);
  hline(S, [1.35, 10.6, 0.55], [1.1, 11.3, 1.0], 0.18, (x, y, z) => [copper(true), T.mottle, T.mottle, glowAt(y, 1.2)]);
  hfill(S, 0.55, 11.2, 0.75, 1.55, 12.7, 1.0, (x, y, z) => [jitC(0x5a7e70, 0.05), T.mottle, T.mottle, GLOW(0.34, 0.42, 0.38)]);
  const mesh = new THREE.Mesh(meshVoxSingle(S), voxelMat);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'liberty-figure';
  mesh.position.set(LIB.x, GY + 9.5, LIB.z); mesh.rotation.y = -8 * DEG;
  group.add(mesh);
  detail(glowGeo(sphere(0.2, 10).translate(LIB.x, GY + 9.5 + 18.25, LIB.z), 0xffd890, 2.6), 'glow');   // torch halo (on the rotation axis)
}

function buildLandmarks(V, group) {
  lmEmpireState(group); lmChrysler(group); lmOneWTC(group); lmWoolworth(group); lmMunicipal(group); lmMetLife(group);
  lmRockefeller(group); lmStPatricks(group); lmGrandCentral(group); lmCityHall(group); lmCastleClinton(group);
  lmFerryTerminal(group); lmMSGAndPenn(group); lmRedSteps(group); lmCarousel(group); lmLiberty(group);
}
