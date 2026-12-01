// Urban Fabric Builder: Lower Manhattan, Midtown, Mid-Rise Brownstones, DUMBO Warehouses
// Includes rooftop water towers, fire escapes, rooftop vents, and warmly lit window grids
import { BUCKET_MATTE, BUCKET_GLASS, BUCKET_EMISSIVE } from './voxel-engine.js';
import { hash2, hash3, clamp, createRng } from './prng.js';
import {
  STREET_Y,
  isInManhattan,
  isInBrooklyn,
  brooklynBounds,
  isManhattanRoad,
  isInCentralPark,
  isInTimesSquarePlaza,
  LANDMARKS,
} from './layout.js';

export function createCityPalette(palette) {
  return {
    // Classic NYC Masonry & Facades
    limestone: palette.addVariants(0xa8a092, 4, 0.05, BUCKET_MATTE),
    warmStone: palette.addVariants(0x8e8377, 4, 0.05, BUCKET_MATTE),
    granite: palette.addVariants(0x6c717d, 4, 0.05, BUCKET_MATTE),
    darkSlate: palette.addVariants(0x3f4656, 4, 0.04, BUCKET_MATTE),
    redBrick: palette.addVariants(0x8a4538, 4, 0.06, BUCKET_MATTE),
    brownstone: palette.addVariants(0x6b4b3d, 4, 0.05, BUCKET_MATTE),
    terracotta: palette.addVariants(0x9d5e45, 3, 0.05, BUCKET_MATTE),
    paleConcrete: palette.addVariants(0x989ca6, 3, 0.04, BUCKET_MATTE),

    // Reflective modern glass facades
    blueGlass: palette.addVariants(0x375578, 4, 0.06, BUCKET_GLASS),
    tealGlass: palette.addVariants(0x2f5a69, 3, 0.05, BUCKET_GLASS),
    steelGlass: palette.addVariants(0x52647a, 3, 0.05, BUCKET_GLASS),

    // Rooftop details
    roofTar: palette.addVariants(0x30343e, 3, 0.03, BUCKET_MATTE),
    ventMetal: palette.add(0x7c8491, BUCKET_MATTE),
    waterTowerWood: palette.add(0x7c573c, BUCKET_MATTE),
    waterTowerRoof: palette.add(0x4b4847, BUCKET_MATTE),
    ironDark: palette.add(0x22262e, BUCKET_MATTE),

    // Warm & cool lit windows (emissive HDR)
    winAmber: palette.add(0xffc970, BUCKET_EMISSIVE, 1.55),
    winGold: palette.add(0xffdf99, BUCKET_EMISSIVE, 1.48),
    winPeach: palette.add(0xffb578, BUCKET_EMISSIVE, 1.50),
    winCream: palette.add(0xfff0cc, BUCKET_EMISSIVE, 1.38),
    winCool: palette.add(0xa4d2ff, BUCKET_EMISSIVE, 1.30),
    winOff: palette.add(0x1f2b3c, BUCKET_GLASS),

    // DUMBO park foliage
    foliageRed: palette.addVariants(0xb3432e, 3, 0.06, BUCKET_MATTE),
    foliageGold: palette.addVariants(0xd48e32, 3, 0.06, BUCKET_MATTE),
    foliageGreen: palette.addVariants(0x4c683a, 3, 0.05, BUCKET_MATTE),
    trunk: palette.add(0x4a3525, BUCKET_MATTE),
  };
}

