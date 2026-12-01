// ============================================================================
// 30_voxel.js — dense voxel grid, mesher with baked ambient occlusion, and an
// instancing helper. Faces are emitted one per voxel (atlas tile per cell) so
// that AO can be smooth per-vertex and windows vary per floor.
//   col: 0xRRGGBB | 0x80000000 (0 = empty)
//   til: low 16 bits side tile, bits 16..30 top tile, bit 31 = skip top face
// ============================================================================
const SKIP_TOP = 0x80000000, GLOSSY = 0x40000000, DARK = 0x40000000;   // DARK: on an EMPTY cell → darken faces looking into it
const TIL_MASK = 0x7FFF, TOP_MASK = 0x3FFF, TOP_SHIFT = 16;
const tileSide = (t) => t & TIL_MASK, tileTop = (t) => (t >>> TOP_SHIFT) & TOP_MASK;

class Vox {
  constructor(x0, y0, z0, nx, ny, nz, cell = 1) {
    this.x0 = x0; this.y0 = y0; this.z0 = z0; this.nx = nx; this.ny = ny; this.nz = nz; this.cell = cell;
    this.col = new Uint32Array(nx * ny * nz);
    this.til = new Uint32Array(nx * ny * nz);
    this.glow = new Map();                    // cell index → packed glow colour
    this.glowAll = null;                      // optional: all faces glow (packed colour)
  }
  idx(i, j, k) { return (i * this.ny + j) * this.nz + k; }
  inb(i, j, k) { return i >= 0 && j >= 0 && k >= 0 && i < this.nx && j < this.ny && k < this.nz; }
  // world → cell
  ci(x) { return Math.floor((x - this.x0) / this.cell); }
  cj(y) { return Math.floor((y - this.y0) / this.cell); }
  ck(z) { return Math.floor((z - this.z0) / this.cell); }
  solid(i, j, k) {
    if (!this.inb(i, j, k)) return this.outside ? this.outside(i, j, k) : false;
    return this.col[(i * this.ny + j) * this.nz + k] !== 0;
  }
  set(i, j, k, col, side, top = side, glossy = false) {
    if (!this.inb(i, j, k)) return;
    const id = (i * this.ny + j) * this.nz + k;
    this.col[id] = col; this.til[id] = (side & TIL_MASK) | ((top & TOP_MASK) << TOP_SHIFT) | (glossy ? GLOSSY : 0);
  }
  setW(x, y, z, col, side, top = side, glossy = false) { this.set(this.ci(x), this.cj(y), this.ck(z), col, side, top, glossy); }
  setGlossyW(x, y, z) { const i = this.ci(x), j = this.cj(y), k = this.ck(z); if (this.inb(i, j, k)) this.til[(i * this.ny + j) * this.nz + k] |= GLOSSY; }
  setGlow(i, j, k, g) { if (this.inb(i, j, k)) this.glow.set((i * this.ny + j) * this.nz + k, g); }
  setGlowW(x, y, z, g) { this.setGlow(this.ci(x), this.cj(y), this.ck(z), g); }
  get(i, j, k) { return this.inb(i, j, k) ? this.col[(i * this.ny + j) * this.nz + k] : 0; }
  // fill a box given in world units: [x0,x1) × [y0,y1) × [z0,z1). fn(cx,cy,cz,i,j,k) → [col, sideTile, topTile] | col | null to skip
  box(x0, y0, z0, x1, y1, z1, col, side, top, fn) {
    const i0 = this.ci(x0), i1 = this.ci(x1 - 1e-6), j0 = this.cj(y0), j1 = this.cj(y1 - 1e-6), k0 = this.ck(z0), k1 = this.ck(z1 - 1e-6);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) {
      if (!this.inb(i, j, k)) continue;
      if (fn) {
        const cx = this.x0 + (i + 0.5) * this.cell, cy = this.y0 + (j + 0.5) * this.cell, cz = this.z0 + (k + 0.5) * this.cell;
        const r = fn(cx, cy, cz, i, j, k);
        if (r === null || r === undefined) continue;
        if (Array.isArray(r)) { this.set(i, j, k, r[0], r[1], r[2]); continue; }
        this.set(i, j, k, r, side, top);
      } else this.set(i, j, k, col, side, top);
    }
  }
  // vertical column from yBottom (inclusive) to yTop (exclusive)
  column(x, z, yBottom, yTop, colFn) {   // colFn(y) → [col, side, top] | null
    const i = this.ci(x), k = this.ck(z);
    for (let y = yBottom; y < yTop; y++) { const r = colFn(y); if (r) this.set(i, this.cj(y), k, r[0], r[1], r[2]); }
  }
}

