// ============================================================
// Iconic NYC Landmarks:
//  - Empire State Building (limestone shaft, setbacks, lit crown, mast)
//  - Chrysler Building (silver terraced arches, triangular windows, spire)
//  - One World Trade Center (square base, tapered triangular glass faces, antenna)
//  - Brooklyn Bridge (paired open Gothic arches, promenade, catenary cables,
//    vertical hangers, diagonal stays, amber lights)
//  - Statue of Liberty (high-res 0.5-unit sub-voxel copper sculpture with
//    7-ray crown, sculpted robe, tablet, raised lit torch) + Fort Wood star wall
//  - Times Square (Broadway diagonal, TKTS red steps, plaza, animated billboards)
//  - Central Park (elongated fall foliage, curving paths, lake, Bow Bridge)
//  - DUMBO Waterfront (brick warehouses, cobbled street, waterfront park)
// ============================================================
import * as THREE from 'three';
import { hash2, hash3, clamp, lerp } from './rng.js';
import { C, VoxelGrid } from './voxel.js';
import {
  STREET_Y, WATER_Y,
  LIBERTY_POS, OWTC_POS, BRIDGE_Z, BRIDGE_X0, BRIDGE_X1, BRIDGE_T1, BRIDGE_T2,
  ESB_POS, CHRYSLER_POS, TIMES_SQ_POS, CPARK_BOUNDS, BOW_BRIDGE,
  placeVoxelTree, bkWest, bkEast,
} from './layout.js';

// ============================================================
// 1. EMPIRE STATE BUILDING
// ============================================================
export function buildEmpireState(grid) {
  const cx = ESB_POS.x;
  const cz = ESB_POS.z;
  const baseY = STREET_Y + 1;

  // Helper to paint a limestone Art Deco tier with vertical window bands
  const buildTier = (rx, rz, y0, y1, litDensity = 0.55) => {
    for (let y = y0; y <= y1; y++) {
      const isBand = (y - y0) % 2 === 0;
      for (let dz = -rz; dz <= rz; dz++) {
        for (let dx = -rx; dx <= rx; dx++) {
          const onX = Math.abs(dx) === rx;
          const onZ = Math.abs(dz) === rz;
          const isEdge = onX || onZ;
          const isCorner = onX && onZ;
          if (!isEdge) {
            if (y === y1) grid.set(cx + dx, y, cz + dz, C.LIMESTONE_DARK);
            else if (Math.abs(dx) === rx - 1 || Math.abs(dz) === rz - 1) grid.set(cx + dx, y, cz + dz, C.LIMESTONE_DARK);
            continue;
          }
          // Vertical Art Deco recessed window stripes along facades
          let id = C.LIMESTONE;
          if (isCorner) {
            id = C.LIMESTONE_PALE;
          } else {
            const coord = onX ? dz : dx;
            const isWindowCol = Math.abs(coord) % 2 === 1;
            if (isWindowCol && isBand) {
              const h = hash3(cx + dx, y, cz + dz);
              if (h < litDensity) {
                id = h < litDensity * 0.55 ? C.WIN_WARM : (h < litDensity * 0.85 ? C.WIN_CREAM : C.WIN_AMBER);
              } else {
                id = C.GLASS_DARK;
              }
            } else if (isWindowCol) {
              id = C.LIMESTONE_DARK;
            } else {
              id = C.LIMESTONE_PALE;
            }
          }
          grid.set(cx + dx, y, cz + dz, id);
        }
      }
    }
  };

  // Stepped Art Deco massing (sculpted height so full mast fits cleanly inside square diorama frame)
  buildTier(6, 5, baseY,      baseY + 8,  0.52); // Podium
  buildTier(5, 4, baseY + 9,  baseY + 18, 0.50); // Lower setbacks
  buildTier(4, 4, baseY + 19, baseY + 44, 0.56); // Main iconic limestone shaft
  // Classic ESB recessed side notches (vertical fins)
  for (let y = baseY + 19; y <= baseY + 44; y++) {
    grid.set(cx - 4, y, cz, y % 2 === 0 ? C.WIN_CREAM : C.LIMESTONE_DARK);
    grid.set(cx + 4, y, cz, y % 2 === 0 ? C.WIN_CREAM : C.LIMESTONE_DARK);
  }
  buildTier(3, 3, baseY + 45, baseY + 55, 0.62); // Upper shoulders
  buildTier(2, 2, baseY + 56, baseY + 62, 0.72); // 86th floor observatory base

  // Illuminated Art Deco Crown & Mooring Mast (lit warm gold/cream)
  for (let y = baseY + 63; y <= baseY + 67; y++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        const onPerim = Math.abs(dx) === 2 || Math.abs(dz) === 2 || (Math.abs(dx) === 1 && Math.abs(dz) === 1);
        const id = onPerim ? (y === baseY + 64 || y === baseY + 66 ? C.CROWN_ESB : C.CROWN_ESB_GOLD) : C.LIMESTONE_PALE;
        grid.set(cx + dx, y, cz + dz, id);
      }
    }
  }
  // Upper crown collar
  for (let y = baseY + 68; y <= baseY + 72; y++) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) === 1 && Math.abs(dz) === 1 && y > baseY + 70) continue;
        const id = (dx === 0 || dz === 0) ? C.CROWN_ESB : C.LIMESTONE_PALE;
        grid.set(cx + dx, y, cz + dz, id);
      }
    }
  }
  // Slim mast + glowing tip beacon (reaches Y ≈ 92)
  for (let y = baseY + 73; y <= baseY + 87; y++) {
    grid.set(cx, y, cz, y >= baseY + 85 ? C.BEACON_RED : (y % 4 === 0 ? C.BEACON_WHITE : C.CHRYSLER_BRIGHT));
  }
}