function isProtectedLandmarkZone(x, z) {
  // Keep clean breathing space around hero landmarks & bridge approach
  const checkCircle = (lm, r) => Math.hypot(x - lm.x, z - lm.z) < r;

  if (checkCircle(LANDMARKS.oneWTC, LANDMARKS.oneWTC.clearR)) return true;
  if (checkCircle(LANDMARKS.empireState, LANDMARKS.empireState.clearR)) return true;
  if (checkCircle(LANDMARKS.chrysler, LANDMARKS.chrysler.clearR)) return true;
  if (isInTimesSquarePlaza(x, z)) return true;
  if (isInCentralPark(x, z)) return true;

  // Brooklyn Bridge Manhattan approach ramp & clearance corridor
  const bb = LANDMARKS.brooklynBridge;
  if (x >= 10 && Math.abs(z - bb.z) <= 5.5) return true;

  // Battery Park tip (keep open green park south of z = 34)
  if (z > 33) return true;

  return false;
}

// Compute sightline-aware height ceiling so hero landmarks stay unmistakably legible
function sightlineHeightCap(x, z) {
  let cap = 36;

  // Give One WTC room above the Financial District cluster
  const dWtc = Math.hypot(x - LANDMARKS.oneWTC.x, z - LANDMARKS.oneWTC.z);
  if (dWtc < 16) cap = Math.min(cap, 16 + (dWtc - 8) * 1.1);
  // Keep foreground south-southwest of One WTC lower so its base & tapered triangles read clearly
  if (z > LANDMARKS.oneWTC.z + 2 && x < 2 && x > -22) {
    cap = Math.min(cap, 15);
  }

  // Give Empire State Building open shoulders & front sightline corridor
  const dEsb = Math.hypot(x - LANDMARKS.empireState.x, z - LANDMARKS.empireState.z);
  if (dEsb < 16) cap = Math.min(cap, 17);
  // Mid-Manhattan valley between Financial District (z ~ 10) and Midtown (z ~ -18): classic real NYC dip (SoHo/Village)!
  if (z > -15 && z < 6) {
    cap = Math.min(cap, 12);
  }

  // Give Chrysler Building clear silhouette separation on East Midtown
  const dChr = Math.hypot(x - LANDMARKS.chrysler.x, z - LANDMARKS.chrysler.z);
  if (dChr < 13) cap = Math.min(cap, 16);

  // Keep buildings bordering Central Park & south of Times Square low for clear sightlines
  if (z < -47) cap = Math.min(cap, 12);
  // Open Broadway sightline into Times Square from south!
  if (z >= -32 && z <= -21 && x >= -23 && x <= -8) cap = Math.min(cap, 6);
  // Keep south rim of Central Park (59th St) low so Bow Bridge & lake read clearly
  if (z >= -50 && z <= -44 && x >= -14 && x <= 12) cap = Math.min(cap, 8);

  return Math.max(5, Math.round(cap));
}