// ---- geometry accumulator ---------------------------------------------------
class GeoAcc {
  constructor(cap = 1 << 16) {
    this.n = 0; this.cap = cap;
    this.pos = new Float32Array(cap * 3); this.nrm = new Float32Array(cap * 3); this.uv = new Float32Array(cap * 2);
    this.col = new Uint8Array(cap * 3); this.glo = new Uint8Array(cap * 3);
    this.ind = new Uint32Array(cap * 1.5 | 0);
  }
  grow() {
    const c = this.cap * 2; this.cap = c;
    const g = (a, n) => { const b = new a.constructor(c * n); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nrm = g(this.nrm, 3); this.uv = g(this.uv, 2); this.col = g(this.col, 3); this.glo = g(this.glo, 3);
    const ni = new Uint32Array(Math.max(this.ind.length * 2, 64)); ni.set(this.ind); this.ind = ni;
  }
  // 4 corners; c = packed colour ×4, ao ×4, glow packed, tile
  quad(p, nrm, uvs, cols, ao, glow, tile) {
    if (this.n + 4 > this.cap) this.grow();
    if ((this.n + 4) * 1.5 > this.ind.length) { const ni = new Uint32Array(this.ind.length * 2); ni.set(this.ind); this.ind = ni; }
    const v = this.n, i = v;
    for (let q = 0; q < 4; q++) {
      const o = (v + q) * 3;
      this.pos[o] = p[q][0]; this.pos[o + 1] = p[q][1]; this.pos[o + 2] = p[q][2];
      this.nrm[o] = nrm[0]; this.nrm[o + 1] = nrm[1]; this.nrm[o + 2] = nrm[2];
      this.uv[(v + q) * 2] = uvs[q][0]; this.uv[(v + q) * 2 + 1] = uvs[q][1];
      const a = ao[q], c = cols[q], co = (v + q) * 3;
      this.col[co] = Math.min(255, cR(c) * a); this.col[co + 1] = Math.min(255, cG(c) * a); this.col[co + 2] = Math.min(255, cB(c) * a);
      this.glo[co] = glow ? cR(glow) : 0; this.glo[co + 1] = glow ? cG(glow) : 0; this.glo[co + 2] = glow ? cB(glow) : 0;
    }
    // flip quad diagonal for smooth AO (0fps trick)
    if (ao[0] + ao[2] > ao[1] + ao[3]) this.ind.set([i, i + 1, i + 2, i, i + 2, i + 3], i * 1.5);
    else this.ind.set([i + 1, i + 2, i + 3, i + 1, i + 3, i], i * 1.5);
    this.n += 4;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.subarray(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nrm.subarray(0, this.n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.subarray(0, this.n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.subarray(0, this.n * 3), 3, true));
    g.setAttribute('glow', new THREE.BufferAttribute(this.glo.subarray(0, this.n * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(this.ind.subarray(0, this.n * 1.5), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// face tables: normal, 4 corners (cell offsets), tangent axes (a,b) for AO
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], ax: [1, 2] },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], ax: [1, 2] },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], ax: [0, 2] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], ax: [0, 2] },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], ax: [0, 1] },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], ax: [0, 1] },
];
// UV corner pairs for a quad (u along first edge, v along last edge)
const QUV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_CURVE = [0.42, 0.64, 0.83, 1.0];
let MESHER_STATS = { quads: 0 };

