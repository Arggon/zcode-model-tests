// Floating Island Geological Strata, Cliffs, Roots, Pier Pilings, Waterfronts & Streets
import { BUCKET_MATTE, BUCKET_EMISSIVE } from './voxel-engine.js';
import { fbm2D, hash2, hash3, clamp, smoothRange } from './prng.js';
import {
  STREET_Y,
  manhattanBounds,
  isInManhattan,
  brooklynBounds,
  isInBrooklyn,
  isInLibertyIsland,
  islandBasinSDF,
  isManhattanRoad,
  isInCentralPark,
  isInTimesSquarePlaza,
  isOnBroadway,
  LANDMARKS,
  WATERFALLS,
  AVENUES_X,
  STREETS_Z,
} from './layout.js';

export function createIslandPalette(palette) {
  return {
    // Geological strata — sculpted contrast so schist, brown soil & pale fractured veins read clearly at blue hour!
    schistDark: palette.addVariants(0x3a4356, 4, 0.04, BUCKET_MATTE),
    schistMid: palette.addVariants(0x525d73, 4, 0.05, BUCKET_MATTE),
    soilBrown: palette.addVariants(0x7c583e, 4, 0.05, BUCKET_MATTE),
    soilDark: palette.addVariants(0x5e422f, 3, 0.04, BUCKET_MATTE),
    paleStone: palette.addVariants(0xb2b0a8, 4, 0.05, BUCKET_MATTE),
    fracturedLight: palette.addVariants(0xc9c5ba, 3, 0.04, BUCKET_MATTE),
    riverbed: palette.addVariants(0x162438, 3, 0.03, BUCKET_MATTE),
    rootWood: palette.addVariants(0x6e4d32, 3, 0.05, BUCKET_MATTE),
    pilingWood: palette.addVariants(0x302620, 3, 0.04, BUCKET_MATTE),
    pierDeck: palette.addVariants(0x56463b, 3, 0.04, BUCKET_MATTE),

    // Urban ground
    seawall: palette.addVariants(0x6e7078, 3, 0.04, BUCKET_MATTE),
    asphalt: palette.addVariants(0x2c303a, 3, 0.03, BUCKET_MATTE),
    asphaltMarking: palette.add(0xc5a858, BUCKET_MATTE),
    crosswalk: palette.add(0x9da3b0, BUCKET_MATTE),
    sidewalk: palette.addVariants(0x7c7f88, 3, 0.03, BUCKET_MATTE),
    cobbleA: palette.add(0x56545d, BUCKET_MATTE),
    cobbleB: palette.add(0x45444d, BUCKET_MATTE),
    plazaTileA: palette.add(0x64626e, BUCKET_MATTE),
    plazaTileB: palette.add(0x51505c, BUCKET_MATTE),

    // Parks & grass
    grassFall: palette.addVariants(0x4c5d36, 4, 0.05, BUCKET_MATTE),
    parkPath: palette.addVariants(0x9c8b73, 3, 0.04, BUCKET_MATTE),
    batteryGrass: palette.addVariants(0x435739, 3, 0.04, BUCKET_MATTE),

    // Streetlights & pier lamps
    lampPost: palette.add(0x282d36, BUCKET_MATTE),
    lampWarm: palette.add(0xffc978, BUCKET_EMISSIVE, 1.8),
    lampAmber: palette.add(0xffa64d, BUCKET_EMISSIVE, 1.85),
    lampCool: palette.add(0xc7e2ff, BUCKET_EMISSIVE, 1.5),
  };
}

function isInWaterfallNotch(x, z) {
  for (const wf of WATERFALLS) {
    if (wf.dir === 'front') {
      if (x >= wf.x0 && x <= wf.x1 && z >= wf.z - 4 && z <= wf.z + 4) return true;
    } else if (wf.dir === 'west') {
      if (z >= wf.z0 && z <= wf.z1 && x <= wf.x + 4 && x >= wf.x - 4) return true;
    } else if (wf.dir === 'east') {
      if (z >= wf.z0 && z <= wf.z1 && x >= wf.x - 4 && x <= wf.x + 4) return true;
    }
  }
  return false;
}

