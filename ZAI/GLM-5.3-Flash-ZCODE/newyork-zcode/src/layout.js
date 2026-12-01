// ============================================================
// Island layout: Manhattan peninsula, Hudson & East Rivers,
// Harbor wedge, Liberty Island, compact Brooklyn waterfront,
// layered geological strata, stepped ledges, roots & pilings.
// ============================================================
import { fbm2, hash2, clamp, lerp } from './rng.js';
import { C } from './voxel.js';

export const WATER_Y = 0;
export const STREET_Y = 4;

function edgeLerp(z, zs, vs) {
  if (z <= zs[0]) return vs[0];
  if (z >= zs[zs.length - 1]) return vs[zs.length - 1];
  for (let i = 1; i < zs.length; i++) {
    if (z <= zs[i]) {
      const t = (z - zs[i - 1]) / (zs[i] - zs[i - 1]);
      return lerp(vs[i - 1], vs[i], t);
    }
  }
  return vs[vs.length - 1];
}

// ---- Manhattan tapered peninsula: Z from -92 (North) to +42 (Battery tip) ----
const MAN_Z = [-92, -80, -64, -46, -28, -10,   8,  22,  32,  38,  42];
const MAN_W = [-23, -27, -28, -28, -26, -24, -22, -20, -16, -10,  -4];
const MAN_E = [ 19,  21,  22,  21,  19,  16,  14,  11,   7,   3,  -1];

export function manWest(z) {
  return edgeLerp(z, MAN_Z, MAN_W) + (fbm2(z * 0.06, 2.3, 3) - 0.5) * 2.2;
}
export function manEast(z) {
  return edgeLerp(z, MAN_Z, MAN_E) + (fbm2(z * 0.06, 7.7, 3) - 0.5) * 2.2;
}

// ---- Brooklyn / DUMBO waterfront: east bank of wide East River ----
const BK_Z = [-16,  -4,  10,  22,  34,  42,  46];
const BK_W = [ 54,  50,  49,  49,  51,  55,  62];
const BK_E = [ 70,  76,  78,  78,  76,  72,  66];

export function bkWest(z) {
  return edgeLerp(z, BK_Z, BK_W) + (fbm2(z * 0.07, 11.1, 3) - 0.5) * 2.0;
}
export function bkEast(z) {
  return edgeLerp(z, BK_Z, BK_E) + (fbm2(z * 0.06, 15.3, 3) - 0.5) * 2.4;
}

// ---- Floating island outer rim ----
const RIM_Z = [-98, -80, -50, -10,  25,  55,  76,  86,  90];
const RIM_W = [-46, -56, -62, -64, -66, -64, -56, -42, -26];
const RIM_E = [ 44,  58,  68,  78,  80,  74,  60,  44,  26];

export function islandWest(z) {
  return edgeLerp(z, RIM_Z, RIM_W) + (fbm2(z * 0.055, 4.1, 3) - 0.5) * 4.5;
}
export function islandEast(z) {
  return edgeLerp(z, RIM_Z, RIM_E) + (fbm2(z * 0.055, 9.4, 3) - 0.5) * 4.5;
}
export function islandNorth(x) {
  return -96 + (fbm2(x * 0.055, 19.2, 3) - 0.5) * 4.5 + Math.max(0, (Math.abs(x) - 24) * 0.18);
}
export function islandSouth(x) {
  const curve = (x * x) / 360;
  return 88 - curve + (fbm2(x * 0.055, 27.6, 3) - 0.5) * 3.8;
}

// ---- Landmark anchor coordinates ----
export const LIBERTY_POS  = { x: -43, z: 59 }; // Clear left foreground: torch stays free of skyline through full orbit!
export const OWTC_POS     = { x: -12, z: 18 };
export const BRIDGE_Z     = 18;
export const BRIDGE_X0    = 11;
export const BRIDGE_X1    = 50;
export const BRIDGE_T1    = 22;
export const BRIDGE_T2    = 39;
export const ESB_POS      = { x: -2,  z: -35 };
export const CHRYSLER_POS = { x: 14,  z: -42 };
export const TIMES_SQ_POS = { x: -17, z: -37 };
export const CPARK_BOUNDS = { x0: -16, x1: 11, z0: -88, z1: -56 };
export const BOW_BRIDGE   = { x: -3,  z: -71 };