// ============================================================
// 2. CHRYSLER BUILDING
// ============================================================
export function buildChrysler(grid) {
  const cx = CHRYSLER_POS.x;
  const cz = CHRYSLER_POS.z;
  const baseY = STREET_Y + 1;

  const buildBox = (r, y0, y1, litRate) => {
    for (let y = y0; y <= y1; y++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const onX = Math.abs(dx) === r;
          const onZ = Math.abs(dz) === r;
          if (!onX && !onZ) {
            if (y === y1) grid.set(cx + dx, y, cz + dz, C.LIMESTONE_DARK);
            continue;
          }
          const isCorner = onX && onZ;
          let id = C.LIMESTONE_PALE;
          if (isCorner) {
            id = C.CONCRETE_DARK; // Art Deco dark corner accent bands
          } else if (y % 2 === 0 && (Math.abs(dx) + Math.abs(dz)) % 2 === 1) {
            const h = hash3(cx + dx, y, cz + dz);
            id = h < litRate ? (h < litRate * 0.6 ? C.WIN_CREAM : C.WIN_WARM) : C.GLASS_DARK;
          }
          grid.set(cx + dx, y, cz + dz, id);
        }
      }
    }
  };

  buildBox(5, baseY,      baseY + 8,  0.48);
  buildBox(4, baseY + 9,  baseY + 20, 0.50);
  buildBox(3, baseY + 21, baseY + 45, 0.55);

  // Iconic silver sunburst terraced crown with stacked triangular lit windows
  const crownTiers = [
    { y0: baseY + 46, h: 4, r: 3, winOffset: 0 },
    { y0: baseY + 50, h: 4, r: 3, winOffset: 1 },
    { y0: baseY + 54, h: 4, r: 2, winOffset: 0 },
    { y0: baseY + 58, h: 4, r: 2, winOffset: 1 },
    { y0: baseY + 62, h: 4, r: 1, winOffset: 0 },
  ];
  for (const tier of crownTiers) {
    for (let dy = 0; dy < tier.h; dy++) {
      const y = tier.y0 + dy;
      const r = tier.r;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const ax = Math.abs(dx);
          const az = Math.abs(dz);
          if (dy >= tier.h - 1 && ax === r && az === r && r >= 2) continue;
          const onEdge = ax === r || az === r;
          if (!onEdge && dy < tier.h - 1) continue;
          const isMidFace = (ax === r && az <= Math.max(0, r - 1 - Math.floor(dy / 2))) ||
                            (az === r && ax <= Math.max(0, r - 1 - Math.floor(dy / 2)));
          let id = C.CHRYSLER_METAL;
          if (dy === 0) id = C.CHRYSLER_BRIGHT;
          else if (isMidFace && (dy === 1 || (dy === 2 && (dx === 0 || dz === 0)))) {
            id = C.CROWN_CHRYSLER;
          } else if (dy === tier.h - 1) {
            id = C.CHRYSLER_BRIGHT;
          }
          grid.set(cx + dx, y, cz + dz, id);
        }
      }
    }
  }
  // Narrow stainless-steel spire (reaches Y ≈ 83)
  for (let y = baseY + 66; y <= baseY + 78; y++) {
    grid.set(cx, y, cz, y >= baseY + 77 ? C.BEACON_WHITE : C.CHRYSLER_BRIGHT);
  }
}

// ============================================================
// 3. ONE WORLD TRADE CENTER
//    Square base -> tapered triangular glass faces -> slender antenna
// ============================================================
export function buildOneWTC(grid) {
  const cx = OWTC_POS.x;
  const cz = OWTC_POS.z;
  const baseY = STREET_Y + 1;

  // Square glass-fin podium base (9x9, 10 high)
  for (let y = baseY; y <= baseY + 9; y++) {
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const onEdge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
        if (!onEdge && y < baseY + 9) continue;
        const fin = ((dx + dz) & 1) === 0;
        const id = y === baseY + 9 ? C.GLASS_STEEL : (fin ? C.GLASS_BLUE : C.GLASS_DARK);
        grid.set(cx + dx, y, cz + dz, id);
      }
    }
  }

  // Tapered triangular chamfered glass shaft (56 voxels tall)
  // Cross-section is the exact intersection of an axis-aligned square (radius R1)
  // and a 45°-rotated square (L1 radius R2), smoothly morphing from square at bottom
  // to rotated square at top -> produces the real 8 alternating triangular facets!
  const shaftH = 47;
  for (let dy = 0; dy < shaftH; dy++) {
    const u = dy / (shaftH - 1);
    const y = baseY + 10 + dy;
    const rSquare = lerp(4.35, 3.05, u);
    const rDiag   = lerp(7.9,  3.20, u);
    for (let dz = -5; dz <= 5; dz++) {
      for (let dx = -5; dx <= 5; dx++) {
        const maxC = Math.max(Math.abs(dx), Math.abs(dz));
        const manh = Math.abs(dx) + Math.abs(dz);
        if (maxC <= rSquare && manh <= rDiag) {
          const isOuter =
            (Math.max(Math.abs(dx) + 1, Math.abs(dz)) > rSquare || Math.abs(dx) + 1 + Math.abs(dz) > rDiag) ||
            (Math.max(Math.abs(dx), Math.abs(dz) + 1) > rSquare || Math.abs(dx) + Math.abs(dz) + 1 > rDiag);
          if (!isOuter && dy < shaftH - 1) continue;

          const onDiagFace = (rDiag - manh) < (rSquare - maxC) + 0.55;
          let id;
          if (dy === shaftH - 1) {
            id = C.CHRYSLER_BRIGHT;
          } else if (dy % 6 === 0 && hash3(cx + dx, y, cz + dz) < 0.28) {
            id = C.WIN_COOL;
          } else if (dy % 3 === 1 && hash3(cx + dx, y, cz + dz) < 0.18) {
            id = C.WIN_CREAM;
          } else {
            id = onDiagFace ? C.GLASS_ICE : C.GLASS_BLUE;
            if (dy % 4 === 0 && !onDiagFace) id = C.GLASS_STEEL;
          }
          grid.set(cx + dx, y, cz + dz, id);
        }
      }
    }
  }

  // Communication ring & lit spire crown
  const roofY = baseY + 10 + shaftH;
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dz * dz <= 4.5) {
        const isRing = dx * dx + dz * dz >= 2;
        grid.set(cx + dx, roofY, cz + dz, isRing ? C.CROWN_CHRYSLER : C.CHRYSLER_METAL);
        if (dx * dx + dz * dz <= 2) grid.set(cx + dx, roofY + 1, cz + dz, C.CHRYSLER_BRIGHT);
      }
    }
  }
  // Slender antenna spire (reaches Y ≈ 77)
  for (let y = roofY + 2; y <= roofY + 15; y++) {
    const id = y >= roofY + 14 ? C.BEACON_WHITE : (y === roofY + 10 ? C.BEACON_RED : C.CHRYSLER_BRIGHT);
    grid.set(cx, y, cz, id);
  }
}