export function buildCityFabric(grid, pal) {
  const rng = createRng(202612);
  const rooftopSteamSpots = [];

  // 1. Scan Manhattan parcel grid and place varied NYC buildings
  // Parcels use an organic block-subdivision layout between streets & avenues
  const occupied = new Set();
  const key = (x, z) => `${x},${z}`;

  const canPlaceRect = (x0, z0, w, d) => {
    for (let x = x0; x < x0 + w; x++) {
      for (let z = z0; z < z0 + d; z++) {
        if (!isInManhattan(x, z, 2.1)) return false;
        if (isManhattanRoad(x, z) || isProtectedLandmarkZone(x, z)) return false;
        if (occupied.has(key(x, z))) return false;
      }
    }
    return true;
  };

  const markRect = (x0, z0, w, d) => {
    for (let x = x0; x < x0 + w; x++) {
      for (let z = z0; z < z0 + d; z++) {
        occupied.add(key(x, z));
      }
    }
  };

  // Place larger footprints first, then smaller infill brownstones & corner buildings
  const sizes = [
    [6, 6], [6, 5], [5, 6], [5, 5], [5, 4], [4, 5], [4, 4], [4, 3], [3, 4], [3, 3],
  ];

  for (const [w, d] of sizes) {
    for (let z = -84; z <= 32; z += 1) {
      for (let x = -22; x <= 18; x += 1) {
        // Skip randomly on larger sizes for organic block rhythm
        if (w >= 5 && hash2(x, z, 313 + w * 7 + d) < 0.35) continue;
        if (!canPlaceRect(x, z, w, d)) continue;
        markRect(x, z, w, d);

        const cx = x + w * 0.5;
        const cz = z + d * 0.5;
        const hSeed = hash2(x, z, 701);

        // Determine architectural district & height
        const isFiDi = cz >= 5 && cz <= 32;
        const isMidtown = cz >= -46 && cz <= -15;
        const isVillageSoHo = cz > -15 && cz < 5;
        const isUpperSide = cz < -46;

        let baseH;
        if (isFiDi) {
          baseH = 10 + Math.floor(hSeed * 15);
        } else if (isMidtown) {
          baseH = 11 + Math.floor(hSeed * 16);
        } else if (isVillageSoHo) {
          baseH = 5 + Math.floor(hSeed * 7);
        } else {
          // Upper East / Upper West flanking Central Park
          baseH = 7 + Math.floor(hSeed * 8);
        }

        const height = clamp(baseH, 5, sightlineHeightCap(cx, cz));

        // Choose architectural style
        const styleRoll = hash2(x, z, 881);
        let style;
        if (isVillageSoHo || isUpperSide) {
          style = styleRoll < 0.42 ? 'brick' : styleRoll < 0.72 ? 'brownstone' : 'limestone';
        } else if (isFiDi || isMidtown) {
          style = styleRoll < 0.36 ? 'glass' : styleRoll < 0.65 ? 'limestone' : styleRoll < 0.85 ? 'granite' : 'brick';
        } else {
          style = 'brick';
        }

        buildVoxelBuilding(grid, pal, x, z, w, d, height, style, rng, rooftopSteamSpots);
      }
    }
  }

  // 2. Build Brooklyn / DUMBO Brick Warehouses & Waterfront Park Trees
  buildDumboDistrict(grid, pal, rng, rooftopSteamSpots);

  return { rooftopSteamSpots };
}