export function inCentralPark(x, z) {
  return x >= CPARK_BOUNDS.x0 && x <= CPARK_BOUNDS.x1 && z >= CPARK_BOUNDS.z0 && z <= CPARK_BOUNDS.z1;
}

export function inBatteryPark(x, z) {
  return z >= 32 && z <= 42 && x >= manWest(z) + 1 && x <= manEast(z) - 1;
}

export function inLibertyIsland(x, z) {
  const dx = (x - LIBERTY_POS.x) / 10.5;
  const dz = (z - LIBERTY_POS.z) / 9.5;
  return dx * dx + dz * dz <= 1.0;
}

export function regionAt(x, z) {
  if (z < islandNorth(x) || z > islandSouth(x)) return 0;
  if (x < islandWest(z) || x > islandEast(z)) return 0;

  if (z >= -92 && z <= 42) {
    if (x >= manWest(z) && x <= manEast(z)) return 1;
  }
  if (inLibertyIsland(x, z)) return 4;
  if (z >= -16 && z <= 46) {
    if (x >= bkWest(z) && x <= bkEast(z)) return 2;
  }
  return 10;
}

export const isWater = (r) => r === 10;
export const isLand = (r) => r === 1 || r === 2 || r === 4;

export const PIERS = [
  { x0: -33, z0:  16, x1: -21, z1:  19 },
  { x0: -35, z0:   2, x1: -23, z1:   5 },
  { x0: -36, z0: -14, x1: -24, z1: -11 },
  { x0: -38, z0: -30, x1: -26, z1: -27 },
  { x0:   7, z0:  28, x1:  16, z1:  31 },
  { x0: -10, z0:  41, x1:  -5, z1:  47 },
  { x0:  42, z0:  27, x1:  51, z1:  30 },
  { x0:  44, z0:  36, x1:  53, z1:  39 },
  { x0:  43, z0:   4, x1:  51, z1:   7 },
];

// ============================================================
// Front waterfall ribbon bands (broad ribbons separated by exposed
// layered rock cliffs so strata & jagged underside read vividly!)
// ============================================================
export function isFrontWaterfallX(x) {
  return (
    (x >= -50 && x <= -34) ||
    (x >= -22 && x <=  -3) ||
    (x >=   9 && x <=  28) ||
    (x >=  38 && x <=  51)
  );
}