// ============================================================
// 4. BROOKLYN BRIDGE (Voxel stone towers with paired open Gothic arches
//    + roadway + raised promenade + fine 3D catenary suspension cables,
//    vertical hangers, diagonal stays, and amber lamps)
// ============================================================
export function buildBrooklynBridge(grid) {
  const bz = BRIDGE_Z;
  const deckY = STREET_Y + 6; // High clear span above East River (Y=10)
  const towerH = 26;          // Tower crown at Y = 30

  // Helper: build one stone Gothic tower with PAIRED OPEN POINTED ARCHES
  const buildTower = (tx) => {
    // River granite caisson pier foundation (X: tx-2..tx+2, Z: bz-5..bz+5)
    for (let y = WATER_Y - 2; y <= deckY - 1; y++) {
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) === 2 && Math.abs(dz) === 5 && y > WATER_Y + 1) continue;
          const col = y <= WATER_Y + 1 ? C.GRANITE_DARK : (y === deckY - 1 ? C.GRANITE_LIGHT : C.GRANITE_BRIDGE);
          grid.set(tx + dx, y, bz + dz, col);
        }
      }
    }

    // Upper tower body (deckY .. deckY + towerH - 6) with TWO side-by-side OPEN GOTHIC ARCHES
    // Bridge runs along X, so the tower's broad face spans Z (bz-5 .. bz+5)
    // Three vertical piers at dz = -5..-4 (north), dz = -1..+1 (center), dz = +4..+5 (south)
    // Two open arch bays at dz = -3..-2 and dz = +2..+3!
    const topY = WATER_Y + towerH;
    for (let y = deckY; y <= topY; y++) {
      const hAboveDeck = y - deckY;
      for (let dz = -5; dz <= 5; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          // Pointed Gothic arch cutout in both bays (dz in [-3,-2] and [+2,+3])
          const inNorthBay = dz === -3 || dz === -2;
          const inSouthBay = dz === 2 || dz === 3;
          let openArch = false;
          if (inNorthBay || inSouthBay) {
            if (hAboveDeck >= 1 && hAboveDeck <= 12) {
              openArch = true;
            } else if (hAboveDeck === 13) {
              // Pointed Gothic apex: narrow to 1 voxel at inner edge
              openArch = (dz === -2 || dz === 2);
            }
          }
          if (openArch) continue;

          // Buttress step-outs at pier columns
          let id = C.GRANITE_BRIDGE;
          if (y === topY || y === topY - 1) id = C.GRANITE_LIGHT; // Heavy stone cornice
          else if ((y - deckY) % 4 === 0) id = C.GRANITE_DARK;    // Masonry courses
          else if (Math.abs(dz) === 5 || dz === 0) id = C.GRANITE_LIGHT;
          grid.set(tx + dx, y, bz + dz, id);
        }
      }
      // Subtle stepped buttress pilasters on outer X faces of the 3 main piers
      if (y <= topY - 2) {
        for (const pz of [-5, 0, 5]) {
          grid.set(tx - 2, y, bz + pz, y % 5 === 0 ? C.GRANITE_DARK : C.GRANITE_BRIDGE);
          grid.set(tx + 2, y, bz + pz, y % 5 === 0 ? C.GRANITE_DARK : C.GRANITE_BRIDGE);
        }
      }
    }
    // Decorative cornice overhang at top of tower
    for (let dz = -5; dz <= 5; dz++) {
      grid.set(tx - 2, topY, bz + dz, C.GRANITE_LIGHT);
      grid.set(tx + 2, topY, bz + dz, C.GRANITE_LIGHT);
    }
    // Warm amber uplights nestled in the Gothic arches
    grid.set(tx, deckY + 14, bz - 2, C.BRIDGE_LAMP);
    grid.set(tx, deckY + 14, bz + 2, C.BRIDGE_LAMP);
    // Aviation beacon on tower top
    grid.set(tx, topY + 1, bz, C.BRIDGE_LAMP);
  };

  buildTower(BRIDGE_T1);
  buildTower(BRIDGE_T2);

  // Masonry stone anchorages at Manhattan & Brooklyn approaches
  const buildAnchorage = (ax) => {
    for (let y = STREET_Y; y <= deckY - 1; y++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const arch = (Math.abs(dz) <= 1 && y >= STREET_Y + 1 && y <= deckY - 3);
          if (arch) continue;
          grid.set(ax + dx, y, bz + dz, y === deckY - 1 ? C.GRANITE_LIGHT : C.GRANITE_BRIDGE);
        }
      }
    }
  };
  buildAnchorage(BRIDGE_X0);
  buildAnchorage(BRIDGE_X1);

  // Roadway deck + raised central wooden promenade + ramps down to streets
  for (let x = BRIDGE_X0 - 5; x <= BRIDGE_X1 + 6; x++) {
    let yDeck = deckY;
    if (x < BRIDGE_X0) {
      const t = (BRIDGE_X0 - x) / 6;
      yDeck = Math.round(lerp(deckY, STREET_Y + 1, t));
    } else if (x > BRIDGE_X1) {
      const t = (x - BRIDGE_X1) / 7;
      yDeck = Math.round(lerp(deckY, STREET_Y + 1, t));
    } else {
      // Subtle graceful arch camber across the main river span
      const mid = (BRIDGE_T1 + BRIDGE_T2) * 0.5;
      const half = (BRIDGE_X1 - BRIDGE_X0) * 0.5;
      const u = (x - mid) / half;
      yDeck = deckY + Math.round((1 - u * u) * 1.4);
    }

    // Steel truss underside + asphalt roadways (dz = -3,-2 and +2,+3)
    for (let dz = -3; dz <= 3; dz++) {
      const isRoad = Math.abs(dz) >= 2;
      const isPromenade = Math.abs(dz) <= 1;
      // Don't overwrite tower piers at the exact pier Z positions
      const atTower = (Math.abs(x - BRIDGE_T1) <= 1 || Math.abs(x - BRIDGE_T2) <= 1);
      if (atTower && Math.abs(dz) <= 1) {
        grid.set(x, yDeck + 1, bz + dz, C.PIER_WOOD);
        continue;
      }
      grid.set(x, yDeck - 1, bz + dz, C.IRON_DARK);
      if (isRoad) {
        grid.set(x, yDeck, bz + dz, C.ASPHALT);
      } else if (isPromenade) {
        // Raised pedestrian promenade one voxel above roadway
        grid.set(x, yDeck, bz + dz, C.IRON_DARK);
        grid.set(x, yDeck + 1, bz + dz, dz === 0 ? C.PIER_WOOD : C.GRANITE_LIGHT);
      }
    }

  // Subtle deck rail posts (delicate amber lamps are rendered as crisp small bulbs in buildBrooklynBridgeCables)
    if (x >= BRIDGE_X0 && x <= BRIDGE_X1 && (x - BRIDGE_X0) % 5 === 0) {
      if (Math.abs(x - BRIDGE_T1) > 2 && Math.abs(x - BRIDGE_T2) > 2) {
        grid.set(x, yDeck + 1, bz - 4, C.IRON_DARK);
        grid.set(x, yDeck + 1, bz + 4, C.IRON_DARK);
      }
    }
  }
}

