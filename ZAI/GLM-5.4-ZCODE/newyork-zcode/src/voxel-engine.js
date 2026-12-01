// Greedy-meshed Voxel Engine with per-vertex 4-neighbor baked AO & multi-material buckets
import * as THREE from 'three';

// Material buckets:
// 0 = matte (stone, brick, schist, soil, foliage, asphalt, wood)
// 1 = glass / reflective metal (One WTC glass, Chrysler stainless steel, modern glass curtain walls)
// 2 = emissive (HDR linear colors fed into UnrealBloomPass + ACESFilmic OutputPass)
// 3 = copper / satin metal (Statue of Liberty oxidized copper patina, bridge cables)
export const BUCKET_MATTE = 0;
export const BUCKET_GLASS = 1;
export const BUCKET_EMISSIVE = 2;
export const BUCKET_COPPER = 3;

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export class VoxelPalette {
  constructor() {
    // Entry 0 is empty
    this.entries = [null];
    this.map = new Map();
  }

  /**
   * Register or fetch a palette index.
   * @param {number} hex 0xRRGGBB
   * @param {number} bucket 0..3
   * @param {number} emissiveBoost multiplier for emissive bucket (default 1.5)
   */
  add(hex, bucket = BUCKET_MATTE, emissiveBoost = 1.5) {
    const key = `${hex}_${bucket}_${emissiveBoost.toFixed(2)}`;
    const existing = this.map.get(key);
    if (existing !== undefined) return existing;

    const r = ((hex >> 16) & 255) / 255;
    const g = ((hex >> 8) & 255) / 255;
    const b = (hex & 255) / 255;
    let lr = srgbToLinear(r);
    let lg = srgbToLinear(g);
    let lb = srgbToLinear(b);
    if (bucket === BUCKET_EMISSIVE) {
      lr *= emissiveBoost;
      lg *= emissiveBoost;
      lb *= emissiveBoost;
    }
    const idx = this.entries.length;
    this.entries.push({ r: lr, g: lg, b: lb, bucket, hex });
    this.map.set(key, idx);
    return idx;
  }

  /**
   * Add a small deterministic color family (base hex with lightness jitter)
   */
  addVariants(hex, count, spread = 0.06, bucket = BUCKET_MATTE) {
    const out = [];
    const r0 = ((hex >> 16) & 255) / 255;
    const g0 = ((hex >> 8) & 255) / 255;
    const b0 = (hex & 255) / 255;
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0 : ((i / (count - 1)) * 2 - 1) * spread;
      const r = Math.max(0, Math.min(255, Math.round((r0 + f) * 255)));
      const g = Math.max(0, Math.min(255, Math.round((g0 + f) * 255)));
      const b = Math.max(0, Math.min(255, Math.round((b0 + f) * 255)));
      out.push(this.add((r << 16) | (g << 8) | b, bucket));
    }
    return out;
  }
}

export class VoxelGrid {
  /**
   * @param {number} minX inclusive min voxel X
   * @param {number} maxX inclusive max voxel X
   * @param {number} minY inclusive min voxel Y
   * @param {number} maxY inclusive max voxel Y
   * @param {number} minZ inclusive min voxel Z
   * @param {number} maxZ inclusive max voxel Z
   * @param {VoxelPalette} palette
   * @param {number} voxelSize world size per voxel
   */
  constructor(minX, maxX, minY, maxY, minZ, maxZ, palette, voxelSize = 1.0) {
    this.minX = minX;
    this.maxX = maxX;
    this.minY = minY;
    this.maxY = maxY;
    this.minZ = minZ;
    this.maxZ = maxZ;
    this.sx = maxX - minX + 1;
    this.sy = maxY - minY + 1;
    this.sz = maxZ - minZ + 1;
    this.palette = palette;
    this.voxelSize = voxelSize;
    this.data = new Uint16Array(this.sx * this.sy * this.sz);
  }