export function buildIsland(grid) {
  const sx = grid.sx;
  const sz = grid.sz;
  const regMap = new Uint8Array(sx * sz);

  for (let lz = 0; lz < sz; lz++) {
    const z = lz + grid.minZ;
    for (let lx = 0; lx < sx; lx++) {
      const x = lx + grid.minX;
      regMap[lx + lz * sx] = regionAt(x, z);
    }
  }

  const getReg = (x, z) => {
    const lx = x - grid.minX;
    const lz = z - grid.minZ;
    if (lx < 0 || lx >= sx || lz < 0 || lz >= sz) return 0;
    return regMap[lx + lz * sx];
  };

  // Chamfer distance from outer void rim
  const distMap = new Uint8Array(sx * sz);
  for (let i = 0; i < sx * sz; i++) distMap[i] = regMap[i] === 0 ? 0 : 255;
  for (let lz = 0; lz < sz; lz++) {
    for (let lx = 0; lx < sx; lx++) {
      const idx = lx + lz * sx;
      let d = distMap[idx];
      if (d === 0) continue;
      if (lx > 0) d = Math.min(d, distMap[idx - 1] + 1);
      if (lz > 0) d = Math.min(d, distMap[idx - sx] + 1);
      distMap[idx] = d;
    }
  }
  for (let lz = sz - 1; lz >= 0; lz--) {
    for (let lx = sx - 1; lx >= 0; lx--) {
      const idx = lx + lz * sx;
      let d = distMap[idx];
      if (d === 0) continue;
      if (lx < sx - 1) d = Math.min(d, distMap[idx + 1] + 1);
      if (lz < sz - 1) d = Math.min(d, distMap[idx + sx] + 1);
      distMap[idx] = d;
    }
  }

  // Pass 1: Build sculpted floating island with distinct strata, stepped ledges & jagged underside
  for (let lz = 0; lz < sz; lz++) {
    const z = lz + grid.minZ;
    for (let lx = 0; lx < sx; lx++) {
      const x = lx + grid.minX;
      const r = regMap[lx + lz * sx];
      if (r === 0) continue;

      const dRim = distMap[lx + lz * sx];
      const nBig = fbm2(x * 0.035 + 5.1, z * 0.035 + 11.7, 4);
      const nJag = fbm2(x * 0.12 + 2.4, z * 0.12 + 8.3, 3);
      const nLedge = fbm2(x * 0.07 - 7.1, z * 0.07 + 3.9, 2);

      // Dramatic deep sculpted keel & stepped perimeter ledges
      const rimFactor = clamp(dRim / 24, 0, 1);
      const keelCurve = Math.pow(rimFactor, 0.65);
      const landBonus = isLand(r) ? 8.5 : 0.0;
      const baseDepth = 5.5 + keelCurve * (27 + landBonus) + (nBig - 0.44) * 16 * keelCurve + (nJag - 0.5) * 10 * rimFactor;

      let bottom = -Math.round(clamp(baseDepth, 4, 42));
      if (dRim >= 2 && dRim <= 11 && nLedge > 0.54) {
        bottom = Math.round(bottom / 4) * 4; // Crisp geological stepped ledges
      }

      // Organic stepped rock rim outcrops on non-waterfall edges; flush riverbed on waterfall lips
      const isSouthRim = isWater(r) && dRim <= 2 && z > 45 && getReg(x, z + 1) === 0;
      const isRockLip = isSouthRim && !isFrontWaterfallX(x);
      const isFallLip = isWater(r) && dRim <= 2 && !isRockLip;
      const lipExtra = isRockLip && hash2(x * 3, z * 7) < 0.45 ? 1 : 0;
      const topY = isWater(r)
        ? (isRockLip ? WATER_Y + lipExtra : (isFallLip ? WATER_Y - 1 : WATER_Y - 2))
        : STREET_Y;

      for (let y = bottom; y <= topY; y++) {
        let id;
        const strataWave = Math.round((fbm2(x * 0.055, z * 0.055, 2) - 0.5) * 4);
        const sy = y + strataWave;

        if (isWater(r) && !isRockLip) {
          // Layered cliff visible beneath harbor water: brown soil -> pale fractured stone -> grey schist
          if (y === topY) {
            id = C.SCHIST_DARK;
          } else if (sy >= -5) {
            id = hash2(x * 5 + y, z * 3) < 0.55 ? C.SOIL_BROWN : C.SOIL_DARK;
          } else if (sy >= -10) {
            id = hash2(x * 7 + y, z * 11) < 0.48 ? C.STONE_FRAC : C.STONE_PALE;
          } else if (sy >= -22) {
            id = hash2(x * 3 + y, z * 9) < 0.45 ? C.SCHIST_LIGHT : C.SCHIST_MID;
          } else {
            id = hash2(x * 9 + y, z * 5) < 0.2 ? C.STONE_PALE : C.SCHIST_DARK;
          }
        } else {
          const depthFromStreet = STREET_Y - y;
          if (depthFromStreet === 0 && !isRockLip) {
            id = r === 4 ? C.GRASS_MID : C.SIDEWALK;
          } else if (sy >= -3) {
            id = hash2(x * 3, z * 7 + y) < 0.45 ? C.SOIL_WARM : C.SOIL_BROWN;
          } else if (sy >= -7) {
            id = hash2(x * 5 + y, z * 3) < 0.45 ? C.SOIL_DARK : C.SOIL_BROWN;
          } else if (sy >= -12) {
            id = hash2(x * 7 + y, z * 13) < 0.46 ? C.STONE_FRAC : C.STONE_PALE;
          } else if (sy >= -24) {
            id = hash2(x * 11, z * 5 + y) < 0.2 ? C.STONE_PALE
              : (hash2(x * 3 + y, z * 9) < 0.5 ? C.SCHIST_LIGHT : C.SCHIST_MID);
          } else {
            id = hash2(x * 9 + y, z * 7) < 0.16 ? C.STONE_PALE
              : (hash2(x * 5, z * 13 + y) < 0.4 ? C.SCHIST_MID : C.SCHIST_DARK);
          }
        }
        grid.set(x, y, z, id);
      }
    }
  }

  // Pass 2: Seawalls and dark pier pilings beneath shoreline streets
  for (let lz = 0; lz < sz; lz++) {
    const z = lz + grid.minZ;
    for (let lx = 0; lx < sx; lx++) {
      const x = lx + grid.minX;
      const r = regMap[lx + lz * sx];
      if (!isLand(r)) continue;
      const touchesWater =
        isWater(getReg(x + 1, z)) || isWater(getReg(x - 1, z)) ||
        isWater(getReg(x, z + 1)) || isWater(getReg(x, z - 1)) ||
        getReg(x + 1, z) === 0 || getReg(x - 1, z) === 0 ||
        getReg(x, z + 1) === 0 || getReg(x, z - 1) === 0;
      if (touchesWater) {
        for (let y = WATER_Y - 1; y <= STREET_Y; y++) {
          const isPiling = (x + z) % 3 === 0 && y < STREET_Y;
          grid.set(x, y, z, y === STREET_Y ? C.SEAWALL : (isPiling ? C.PIER_PILING : C.CONCRETE_DARK));
        }
      }
    }
  }

  // Pass 3: Wooden piers & dark pilings
  for (const p of PIERS) {
    const deckY = STREET_Y - 1;
    for (let z = p.z0; z <= p.z1; z++) {
      for (let x = p.x0; x <= p.x1; x++) {
        grid.set(x, deckY, z, C.PIER_WOOD);
      }
    }
    for (let x = p.x0; x <= p.x1; x += 3) {
      grid.set(x, deckY + 1, p.z0, C.PIER_PILING);
      grid.set(x, deckY + 1, p.z1, C.PIER_PILING);
    }
    for (let z = p.z0; z <= p.z1; z += 3) {
      for (let x = p.x0; x <= p.x1; x += 3) {
        for (let y = deckY - 1; y >= WATER_Y - 3; y--) {
          grid.set(x, y, z, C.PIER_PILING);
        }
      }
    }
    const endX = Math.abs(p.x0) > Math.abs(p.x1) ? p.x0 : p.x1;
    const midZ = Math.round((p.z0 + p.z1) / 2);
    grid.set(endX, deckY + 1, midZ, C.IRON_DARK);
    grid.set(endX, deckY + 2, midZ, C.PARK_LAMP);
  }

  // Pass 4: Slivers of roots below Central Park & protruding from northern strata
  for (let i = 0; i < 32; i++) {
    let rx = Math.round(lerp(CPARK_BOUNDS.x0 - 2, CPARK_BOUNDS.x1 + 2, hash2(i * 19, 3)));
    let rz = Math.round(lerp(CPARK_BOUNDS.z0 - 4, CPARK_BOUNDS.z1, hash2(i * 31, 11)));
    let startY = -5;
    for (let y = grid.minY; y <= 0; y++) {
      if (grid.get(rx, y, rz) !== 0) {
        startY = y - 1;
        break;
      }
    }
    const len = 5 + Math.floor(hash2(rx * 5, rz * 7 + i) * 10);
    for (let k = 0; k < len; k++) {
      const y = startY - k;
      if (y < grid.minY + 1) break;
      grid.setIfEmpty(rx, y, rz, k % 3 === 0 ? C.ROOT_LIGHT : C.ROOT_WOOD);
      if (hash2(rx + k, rz * 3) < 0.35) rx += hash2(k * 7, i) < 0.5 ? 1 : -1;
      if (hash2(rz + k, rx * 5) < 0.35) rz += hash2(k * 13, i) < 0.5 ? 1 : -1;
    }
  }
  for (let x = CPARK_BOUNDS.x0; x <= CPARK_BOUNDS.x1; x += 2) {
    if (hash2(x * 7, 99) > 0.65) continue;
    const zEdge = Math.round(islandNorth(x));
    const len = 5 + Math.floor(hash2(x * 13, 41) * 8);
    for (let k = 0; k < len; k++) {
      grid.setIfEmpty(x, STREET_Y - 3 - k, zEdge - 1, k % 2 === 0 ? C.ROOT_WOOD : C.ROOT_LIGHT);
    }
  }

  return { regMap, distMap };
}