// Crisp 3D suspension cables, vertical hangers, diagonal Roebling stays, and cable necklace lights
export function buildBrooklynBridgeCables() {
  const group = new THREE.Group();
  const bz = BRIDGE_Z + 0.5;
  const deckBase = STREET_Y + 6.5;
  const towerTopY = WATER_Y + 26.2;
  const t1 = BRIDGE_T1 + 0.5;
  const t2 = BRIDGE_T2 + 0.5;
  const x0 = BRIDGE_X0 - 1.5;
  const x1 = BRIDGE_X1 + 2.5;

  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    roughness: 0.45,
    metalness: 0.65,
  });
  const stayMat = new THREE.MeshStandardMaterial({
    color: 0x5d687b,
    roughness: 0.5,
    metalness: 0.5,
  });
  const bulbMat = new THREE.MeshBasicMaterial({
    color: 0xffc670,
    toneMapped: false,
  });

  // Catenary cable height profile along X
  const cableY = (x) => {
    if (x <= t1) {
      const u = clamp((x - x0) / (t1 - x0), 0, 1);
      return lerp(deckBase + 1.5, towerTopY, Math.pow(u, 1.75));
    } else if (x >= t2) {
      const u = clamp((x1 - x) / (x1 - t2), 0, 1);
      return lerp(deckBase + 1.5, towerTopY, Math.pow(u, 1.75));
    } else {
      const mid = (t1 + t2) * 0.5;
      const half = (t2 - t1) * 0.5;
      const u = (x - mid) / half; // -1..1
      return lerp(deckBase + 3.2, towerTopY, u * u);
    }
  };

  const deckAt = (x) => {
    const mid = (t1 + t2) * 0.5;
    const half = (x1 - x0) * 0.5;
    const u = clamp((x - mid) / half, -1, 1);
    return deckBase + (1 - u * u) * 1.4;
  };

  // Helper to add a sharp rectangular beam/wire between two 3D points (voxel-clean aesthetic)
  const beamGeo = new THREE.BoxGeometry(1, 1, 1);
  const wireMatrices = [];
  const stayMatrices = [];
  const bulbMatrices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();

  const pushBeam = (arr, ax, ay, az, bx, by, bzPt, thickness) => {
    tmpA.set(ax, ay, az);
    tmpB.set(bx, by, bzPt);
    tmpDir.subVectors(tmpB, tmpA);
    const len = tmpDir.length();
    if (len < 0.05) return;
    tmpMid.addVectors(tmpA, tmpB).multiplyScalar(0.5);
    tmpDir.divideScalar(len);
    tmpQ.setFromUnitVectors(up, tmpDir);
    tmpS.set(thickness, len, thickness);
    const m = new THREE.Matrix4().compose(tmpMid, tmpQ, tmpS);
    arr.push(m);
  };

  // Four main suspension cables (outer north/south + inner promenade pair)
  const cableZOffsets = [-3.6, -1.2, 1.2, 3.6];
  const steps = 46;
  for (const dz of cableZOffsets) {
    const z = bz + dz;
    const isOuter = Math.abs(dz) > 2;
    for (let i = 0; i < steps; i++) {
      const xa = lerp(x0, x1, i / steps);
      const xb = lerp(x0, x1, (i + 1) / steps);
      pushBeam(wireMatrices, xa, cableY(xa), z, xb, cableY(xb), z, isOuter ? 0.34 : 0.24);
      // Warm amber necklace lights along outer suspension cables + deck rail lamps
      if (isOuter && i % 2 === 1 && i > 1 && i < steps - 1) {
        const xm = (xa + xb) * 0.5;
        const ym = cableY(xm) + 0.36;
        bulbMatrices.push(new THREE.Matrix4().compose(
          new THREE.Vector3(xm, ym, z),
          new THREE.Quaternion(),
          new THREE.Vector3(0.30, 0.30, 0.30)
        ));
      }
      if (isOuter && i % 5 === 2 && i > 2 && i < steps - 2) {
        const xm = (xa + xb) * 0.5;
        if (Math.abs(xm - t1) > 2.2 && Math.abs(xm - t2) > 2.2) {
          bulbMatrices.push(new THREE.Matrix4().compose(
            new THREE.Vector3(xm, deckAt(xm) + 1.85, z),
            new THREE.Quaternion(),
            new THREE.Vector3(0.42, 0.42, 0.42)
          ));
        }
      }
    }

    // Vertical suspender hangers
    for (let x = x0 + 2; x <= x1 - 2; x += 2.0) {
      if (Math.abs(x - t1) < 1.8 || Math.abs(x - t2) < 1.8) continue;
      const cy = cableY(x);
      const dy = deckAt(x);
      if (cy - dy > 1.2) {
        pushBeam(stayMatrices, x, dy, z, x, cy, z, 0.11);
      }
    }

    // Signature Roebling diagonal stays fanning out from both stone towers
    for (const tx of [t1, t2]) {
      const topAnchorY = towerTopY - 0.6;
      const offsets = [-9, -6.5, -4, 4, 6.5, 9];
      for (const ox of offsets) {
        const destX = tx + ox;
        if (destX < x0 + 1 || destX > x1 - 1) continue;
        pushBeam(stayMatrices, tx, topAnchorY, z, destX, deckAt(destX) + 0.4, z, 0.10);
      }
    }
  }

  const makeInst = (mats, material) => {
    const im = new THREE.InstancedMesh(beamGeo, material, mats.length);
    for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
    im.instanceMatrix.needsUpdate = true;
    return im;
  };

  group.add(makeInst(wireMatrices, cableMat));
  group.add(makeInst(stayMatrices, stayMat));
  group.add(makeInst(bulbMatrices, bulbMat));

  return group;
}