function buildVoxelBuilding(grid, pal, x0, z0, w, d, h, style, rng, steamSpots) {
  const yBase = STREET_Y + 1;
  const yTop = yBase + h - 1;

  let wallPalette;
  let isGlass = false;
  if (style === 'glass') {
    isGlass = true;
    wallPalette = rng() < 0.5 ? pal.blueGlass : rng() < 0.75 ? pal.tealGlass : pal.steelGlass;
  } else if (style === 'brick') {
    wallPalette = rng() < 0.7 ? pal.redBrick : pal.terracotta;
  } else if (style === 'brownstone') {
    wallPalette = pal.brownstone;
  } else if (style === 'granite') {
    wallPalette = rng() < 0.5 ? pal.granite : pal.darkSlate;
  } else {
    wallPalette = rng() < 0.6 ? pal.limestone : pal.warmStone;
  }

  const litColors = [pal.winAmber, pal.winGold, pal.winPeach, pal.winCream, pal.winCool];
  const litRate = style === 'glass' ? 0.44 : 0.34;
  const corniceCol = wallPalette[wallPalette.length - 1];

  // Optional Art Deco setback for taller towers (h >= 15 and w,d >= 5)
  const hasSetback = h >= 15 && w >= 5 && d >= 5 && rng() < 0.6;
  const setbackY = hasSetback ? yBase + Math.floor(h * 0.66) : yTop + 10;

  for (let y = yBase; y <= yTop; y++) {
    const inset = y >= setbackY ? 1 : 0;
    const bx0 = x0 + inset;
    const bx1 = x0 + w - 1 - inset;
    const bz0 = z0 + inset;
    const bz1 = z0 + d - 1 - inset;
    if (bx1 < bx0 || bz1 < bz0) break;

    const floorIdx = y - yBase;
    const isWindowRow = floorIdx >= 1 && (floorIdx % 2 === 1) && y < yTop;
    const isCornice = (y === yTop || y === setbackY - 1);

    for (let x = bx0; x <= bx1; x++) {
      for (let z = bz0; z <= bz1; z++) {
        const onEdgeX = (x === bx0 || x === bx1);
        const onEdgeZ = (z === bz0 || z === bz1);
        const isCorner = onEdgeX && onEdgeZ;
        const isInterior = !onEdgeX && !onEdgeZ;

        // Fill roof top & interior solid (greedy mesher culls hidden interior faces completely!)
        if (y === yTop && isInterior) {
          grid.set(x, y, z, pal.roofTar[(x + z) % pal.roofTar.length]);
          continue;
        }
        if (isInterior && y < yTop - 1) {
          // Only need shell + roof cap; leave deep hollow core empty for faster meshing
          if (y === setbackY - 1) {
            grid.set(x, y, z, pal.roofTar[0]);
          }
          continue;
        }

        const vh = hash3(x, y, z, 409);
        let col = wallPalette[Math.floor(vh * wallPalette.length)];

        if (isCornice) {
          col = corniceCol;
        } else if (isWindowRow && !isCorner) {
          // Architectural window spacing along facade
          const along = onEdgeX ? (z - bz0) : (x - bx0);
          const isWinSlot = isGlass ? true : (along % 2 === 1 || (bx1 - bx0 <= 2));
          if (isWinSlot) {
            // Cluster lit rooms coherently by floor + office bay
            const clusterH = hash3(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2), 991);
            const cellH = hash3(x, y, z, 997);
            const litProb = clusterH * 0.55 + cellH * 0.45;
            if (litProb < litRate) {
              // Favor warm amber/gold windows; occasional cool office window on glass towers
              const ci = (isGlass && cellH < 0.08)
                ? 4
                : Math.floor(hash3(x, y, z, 1021) * 4);
              col = litColors[ci];
            } else {
              col = pal.winOff;
            }
          }
        } else if (floorIdx === 0 && !isCorner && !isGlass) {
          // Warm ground-floor storefront glow occasionally
          const shopH = hash2(x, z, 547);
          if (shopH < 0.28) col = pal.winAmber;
        }

        grid.set(x, y, z, col);
      }
    }
  }

  // Rooftop details: water towers, HVAC vents, stair bulkheads & steam vents!
  const roofY = yTop + 1;
  const insetTop = hasSetback ? 1 : 0;
  const rx0 = x0 + insetTop + 1;
  const rx1 = x0 + w - 2 - insetTop;
  const rz0 = z0 + insetTop + 1;
  const rz1 = z0 + d - 2 - insetTop;

  if (rx1 >= rx0 && rz1 >= rz0) {
    // Classic NYC wooden rooftop water tower on mid-rise brick/brownstone/stone buildings
    if (!isGlass && h >= 6 && h <= 18 && (rx1 - rx0) >= 1 && (rz1 - rz0) >= 1 && rng() < 0.36) {
      const wx = rx0;
      const wz = rz0;
      // Stilts
      grid.set(wx, roofY, wz, pal.ironDark);
      grid.set(wx + 1, roofY, wz + 1, pal.ironDark);
      // Cedar barrel (2x2x2)
      grid.fillBox(wx, roofY + 1, wz, wx + 1, roofY + 2, wz + 1, pal.waterTowerWood);
      // Conical cap
      grid.set(wx, roofY + 3, wz, pal.waterTowerRoof);
      grid.set(wx + 1, roofY + 3, wz + 1, pal.waterTowerRoof);
    } else if (rng() < 0.65) {
      // Stairwell bulkhead or metallic HVAC unit
      const vx = Math.round((rx0 + rx1) * 0.5);
      const vz = Math.round((rz0 + rz1) * 0.5);
      grid.set(vx, roofY, vz, pal.ventMetal);
      if (rx1 > rx0) grid.set(vx + 1, roofY, vz, pal.ventMetal);
      // Register some vents for gentle rooftop steam plumes!
      if (rng() < 0.14 && steamSpots.length < 22) {
        steamSpots.push({ x: vx + 0.5, y: roofY + 1.2, z: vz + 0.5 });
      }
    }
  }

  // Iron fire escapes on select brick/brownstone mid-rise facades facing west or south
  if ((style === 'brick' || style === 'brownstone') && h >= 7 && h <= 14 && w >= 4 && rng() < 0.34) {
    const faceSouth = rng() < 0.55;
    if (faceSouth && !isManhattanRoad(x0 + 1, z0 + d)) {
      const fz = z0 + d;
      const fx = x0 + 1;
      for (let y = yBase + 2; y <= yTop - 1; y += 2) {
        grid.set(fx, y, fz, pal.ironDark);
        grid.set(fx + 1, y, fz, pal.ironDark);
        if (y + 1 <= yTop - 1) {
          grid.set(fx + ((y >> 1) & 1), y + 1, fz, pal.ironDark);
        }
      }
    }
  }
}

