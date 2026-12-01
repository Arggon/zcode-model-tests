// ============================================================
// NYC Urban Fabric:
//  - Manhattan avenues & cross-streets grid + Battery Park
//  - Financial District towers (giving One WTC clear breathing room)
//  - Mid-rise valley (SoHo / TriBeCa / Chelsea) so Lower Manhattan
//    and Midtown silhouettes read with deep separation
//  - Midtown grid around Empire State, Chrysler & Times Square
//  - Upper West & Upper East Side blocks flanking Central Park
//  - Rooftop water towers, vents, fire escapes, warm lit windows
// ============================================================
import { hash2, hash3, clamp } from './rng.js';
import { C } from './voxel.js';
import {
  STREET_Y,
  manWest, manEast, inCentralPark, inBatteryPark,
  OWTC_POS, ESB_POS, CHRYSLER_POS, TIMES_SQ_POS, BRIDGE_Z, BRIDGE_X0,
  placeVoxelTree,
} from './layout.js';
import { addWaterTower } from './landmarks.js';

// Avenue X positions & Street Z positions (exported so traffic aligns with roads!)
export const AVENUES = [-20, -12, -4, 4, 12];
export const STREETS = [-86, -74, -62, -52, -44, -32, -22, -12, -2, 8, 18, 28];