// ============================================================
// 5. STATUE OF LIBERTY + FORT WOOD (Star-shaped walls + stone pedestal
//    + high-precision 0.5-unit sub-voxel oxidized copper sculpture)
// ============================================================
export function buildLibertyIsland(grid) {
  const cx = LIBERTY_POS.x;
  const cz = LIBERTY_POS.z;
  const baseY = STREET_Y;

  // Star-shaped Fort Wood walls (11-point star bastion)
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      const dist = Math.hypot(dx, dz);
      const ang = Math.atan2(dz, dx);
      const starR = 6.6 + 1.9 * Math.cos(11 * ang);
      if (dist <= starR) {
        const isWall = dist >= starR - 1.5;
        if (isWall) {
          for (let y = baseY + 1; y <= baseY + 4; y++) {
            grid.set(cx + dx, y, cz + dz, y === baseY + 4 ? C.GRANITE_LIGHT : C.GRANITE_BRIDGE);
          }
        } else {
          grid.set(cx + dx, baseY + 1, cz + dz, C.PLAZA_TILE);
          grid.set(cx + dx, baseY + 2, cz + dz, C.GRANITE_DARK);
        }
      }
    }
  }

  // Stepped classical stone pedestal (Y = baseY+3 .. baseY+14)
  for (let y = baseY + 3; y <= baseY + 6; y++) {
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        grid.set(cx + dx, y, cz + dz, y === baseY + 6 ? C.LIMESTONE_PALE : C.GRANITE_BRIDGE);
      }
    }
  }
  for (let y = baseY + 7; y <= baseY + 13; y++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
        let id = isCorner ? C.LIMESTONE_PALE : C.LIMESTONE;
        if (y === baseY + 13) id = C.LIMESTONE_PALE;
        else if (y === baseY + 11 && !isCorner) id = C.GRANITE_DARK; // colonnade niche
        grid.set(cx + dx, y, cz + dz, id);
      }
    }
  }
  // Subtle warm uplight blocks on pedestal terrace corners
  grid.set(cx - 3, baseY + 7, cz + 3, C.BRIDGE_LAMP);
  grid.set(cx + 3, baseY + 7, cz + 3, C.BRIDGE_LAMP);
  grid.set(cx - 3, baseY + 7, cz - 3, C.BRIDGE_LAMP);
  grid.set(cx + 3, baseY + 7, cz - 3, C.BRIDGE_LAMP);

  // Small harbor promenade trees around Liberty Island perimeter
  const treeCoords = [[-7, -5], [6, -6], [7, 2], [-7, 5]];
  treeCoords.forEach(([ox, oz], idx) => {
    placeVoxelTree(grid, cx + ox, cz + oz, baseY, 1, 500 + idx, false);
  });
}

// High-detail sculpted sub-voxel Statue of Liberty (0.5-unit voxels!)
// Angled slightly southeast-south so face, 7-ray crown, tablet, and raised torch
// read clearly from the primary harbor camera orbit.
export function buildStatueOfLibertyMesh() {
  const sg = new VoxelGrid(-14, 14, 0, 52, -14, 14);

  // Helper to paint oxidized copper with sculptural highlight/shadow tones
  const setCopper = (x, y, z, shade = 0) => {
    const id = shade > 0 ? C.COPPER_LIGHT : (shade < 0 ? C.COPPER_DARK : C.COPPER_MAIN);
    sg.set(x, y, z, id);
  };

  // 1. Plinth top (y = 0..2)
  sg.fillBox(-4, 0, -4, 4, 1, 4, C.LIMESTONE_PALE);

  // 2. Sculpted flowing robe (y = 2..26) with draped folds and waist taper
  for (let y = 2; y <= 26; y++) {
    const u = (y - 2) / 24; // 0 = hem, 1 = shoulders
    // Broad flaring hem -> slender waist at u=0.68 -> broad shoulders at u=0.95
    let rx, rz;
    if (u < 0.68) {
      const k = u / 0.68;
      rx = lerp(4.4, 2.5, k);
      rz = lerp(3.9, 2.2, k);
    } else {
      const k = (u - 0.68) / 0.32;
      rx = lerp(2.5, 3.6, k);
      rz = lerp(2.2, 2.4, k);
    }
    for (let z = -5; z <= 5; z++) {
      for (let x = -5; x <= 5; x++) {
        // Diagonal toga folds across torso/skirt
        const fold = Math.sin(x * 1.15 + y * 0.35 + z * 0.7) * 0.38;
        const d = (x * x) / (rx * rx) + (z * z) / (rz * rz);
        if (d <= 1.0 + fold * 0.16) {
          const shade = fold > 0.18 ? 1 : (fold < -0.18 ? -1 : 0);
          setCopper(x, y, z, shade);
        }
      }
    }
  }

  // Draped shoulder sash (diagonal fold across front +Z)
  for (let i = -3; i <= 3; i++) {
    setCopper(i, 21 + Math.round(i * 0.6), 3, 1);
    setCopper(i, 20 + Math.round(i * 0.6), 3, 1);
  }

  // 3. Neck & Head (facing +Z toward harbor camera!)
  sg.fillBox(-1, 27, -1, 1, 28, 1, C.COPPER_DARK); // Neck
  for (let y = 29; y <= 34; y++) {
    for (let z = -2; z <= 2; z++) {
      for (let x = -2; x <= 2; x++) {
        if (x * x + z * z <= 5.2) {
          setCopper(x, y, z, z > 0 ? 1 : 0);
        }
      }
    }
  }
  // Sculpted classical face on +Z side (brow ridge, nose bridge, cheek highlights — no blocky dark eyes)
  setCopper(0, 31, 3, 1);   // classical nose bridge
  setCopper(-1, 33, 2, 1);  // brow ridge
  setCopper(0, 33, 2, 1);
  setCopper(1, 33, 2, 1);
  setCopper(0, 29, 2, 1);   // chin
  setCopper(-2, 30, 1, -1); // sculpted hair waves
  setCopper(2, 30, 1, -1);
  setCopper(-2, 31, 0, -1);
  setCopper(2, 31, 0, -1);

  // 4. Iconic 7-Ray Crown (fanning clearly above brow so all 7 spikes read!)
  // Crown band
  for (let x = -2; x <= 2; x++) {
    setCopper(x, 34, 2, 1);
    setCopper(x, 34, 1, 1);
  }
  const rayAngles = [-72, -48, -24, 0, 24, 48, 72];
  for (const deg of rayAngles) {
    const rad = (deg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = Math.cos(rad);
    for (let step = 1; step <= 5; step++) {
      const rx = Math.round(dx * (1.8 + step * 1.15));
      const ry = Math.round(33.5 + dy * (1.4 + step * 1.15));
      const rz = step <= 2 ? 2 : 1;
      setCopper(rx, ry, rz, 1);
    }
  }

  // 5. Left Arm (at +X when facing +Z) cradling the rectangular Tablet
  for (let y = 19; y <= 25; y++) {
    setCopper(4, y, 1, 0);
    setCopper(4, y, 2, 1);
  }
  // Sculpted Tablet held at slight angle against left side (+X, +Z)
  for (let dy = 0; dy <= 7; dy++) {
    for (let dw = 0; dw <= 3; dw++) {
      const tx = 4 + Math.round(dw * 0.7);
      const ty = 19 + dy;
      const tz = 2 + Math.round((3 - dw) * 0.45);
      setCopper(tx, ty, tz, dw === 0 || dw === 3 || dy === 0 || dy === 7 ? 1 : -1);
    }
  }

  // 6. Right Arm (at -X when facing +Z) raised high holding the Lit Torch!
  // Upper arm & forearm ascending from shoulder (-3, 25, 0) up to (-5, 42, 1)
  for (let step = 0; step <= 18; step++) {
    const u = step / 18;
    const ax = Math.round(lerp(-3.2, -5.2, u));
    const ay = Math.round(lerp(25, 42, u));
    const az = Math.round(lerp(0, 1.2, u));
    setCopper(ax, ay, az, 1);
    setCopper(ax + 1, ay, az, 0);
    if (step < 10) setCopper(ax, ay, az - 1, -1); // sleeve drapery
  }

  // Torch handle, viewing balcony & glowing golden flame (y = 42..50)
  const tx = -5, tz = 1;
  for (let y = 42; y <= 44; y++) {
    sg.set(tx, y, tz, C.COPPER_DARK);
  }
  // Torch gallery collar
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      sg.set(tx + dx, 45, tz + dz, C.GOLD_TORCH);
    }
  }
  // Bright golden-amber torch flame (blooming beacon!)
  sg.set(tx, 46, tz, C.TORCH_FLAME);
  sg.set(tx - 1, 46, tz, C.TORCH_FLAME);
  sg.set(tx + 1, 46, tz, C.TORCH_FLAME);
  sg.set(tx, 46, tz - 1, C.TORCH_FLAME);
  sg.set(tx, 46, tz + 1, C.TORCH_FLAME);
  sg.set(tx, 47, tz, C.TORCH_FLAME);
  sg.set(tx, 48, tz, C.TORCH_FLAME);
  sg.set(tx, 49, tz, C.TORCH_FLAME);

  const built = sg.buildMeshes();
  const group = new THREE.Group();
  group.add(built.matteMesh, built.glassMesh, built.emissiveMesh);

  // Scale 0.52 so total height is ~26 world voxels above pedestal (torch reaches Y ≈ 44!)
  group.scale.setScalar(0.52);
  group.position.set(LIBERTY_POS.x + 0.5, STREET_Y + 14.0, LIBERTY_POS.z + 0.5);
  // Angle slightly east-southeast (0.36 rad) so face, torch arm (-X), and tablet (+X)
  // open squarely toward the harbor camera!
  group.rotation.y = 0.36;

  return {
    group,
    torchWorldPos: new THREE.Vector3(
      LIBERTY_POS.x + 0.5 + (-5 * Math.cos(0.36) + 1 * Math.sin(0.36)) * 0.52,
      STREET_Y + 14.0 + 47.5 * 0.52,
      LIBERTY_POS.z + 0.5 + (5 * Math.sin(0.36) + 1 * Math.cos(0.36)) * 0.52
    ),
  };
}

