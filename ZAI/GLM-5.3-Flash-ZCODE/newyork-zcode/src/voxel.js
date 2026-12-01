// ============================================================
// Palette & VoxelGrid with Face-Culled Mesher + Baked Vertex AO
// ============================================================
import * as THREE from 'three';
import { hash3, clamp } from './rng.js';

export const MAT_MATTE = 0;
export const MAT_GLASS = 1;
export const MAT_EMISSIVE = 2;

export const PALETTE = [];
export const C = {};

function defineColor(name, hex, bucket = MAT_MATTE, jitter = 0.035, emissiveBoost = 1.0) {
  const id = PALETTE.length + 1;
  const col = new THREE.Color(hex);
  PALETTE.push({
    id,
    name,
    r: col.r,
    g: col.g,
    b: col.b,
    bucket,
    jitter,
    emissiveBoost,
  });
  C[name] = id;
  return id;
}

// --- Geological strata & island underside (contrasted for clear strata reading) ---
defineColor('SCHIST_DARK',    0x252c3b, MAT_MATTE, 0.045);
defineColor('SCHIST_MID',     0x3a4559, MAT_MATTE, 0.05);
defineColor('SCHIST_LIGHT',   0x556278, MAT_MATTE, 0.045);
defineColor('SOIL_DARK',      0x4e3523, MAT_MATTE, 0.05);
defineColor('SOIL_BROWN',     0x705036, MAT_MATTE, 0.055);
defineColor('SOIL_WARM',      0x886446, MAT_MATTE, 0.045);
defineColor('STONE_PALE',     0x9ca2aa, MAT_MATTE, 0.04);
defineColor('STONE_FRAC',     0xbcc1c8, MAT_MATTE, 0.04);
defineColor('ROOT_WOOD',      0x634329, MAT_MATTE, 0.04);
defineColor('ROOT_LIGHT',     0x805a3b, MAT_MATTE, 0.04);

// --- Streets, piers, waterfront ---
defineColor('ASPHALT',        0x222733, MAT_MATTE, 0.022);
defineColor('ASPHALT_MARK',   0x5d6578, MAT_MATTE, 0.015);
defineColor('SIDEWALK',       0x6d7586, MAT_MATTE, 0.025);
defineColor('COBBLE_DARK',    0x4b4e5c, MAT_MATTE, 0.055);
defineColor('COBBLE_LIGHT',   0x6d7180, MAT_MATTE, 0.055);
defineColor('PIER_WOOD',      0x543f30, MAT_MATTE, 0.045);
defineColor('PIER_PILING',    0x271e18, MAT_MATTE, 0.03);
defineColor('SEAWALL',        0x5e6776, MAT_MATTE, 0.04);
defineColor('PARK_PATH',      0x999080, MAT_MATTE, 0.035);
defineColor('PLAZA_TILE',     0x7d8496, MAT_MATTE, 0.025);

// --- Parks & fall foliage ---
defineColor('GRASS_DARK',     0x2b4b34, MAT_MATTE, 0.045);
defineColor('GRASS_MID',      0x3d6640, MAT_MATTE, 0.045);
defineColor('GRASS_OLIVE',    0x5a703a, MAT_MATTE, 0.045);
defineColor('LEAF_GOLD',      0xdba138, MAT_MATTE, 0.06);
defineColor('LEAF_AMBER',     0xd16e28, MAT_MATTE, 0.06);
defineColor('LEAF_CRIMSON',   0xb2362a, MAT_MATTE, 0.06);
defineColor('LEAF_OCHRE',     0xbd8830, MAT_MATTE, 0.055);
defineColor('LEAF_PINE',      0x27503a, MAT_MATTE, 0.045);
defineColor('TRUNK',          0x4c3424, MAT_MATTE, 0.04);

// --- Masonry, limestone, brick, rooftops ---
defineColor('LIMESTONE',      0xbeb8ac, MAT_MATTE, 0.03);
defineColor('LIMESTONE_DARK', 0x8f8a80, MAT_MATTE, 0.03);
defineColor('LIMESTONE_PALE', 0xdcd7cd, MAT_MATTE, 0.025);
defineColor('GRANITE_BRIDGE', 0x999387, MAT_MATTE, 0.04);
defineColor('GRANITE_DARK',   0x68645c, MAT_MATTE, 0.04);
defineColor('GRANITE_LIGHT',  0xbab4a8, MAT_MATTE, 0.035);
defineColor('BRICK_RED',      0x853b2e, MAT_MATTE, 0.055);
defineColor('BRICK_BROWN',    0x6c4335, MAT_MATTE, 0.05);
defineColor('BRICK_TAN',      0x947058, MAT_MATTE, 0.045);
defineColor('CONCRETE_MID',   0x6e7685, MAT_MATTE, 0.035);
defineColor('CONCRETE_DARK',  0x444c5b, MAT_MATTE, 0.035);
defineColor('CONCRETE_WARM',  0x8e867b, MAT_MATTE, 0.035);
defineColor('ROOF_TAR',       0x2c3340, MAT_MATTE, 0.03);
defineColor('WATER_TOWER',    0x724c32, MAT_MATTE, 0.04);
defineColor('IRON_DARK',      0x1e242e, MAT_MATTE, 0.02);
defineColor('RED_STEPS',      0xd9262e, MAT_EMISSIVE, 0.02, 0.92);