  _idx(lx, ly, lz) {
    return lx + this.sx * (lz + this.sz * ly);
  }

  inBounds(x, y, z) {
    return x >= this.minX && x <= this.maxX &&
           y >= this.minY && y <= this.maxY &&
           z >= this.minZ && z <= this.maxZ;
  }

  set(x, y, z, val) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    if (ix < this.minX || ix > this.maxX || iy < this.minY || iy > this.maxY || iz < this.minZ || iz > this.maxZ) {
      return;
    }
    this.data[(ix - this.minX) + this.sx * ((iz - this.minZ) + this.sz * (iy - this.minY))] = val;
  }

  get(x, y, z) {
    const ix = x | 0;
    const iy = y | 0;
    const iz = z | 0;
    if (ix < this.minX || ix > this.maxX || iy < this.minY || iy > this.maxY || iz < this.minZ || iz > this.maxZ) {
      return 0;
    }
    return this.data[(ix - this.minX) + this.sx * ((iz - this.minZ) + this.sz * (iy - this.minY))];
  }

  fillBox(x0, y0, z0, x1, y1, z1, val) {
    const ax = Math.max(this.minX, Math.round(Math.min(x0, x1)));
    const bx = Math.min(this.maxX, Math.round(Math.max(x0, x1)));
    const ay = Math.max(this.minY, Math.round(Math.min(y0, y1)));
    const by = Math.min(this.maxY, Math.round(Math.max(y0, y1)));
    const az = Math.max(this.minZ, Math.round(Math.min(z0, z1)));
    const bz = Math.min(this.maxZ, Math.round(Math.max(z0, z1)));
    const sx = this.sx;
    const sz = this.sz;
    const data = this.data;
    const minX = this.minX, minY = this.minY, minZ = this.minZ;
    for (let y = ay; y <= by; y++) {
      const yOff = (y - minY) * sz;
      for (let z = az; z <= bz; z++) {
        let idx = (ax - minX) + sx * ((z - minZ) + yOff);
        for (let x = ax; x <= bx; x++) {
          data[idx++] = val;
        }
      }
    }
  }

  fillCylinderY(cx, y0, y1, cz, radius, val) {
    const rCeil = Math.ceil(radius);
    const r2 = radius * radius;
    const ay = Math.max(this.minY, Math.round(Math.min(y0, y1)));
    const by = Math.min(this.maxY, Math.round(Math.max(y0, y1)));
    for (let dz = -rCeil; dz <= rCeil; dz++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        if (dx * dx + dz * dz <= r2 + 0.15) {
          for (let y = ay; y <= by; y++) {
            this.set(cx + dx, y, cz + dz, val);
          }
        }
      }
    }
  }

  /**
   * Build greedy-meshed BufferGeometries grouped by material bucket, with baked 4-corner AO.
   * Returns a THREE.Group containing meshes per non-empty bucket.
   */
  buildGroup(materials, { aoStrength = 0.44, castShadow = true, receiveShadow = true, name = 'voxel-group' } = {}) {
    const sx = this.sx, sy = this.sy, sz = this.sz;
    const data = this.data;
    const entries = this.palette.entries;
    const vs = this.voxelSize;
    const ox = this.minX * vs;
    const oy = this.minY * vs;
    const oz = this.minZ * vs;

    // 4 material buckets
    const buckets = [0, 1, 2, 3].map(() => ({
      pos: [],
      norm: [],
      col: [],
      idx: [],
      vCount: 0,
    }));

    const dims = [sx, sy, sz];
    const aoTable = [
      1.0,
      1.0 - aoStrength * 0.42,
      1.0 - aoStrength * 0.74,
      1.0 - aoStrength,
    ];

    const solidAt = (lx, ly, lz) => {
      if (lx < 0 || lx >= sx || ly < 0 || ly >= sy || lz < 0 || lz >= sz) return 0;
      const v = data[lx + sx * (lz + sz * ly)];
      return v !== 0 ? 1 : 0;
    };

    const voxelAt = (lx, ly, lz) => {
      if (lx < 0 || lx >= sx || ly < 0 || ly >= sy || lz < 0 || lz >= sz) return 0;
      return data[lx + sx * (lz + sz * ly)];
    };

    const vertexAO = (side1, side2, corner) => {
      if (side1 && side2) return 3;
      return side1 + side2 + corner;
    };

    // Sweep along each of the 3 axes (d = 0:X, 1:Y, 2:Z) and both face directions (+1, -1)
    const maxPlane = Math.max(sx * sy, sx * sz, sy * sz);
    const maskVal = new Uint16Array(maxPlane);
    const maskAO = new Uint8Array(maxPlane);

    const p = [0, 0, 0];
    const q = [0, 0, 0];

    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3;
      const v = (d + 2) % 3;
      const du = dims[u];
      const dv = dims[v];
      const dd = dims[d];

      for (const dir of [1, -1]) {
        const nVec = [0, 0, 0];
        nVec[d] = dir;

        for (let slice = 0; slice < dd; slice++) {
          // Build mask for this slice & direction
          let n = 0;
          let any = false;
          for (let j = 0; j < dv; j++) {
            for (let i = 0; i < du; i++) {
              p[d] = slice;
              p[u] = i;
              p[v] = j;
              const cur = voxelAt(p[0], p[1], p[2]);
              if (cur === 0) {
                maskVal[n] = 0;
                maskAO[n] = 0;
                n++;
                continue;
              }
              q[0] = p[0] + nVec[0];
              q[1] = p[1] + nVec[1];
              q[2] = p[2] + nVec[2];
              const neighbor = voxelAt(q[0], q[1], q[2]);
              if (neighbor !== 0) {
                maskVal[n] = 0;
                maskAO[n] = 0;
                n++;
                continue;
              }

              // Exposed face! Compute 4-corner AO in the neighbor plane q
              any = true;
              maskVal[n] = cur;
              const entry = entries[cur];
              if (entry.bucket === BUCKET_EMISSIVE) {
                maskAO[n] = 0; // Emissive faces stay un-darkened
              } else {
                const sU0 = _solidRel(q, u, -1, v, 0, solidAt);
                const sU1 = _solidRel(q, u, 1, v, 0, solidAt);
                const sV0 = _solidRel(q, u, 0, v, -1, solidAt);
                const sV1 = _solidRel(q, u, 0, v, 1, solidAt);
                const c00 = _solidRel(q, u, -1, v, -1, solidAt);
                const c10 = _solidRel(q, u, 1, v, -1, solidAt);
                const c11 = _solidRel(q, u, 1, v, 1, solidAt);
                const c01 = _solidRel(q, u, -1, v, 1, solidAt);

                const ao00 = vertexAO(sU0, sV0, c00);
                const ao10 = vertexAO(sU1, sV0, c10);
                const ao11 = vertexAO(sU1, sV1, c11);
                const ao01 = vertexAO(sU0, sV1, c01);
                maskAO[n] = ao00 | (ao10 << 2) | (ao11 << 4) | (ao01 << 6);
              }
              n++;
            }
          }

          if (!any) continue;

          // Greedy merge rectangles matching (maskVal, maskAO)
          const planePos = slice + (dir === 1 ? 1 : 0);
          for (let j = 0; j < dv; j++) {
            let i = 0;
            while (i < du) {
              const idx0 = j * du + i;
              const val = maskVal[idx0];
              if (val === 0) {
                i++;
                continue;
              }
              const aoPacked = maskAO[idx0];

              // Expand width along u
              let w = 1;
              while (i + w < du && maskVal[idx0 + w] === val && maskAO[idx0 + w] === aoPacked) {
                w++;
              }

              // Expand height along v
              let h = 1;
              outer: while (j + h < dv) {
                const rowOff = (j + h) * du + i;
                for (let k = 0; k < w; k++) {
                  if (maskVal[rowOff + k] !== val || maskAO[rowOff + k] !== aoPacked) {
                    break outer;
                  }
                }
                h++;
              }

              // Clear merged cells
              for (let l = 0; l < h; l++) {
                const rowOff = (j + l) * du + i;
                for (let k = 0; k < w; k++) {
                  maskVal[rowOff + k] = 0;
                }
              }

              // Emit quad
              const entry = entries[val];
              const b = buckets[entry.bucket];
              const ao00 = aoTable[aoPacked & 3];
              const ao10 = aoTable[(aoPacked >> 2) & 3];
              const ao11 = aoTable[(aoPacked >> 4) & 3];
              const ao01 = aoTable[(aoPacked >> 6) & 3];

              // Subtle directional face shade for crisp voxel readability
              const faceShade =
                entry.bucket === BUCKET_EMISSIVE ? 1.0 :
                d === 1 ? (dir === 1 ? 1.03 : 0.78) :
                d === 0 ? (dir === 1 ? 0.94 : 0.89) :
                          (dir === 1 ? 0.97 : 0.86);

              // Corners in (u, v): (i, j), (i+w, j), (i+w, j+h), (i, j+h)
              const c0 = [0, 0, 0]; c0[d] = planePos; c0[u] = i;     c0[v] = j;
              const c1 = [0, 0, 0]; c1[d] = planePos; c1[u] = i + w; c1[v] = j;
              const c2 = [0, 0, 0]; c2[d] = planePos; c2[u] = i + w; c2[v] = j + h;
              const c3 = [0, 0, 0]; c3[d] = planePos; c3[u] = i;     c3[v] = j + h;

              const base = b.vCount;
              const corners = [c0, c1, c2, c3];
              const aos = [ao00, ao10, ao11, ao01];
              for (let k = 0; k < 4; k++) {
                const ck = corners[k];
                b.pos.push(ox + ck[0] * vs, oy + ck[1] * vs, oz + ck[2] * vs);
                b.norm.push(nVec[0], nVec[1], nVec[2]);
                const shade = aos[k] * faceShade;
                b.col.push(entry.r * shade, entry.g * shade, entry.b * shade);
              }
              b.vCount += 4;

              // Winding order: (u × v) = +d because u=(d+1)%3, v=(d+2)%3 is right-handed!
              // Flip diagonal based on AO to prevent anisotropy artifacts
              const flipDiag = (ao00 + ao11) < (ao10 + ao01);
              if (dir === 1) {
                if (!flipDiag) {
                  b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
                } else {
                  b.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
                }
              } else {
                if (!flipDiag) {
                  b.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
                } else {
                  b.idx.push(base + 1, base + 3, base + 2, base + 1, base, base + 3);
                }
              }

              i += w;
            }
          }
        }
      }
    }

    const group = new THREE.Group();
    group.name = name;
    for (let bi = 0; bi < 4; bi++) {
      const b = buckets[bi];
      if (b.vCount === 0) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.setIndex(b.idx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, materials[bi]);
      mesh.castShadow = castShadow && bi !== BUCKET_EMISSIVE;
      mesh.receiveShadow = receiveShadow && bi !== BUCKET_EMISSIVE;
      group.add(mesh);
    }
    return group;
  }
}

function _solidRel(q, u, du, v, dv, solidAt) {
  let x = q[0], y = q[1], z = q[2];
  if (u === 0) x += du; else if (u === 1) y += du; else z += du;
  if (v === 0) x += dv; else if (v === 1) y += dv; else z += dv;
  return solidAt(x, y, z);
}

export function createVoxelMaterials() {
  const matte = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.04,
  });
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.17,
    metalness: 0.72,
  });
  const emissive = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false, // Tone-mapped cleanly at OutputPass after UnrealBloomPass
  });
  const copper = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.44,
    metalness: 0.36,
  });
  return [matte, glass, emissive, copper];
}