// ============================================================
// 6. TIMES SQUARE (Broadway diagonal, TKTS red steps, pedestrian plaza,
//    glowing stacked billboards + dynamic animated LED screens)
// ============================================================
export function buildTimesSquare(grid) {
  const cx = TIMES_SQ_POS.x;
  const cz = TIMES_SQ_POS.z;
  const y0 = STREET_Y;

  // Carve Broadway's diagonal pedestrian plaza from (cx-4, cz-11) to (cx+4, cz+11)
  for (let dz = -11; dz <= 11; dz++) {
    const diagX = cx + Math.round(dz * 0.32);
    for (let dx = -3; dx <= 3; dx++) {
      const x = diagX + dx;
      const z = cz + dz;
      // Clear any pre-existing buildings in the plaza corridor
      for (let y = y0 + 1; y <= y0 + 55; y++) grid.set(x, y, z, 0);
      const isEdge = Math.abs(dx) === 3;
      grid.set(x, y0, z, isEdge ? C.ASPHALT : C.PLAZA_TILE);
    }
  }

  // Iconic TKTS glowing Red Steps rising toward the north (dz = -4..-1)
  const stepBaseX = cx - 1;
  const stepBaseZ = cz - 1;
  for (let row = 0; row < 4; row++) {
    for (let w = -2; w <= 2; w++) {
      for (let h = 1; h <= row + 1; h++) {
        grid.set(stepBaseX + w, y0 + h, stepBaseZ - row, C.RED_STEPS);
      }
    }
  }
  // Glowing glass booth behind TKTS steps
  for (let w = -2; w <= 2; w++) {
    grid.set(stepBaseX + w, y0 + 5, stepBaseZ - 4, C.BILL_WHITE);
  }

  // Towering billboard-wrapped Times Square buildings flanking the bowtie plaza
  // Only the plaza-facing inner walls carry colored billboards; outer sides stay architectural!
  const buildBillTower = (bx, bz, rx, rz, h, seed, billFace) => {
    const billColors = [C.BILL_CYAN, C.BILL_MAGENTA, C.BILL_GOLD, C.BILL_RED, C.BILL_WHITE];
    for (let y = y0 + 1; y <= y0 + h; y++) {
      for (let dz = -rz; dz <= rz; dz++) {
        for (let dx = -rx; dx <= rx; dx++) {
          const onX = Math.abs(dx) === rx;
          const onZ = Math.abs(dz) === rz;
          if (!onX && !onZ && y < y0 + h) continue;
          let id = C.CONCRETE_DARK;
          const facesPlaza =
            (billFace === 'E' && dx === rx) ||
            (billFace === 'W' && dx === -rx) ||
            (billFace === 'N' && dz === -rz) ||
            (billFace === 'S' && dz === rz) ||
            (billFace === 'NS' && onZ);
          if (facesPlaza && y >= y0 + 3 && y <= y0 + Math.min(h - 3, 18)) {
            const panelRow = Math.floor((y - y0) / 4);
            const isBorder = (y - y0) % 4 === 0 || (onX && onZ);
            if (!isBorder) {
              const ci = Math.floor(hash3(bx + panelRow * 3, seed, bz + (onX ? 1 : 2)) * billColors.length);
              id = billColors[ci];
            }
          } else if (y < y0 + h && (y % 2 === 0) && !(onX && onZ) && hash3(bx + dx, y, bz + dz) < 0.42) {
            id = C.WIN_WARM;
          }
          grid.set(bx + dx, y, bz + dz, id);
        }
      }
    }
  };

  // One Times Square (southern apex anchor)
  buildBillTower(cx + 3, cz + 11, 2, 2, 26, 11, 'NS');
  // West Broadway billboard towers (billboards face east into Times Square plaza)
  buildBillTower(cx - 6, cz - 4, 2, 4, 30, 23, 'E');
  buildBillTower(cx - 5, cz + 5, 2, 3, 24, 37, 'E');
  // East Broadway billboard towers (billboards face west into Times Square plaza)
  buildBillTower(cx + 5, cz - 6, 2, 3, 28, 49, 'W');
  buildBillTower(cx + 6, cz + 3, 2, 3, 22, 61, 'W');
}