export function collectWaterfallSegments() {
  const segments = [];
  const isW = (x, z) => regionAt(x, z) === 10;
  const isVoid = (x, z) => regionAt(x, z) === 0;

  // Front (south) harbor edge: 4 broad ribbons with exposed layered cliffs between them
  let current = [];
  for (let x = -64; x <= 74; x++) {
    let rimZ = null;
    if (isFrontWaterfallX(x)) {
      for (let z = 88; z >= 45; z--) {
        if (isW(x, z) && isVoid(x, z + 1)) {
          rimZ = z;
          break;
        }
      }
    }
    if (rimZ !== null) {
      current.push({ x, z: rimZ + 0.98, nx: 0, nz: 1, kind: 'front' });
    } else if (current.length > 0) {
      if (current.length >= 3) segments.push(current);
      current = [];
    }
  }
  if (current.length >= 3) segments.push(current);

  // West side edge: thinner falls
  let sideW = [];
  for (let z = -72; z <= 70; z++) {
    let rimX = null;
    for (let x = -70; x <= -20; x++) {
      if (isW(x, z) && isVoid(x - 1, z)) {
        rimX = x;
        break;
      }
    }
    const band = Math.sin(z * 0.16 + 0.5) > 0.15;
    if (rimX !== null && band) {
      sideW.push({ x: rimX + 0.02, z, nx: -1, nz: 0, kind: 'side' });
    } else if (sideW.length > 0) {
      if (sideW.length >= 3) segments.push(sideW);
      sideW = [];
    }
  }
  if (sideW.length >= 3) segments.push(sideW);

  // East side edge: thinner falls
  let sideE = [];
  for (let z = -72; z <= 70; z++) {
    let rimX = null;
    for (let x = 82; x >= 20; x--) {
      if (isW(x, z) && isVoid(x + 1, z)) {
        rimX = x;
        break;
      }
    }
    const band = Math.sin(z * 0.17 + 1.8) > 0.2;
    if (rimX !== null && band) {
      sideE.push({ x: rimX + 0.98, z, nx: 1, nz: 0, kind: 'side' });
    } else if (sideE.length > 0) {
      if (sideE.length >= 3) segments.push(sideE);
      sideE = [];
    }
  }
  if (sideE.length >= 3) segments.push(sideE);

  return segments;
}