export function buildCityFabric(grid) {
  const y0 = STREET_Y;
  const steamVents = []; // coordinates for rooftop steam animations

  // 1. Lay Manhattan street grid (asphalt, sidewalks, crosswalk stripes)
  for (let z = -91; z <= 41; z++) {
    const w = Math.ceil(manWest(z)) + 1;
    const e = Math.floor(manEast(z)) - 1;
    for (let x = w; x <= e; x++) {
      if (inCentralPark(x, z)) continue;
      if (inBatteryPark(x, z)) {
        const isWalk = (x + z) % 8 === 0 || z === 32;
        grid.set(x, y0, z, isWalk ? C.PARK_PATH : (hash2(x, z) < 0.5 ? C.GRASS_MID : C.GRASS_DARK));
        continue;
      }
      const isAve = AVENUES.some((ax) => Math.abs(x - ax) <= 1);
      const isStr = STREETS.some((sz) => Math.abs(z - sz) <= 1);
      if (isAve || isStr) {
        const isCenterMark = (isAve && AVENUES.includes(x) && z % 4 === 0) ||
                             (isStr && STREETS.includes(z) && x % 4 === 0);
        grid.set(x, y0, z, isCenterMark ? C.ASPHALT_MARK : C.ASPHALT);
      } else {
        grid.set(x, y0, z, C.SIDEWALK);
      }
    }
  }

  // Battery Park trees & waterfront pavilion at the southern tip of Manhattan
  for (let z = 33; z <= 40; z += 3) {
    const w = Math.ceil(manWest(z)) + 2;
    const e = Math.floor(manEast(z)) - 2;
    for (let x = w; x <= e; x += 3) {
      if (hash2(x * 5, z * 7) < 0.6) {
        placeVoxelTree(grid, x, z, y0, 1, 700 + x * 13 + z, true);
      }
    }
  }
  // Castle Clinton subtle stone ring in Battery Park
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const d = Math.hypot(dx, dz);
      if (d >= 1.5 && d <= 2.4) {
        grid.set(-6 + dx, y0 + 1, 36 + dz, C.BRICK_BROWN);
        grid.set(-6 + dx, y0 + 2, 36 + dz, C.BRICK_RED);
      }
    }
  }

  // 2. Define exclusion zones around hero landmarks so their silhouettes breathe cleanly
  const isReserved = (x0, z0, x1, z1) => {
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    // Central Park
    if (inCentralPark(x0, z0) || inCentralPark(x1, z1) || inCentralPark(cx, cz)) return true;
    // Battery Park
    if (cz >= 31) return true;
    // One WTC exclusion
    if (Math.abs(cx - OWTC_POS.x) < 7.5 && Math.abs(cz - OWTC_POS.z) < 7.5) return true;
    // Empire State Building exclusion (extra breathing space!)
    if (Math.abs(cx - ESB_POS.x) < 8.5 && Math.abs(cz - ESB_POS.z) < 8.0) return true;
    // Chrysler Building exclusion (keep crown unobstructed!)
    if (Math.abs(cx - CHRYSLER_POS.x) < 7.2 && Math.abs(cz - CHRYSLER_POS.z) < 7.2) return true;
    // Times Square plaza exclusion
    if (Math.abs(cx - TIMES_SQ_POS.x) < 7.5 && Math.abs(cz - TIMES_SQ_POS.z) < 12.5) return true;
    // Brooklyn Bridge Manhattan approach ramp exclusion
    if (cx >= BRIDGE_X0 - 7 && Math.abs(cz - BRIDGE_Z) < 6) return true;
    return false;
  };

  // 3. Populate city blocks between avenues and streets
  const aveBounds = [-26, ...AVENUES, 21];
  const strBounds = [-90, ...STREETS, 32];

  const facadeStyles = [
    { wall: C.BRICK_RED,      trim: C.LIMESTONE_DARK, glass: false },
    { wall: C.BRICK_BROWN,    trim: C.CONCRETE_WARM,  glass: false },
    { wall: C.BRICK_TAN,      trim: C.LIMESTONE,      glass: false },
    { wall: C.LIMESTONE,      trim: C.LIMESTONE_PALE, glass: false },
    { wall: C.CONCRETE_MID,   trim: C.CONCRETE_DARK,  glass: false },
    { wall: C.CONCRETE_WARM,  trim: C.LIMESTONE_DARK, glass: false },
    { wall: C.GLASS_DARK,     trim: C.GLASS_STEEL,    glass: true  },
    { wall: C.GLASS_BLUE,     trim: C.GLASS_ICE,      glass: true  },
  ];

  for (let si = 0; si < strBounds.length - 1; si++) {
    const bz0 = strBounds[si] + 2;
    const bz1 = strBounds[si + 1] - 2;
    if (bz1 - bz0 < 2) continue;

    for (let ai = 0; ai < aveBounds.length - 1; ai++) {
      const bx0 = aveBounds[ai] + 2;
      const bx1 = aveBounds[ai + 1] - 2;
      if (bx1 - bx0 < 2) continue;

      // Split wider blocks into 2 buildings for fine NYC lot rhythm
      const subLots = [];
      if (bz1 - bz0 >= 7) {
        const mz = Math.floor((bz0 + bz1) * 0.5);
        subLots.push([bx0, bz0, bx1, mz - 1], [bx0, mz + 1, bx1, bz1]);
      } else {
        subLots.push([bx0, bz0, bx1, bz1]);
      }

      for (const [lx0, lz0, lx1, lz1] of subLots) {
        const cz = (lz0 + lz1) * 0.5;
        const mw = Math.ceil(manWest(cz)) + 2;
        const me = Math.floor(manEast(cz)) - 2;
        const x0 = Math.max(lx0, mw);
        const x1 = Math.min(lx1, me);
        if (x1 - x0 < 2) continue;
        if (isReserved(x0, lz0, x1, lz1)) continue;

        const cx = (x0 + x1) * 0.5;
        const r = hash2(x0 * 13 + lz0, x1 * 7 + lz1 * 19);

        // Density & height profile across Manhattan:
        //  - Financial District (z ∈ [6, 30]): tall clustered towers, but capped well below One WTC (84)
        //  - Midtown South / SoHo valley (z ∈ [-22, 6]): low-to-mid-rise (9..20) -> creates visual depth!
        //  - Midtown (z ∈ [-54, -22]): taller towers (20..46), leaving gaps & lower roofs near ESB/Chrysler
        //  - Upper West / Upper East (z < -54): classic residential mid-rise (10..22) framing Central Park
        let minH, maxH, glassChance;
        if (cz >= 6) {
          // Financial District
          const distOWTC = Math.hypot(cx - OWTC_POS.x, cz - OWTC_POS.z);
          if (distOWTC < 11) {
            minH = 14; maxH = 26; glassChance = 0.5;
          } else {
            minH = 16; maxH = 40; glassChance = 0.6;
          }
        } else if (cz >= -22) {
          // Mid-rise valley (SoHo / TriBeCa / Greenwich / Flatiron)
          minH = 8; maxH = 18; glassChance = 0.12;
        } else if (cz >= -54) {
          // Midtown
          const dESB = Math.hypot(cx - ESB_POS.x, cz - ESB_POS.z);
          const dChr = Math.hypot(cx - CHRYSLER_POS.x, cz - CHRYSLER_POS.z);
          if (dESB < 13 || dChr < 11) {
            // Keep immediate neighbors lower so ESB & Chrysler read cleanly
            minH = 14; maxH = 28; glassChance = 0.35;
          } else {
            minH = 20; maxH = 44; glassChance = 0.55;
          }
        } else {
          // Upper West / Upper East Side flanking Central Park
          minH = 10; maxH = 21; glassChance = 0.15;
        }

        // Occasional pocket plaza / gap so skyline breathes
        if (r < 0.06) continue;

        const h = Math.round(minH + hash2(x0 * 31, lz0 * 17) * (maxH - minH));
        const isGlass = hash2(x0 * 5, lz0 * 29) < glassChance;
        const stylePool = isGlass ? facadeStyles.slice(6) : facadeStyles.slice(0, 6);
        const st = stylePool[Math.floor(hash2(x0 * 11, lz0 * 23) * stylePool.length)];
        const litProb = 0.32 + hash2(x0 * 3, lz0 * 13) * 0.28;

        buildBuilding(grid, x0, lz0, x1, lz1, y0, h, st, litProb, steamVents);
      }
    }
  }

  return { steamVents };
}