// Animated glowing LED billboards facing Times Square (deterministic 12s cycle)
export function buildTimesSquareScreens() {
  const group = new THREE.Group();
  const cx = TIMES_SQ_POS.x;
  const cz = TIMES_SQ_POS.z;
  const y0 = STREET_Y;

  const screens = [];
  const specs = [
    { x: cx + 3.0, y: y0 + 16, z: cz + 13.65, w: 4.4, h: 11.0, ry: 0,           palette: ['#ff2e88', '#30e8ff', '#ffd54a', '#ffffff'] },
    { x: cx - 3.35, y: y0 + 14, z: cz - 3.5,  w: 6.4, h: 9.0,  ry: Math.PI / 2, palette: ['#30e8ff', '#8b5cff', '#ff4757', '#ffe066'] },
    { x: cx + 2.35, y: y0 + 13, z: cz - 5.5,  w: 5.4, h: 8.5,  ry: -Math.PI / 2,palette: ['#ffd54a', '#ff5e3a', '#30e8ff', '#ff2e88'] },
    { x: cx - 2.35, y: y0 + 12, z: cz + 5.2,  w: 4.8, h: 7.5,  ry: Math.PI / 2, palette: ['#00f5a0', '#30e8ff', '#ff2e88', '#ffffff'] },
  ];

  specs.forEach((sp, idx) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sp.w, sp.h), mat);
    mesh.position.set(sp.x, sp.y, sp.z);
    mesh.rotation.y = sp.ry;
    group.add(mesh);
    screens.push({ ctx, tex, palette: sp.palette, idx });
  });

  function update(t) {
    const u = ((t % 12) + 12) % 12 / 12; // 0..1 exact periodic
    for (const sc of screens) {
      const { ctx, tex, palette, idx } = sc;
      const phase = (u * 2 + idx * 0.25) % 1; // 2 cycles per 12s
      const cIdx = Math.floor(phase * palette.length) % palette.length;
      const cNext = (cIdx + 1) % palette.length;

      // Crisp pixel-art Times Square graphic composition
      ctx.fillStyle = '#0c1022';
      ctx.fillRect(0, 0, 64, 96);

      // Animated diagonal color stripes / blocks
      const shift = Math.floor(u * 96);
      ctx.fillStyle = palette[cIdx];
      ctx.fillRect(4, 6, 56, 28);

      ctx.fillStyle = palette[cNext];
      ctx.fillRect(4, 38, 56, 22);

      // Scrolling ticker band
      ctx.fillStyle = '#ffffff';
      for (let b = 0; b < 5; b++) {
        const bx = ((b * 18 + shift * 2) % 80) - 10;
        ctx.fillRect(bx, 66, 11, 6);
      }

      // Graphic bars / accent blocks
      ctx.fillStyle = palette[(cIdx + 2) % palette.length];
      ctx.fillRect(6, 76, 36, 14);
      ctx.fillStyle = '#0c1022';
      ctx.fillRect(10, 12, 22, 6);
      ctx.fillRect(10, 22, 34, 4);
      ctx.fillRect(12, 44, 40, 8);

      tex.needsUpdate = true;
    }
  }

  update(0);
  return { group, update };
}

// ============================================================
// 7. CENTRAL PARK & BOW BRIDGE
//    Elongated footprint, layered fall foliage, curving paths,
//    winding lake, and pale arch of Bow Bridge
// ============================================================
export function buildCentralPark(grid) {
  const { x0, x1, z0, z1 } = CPARK_BOUNDS;
  const y0 = STREET_Y;

  // Perimeter stone wall + lush grass/meadow floor
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      // Clear any stray blocks above street
      for (let y = y0 + 1; y <= y0 + 30; y++) grid.set(x, y, z, 0);

      const onWall = x === x0 || x === x1 || z === z0 || z === z1;
      if (onWall) {
        grid.set(x, y0, z, C.SIDEWALK);
        if ((x + z) % 7 !== 0) grid.set(x, y0 + 1, z, C.GRANITE_DARK);
        continue;
      }

      // Gently undulating park grass colors
      const h = hash2(x * 3, z * 5);
      grid.set(x, y0, z, h < 0.35 ? C.GRASS_DARK : (h < 0.78 ? C.GRASS_MID : C.GRASS_OLIVE));
    }
  }

  // Winding Lake around Bow Bridge (z = -77 .. -65)
  const lakeCells = [];
  for (let z = -78; z <= -64; z++) {
    const centerX = -3.5 + Math.sin((z + 71) * 0.32) * 3.8;
    const halfW = (Math.abs(z - BOW_BRIDGE.z) <= 2) ? 2.8 : (4.8 - Math.abs(z + 71) * 0.25);
    for (let x = x0 + 2; x <= x1 - 2; x++) {
      if (Math.abs(x - centerX) <= halfW) {
        // Carve lake basin 1 voxel down so park water surface sits cleanly inside
        grid.set(x, y0, z, 0);
        grid.set(x, y0 - 1, z, C.SCHIST_DARK);
        lakeCells.push([x, z]);
      }
    }
  }

  // Curving pedestrian paths + low warm park lanterns
  const isPath = new Set();
  for (let z = z0 + 2; z <= z1 - 2; z++) {
    const p1 = Math.round(-10 + Math.sin(z * 0.16) * 2.4);
    const p2 = Math.round(5 + Math.cos(z * 0.14) * 2.4);
    for (const px of [p1, p2]) {
      if (grid.get(px, y0, z) !== 0) {
        grid.set(px, y0, z, C.PARK_PATH);
        isPath.add(`${px},${z}`);
        if (z % 6 === 0 && px + 1 < x1 - 1 && grid.get(px + 1, y0, z) !== 0) {
          grid.set(px + 1, y0 + 1, z, C.IRON_DARK);
          grid.set(px + 1, y0 + 2, z, C.PARK_LAMP);
        }
      }
    }
  }
  // Cross path leading to Bow Bridge
  for (let x = x0 + 2; x <= x1 - 2; x++) {
    const pz = BOW_BRIDGE.z;
    if (grid.get(x, y0, pz) !== 0) {
      grid.set(x, y0, pz, C.PARK_PATH);
      isPath.add(`${x},${pz}`);
    }
  }

  // Pale arch of Bow Bridge crossing the narrow waist of the lake at z = BOW_BRIDGE.z
  const bbx = BOW_BRIDGE.x;
  const bbz = BOW_BRIDGE.z;
  for (let dx = -4; dx <= 4; dx++) {
    const u = dx / 4; // -1..1
    const archH = Math.round((1 - u * u) * 2.2);
    const yDeck = y0 + archH;
    // Pale cast-iron/limestone arch & side balustrades
    grid.set(bbx + dx, yDeck, bbz, C.LIMESTONE_PALE);
    if (Math.abs(dx) <= 3) {
      grid.set(bbx + dx, yDeck + 1, bbz - 1, C.LIMESTONE_PALE);
      grid.set(bbx + dx, yDeck + 1, bbz + 1, C.LIMESTONE_PALE);
    }
    if (Math.abs(dx) === 4) {
      // Bridge abutments + warm end lanterns
      grid.set(bbx + dx, y0 + 1, bbz - 1, C.LIMESTONE);
      grid.set(bbx + dx, y0 + 1, bbz + 1, C.LIMESTONE);
      grid.set(bbx + dx, y0 + 2, bbz - 1, C.PARK_LAMP);
    }
  }

  // Layered autumn foliage trees across Central Park (leaving meadow glade & lake open)
  let seed = 100;
  for (let z = z0 + 2; z <= z1 - 2; z += 3) {
    for (let x = x0 + 2; x <= x1 - 2; x += 3) {
      seed++;
      const ox = x + Math.round((hash2(x, z) - 0.5) * 1.6);
      const oz = z + Math.round((hash2(z, x) - 0.5) * 1.6);
      if (ox <= x0 + 1 || ox >= x1 - 1 || oz <= z0 + 1 || oz >= z1 - 1) continue;
      if (grid.get(ox, y0, oz) === 0) continue; // in lake
      if (isPath.has(`${ox},${oz}`)) continue;
      // Leave open Sheep Meadow clearing in southern park
      if (oz >= -62 && oz <= -58 && ox >= -7 && ox <= 2) continue;
      // Leave clear sightline right next to Bow Bridge
      if (Math.abs(ox - bbx) <= 5 && Math.abs(oz - bbz) <= 2) continue;

      const rad = hash2(ox * 7, oz * 11) < 0.35 ? 2 : 1;
      placeVoxelTree(grid, ox, oz, y0, rad, seed, true);
    }
  }

  return lakeCells;
}