export function buildFloatingIsland(grid, pal) {
  const { minX, maxX, minZ, maxZ } = grid;

  // 1. Sculpt floating island rock mass, river basins, geological strata & jagged underside
  for (let z = minZ + 2; z <= maxZ - 2; z++) {
    for (let x = minX + 2; x <= maxX - 2; x++) {
      const sdf = islandBasinSDF(x, z);
      if (sdf > 1.5) continue;

      const inManh = isInManhattan(x, z);
      const inBk = isInBrooklyn(x, z);
      const inLib = isInLibertyIsland(x, z);
      const isLand = inManh || inBk || inLib;

      // Distance inward from outer floating cliff edge (positive inward)
      const edgeDist = Math.max(0, -sdf);

      // Compute jagged tapering underside depth
      const nBroad = fbm2D(x * 0.045, z * 0.045, 4, 101);
      const nFine = fbm2D(x * 0.13, z * 0.13, 3, 211);
      const nSpire = fbm2D(x * 0.09, z * 0.09, 3, 307);

      // Deepest beneath Manhattan core, shallower near outer water lip, plus dramatic jagged stalactites
      const centerWeight = smoothRange(0, 24, edgeDist);
      const landBonus = inManh ? 12 : inBk ? 7 : inLib ? 6 : 0;
      const spireDrop = Math.pow(clamp(nSpire * 1.18 - 0.14, 0, 1), 1.7) * 19 * centerWeight;
      const rawBottom = -(6 + centerWeight * (18 + landBonus) + nBroad * 9 + nFine * 4 + spireDrop);
      const bottomY = Math.max(grid.minY + 1, Math.round(rawBottom));

      // Top of rock/terrain at this (x, z)
      let topY;
      if (isLand) {
        topY = STREET_Y;
      } else {
        // River / Harbor basin bed or low stepped schist rock rim right at waterline
        if (edgeDist < 2.2) {
          if (isInWaterfallNotch(x, z)) {
            topY = -2;
          } else {
            // Keep outer rim flush with water (-1) with occasional subtle schist rock teeth (0)
            const rimN = hash2(x, z, 77);
            topY = rimN > 0.78 ? 0 : -1;
          }
        } else {
          topY = -3 - Math.round(nFine * 2);
        }
      }

      // Stepped geological ledges along the outer cliff wall (extra rock shelf sticking out)
      const isRimRock = edgeDist < 5.5 && !isLand;

      // Fill column from bottomY to topY with layered strata!
      const strataWarp = Math.sin(x * 0.08 + z * 0.06) * 2.1 + (nBroad - 0.5) * 3.5;

      for (let y = bottomY; y <= topY; y++) {
        // Carve occasional horizontal ledge undercut notches along the cliff face
        if (edgeDist < 4.5 && y < -3 && y > bottomY + 2) {
          const ledgePhase = Math.sin((y + strataWarp * 0.6) * 0.65);
          if (ledgePhase < -0.62 && edgeDist < 2.2) continue;
        }

        let col;
        const h = hash3(x, y, z, 515);
        const sy = y + strataWarp;

        if (!isLand && y === topY && !isRimRock) {
          col = pal.riverbed[Math.floor(h * pal.riverbed.length)];
        } else if (y === STREET_Y && isLand) {
          // Surface material assigned in step 2
          col = pal.sidewalk[0];
        } else if (sy >= -2.5) {
          // Top weathered brown soil / foundation stone layer
          col = h < 0.72
            ? pal.soilBrown[Math.floor(h * pal.soilBrown.length)]
            : pal.soilDark[Math.floor(h * pal.soilDark.length)];
        } else if (sy >= -8.5) {
          // Upper dark Manhattan schist band
          col = h < 0.6
            ? pal.schistMid[Math.floor(h * pal.schistMid.length)]
            : pal.schistDark[Math.floor(h * pal.schistDark.length)];
        } else if (sy >= -13.5) {
          // Pale fractured granite/limestone vein stratum
          col = h < 0.55
            ? pal.paleStone[Math.floor(h * pal.paleStone.length)]
            : h < 0.82
              ? pal.fracturedLight[Math.floor(h * pal.fracturedLight.length)]
              : pal.schistMid[0];
        } else if (sy >= -19.5) {
          // Mid weathered brown soil / rusty clay stratum
          col = h < 0.55
            ? pal.soilBrown[Math.floor(h * pal.soilBrown.length)]
            : h < 0.82
              ? pal.soilDark[Math.floor(h * pal.soilDark.length)]
              : pal.schistDark[0];
        } else if (sy >= -24.5) {
          // Secondary pale fractured stone band
          col = h < 0.45
            ? pal.paleStone[Math.floor(h * pal.paleStone.length)]
            : pal.schistMid[Math.floor(h * pal.schistMid.length)];
        } else {
          // Deep jagged Manhattan schist stalactites
          col = h < 0.78
            ? pal.schistDark[Math.floor(h * pal.schistDark.length)]
            : pal.paleStone[0];
        }

        grid.set(x, y, z, col);
      }

      // 2. Paint land surface details (Manhattan, Brooklyn DUMBO, Liberty Island)
      if (inManh) {
        const b = manhattanBounds(z);
        const nearEdge = (x - b.west < 1.5) || (b.east - x < 1.5) || z > 39.5;
        const h2 = hash2(x, z, 909);

        if (isInCentralPark(x, z)) {
          // Central Park turf (lake & Bow Bridge carved in landmarks.js)
          grid.set(x, STREET_Y, z, pal.grassFall[Math.floor(h2 * pal.grassFall.length)]);
        } else if (z > 34) {
          // Battery Park southern tip — stone promenade rim & green park lawns
          if (nearEdge) {
            grid.set(x, STREET_Y, z, pal.seawall[Math.floor(h2 * pal.seawall.length)]);
          } else {
            const onPath = Math.abs(x + 3) <= 1.2 || Math.abs(z - 37) <= 1.0;
            grid.set(x, STREET_Y, z, onPath
              ? pal.parkPath[Math.floor(h2 * pal.parkPath.length)]
              : pal.batteryGrass[Math.floor(h2 * pal.batteryGrass.length)]);
          }
        } else if (isInTimesSquarePlaza(x, z)) {
          // Times Square pedestrian bowtie plaza tiling
          const checker = ((x + z) & 1) === 0;
          grid.set(x, STREET_Y, z, checker ? pal.plazaTileA : pal.plazaTileB);
        } else if (isManhattanRoad(x, z)) {
          // Asphalt road with subtle dashed yellow centerlines & white crosswalks
          let roadCol = pal.asphalt[Math.floor(h2 * pal.asphalt.length)];
          let isAveCenter = false;
          for (const ax of AVENUES_X) {
            if (x === ax && ((z & 3) === 0 || (z & 3) === 1)) isAveCenter = true;
          }
          let nearIntersection = false;
          for (const sz of STREETS_Z) {
            if (Math.abs(z - sz) === 2) nearIntersection = true;
          }
          if (nearIntersection && ((x & 1) === 0)) {
            roadCol = pal.crosswalk;
          } else if (isAveCenter && !isOnBroadway(x, z)) {
            roadCol = pal.asphaltMarking;
          }
          grid.set(x, STREET_Y, z, roadCol);
        } else if (nearEdge) {
          // Seawall embankment
          grid.set(x, STREET_Y, z, pal.seawall[Math.floor(h2 * pal.seawall.length)]);
          grid.set(x, STREET_Y - 1, z, pal.seawall[1]);
          grid.set(x, STREET_Y - 2, z, pal.seawall[2]);
        } else {
          grid.set(x, STREET_Y, z, pal.sidewalk[Math.floor(h2 * pal.sidewalk.length)]);
        }
      } else if (inBk) {
        const b = brooklynBounds(z);
        const h2 = hash2(x, z, 811);
        const nearWater = (x - b.west) < 2.2;
        const inBridgePark = (x - b.west) < 6.5 && z >= 6 && z <= 34;
        const onCobbledStreet = (Math.abs(x - 59) <= 1.5 && z >= -14 && z <= 28)
                             || (Math.abs(z - 12) <= 1.5 && x >= b.west + 3 && x <= b.east - 2)
                             || (Math.abs(z - 25) <= 1.5 && x >= b.west + 3 && x <= b.east - 2);

        if (nearWater) {
          grid.set(x, STREET_Y, z, pal.seawall[Math.floor(h2 * pal.seawall.length)]);
          grid.set(x, STREET_Y - 1, z, pal.seawall[2]);
        } else if (inBridgePark && !onCobbledStreet) {
          const isPath = Math.abs(x - (b.west + 3.5)) < 1.0;
          grid.set(x, STREET_Y, z, isPath
            ? pal.parkPath[Math.floor(h2 * pal.parkPath.length)]
            : pal.grassFall[Math.floor(h2 * pal.grassFall.length)]);
        } else if (onCobbledStreet) {
          // Textured cobbled DUMBO street
          grid.set(x, STREET_Y, z, ((x * 3 + z * 5) & 1) === 0 ? pal.cobbleA : pal.cobbleB);
        } else {
          grid.set(x, STREET_Y, z, pal.sidewalk[Math.floor(h2 * pal.sidewalk.length)]);
        }
      } else if (inLib) {
        const h2 = hash2(x, z, 601);
        grid.set(x, STREET_Y, z, pal.batteryGrass[Math.floor(h2 * pal.batteryGrass.length)]);
        if (!isInLibertyIsland(x, z, 1.4)) {
          grid.set(x, STREET_Y, z, pal.seawall[1]);
          grid.set(x, STREET_Y - 1, z, pal.seawall[2]);
        }
      }
    }
  }

  // 3. Add Slivers of Roots Hanging Below Central Park (northern & flank strata)
  buildCentralParkRoots(grid, pal);

  // 4. Add Dark Pier Pilings beneath waterfront streets + Projecting Hudson, East River & DUMBO Piers
  buildPiersAndPilings(grid, pal);

  // 5. Add Warm Waterfront & Avenue Streetlamps
  buildStreetlamps(grid, pal);
}