// Mesh a Vox grid. opts: { ao:boolean, aoStrength, jitter, skipTileTop:boolean, onlyTop?:fn }
function meshVox(vox, opts = {}) {
  const acc = new GeoAcc(1 << 15), accG = new GeoAcc(1 << 12);
  const { nx, ny, nz, cell } = vox;
  const aoOn = opts.ao !== false, aoS = opts.aoStrength ?? 1.0;
  const jit = opts.jitter ?? 0.035;
  const x0 = vox.x0, y0 = vox.y0, z0 = vox.z0;
  const col = vox.col, til = vox.til;
  const glowMap = vox.glow;
  const uvArr = [[0, 0], [0, 0], [0, 0], [0, 0]], pos = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], ao = [1, 1, 1, 1], cols = [0, 0, 0, 0];
  const solidFn = vox.solid.bind(vox);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const base = (i * ny + j) * nz;
    for (let k = 0; k < nz; k++) {
      const c = col[base + k];
      if (c === 0) continue;
      const t = til[base + k];
      const A = (t & GLOSSY) ? accG : acc;
      const glow = glowMap.size ? glowMap.get(base + k) : 0;
      const cx = x0 + i * cell, cy = y0 + j * cell, cz = z0 + k * cell;
      for (let f = 0; f < 6; f++) {
        const F = FACES[f];
        if (solidFn(i + F.n[0], j + F.n[1], k + F.n[2])) continue;
        if (f === 2 && (t & SKIP_TOP)) continue;
        const nId = base + F.n[0] * ny * nz + F.n[1] * nz + F.n[2];
        const intoDark = vox.inb(i + F.n[0], j + F.n[1], k + F.n[2]) && (til[nId] & DARK) !== 0;
        const tileId = f === 2 ? ((t >>> TOP_SHIFT) & TOP_MASK) : (t & TIL_MASK);
        const r = cR(c), g = cG(c), b = cB(c);
        const fj = (1 + (hash3(i, j, k, f * 7 + 3) - 0.5) * 2 * jit) * (intoDark ? 0.32 : 1);   // per-face jitter; faces looking into an opening go dark
        const glowF = intoDark ? 0 : glow;
        for (let q = 0; q < 4; q++) {
          const cc = F.c[q];
          pos[q][0] = cx + cc[0] * cell; pos[q][1] = cy + cc[1] * cell; pos[q][2] = cz + cc[2] * cell;
          const [u, v] = tileUV(tileId, QUV[q][0], QUV[q][1]);
          uvArr[q][0] = u; uvArr[q][1] = v;
          let a = 1;
          if (aoOn) {
            // AO: look at the 3 cells around this vertex in the layer above the face
            const ai = i + F.n[0], aj = j + F.n[1], ak = k + F.n[2];
            const A = F.ax[0], B = F.ax[1];
            const da = [0, 0, 0], db = [0, 0, 0];
            da[A] = cc[A] ? 1 : -1; db[B] = cc[B] ? 1 : -1;
            const s1 = solidFn(ai + da[0], aj + da[1], ak + da[2]) ? 1 : 0;
            const s2 = solidFn(ai + db[0], aj + db[1], ak + db[2]) ? 1 : 0;
            const sc = solidFn(ai + da[0] + db[0], aj + da[1] + db[1], ak + da[2] + db[2]) ? 1 : 0;
            const lvl = (s1 && s2) ? 0 : 3 - (s1 + s2 + sc);
            a = AO_CURVE[lvl];
            a = 1 - (1 - a) * aoS;
          }
          ao[q] = a;
          cols[q] = packC(Math.min(255, r * fj), Math.min(255, g * fj), Math.min(255, b * fj));
        }
        A.quad(pos, F.n, uvArr, cols, ao, glowF, tileId);
      }
    }
  }
  MESHER_STATS.quads += (acc.n + accG.n) / 4;
  return { matte: acc.n ? acc.geometry() : null, glossy: accG.n ? accG.geometry() : null };
}
// convenience for callers that want a single geometry (all faces, one material)
function meshVoxSingle(vox, opts = {}) {
  const r = meshVox(vox, opts);
  if (!r.glossy) return r.matte;
  if (!r.matte) return r.glossy;
  return mergeGeometries([r.matte, r.glossy], false);
}

// ---- instancing helper ------------------------------------------------------
class Inst {
  constructor(geometry, material, { cast = false, receive = true, cap = 4096 } = {}) {
    this.geometry = geometry; this.material = material; this.cast = cast; this.receive = receive;
    this.mats = []; this.cols = []; this.cap = cap;
  }
  add(matrix, color) { this.mats.push(matrix.clone()); this.cols.push(color); }
  addPos(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, color) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
    this.add(m, color);
  }
  build(name) {
    const n = this.mats.length;
    if (n === 0) return null;
    const im = new THREE.InstancedMesh(this.geometry, this.material, n);
    for (let i = 0; i < n; i++) { im.setMatrixAt(i, this.mats[i]); im.setColorAt(i, this.cols[i]); }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = this.cast; im.receiveShadow = this.receive; im.name = name || 'inst';
    im.frustumCulled = false;
    return im;
  }
}
const _c3 = new THREE.Color();
const colorOf = (h) => _c3.setHex(h, THREE.SRGBColorSpace).clone();

// The single shared material for all static voxels (atlas + baked AO + baked glow)
function makeVoxelMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: atTex, emissiveMap: emTex, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: opts.emissive ?? 1.5,
    vertexColors: true, roughness: opts.roughness ?? 0.86, metalness: opts.metalness ?? 0.0, envMapIntensity: opts.env ?? 1.0,
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;');
  };
  m.customProgramCacheKey = () => 'vox-mat-v1';
  return m;
}