// ============================================================
// 8. DUMBO & BROOKLYN WATERFRONT
//    Historic brick warehouses, cobbled DUMBO street, waterfront park
// ============================================================
export function buildDumboWaterfront(grid) {
  const y0 = STREET_Y;

  // Brooklyn Bridge Park (waterfront greenery along west bank of Brooklyn near the bridge)
  for (let z = -10; z <= 42; z++) {
    const westEdge = Math.round(bkWest(z));
    for (let x = westEdge + 1; x <= westEdge + 6; x++) {
      if (Math.abs(z - BRIDGE_Z) <= 5) continue; // bridge anchorage zone
      const isWalk = x === westEdge + 1 || x === westEdge + 2;
      grid.set(x, y0, z, isWalk ? C.PARK_PATH : (hash2(x, z) < 0.5 ? C.GRASS_MID : C.GRASS_DARK));
      if (isWalk && x === westEdge + 1 && z % 7 === 0) {
        grid.set(x, y0 + 1, z, C.IRON_DARK);
        grid.set(x, y0 + 2, z, C.PARK_LAMP);
      }
      if (!isWalk && x === westEdge + 4 && z % 5 === 0) {
        placeVoxelTree(grid, x, z, y0, 1, 900 + z * 3, true);
      }
    }
  }

  // Cobbled DUMBO street (iconic Washington St running north-south parallel to bank, plus cross street)
  const cobbleX = 56;
  for (let z = -6; z <= 36; z++) {
    for (let dx = -1; dx <= 1; dx++) {
      grid.set(cobbleX + dx, y0, z, (xPlusZParity(cobbleX + dx, z)) ? C.COBBLE_LIGHT : C.COBBLE_DARK);
    }
  }
  for (let x = 50; x <= 71; x++) {
    for (let dz = -1; dz <= 1; dz++) {
      grid.set(x, y0, 10 + dz, xPlusZParity(x, 10 + dz) ? C.COBBLE_LIGHT : C.COBBLE_DARK);
      grid.set(x, y0, 27 + dz, xPlusZParity(x, 27 + dz) ? C.COBBLE_LIGHT : C.COBBLE_DARK);
    }
  }

  // Historic DUMBO brick warehouses (Empire Stores, Tobacco Warehouse, Dumbo loft blocks)
  const warehouses = [
    { x0: 50, z0: -2, x1: 54, z1: 8,  h: 11, col: C.BRICK_RED },
    { x0: 58, z0: -4, x1: 66, z1: 8,  h: 15, col: C.BRICK_BROWN },
    { x0: 67, z0: -2, x1: 72, z1: 8,  h: 12, col: C.BRICK_RED },
    { x0: 58, z0: 12, x1: 65, z1: 24, h: 17, col: C.BRICK_RED },
    { x0: 66, z0: 13, x1: 73, z1: 24, h: 14, col: C.BRICK_TAN },
    { x0: 51, z0: 29, x1: 55, z1: 38, h: 10, col: C.BRICK_BROWN },
    { x0: 58, z0: 29, x1: 66, z1: 39, h: 14, col: C.BRICK_RED },
    { x0: 67, z0: 29, x1: 71, z1: 36, h: 11, col: C.BRICK_BROWN },
  ];

  for (const w of warehouses) {
    // Check footprint stays inside Brooklyn land
    for (let y = y0 + 1; y <= y0 + w.h; y++) {
      for (let z = w.z0; z <= w.z1; z++) {
        if (z < -14 || z > 44) continue;
        const maxE = Math.round(bkEast(z)) - 1;
        for (let x = w.x0; x <= Math.min(w.x1, maxE); x++) {
          const onX = x === w.x0 || x === Math.min(w.x1, maxE);
          const onZ = z === w.z0 || z === w.z1;
          if (!onX && !onZ && y < y0 + w.h) continue;
          let id = w.col;
          if (y === y0 + w.h) {
            id = (onX || onZ) ? C.GRANITE_LIGHT : C.ROOF_TAR; // brick parapet + tar roof
          } else if (y > y0 + 1 && (y - y0) % 3 !== 0 && ((x + z) % 2 === 0) && !(onX && onZ)) {
            const h = hash3(x, y, z);
            id = h < 0.48 ? (h < 0.28 ? C.WIN_WARM : C.WIN_AMBER) : C.GLASS_DARK;
          }
          grid.set(x, y, z, id);
        }
      }
    }
    // Classic NYC wooden water tower on warehouse roof
    const wx = Math.round((w.x0 + w.x1) * 0.5);
    const wz = Math.round((w.z0 + w.z1) * 0.5);
    if (w.h >= 12) {
      addWaterTower(grid, wx, y0 + w.h + 1, wz);
    }
  }
}

function xPlusZParity(x, z) {
  return ((x * 3 + z * 5) & 1) === 0;
}

export function addWaterTower(grid, x, y, z) {
  grid.set(x, y, z, C.IRON_DARK);
  grid.set(x, y + 1, z, C.WATER_TOWER);
  grid.set(x, y + 2, z, C.WATER_TOWER);
  grid.set(x, y + 3, z, C.ROOF_TAR);
}