// --- Glass & Metal (bucket 1) ---
defineColor('GLASS_DARK',     0x20324a, MAT_GLASS, 0.03);
defineColor('GLASS_BLUE',     0x355780, MAT_GLASS, 0.03);
defineColor('GLASS_ICE',      0x6b92bd, MAT_GLASS, 0.025);
defineColor('GLASS_STEEL',    0x4f6d8f, MAT_GLASS, 0.025);
defineColor('CHRYSLER_METAL', 0xc8d2df, MAT_GLASS, 0.02);
defineColor('CHRYSLER_BRIGHT',0xe4ecf7, MAT_GLASS, 0.015);
defineColor('COPPER_MAIN',    0x5db09b, MAT_GLASS, 0.025);
defineColor('COPPER_LIGHT',   0x82cfbc, MAT_GLASS, 0.02);
defineColor('COPPER_DARK',    0x3e7d6f, MAT_GLASS, 0.025);
defineColor('GOLD_TORCH',     0xe4aa46, MAT_GLASS, 0.02);

// --- Emissives (bucket 2) — tuned for restrained bloom & crisp color saturation ---
defineColor('WIN_WARM',       0xffbe68, MAT_EMISSIVE, 0.04, 1.18);
defineColor('WIN_AMBER',      0xff9c42, MAT_EMISSIVE, 0.04, 1.12);
defineColor('WIN_CREAM',      0xffdfa6, MAT_EMISSIVE, 0.03, 1.24);
defineColor('WIN_COOL',       0x99c6ff, MAT_EMISSIVE, 0.03, 1.02);
defineColor('CROWN_ESB',      0xffe0a8, MAT_EMISSIVE, 0.01, 1.52);
defineColor('CROWN_ESB_GOLD', 0xffaa50, MAT_EMISSIVE, 0.01, 1.48);
defineColor('CROWN_CHRYSLER', 0xeaf4ff, MAT_EMISSIVE, 0.01, 1.45);
defineColor('TORCH_FLAME',    0xffcc5c, MAT_EMISSIVE, 0.01, 2.25);
defineColor('BEACON_RED',     0xff362c, MAT_EMISSIVE, 0.01, 1.85);
defineColor('BEACON_WHITE',   0xe8f3ff, MAT_EMISSIVE, 0.01, 1.65);
defineColor('BRIDGE_LAMP',    0xffad50, MAT_EMISSIVE, 0.01, 1.55);
defineColor('BILL_CYAN',      0x22c8f5, MAT_EMISSIVE, 0.02, 1.12);
defineColor('BILL_MAGENTA',   0xf23698, MAT_EMISSIVE, 0.02, 1.12);
defineColor('BILL_GOLD',      0xf5be30, MAT_EMISSIVE, 0.02, 1.12);
defineColor('BILL_RED',       0xeb3434, MAT_EMISSIVE, 0.02, 1.10);
defineColor('BILL_WHITE',     0xdce8ff, MAT_EMISSIVE, 0.01, 1.08);
defineColor('PARK_LAMP',      0xffbc62, MAT_EMISSIVE, 0.01, 1.35);

export class VoxelGrid {
  constructor(minX, maxX, minY, maxY, minZ, maxZ) {
    this.minX = minX;
    this.maxX = maxX;
    this.minY = minY;
    this.maxY = maxY;
    this.minZ = minZ;
    this.maxZ = maxZ;
    this.sx = maxX - minX + 1;
    this.sy = maxY - minY + 1;
    this.sz = maxZ - minZ + 1;
    this.strideY = this.sx;
    this.strideZ = this.sx * this.sy;
    this.data = new Uint8Array(this.sx * this.sy * this.sz);
  }

  inBounds(x, y, z) {
    return (
      x >= this.minX && x <= this.maxX &&
      y >= this.minY && y <= this.maxY &&
      z >= this.minZ && z <= this.maxZ
    );
  }

  set(x, y, z, id) {
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    if (!this.inBounds(x, y, z)) return;
    const idx = (x - this.minX) + (y - this.minY) * this.strideY + (z - this.minZ) * this.strideZ;
    this.data[idx] = id;
  }