function buildCentralParkRoots(grid, pal) {
  const cp = LANDMARKS.centralPark;
  // Roots emerging from soil layer beneath northern edge of Central Park and hanging down the cliff face
  const rootAnchors = [];
  for (let x = cp.x0 - 2; x <= cp.x1 + 2; x += 2) {
    // Northern cliff rim around z = -88..-91
    for (let z = -85; z >= -93; z--) {
      if (islandBasinSDF(x, z) > -1.0 && islandBasinSDF(x, z) < 1.2) {
        rootAnchors.push({ x, z, dirZ: -1, dirX: 0 });
        break;
      }
    }
  }
  // Also some exposed root slivers under the western and eastern rock flanks near Central Park latitude
  for (let z = cp.z0; z <= cp.z1; z += 5) {
    for (let x = -38; x >= -62; x--) {
      if (islandBasinSDF(x, z) > -1.5 && islandBasinSDF(x, z) < 1.2) {
        rootAnchors.push({ x, z, dirZ: 0, dirX: -1 });
        break;
      }
    }
  }

  for (let i = 0; i < rootAnchors.length; i++) {
    const a = rootAnchors[i];
    const r = hash2(a.x, a.z, 733 + i);
    const len = 6 + Math.floor(r * 11);
    let rx = a.x;
    let rz = a.z;
    for (let step = 0; step < len; step++) {
      const y = 1 - step;
      const sway = Math.round(Math.sin(step * 0.55 + i * 1.7) * 0.9);
      const cx = rx + (a.dirZ !== 0 ? sway : a.dirX * Math.floor(step / 5));
      const cz = rz + (a.dirX !== 0 ? sway : a.dirZ * Math.floor(step / 5));
      const col = pal.rootWood[(i + step) % pal.rootWood.length];
      grid.set(cx, y, cz, col);
      // Branch sliver
      if (step === Math.floor(len * 0.45) && r > 0.35) {
        for (let b = 1; b <= 4; b++) {
          grid.set(cx + (i % 2 === 0 ? 1 : -1), y - b, cz + a.dirZ, pal.rootWood[2]);
        }
      }
    }
  }
}

