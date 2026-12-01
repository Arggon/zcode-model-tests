// ============================================================================
// 70_bridge.js — the Brooklyn Bridge. Built in a local frame (x along the span,
// z across the deck) at half-voxel resolution, then rotated into place:
// two granite towers with paired open Gothic arches, deck + raised promenade,
// looping main cables with vertical hangers and diagonal stays, necklace lights,
// anchorages and the arcaded approaches up to City Hall and into DUMBO.
// ============================================================================
const BR = (() => {
  const d = BB_DIR;
  const mx = (BB.mx + BB.bx) / 2, mz = (BB.mz + BB.bz) / 2;
  const theta = Math.atan2(-d.z, d.x), c = Math.cos(theta), s = Math.sin(theta);
  const toWorld = (x, y, z) => new THREE.Vector3(mx + c * x + s * z, y, mz - s * x + c * z);
  const toLocal = (wx, wz) => ({ x: c * (wx - mx) - s * (wz - mz), z: s * (wx - mx) + c * (wz - mz) });
  const deckTop = (x) => Math.abs(x) <= 20.5 ? 9.5 : 9.5 - 6.0 * (Math.abs(x) - 20.5) / 23.5;
  const cableY = (x) => { const a = Math.abs(x); if (a <= 10.5) return 13.5 + 14 * (a / 10.5) ** 2; const t = Math.min(1, (a - 10.5) / 7.5); return 27.5 - 20 * t - 0.9 * Math.sin(Math.PI * t); };
  return { d, mx, mz, theta, c, s, toWorld, toLocal, deckTop, cableY, towerX: 10.5, laneZ: 2.2, promZ: 0.45 };
})();

// shared detail materials (created once; finalizeDetails reuses them)
const DETAIL_MATS = {
  matte: new THREE.MeshStandardMaterial({ color: 0xc0c4c8, roughness: 0.5, metalness: 0.4 }),
  glossy: new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.15, metalness: 0.85, envMapIntensity: 1.6 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }),
};
function addDetailMeshes(list, parent, name) {
  const mk = (geos, mat, suffix) => { if (!geos.length) return; const m = new THREE.Mesh(mergeGeometries(geos, false), mat); m.castShadow = suffix !== 'glow'; m.receiveShadow = true; m.name = name + '-' + suffix; parent.add(m); };
  mk(list.matte, DETAIL_MATS.matte, 'matte'); mk(list.glossy, DETAIL_MATS.glossy, 'glossy'); mk(list.glow, DETAIL_MATS.glow, 'glow');
}
// cylinder between two points (local coords) → geometry
function tubeBetween(a, b, r, seg = 6) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), mid = A.clone().add(Bv).multiplyScalar(0.5), len = A.distanceTo(Bv);
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
  g.applyQuaternion(q); g.translate(mid.x, mid.y, mid.z); return g;
}