  setIfEmpty(x, y, z, id) {
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    if (!this.inBounds(x, y, z)) return;
    const idx = (x - this.minX) + (y - this.minY) * this.strideY + (z - this.minZ) * this.strideZ;
    if (this.data[idx] === 0) this.data[idx] = id;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return 0;
    const idx = (x - this.minX) + (y - this.minY) * this.strideY + (z - this.minZ) * this.strideZ;
    return this.data[idx];
  }

  fillBox(x0, y0, z0, x1, y1, z1, id) {
    const ax = Math.max(this.minX, Math.round(Math.min(x0, x1)));
    const bx = Math.min(this.maxX, Math.round(Math.max(x0, x1)));
    const ay = Math.max(this.minY, Math.round(Math.min(y0, y1)));
    const by = Math.min(this.maxY, Math.round(Math.max(y0, y1)));
    const az = Math.max(this.minZ, Math.round(Math.min(z0, z1)));
    const bz = Math.min(this.maxZ, Math.round(Math.max(z0, z1)));
    for (let z = az; z <= bz; z++) {
      const oz = (z - this.minZ) * this.strideZ;
      for (let y = ay; y <= by; y++) {
        const ozy = oz + (y - this.minY) * this.strideY;
        for (let x = ax; x <= bx; x++) {
          this.data[ozy + (x - this.minX)] = id;
        }
      }
    }
  }