export function placeVoxelTree(grid, x, z, groundY, radius, seed, forceAutumn = true) {
  const trunkH = 2 + Math.floor(hash2(seed * 7, z * 3) * 2);
  for (let y = groundY + 1; y <= groundY + trunkH; y++) {
    grid.set(x, y, z, C.TRUNK);
  }
  const autumnPal = [C.LEAF_GOLD, C.LEAF_AMBER, C.LEAF_CRIMSON, C.LEAF_OCHRE, C.LEAF_PINE];
  const parkPal = [C.LEAF_PINE, C.GRASS_MID, C.LEAF_OCHRE, C.LEAF_GOLD];
  const pal = forceAutumn ? autumnPal : parkPal;
  const leaf = pal[Math.floor(hash2(seed * 13 + x, z * 17) * pal.length)];
  const topY = groundY + trunkH + 1;

  for (let dy = -1; dy <= radius; dy++) {
    const r = dy === radius ? Math.max(1, radius - 1) : (dy === -1 ? Math.max(1, radius - 1) : radius);
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const d2 = dx * dx + dz * dz + dy * dy * 0.7;
        if (d2 <= radius * radius + 0.4) {
          const h = hash2(x + dx * 5 + dy, z + dz * 7 + seed);
          if (h < 0.16) continue;
          const col = h > 0.88 ? C.LEAF_GOLD : leaf;
          grid.setIfEmpty(x + dx, topY + dy, z + dz, col);
        }
      }
    }
  }
}