function buildBuilding(grid, x0, z0, x1, z1, y0, h, style, litProb, steamVents) {
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  // Optional setback for taller buildings
  const hasSetback = h >= 24 && w >= 4 && d >= 4;
  const setY = hasSetback ? Math.round(h * 0.68) : h;

  for (let dy = 1; dy <= h; dy++) {
    const y = y0 + dy;
    const inset = dy > setY ? 1 : 0;
    const ax = x0 + inset;
    const bx = x1 - inset;
    const az = z0 + inset;
    const bz = z1 - inset;
    if (ax > bx || az > bz) break;

    const isRoof = dy === h || dy === setY;

    for (let z = az; z <= bz; z++) {
      for (let x = ax; x <= bx; x++) {
        const onX = x === ax || x === bx;
        const onZ = z === az || z === bz;
        if (!onX && !onZ && !isRoof) continue;

        let id = style.wall;
        if (dy === h) {
          id = (onX || onZ) ? style.trim : C.ROOF_TAR;
        } else if (dy === 1) {
          // Ground floor storefront warm glow
          id = ((x + z) % 2 === 0 && hash3(x, y, z) < 0.6) ? C.WIN_AMBER : C.CONCRETE_DARK;
        } else if (!(onX && onZ)) {
          // Windows on upper floors
          const winRow = style.glass ? true : (dy % 2 === 0);
          const winCol = style.glass ? ((x + z) % 2 === 0) : ((onX ? (z - az) : (x - ax)) % 2 === 1);
          if (winRow && winCol) {
            const rnd = hash3(x * 3, y * 5, z * 7);
            if (rnd < litProb) {
              id = style.glass
                ? (rnd < litProb * 0.45 ? C.WIN_COOL : C.WIN_CREAM)
                : (rnd < litProb * 0.60 ? C.WIN_WARM : C.WIN_AMBER);
            } else {
              id = C.GLASS_DARK;
            }
          }
        } else {
          id = style.trim;
        }
        grid.set(x, y, z, id);
      }
    }
  }

  // Fire escapes on mid-rise brick buildings (dark iron balconies on south/side facade)
  if (!style.glass && h >= 9 && h <= 20 && hash2(x0 * 7, z0 * 11) < 0.45) {
    const fx = Math.floor((x0 + x1) * 0.5);
    const fz = z1 + 1;
    if (grid.get(fx, y0 + 2, fz) === 0) {
      for (let dy = 3; dy <= h - 2; dy += 3) {
        grid.setIfEmpty(fx, y0 + dy, fz, C.IRON_DARK);
        if (fx + 1 <= x1) grid.setIfEmpty(fx + 1, y0 + dy, fz, C.IRON_DARK);
      }
    }
  }

  // Rooftop details: water towers, HVAC vents, and steam vent coordinates
  const roofY = y0 + h + 1;
  const rx = Math.round((x0 + x1) * 0.5);
  const rz = Math.round((z0 + z1) * 0.5);
  const roofRoll = hash2(x0 * 17, z0 * 23);
  if (!style.glass && roofRoll < 0.34) {
    addWaterTower(grid, rx, roofY, rz);
  } else if (roofRoll < 0.72) {
    // Mechanical penthouse / HVAC vent
    grid.set(rx, roofY, rz, C.CONCRETE_DARK);
    if (rx + 1 <= x1 - 1) grid.set(rx + 1, roofY, rz, C.CONCRETE_MID);
    if (roofRoll > 0.54 && steamVents.length < 22) {
      steamVents.push({ x: rx + 0.5, y: roofY + 1.2, z: rz + 0.5, phase: hash2(rx, rz) });
    }
  } else if (h >= 30) {
    // Subtle rooftop mast / warning beacon on select skyscrapers
    grid.set(rx, roofY, rz, C.CHRYSLER_METAL);
    grid.set(rx, roofY + 1, rz, C.CHRYSLER_METAL);
    grid.set(rx, roofY + 2, rz, C.BEACON_RED);
  }
}