function buildDumboDistrict(grid, pal, rng, steamSpots) {
  // Compact Brooklyn waterfront: brick warehouses, cobbled DUMBO street, waterfront park at bridge approach
  const warehouses = [
    // North of Brooklyn Bridge (classic DUMBO Empire Stores / Water St / Washington St)
    { x: 56, z: -12, w: 6, d: 6, h: 9 },
    { x: 63, z: -10, w: 6, d: 7, h: 11 },
    { x: 56, z: -4,  w: 6, d: 7, h: 10 },
    { x: 63, z: -1,  w: 7, d: 6, h: 12 },
    { x: 56, z: 4,   w: 5, d: 6, h: 8 },
    { x: 62, z: 6,   w: 7, d: 5, h: 11 },
    // South of Brooklyn Bridge approach (z > 24)
    { x: 58, z: 27,  w: 6, d: 6, h: 9 },
    { x: 65, z: 26,  w: 6, d: 7, h: 10 },
    { x: 59, z: 34,  w: 6, d: 5, h: 8 },
  ];

  for (const wh of warehouses) {
    // Verify footprint is inside Brooklyn land
    let ok = true;
    for (let x = wh.x; x < wh.x + wh.w && ok; x++) {
      for (let z = wh.z; z < wh.z + wh.d && ok; z++) {
        if (!isInBrooklyn(x, z, 0.8)) ok = false;
      }
    }
    if (!ok) continue;
    buildVoxelBuilding(grid, pal, wh.x, wh.z, wh.w, wh.d, wh.h, 'brick', rng, steamSpots);
  }

  // Waterfront Park autumn trees along Brooklyn Bridge Park (west bank of Brooklyn)
  const parkTreePositions = [
    { x: 54, z: 9 }, { x: 55, z: 14 }, { x: 54, z: 23 }, { x: 56, z: 28 },
    { x: 55, z: 33 }, { x: 53, z: -6 }, { x: 53, z: 1 },
  ];
  const palettes = [pal.foliageRed, pal.foliageGold, pal.foliageGreen];
  parkTreePositions.forEach((pt, idx) => {
    const b = brooklynBounds(pt.z);
    if (!b || pt.x < b.west + 1.5 || pt.x > b.east - 1.5) return;
    const fp = palettes[idx % palettes.length];
    grid.set(pt.x, STREET_Y + 1, pt.z, pal.trunk);
    grid.set(pt.x, STREET_Y + 2, pt.z, pal.trunk);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dy = 0; dy <= 2; dy++) {
          if (Math.abs(dx) + Math.abs(dz) + dy > 3) continue;
          const h = hash3(pt.x + dx, dy, pt.z + dz, 421 + idx);
          grid.set(pt.x + dx, STREET_Y + 3 + dy, pt.z + dz, fp[Math.floor(h * fp.length)]);
        }
      }
    }
  });
}