function buildPiersAndPilings(grid, pal) {
  // Helper to place a wooden finger pier projecting out over the water with dark pilings below
  const addPier = (x0, x1, z0, z1) => {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1);
    const az = Math.min(z0, z1), bz = Math.max(z0, z1);
    for (let x = ax; x <= bx; x++) {
      for (let z = az; z <= bz; z++) {
        const h = hash2(x, z, 401);
        grid.set(x, 2, z, pal.pierDeck[Math.floor(h * pal.pierDeck.length)]);
        // Dark pier pilings underneath in regular grid
        if (((x - ax) % 2 === 0) && ((z - az) % 2 === 0)) {
          for (let y = -5; y <= 1; y++) {
            grid.set(x, y, z, pal.pilingWood[(x + y) & 1]);
          }
        }
      }
    }
    // Warm pier-end bollard lamp
    const lx = Math.abs(x0) > Math.abs(x1) ? x0 : x1;
    const lz = Math.round((az + bz) * 0.5);
    grid.set(lx, 3, lz, pal.lampPost);
    grid.set(lx, 4, lz, pal.lampAmber);
  };

  // Hudson River (West side of Manhattan) piers — keep plenty of channel width for Staten Island Ferry
  const hudsonPierZs = [-42, -26, -12, 4, 18];
  for (const pz of hudsonPierZs) {
    const b = manhattanBounds(pz);
    if (!b) continue;
    const xStart = Math.floor(b.west);
    addPier(xStart - 7, xStart, pz - 1, pz + 1);
  }

  // East River (Lower Manhattan South Street Seaport piers, south of Brooklyn Bridge)
  const eastPierZs = [28, 8, -8, -24];
  for (const pz of eastPierZs) {
    const b = manhattanBounds(pz);
    if (!b) continue;
    const xStart = Math.ceil(b.east);
    addPier(xStart, xStart + 6, pz - 1, pz + 1);
  }

  // Brooklyn / DUMBO waterfront piers
  const bkPierZs = [4, 30];
  for (const pz of bkPierZs) {
    const b = brooklynBounds(pz);
    if (!b) continue;
    const xStart = Math.floor(b.west);
    addPier(xStart - 5, xStart, pz - 1, pz + 1);
  }

  // Liberty Island small ferry dock facing Manhattan (+X)
  addPier(LANDMARKS.liberty.x + 10, LANDMARKS.liberty.x + 14, LANDMARKS.liberty.cz - 2, LANDMARKS.liberty.cz + 1);

  // Dark pilings exposed beneath Manhattan & Brooklyn waterfront streets (seawall pilings)
  for (let z = -76; z <= 38; z += 2) {
    const mb = manhattanBounds(z);
    if (mb) {
      const wx = Math.floor(mb.west) - 1;
      const ex = Math.ceil(mb.east) + 1;
      for (let y = -5; y <= 2; y++) {
        grid.set(wx, y, z, pal.pilingWood[0]);
        grid.set(ex, y, z, pal.pilingWood[1]);
      }
    }
    const bb = brooklynBounds(z);
    if (bb) {
      const bx = Math.floor(bb.west) - 1;
      for (let y = -5; y <= 2; y++) {
        grid.set(bx, y, z, pal.pilingWood[0]);
      }
    }
  }
}