function buildBridge(group) {
  const g = new THREE.Group(); g.name = 'brooklyn-bridge'; g.position.set(BR.mx, 0, BR.mz); g.rotation.y = BR.theta;
  const V = new Vox(-46, -1, -6, 184, 62, 24, 0.5);
  V.outside = () => false;
  const granite = 0xd8d0c0;
  const stoneGlow = (y, k = 1) => { const gg = (y < 13 ? 0.3 : Math.max(0.1, 0.3 - 0.011 * (y - 13))) * k; return GLOW(gg, gg * 0.72, gg * 0.42); };
  // ---- towers ----
  for (const tx of [-BR.towerX, BR.towerX]) {
    for (let x = tx - 1.9; x < tx + 1.9 - 1e-6; x += 0.5) for (let y = -1; y < 2; y += 0.5) for (let z = -5; z < 5 - 1e-6; z += 0.5) V.setW(x, y, z, 0xb0a898, T.bridgeGraniteDark, T.bridgeGraniteDark);
    for (let x = tx - 1.5; x < tx + 1.5 - 1e-6; x += 0.5) for (let y = 2; y < 27; y += 0.5) for (let z = -4.5; z < 4.5 - 1e-6; z += 0.5) {
      const cy = y + 0.25, cz = z + 0.25; let open = false;
      if (cy >= 4 && cy < 19.75) for (const oc of [-2.1, 2.1]) { const h = cy - 16.5, hw = h <= 0 ? 1.75 : Math.sqrt(Math.max(0, 19.4 - h * h)) - 2.69; if (hw > 0 && Math.abs(cz - oc) <= hw) open = true; }
      // blind arch panel on each narrow face (one voxel deep) so the Gothic motif reads from the side too
      if (cy >= 4 && cy < 19.75 && Math.abs(Math.abs(x - tx) - 1.25) < 0.01) { const h = cy - 16.5, hw = h <= 0 ? 1.0 : Math.sqrt(Math.max(0, 6.25 - h * h)) - 1.5; if (hw > 0 && Math.abs(cz) <= hw) open = true; }
      if (Math.abs(cz) <= 0.8 && cy >= 9.5 && cy < 13.5) open = true;           // promenade passage through the central pier
      if (open) { V.til[V.idx(V.ci(x), V.cj(y), V.ck(z))] = DARK; continue; }        // keep empty, mark so the tunnel walls render in shadow
      V.setW(x, y, z, jitC(granite, 0.03), T.bridgeGranite, T.bridgeGranite); V.setGlowW(x, y, z, stoneGlow(cy));
    }
    for (let x = tx - 1.9; x < tx + 1.9 - 1e-6; x += 0.5) for (let z = -5; z < 5 - 1e-6; z += 0.5) { V.setW(x, 27, z, 0xcfc6b6, T.bridgeGranite, T.bridgeGranite); V.setGlowW(x, 27, z, stoneGlow(27)); }
    for (let x = tx - 1.5; x < tx + 1.5 - 1e-6; x += 0.5) for (let z = -4.5; z < 4.5 - 1e-6; z += 0.5) { V.setW(x, 27.5, z, 0xe0d8c8, T.bridgeGranite, T.bridgeGranite); V.setGlowW(x, 27.5, z, stoneGlow(27.5)); }
  }
  // ---- deck, promenade, anchorages, arcaded approaches ----
  const piers = [20.5, 23, 26.5, 30, 33.5, 37, 40.5, 44];
  for (let ix = 0; ix < 184; ix++) {
    const x = -46 + ix * 0.5; const a = Math.abs(x); if (a > 45) continue;
    const yT = Math.round(BR.deckTop(x) * 2) / 2;
    for (let z = -3.5; z < 3.5 - 1e-6; z += 0.5) {
      const zc = z + 0.25, roadway = Math.abs(zc) > 0.9;
      // deck slab: 1.5 thick, top layer is the roadway / promenade base
      for (let j = 0; j < 3; j++) {
        const y = yT - 0.5 * (j + 1), top = j === 0;
        if (top && roadway) { V.setW(x, y, z, 0x6c6e72, T.steel, T.deckRoad); continue; }
        V.setW(x, y, z, top ? 0xa89c84 : 0x4c4e52, top ? T.bridgeGraniteDark : T.steel, top ? T.bridgeGraniteDark : T.steel);
        if (top) V.setGlowW(x, y, z, GLOW(0.16, 0.12, 0.07));
      }
      if (!roadway && a <= 22) { V.setW(x, yT, z, 0xb0a48c, T.bridgeGraniteDark, T.boardwalk); V.setGlowW(x, yT, z, GLOW(0.22, 0.16, 0.09)); }
    }
    // masonry under the deck where it is not suspended
    if (a > 14.5) {
      const yMax = a <= 20.5 ? yT - 1.5 : yT - 1.5;                   // up to the deck underside
      let isPier = false; for (const p of piers) if (Math.abs(a - p) < 0.45) isPier = true;
      let bayC = 0, bayHalf = 0;
      for (let k = 0; k < piers.length - 1; k++) if (a > piers[k] && a < piers[k + 1]) { bayC = (piers[k] + piers[k + 1]) / 2 * Math.sign(x); bayHalf = (piers[k + 1] - piers[k]) / 2 - 0.45; }
      const anch = a >= 15.5 && a <= 20.5;
      for (let y = GY; y < yMax; y += 0.5) {
        const cy = y + 0.25;
        for (let z = -3.5; z < 3.5 - 1e-6; z += 0.5) {
          if (anch && cy > 7 && Math.abs(z + 0.25) > 3.0) continue;             // chamfered anchorage top
          if (!isPier && !anch) {
            const h = cy - (GY + 2.2), R = bayHalf + 1.4, hw = h <= 0 ? bayHalf : Math.sqrt(Math.max(0, R * R - h * h)) - (R - bayHalf);
            if (hw > 0 && Math.abs(x + 0.25 - bayC) <= hw) continue;           // open Gothic arch between piers
          }
          V.setW(x, y, z, jitC(anch ? 0xc8c0b0 : granite, 0.03), T.bridgeGranite, T.bridgeGranite);
          V.setGlowW(x, y, z, stoneGlow(cy, anch ? 0.9 : 0.7));
        }
      }
    }
  }
  // ---- cables, hangers, stays, lights, railings (local frame) ----
  const det = { matte: [], glossy: [], glow: [] };
  const cablePath = (zc) => { const pts = []; for (let x = -18; x <= 18.0001; x += 0.75) pts.push(new THREE.Vector3(x, BR.cableY(x), zc)); return new THREE.CatmullRomCurve3(pts); };
  for (const zc of [-3.6, -3.0, 3.0, 3.6]) det.glossy.push(new THREE.TubeGeometry(cablePath(zc), 64, 0.15, 6, false));
  for (let x = -18; x <= 18; x += 1.5) { if (Math.abs(Math.abs(x) - BR.towerX) < 1.7) continue; for (const zc of [-3.3, 3.3]) det.matte.push(tubeBetween([x, BR.cableY(x) - 0.1, zc], [x, 9.4, zc], 0.045, 5)); }
  for (const tx of [-BR.towerX, BR.towerX]) for (const dir of [-1, 1]) for (let l = 0; l < 3; l++) for (const zc of [-3.3, 3.3]) det.matte.push(tubeBetween([tx, 16 + 3.5 * l, zc], [tx + dir * (4 + 4 * l), 9.6, zc], 0.045, 5));
  // necklace lights along the main cables
  const bulbs = [];
  for (const zc of [-3.3, 3.3]) for (let x = -18; x <= 18; x += 1.2) bulbs.push([x, BR.cableY(x), zc]);
  const bulbGeo = glowGeo(new THREE.SphereGeometry(0.11, 8, 6), 0xffd2a0, 2.2);
  const bulbMesh = new THREE.InstancedMesh(bulbGeo, DETAIL_MATS.glow, bulbs.length);
  bulbs.forEach((b, i) => bulbMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(b[0], b[1], b[2])));
  bulbMesh.instanceMatrix.needsUpdate = true; bulbMesh.name = 'bridge-necklace'; g.add(bulbMesh);
  // promenade lamps + railings
  for (let x = -21; x <= 21; x += 3.5) for (const zc of [-1.0, 1.0]) {
    det.matte.push(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 6).translate(x, 10.5 + 0.65, zc));
    det.glow.push(glowGeo(new THREE.SphereGeometry(0.1, 8, 6).translate(x, 10.5 + 1.35, zc), 0xffd8a8, 2.4));
  }
  for (const zc of [-0.98, 0.98]) det.matte.push(new THREE.BoxGeometry(44, 0.06, 0.06).translate(0, 10.5 + 0.38, zc), new THREE.BoxGeometry(44, 0.06, 0.06).translate(0, 10.5 + 0.2, zc));
  for (const zc of [-3.45, 3.45]) det.matte.push(new THREE.BoxGeometry(41, 0.05, 0.05).translate(0, 9.5 + 0.4, zc), new THREE.BoxGeometry(41, 0.05, 0.05).translate(0, 9.5 + 0.2, zc));
  const res = meshVox(V);
  for (const [key, mat] of [['matte', voxelMat], ['glossy', voxelMatGlossy]]) if (res[key]) { const m = new THREE.Mesh(res[key], mat); m.castShadow = true; m.receiveShadow = true; m.name = 'bridge-' + key; g.add(m); }
  addDetailMeshes(det, g, 'bridge-detail');
  group.add(g);
  return g;
}