  buildMeshes() {
    const buckets = [
      { pos: [], norm: [], col: [], idx: [] },
      { pos: [], norm: [], col: [], idx: [] },
      { pos: [], norm: [], col: [], idx: [] },
    ];

    const FACES = [
      {
        n: [1, 0, 0], shade: 0.90,
        verts: [
          { p: [1, 0, 1], s1: [1, -1, 0], s2: [1, 0, 1], c: [1, -1, 1] },
          { p: [1, 0, 0], s1: [1, -1, 0], s2: [1, 0, -1], c: [1, -1, -1] },
          { p: [1, 1, 0], s1: [1, 1, 0],  s2: [1, 0, -1], c: [1, 1, -1] },
          { p: [1, 1, 1], s1: [1, 1, 0],  s2: [1, 0, 1],  c: [1, 1, 1] },
        ],
      },
      {
        n: [-1, 0, 0], shade: 0.97,
        verts: [
          { p: [0, 0, 0], s1: [-1, -1, 0], s2: [-1, 0, -1], c: [-1, -1, -1] },
          { p: [0, 0, 1], s1: [-1, -1, 0], s2: [-1, 0, 1],  c: [-1, -1, 1] },
          { p: [0, 1, 1], s1: [-1, 1, 0],  s2: [-1, 0, 1],  c: [-1, 1, 1] },
          { p: [0, 1, 0], s1: [-1, 1, 0],  s2: [-1, 0, -1], c: [-1, 1, -1] },
        ],
      },
      {
        n: [0, 1, 0], shade: 1.0,
        verts: [
          { p: [0, 1, 1], s1: [-1, 1, 0], s2: [0, 1, 1],  c: [-1, 1, 1] },
          { p: [1, 1, 1], s1: [1, 1, 0],  s2: [0, 1, 1],  c: [1, 1, 1] },
          { p: [1, 1, 0], s1: [1, 1, 0],  s2: [0, 1, -1], c: [1, 1, -1] },
          { p: [0, 1, 0], s1: [-1, 1, 0], s2: [0, 1, -1], c: [-1, 1, -1] },
        ],
      },
      {
        n: [0, -1, 0], shade: 0.74,
        verts: [
          { p: [0, 0, 0], s1: [-1, -1, 0], s2: [0, -1, -1], c: [-1, -1, -1] },
          { p: [1, 0, 0], s1: [1, -1, 0],  s2: [0, -1, -1], c: [1, -1, -1] },
          { p: [1, 0, 1], s1: [1, -1, 0],  s2: [0, -1, 1],  c: [1, -1, 1] },
          { p: [0, 0, 1], s1: [-1, -1, 0], s2: [0, -1, 1],  c: [-1, -1, 1] },
        ],
      },
      {
        n: [0, 0, 1], shade: 0.94,
        verts: [
          { p: [0, 0, 1], s1: [-1, 0, 1], s2: [0, -1, 1], c: [-1, -1, 1] },
          { p: [1, 0, 1], s1: [1, 0, 1],  s2: [0, -1, 1], c: [1, -1, 1] },
          { p: [1, 1, 1], s1: [1, 0, 1],  s2: [0, 1, 1],  c: [1, 1, 1] },
          { p: [0, 1, 1], s1: [-1, 0, 1], s2: [0, 1, 1],  c: [-1, 1, 1] },
        ],
      },
      {
        n: [0, 0, -1], shade: 0.86,
        verts: [
          { p: [1, 0, 0], s1: [1, 0, -1],  s2: [0, -1, -1], c: [1, -1, -1] },
          { p: [0, 0, 0], s1: [-1, 0, -1], s2: [0, -1, -1], c: [-1, -1, -1] },
          { p: [0, 1, 0], s1: [-1, 0, -1], s2: [0, 1, -1],  c: [-1, 1, -1] },
          { p: [1, 1, 0], s1: [1, 0, -1],  s2: [0, 1, -1],  c: [1, 1, -1] },
        ],
      },
    ];

    const AO_CURVE = [0.52, 0.71, 0.86, 1.0];
    const data = this.data;
    const sx = this.sx, sy = this.sy, sz = this.sz;
    const strideY = this.strideY, strideZ = this.strideZ;
    const minX = this.minX, minY = this.minY, minZ = this.minZ;

    const isSolidLocal = (lx, ly, lz) => {
      if (lx < 0 || lx >= sx || ly < 0 || ly >= sy || lz < 0 || lz >= sz) return 0;
      return data[lx + ly * strideY + lz * strideZ] !== 0 ? 1 : 0;
    };

    let solidCount = 0;
    let faceCount = 0;

    for (let lz = 0; lz < sz; lz++) {
      const oz = lz * strideZ;
      const wz = lz + minZ;
      for (let ly = 0; ly < sy; ly++) {
        const ozy = oz + ly * strideY;
        const wy = ly + minY;
        for (let lx = 0; lx < sx; lx++) {
          const id = data[ozy + lx];
          if (id === 0) continue;
          solidCount++;
          const wx = lx + minX;
          const pal = PALETTE[id - 1];
          const bkt = buckets[pal.bucket];
          const isEmissive = pal.bucket === MAT_EMISSIVE;

          const j = (hash3(wx, wy, wz) - 0.5) * 2 * pal.jitter;
          const baseR = clamp(pal.r + j, 0, 1);
          const baseG = clamp(pal.g + j, 0, 1);
          const baseB = clamp(pal.b + j, 0, 1);

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = lx + face.n[0];
            const ny = ly + face.n[1];
            const nz = lz + face.n[2];
            if (isSolidLocal(nx, ny, nz)) continue;

            faceCount++;
            const baseVert = bkt.pos.length / 3;
            const aos = [1, 1, 1, 1];

            for (let v = 0; v < 4; v++) {
              const vd = face.verts[v];
              bkt.pos.push(wx + vd.p[0], wy + vd.p[1], wz + vd.p[2]);
              bkt.norm.push(face.n[0], face.n[1], face.n[2]);

              let aoFactor = 1.0;
              if (!isEmissive) {
                const s1 = isSolidLocal(lx + vd.s1[0], ly + vd.s1[1], lz + vd.s1[2]);
                const s2 = isSolidLocal(lx + vd.s2[0], ly + vd.s2[1], lz + vd.s2[2]);
                const c = (s1 && s2) ? 1 : isSolidLocal(lx + vd.c[0], ly + vd.c[1], lz + vd.c[2]);
                const occ = 3 - (s1 + s2 + c);
                aoFactor = AO_CURVE[occ] * face.shade;
              } else {
                aoFactor = pal.emissiveBoost;
              }
              aos[v] = aoFactor;
              bkt.col.push(baseR * aoFactor, baseG * aoFactor, baseB * aoFactor);
            }

            if (aos[0] + aos[2] > aos[1] + aos[3]) {
              bkt.idx.push(baseVert, baseVert + 1, baseVert + 2, baseVert, baseVert + 2, baseVert + 3);
            } else {
              bkt.idx.push(baseVert + 1, baseVert + 2, baseVert + 3, baseVert + 1, baseVert + 3, baseVert);
            }
          }
        }
      }
    }

    const toGeo = (b) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.idx);
      g.computeBoundingSphere();
      return g;
    };

    const matteMesh = new THREE.Mesh(
      toGeo(buckets[MAT_MATTE]),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.04,
      })
    );
    matteMesh.castShadow = true;
    matteMesh.receiveShadow = true;

    const glassMesh = new THREE.Mesh(
      toGeo(buckets[MAT_GLASS]),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.24,
        metalness: 0.52,
      })
    );
    glassMesh.castShadow = true;
    glassMesh.receiveShadow = true;

    const emissiveMesh = new THREE.Mesh(
      toGeo(buckets[MAT_EMISSIVE]),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
      })
    );

    return {
      matteMesh,
      glassMesh,
      emissiveMesh,
      stats: { solidCount, faceCount },
    };
  }
}