function buildStreetlamps(grid, pal) {
  // Manhattan avenue streetlamps
  for (const ax of AVENUES_X) {
    for (let z = -44; z <= 32; z += 7) {
      if (!isInManhattan(ax + 2, z, 2)) continue;
      if (isInCentralPark(ax + 2, z) || isInTimesSquarePlaza(ax + 2, z)) continue;
      const lx = ax + 2;
      // Don't put a lamp on top of a road
      if (isManhattanRoad(lx, z)) continue;
      grid.set(lx, STREET_Y + 1, z, pal.lampPost);
      grid.set(lx, STREET_Y + 2, z, pal.lampPost);
      grid.set(lx, STREET_Y + 3, z, pal.lampWarm);
    }
  }

  // Waterfront promenade warm lamps along Battery Park, Hudson, East River, and DUMBO park
  for (let z = -44; z <= 36; z += 5) {
    const mb = manhattanBounds(z);
    if (mb) {
      const wx = Math.round(mb.west + 1.2);
      const ex = Math.round(mb.east - 1.2);
      grid.set(wx, STREET_Y + 1, z, pal.lampPost);
      grid.set(wx, STREET_Y + 2, z, pal.lampAmber);
      grid.set(ex, STREET_Y + 1, z, pal.lampPost);
      grid.set(ex, STREET_Y + 2, z, pal.lampAmber);
    }
    const bb = brooklynBounds(z);
    if (bb && z >= -14 && z <= 36) {
      const bx = Math.round(bb.west + 1.4);
      grid.set(bx, STREET_Y + 1, z, pal.lampPost);
      grid.set(bx, STREET_Y + 2, z, pal.lampAmber);
    }
  }
}
