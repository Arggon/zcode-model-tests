// High-Detail Sub-Voxel Hero Landmarks:
// 1. Statue of Liberty + Pedestal + Fort Wood Star Walls
// 2. One World Trade Center (tapered triangular glass faces + antenna)
// 3. Empire State Building (Art Deco limestone, setbacks, lit crown + mast)
// 4. Chrysler Building (silver terraced crown, stacked triangular windows + spire)
// 5. Brooklyn Bridge (paired open Gothic stone arches, promenade, catenary cables, hangers, diagonal stays)
// 6. Times Square (red TKTS steps, Broadway diagonal plaza, animated billboard mounts)
// 7. Central Park (autumn foliage, curving paths, lake, pale Bow Bridge arch)

import * as THREE from 'three';
import {
  VoxelPalette,
  VoxelGrid,
  BUCKET_MATTE,
  BUCKET_GLASS,
  BUCKET_EMISSIVE,
  BUCKET_COPPER,
} from './voxel-engine.js';
import { hash2, hash3, clamp, lerp } from './prng.js';
import { LANDMARKS, STREET_Y, broadwayX } from './layout.js';

export function buildAllLandmarks(mainGrid, mainPalette, materials) {
  const landmarkGroup = new THREE.Group();
  landmarkGroup.name = 'hero-landmarks';

  // 1. Statue of Liberty (sub-voxel 0.34, angled toward Harbor camera)
  const libertyObj = buildStatueOfLiberty(materials);
  landmarkGroup.add(libertyObj.group);

  // 2. One World Trade Center (sub-voxel 0.50)
  const oneWTC = buildOneWTC(materials);
  landmarkGroup.add(oneWTC);

  // 3. Empire State Building (sub-voxel 0.50)
  const esb = buildEmpireState(materials);
  landmarkGroup.add(esb);

  // 4. Chrysler Building (sub-voxel 0.50)
  const chrysler = buildChryslerBuilding(materials);
  landmarkGroup.add(chrysler);

  // 5. Brooklyn Bridge (sub-voxel 0.45 + crisp cable geometry)
  const bridge = buildBrooklynBridge(materials);
  landmarkGroup.add(bridge.group);

  // 6. Times Square (red steps + surrounding theaters + dynamic billboard meshes)
  const timesSquare = buildTimesSquare(mainGrid, mainPalette, materials);
  landmarkGroup.add(timesSquare.group);

  // 7. Central Park (lake carve, autumn trees, winding paths, Bow Bridge)
  const centralPark = buildCentralPark(mainGrid, mainPalette, materials);
  landmarkGroup.add(centralPark.group);

  return {
    group: landmarkGroup,
    torchPos: libertyObj.torchWorldPos,
    billboards: timesSquare.billboards,
    bridgeCurveY: bridge.deckYAtX,
    centralParkLakeMesh: centralPark.lakeMesh,
  };
}

// ============================================================================
// 1. STATUE OF LIBERTY + GRANITE PEDESTAL + FORT WOOD STAR WALLS
// ============================================================================
function buildStatueOfLiberty(materials) {
  const pal = new VoxelPalette();
  const vs = 0.34;
  // Local grid centered around (0, 0, 0), height up to 80 sub-voxels (~27.2 world units above ground)
  const g = new VoxelGrid(-24, 24, -2, 82, -24, 24, pal, vs);

  const fortStone = pal.addVariants(0x767471, 3, 0.04, BUCKET_MATTE);
  const fortDark = pal.add(0x555558, BUCKET_MATTE);
  const pedLight = pal.addVariants(0xaba396, 3, 0.04, BUCKET_MATTE);
  const pedMid = pal.addVariants(0x8e867a, 3, 0.04, BUCKET_MATTE);
  const pedTrim = pal.add(0xc5bdb0, BUCKET_MATTE);

  const copperMain = pal.add(0x56a896, BUCKET_COPPER);
  const copperLight = pal.add(0x6ec2ae, BUCKET_COPPER);
  const copperDark = pal.add(0x3f8476, BUCKET_COPPER);
  const copperDeep = pal.add(0x326b60, BUCKET_COPPER);
  const tabletCol = pal.add(0x66b8a6, BUCKET_COPPER);

  const torchGold = pal.add(0xffc552, BUCKET_EMISSIVE, 2.2);
  const torchFlame = pal.add(0xffe99c, BUCKET_EMISSIVE, 2.6);
  const pedUplight = pal.add(0xffcf82, BUCKET_EMISSIVE, 1.55);
  const crownGlow = pal.add(0x9fffe8, BUCKET_EMISSIVE, 1.4);

  // A. Fort Wood 11-pointed Star Bastion Walls (y = -2..10)
  for (let z = -22; z <= 22; z++) {
    for (let x = -22; x <= 22; x++) {
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      // 11-point star modulation
      const starWave = Math.abs(((ang * 11 / (2 * Math.PI)) % 1 + 1) % 1 - 0.5) * 2; // 0..1 sawtooth
      const outerR = 14.5 + starWave * 5.8;
      const innerR = 11.2 + starWave * 3.0;
      if (r <= outerR) {
        const h = hash2(x, z, 11);
        const col = fortStone[Math.floor(h * fortStone.length)];
        const wallH = (r >= innerR - 0.5) ? 9 : 6;
        for (let y = -2; y <= wallH; y++) {
          // Battered slope at outer rim
          if (y > 6 && r > outerR - (y - 6) * 0.45) continue;
          g.set(x, y, z, y === wallH && r >= innerR ? fortDark : col);
        }
      }
    }
  }

  // B. Stepped Neoclassical Granite Pedestal (y = 7..34)
  for (let y = 7; y <= 34; y++) {
    let half;
    if (y <= 11) half = 8;
    else if (y <= 14) half = 7;
    else if (y <= 27) half = 6;
    else if (y === 28) half = 7; // Lower cornice
    else if (y <= 31) half = 5; // Attic colonnade
    else if (y === 32) half = 6; // Top balcony cornice
    else half = 5;

    for (let x = -half; x <= half; x++) {
      for (let z = -half; z <= half; z++) {
        const ax = Math.abs(x), az = Math.abs(z);
        // Carve recessed classical arches / colonnade gallery at y = 29..31
        if (y >= 29 && y <= 31 && ((ax === half && az % 2 === 1 && az < half) || (az === half && ax % 2 === 1 && ax < half))) {
          continue;
        }
        // Corner uplight accents illuminating the pedestal
        const isCornerRim = ax === half && az === half && (y === 12 || y === 32);
        const h = hash3(x, y, z, 23);
        let col = (y === 28 || y === 32 || y === 14)
          ? pedTrim
          : (ax === half || az === half)
            ? pedLight[Math.floor(h * pedLight.length)]
            : pedMid[Math.floor(h * pedMid.length)];
        if (isCornerRim) col = pedUplight;
        g.set(x, y, z, col);
      }
    }
  }

  // C. Oxidized Copper Statue of Liberty (y = 35..76)
  // Facing +Z (south/harbor) in local coords; group will be rotated slightly to greet camera
  // 1. Draped pleated robe body (y = 35..57)
  for (let y = 35; y <= 57; y++) {
    const t = (y - 35) / 22; // 0 = hem, 1 = shoulders
    // Graceful silhouette: wide flared base -> tapered waist -> expressive draped shoulders
    const rx = lerp(4.8, 3.0, Math.pow(t, 0.7)) + (t > 0.72 ? (t - 0.72) * 3.8 : 0);
    const rz = lerp(4.4, 2.5, Math.pow(t, 0.75));
    const swayX = Math.sin(t * Math.PI) * 0.45; // Subtle contrapposto hip curve

    for (let x = -6; x <= 6; x++) {
      for (let z = -6; z <= 6; z++) {
        const dx = (x - swayX) / rx;
        const dz = z / rz;
        const dist = dx * dx + dz * dz;
        if (dist <= 1.0) {
          // Sculpt vertical drapery pleats around the perimeter
          const ang = Math.atan2(dz, dx);
          const pleat = Math.sin(ang * 7 + t * 2.2);
          if (dist > 0.78 && pleat < -0.45) continue;
          // Diagonal toga fold across chest
          const sash = Math.abs((x + (y - 46) * 0.65)) < 1.2 && z > 0 && y >= 43 && y <= 55;
          let col = copperMain;
          if (sash || pleat > 0.45) col = copperLight;
          else if (pleat < -0.25) col = copperDark;
          if (z < -1 && dist > 0.7) col = copperDeep;
          g.set(x, y, z, col);
        }
      }
    }
  }

  // 2. Neck & Sculpted Head (y = 58..64)
  g.fillBox(-1, 58, -1, 1, 59, 1, copperDark);
  // Head oval
  for (let y = 60; y <= 64; y++) {
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        if (x * x + z * z <= 4.5) {
          g.set(x, y, z, z >= 1 ? copperLight : copperMain);
        }
      }
    }
  }
  // Readable face features facing +Z (nose bridge, brow ridge, chin)
  g.set(0, 62, 3, copperLight); // Nose
  g.set(-1, 63, 2, copperDark); // Eye recess L
  g.set(1, 63, 2, copperDark);  // Eye recess R
  g.fillBox(-2, 64, 1, 2, 64, 2, copperLight); // Brow / crown band
  // Crown window band glow (subtle iconic observation crown glow!)
  g.set(-1, 64, 2, crownGlow);
  g.set(0, 64, 2, crownGlow);
  g.set(1, 64, 2, crownGlow);

  // 3. Seven-Ray Crown radiating symmetrically around the head!
  const crownRays = [-78, -52, -26, 0, 26, 52, 78];
  for (const deg of crownRays) {
    const rad = (deg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = Math.cos(rad);
    for (let step = 2; step <= 6; step++) {
      const rx = Math.round(dx * step);
      const ry = Math.round(63.5 + dy * step);
      const rz = step <= 4 ? 1 : 0;
      g.set(rx, ry, rz, step >= 5 ? copperLight : copperMain);
    }
  }

  // 4. Left Arm & Sculpted Tablet (held cleanly on her left side = +X when facing +Z)
  // Left shoulder & bent forearm cradling the tablet
  g.fillBox(3, 52, 0, 5, 56, 2, copperMain);
  g.fillBox(4, 49, 1, 6, 53, 3, copperLight);
  // Distinct angled copper tablet protruding visibly!
  for (let ty = 49; ty <= 57; ty++) {
    for (let tz = 1; tz <= 4; tz++) {
      const tx = 5 + Math.round((ty - 53) * 0.25);
      g.set(tx, ty, tz, tz === 4 ? copperLight : tabletCol);
      g.set(tx + 1, ty, tz, copperDark);
    }
  }

  // 5. Raised Right Arm & Golden Torch (her right side = -X when facing +Z!)
  // Reaching boldly up and slightly outward (-X, +Y, +Z) so silhouette is unmistakably clear!
  for (let step = 0; step <= 18; step++) {
    const t = step / 18;
    const ax = Math.round(lerp(-3.5, -5.8, t));
    const ay = Math.round(lerp(54, 72, t));
    const az = Math.round(lerp(0.5, 2.0, t));
    const rad = step < 10 ? 1 : 0;
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dz = -rad; dz <= rad; dz++) {
        if (Math.abs(dx) + Math.abs(dz) <= 1) {
          g.set(ax + dx, ay, az + dz, dx <= 0 ? copperLight : copperMain);
        }
      }
    }
  }
  // Torch handle, flared observation balcony & glowing golden flame (around -6, 73..80, 2)
  const tx = -6, ty = 73, tz = 2;
  g.fillBox(tx - 1, ty, tz - 1, tx + 1, ty + 1, tz + 1, copperDark); // Torch cup
  g.fillBox(tx - 2, ty + 2, tz - 2, tx + 2, ty + 2, tz + 2, copperLight); // Torch balcony rim
  // Sculpted glowing golden flame (emissive HDR)
  g.fillBox(tx - 1, ty + 3, tz - 1, tx + 1, ty + 5, tz + 1, torchGold);
  g.set(tx, ty + 4, tz, torchFlame);
  g.set(tx, ty + 6, tz, torchFlame);
  g.set(tx, ty + 7, tz, torchGold);

  const meshGroup = g.buildGroup(materials, { aoStrength: 0.40, name: 'statue-of-liberty' });
  meshGroup.position.set(LANDMARKS.liberty.x, LANDMARKS.liberty.y, LANDMARKS.liberty.z);
  // Angle ~24° eastward toward Harbor/Lower Manhattan so face, torch arm & tablet read sharply
  const yaw = 0.42;
  meshGroup.rotation.y = yaw;

  // Compute world position of torch flame for local warm bounce light & water reflection
  const localTorch = new THREE.Vector3(tx * vs, (ty + 5) * vs, tz * vs);
  localTorch.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  localTorch.add(meshGroup.position);

  return { group: meshGroup, torchWorldPos: localTorch };
}

// ============================================================================
// 2. ONE WORLD TRADE CENTER (Square Base, Tapered Triangular Glass Faces, Spire)
// ============================================================================
function buildOneWTC(materials) {
  const pal = new VoxelPalette();
  const vs = 0.5;
  const g = new VoxelGrid(-10, 10, 0, 146, -10, 10, pal, vs);

  const podiumGlass = pal.addVariants(0x465d78, 3, 0.05, BUCKET_GLASS);
  const podiumFin = pal.add(0x7c8ea3, BUCKET_MATTE);
  const facePrimary = pal.addVariants(0x527aa0, 3, 0.05, BUCKET_GLASS); // Upward/axis triangular faces
  const faceChamfer = pal.addVariants(0x7fa5c8, 3, 0.05, BUCKET_GLASS); // Tapered diagonal triangular faces
  const cornerEdge = pal.add(0xa8c3dc, BUCKET_GLASS);
  const mullion = pal.add(0x3a526e, BUCKET_MATTE);
  const winWarm = pal.add(0xffdf9e, BUCKET_EMISSIVE, 1.38);
  const winCool = pal.add(0xb8e2ff, BUCKET_EMISSIVE, 1.42);
  const crownGlow = pal.add(0xdff2ff, BUCKET_EMISSIVE, 1.9);
  const spireSilver = pal.add(0xcad4df, BUCKET_GLASS);
  const beaconRed = pal.add(0xff4242, BUCKET_EMISSIVE, 2.3);

  // A. Square Podium Base (y = 0..20, 15x15 sub-voxels = 7.5x7.5 world units)
  for (let y = 0; y <= 20; y++) {
    const r = 7;
    for (let x = -r; x <= r; x++) {
      for (let z = -r; z <= r; z++) {
        const edge = Math.abs(x) === r || Math.abs(z) === r;
        if (!edge && y < 20) continue;
        const isFin = ((Math.abs(x) + Math.abs(z)) % 2 === 0) && y >= 2 && y <= 18;
        let col = isFin ? podiumFin : podiumGlass[(x + y + z + 99) % podiumGlass.length];
        if (y === 1 || y === 2) col = winWarm; // Warm lobby glow
        if (y === 20) col = podiumFin;
        g.set(x, y, z, col);
      }
    }
  }

  // B. Tapered Octagonal Shaft with 8 Alternating Isosceles Triangular Glass Faces (y = 21..114)
  // Exact geometric chamfer interpolation: square (0°) at bottom -> rotated square (45°) at top!
  const yStart = 21;
  const yEnd = 114;
  for (let y = yStart; y <= yEnd; y++) {
    const t = (y - yStart) / (yEnd - yStart);
    // Axis-aligned half-width shrinks gently; diagonal chamfer shrinks from full square corners to rotated square
    const rAxis = lerp(7.0, 5.2, t);
    const rDiag = lerp(13.6, 6.9, t); // At t=0: |x|+|z| <= 13.6 (almost square); at t=1: |x|+|z| <= 6.9 (diamond!)

    for (let x = -8; x <= 8; x++) {
      for (let z = -8; z <= 8; z++) {
        const ax = Math.abs(x), az = Math.abs(z);
        const inside = (ax <= rAxis + 0.15) && (az <= rAxis + 0.15) && (ax + az <= rDiag + 0.25);
        if (!inside) continue;

        // Check if on outer shell
        const onAxisFace = (ax >= rAxis - 0.85) || (az >= rAxis - 0.85);
        const onDiagFace = (ax + az >= rDiag - 0.85);
        if (!onAxisFace && !onDiagFace && y < yEnd) continue;

        let col;
        if (onAxisFace && onDiagFace) {
          // Crisp bright chamfer rib highlighting the triangular facet edges!
          col = cornerEdge;
        } else if (onDiagFace) {
          col = faceChamfer[Math.floor(hash3(x, y, z, 31) * faceChamfer.length)];
        } else {
          col = facePrimary[Math.floor(hash3(x, y, z, 37) * facePrimary.length)];
        }

        // Subtle horizontal mechanical floor bands & illuminated office ribbons
        if (y % 18 === 0) {
          col = mullion;
        } else if ((y % 3 === 1) && !(onAxisFace && onDiagFace)) {
          const cluster = hash3(Math.floor(x / 2), Math.floor(y / 3), Math.floor(z / 2), 401);
          if (cluster < 0.28) {
            col = cluster < 0.16 ? winWarm : winCool;
          }
        }
        g.set(x, y, z, col);
      }
    }
  }

  // C. Illuminated Top Parapet Ring & Mechanical Crown (y = 115..119)
  for (let y = 115; y <= 118; y++) {
    for (let x = -6; x <= 6; x++) {
      for (let z = -6; z <= 6; z++) {
        const ad = Math.abs(x) + Math.abs(z);
        if (ad <= 6.8 && ad >= 5.2) {
          g.set(x, y, z, y === 117 ? crownGlow : spireSilver);
        }
      }
    }
  }
  // Radome ring & communications antenna spire (y = 119..145)
  g.fillCylinderY(0, 118, 122, 0, 2.2, spireSilver);
  g.fillCylinderY(0, 123, 125, 0, 1.4, crownGlow);
  for (let y = 126; y <= 143; y++) {
    g.set(0, y, 0, spireSilver);
    if (y <= 132) {
      g.set(1, y, 0, spireSilver);
      g.set(-1, y, 0, spireSilver);
    }
  }
  g.set(0, 144, 0, crownGlow);
  g.set(0, 145, 0, beaconRed);

  const group = g.buildGroup(materials, { aoStrength: 0.36, name: 'one-wtc' });
  group.position.set(LANDMARKS.oneWTC.x, LANDMARKS.oneWTC.y, LANDMARKS.oneWTC.z);
  return group;
}

// ============================================================================
// 3. EMPIRE STATE BUILDING (Limestone, Vertical Bands, Art Deco Shoulders, Lit Crown & Mast)
// ============================================================================
function buildEmpireState(materials) {
  const pal = new VoxelPalette();
  const vs = 0.5;
  const g = new VoxelGrid(-10, 10, 0, 146, -10, 10, pal, vs);

  const stoneMain = pal.addVariants(0xbeb5a4, 3, 0.04, BUCKET_MATTE);
  const stoneTrim = pal.add(0xd5cdbc, BUCKET_MATTE);
  const stoneShadow = pal.add(0x8c8478, BUCKET_MATTE);
  const mullionDark = pal.add(0x3a4354, BUCKET_GLASS);
  const winWarm = pal.add(0xffd27a, BUCKET_EMISSIVE, 1.52);
  const winGold = pal.add(0xffe5a3, BUCKET_EMISSIVE, 1.44);
  const crownGold = pal.add(0xffd470, BUCKET_EMISSIVE, 2.05);
  const crownAmber = pal.add(0xffaa4d, BUCKET_EMISSIVE, 2.15);
  const crownWhite = pal.add(0xfff4d6, BUCKET_EMISSIVE, 2.1);
  const mastMetal = pal.add(0xc5cdd8, BUCKET_GLASS);
  const beaconRed = pal.add(0xff3b3b, BUCKET_EMISSIVE, 2.4);

  const fillTier = (y0, y1, rx, rz, { withCourts = false, litBias = 0.34, crownBand = false } = {}) => {
    for (let y = y0; y <= y1; y++) {
      const isTopTrim = (y === y1);
      for (let x = -rx; x <= rx; x++) {
        for (let z = -rz; z <= rz; z++) {
          const ax = Math.abs(x), az = Math.abs(z);
          // Classic ESB recessed side light courts on east/west sides of main shaft
          if (withCourts && ax >= rx - 1 && az <= 1 && rx >= 5) continue;
          const onShell = (ax === rx || az === rz || (withCourts && ax === rx - 2 && az <= 1));
          if (!onShell && !isTopTrim) continue;

          const isCorner = (ax === rx && az === rz);
          const isVerticalBand = !isCorner && ((ax === rx && (az % 2 === 1)) || (az === rz && (ax % 2 === 1)));
          const isFloorWin = (y % 2 === 1) && y < y1;

          let col = stoneMain[Math.floor(hash3(x, y, z, 51) * stoneMain.length)];
          if (isTopTrim) {
            col = crownBand ? crownGold : stoneTrim;
          } else if (isCorner) {
            col = stoneTrim;
          } else if (isVerticalBand) {
            if (isFloorWin) {
              const h = hash3(x, Math.floor(y / 2), z, 71);
              if (h < litBias) col = h < litBias * 0.55 ? winWarm : winGold;
              else col = mullionDark;
            } else {
              col = stoneShadow;
            }
          }
          g.set(x, y, z, col);
        }
      }
    }
  };

  // Tier 1: Podium base (y = 0..16)
  fillTier(0, 16, 8, 7, { litBias: 0.42 });
  // Tier 2: Lower broad setback (y = 17..32)
  fillTier(17, 32, 7, 6, { withCourts: true, litBias: 0.36 });
  // Tier 3: Main iconic limestone shaft with vertical window bands (y = 33..82)
  fillTier(33, 82, 6, 5, { withCourts: true, litBias: 0.38 });
  // Tier 4: Stepped Art Deco shoulders (y = 83..92, 93..100, 101..107) — illuminated edges!
  fillTier(83, 92, 5, 4, { litBias: 0.45, crownBand: true });
  fillTier(93, 100, 4, 3, { litBias: 0.52, crownBand: true });
  fillTier(101, 107, 3, 3, { litBias: 0.60, crownBand: true });

  // Illuminated Art Deco Crown & 86th-Floor Observation Deck (y = 108..116)
  for (let y = 108; y <= 115; y++) {
    const r = y <= 111 ? 2 : 1;
    for (let x = -r; x <= r; x++) {
      for (let z = -r; z <= r; z++) {
        if (Math.abs(x) === r && Math.abs(z) === r && r === 2) continue; // Chamfered octagonal crown!
        const isLit = (y === 108 || y === 110 || y === 112 || y === 114 || y === 115);
        g.set(x, y, z, isLit ? (y >= 113 ? crownWhite : (y % 4 === 0 ? crownAmber : crownGold)) : stoneTrim);
      }
    }
  }

  // Mooring Mast & Slender Spire (y = 116..143)
  for (let y = 116; y <= 126; y++) {
    const isBand = y % 3 === 0;
    g.set(0, y, 0, isBand ? crownGold : mastMetal);
    if (y <= 122) {
      g.set(1, y, 0, isBand ? crownAmber : mastMetal);
      g.set(-1, y, 0, isBand ? crownAmber : mastMetal);
      g.set(0, y, 1, isBand ? crownAmber : mastMetal);
      g.set(0, y, -1, isBand ? crownAmber : mastMetal);
    }
  }
  // Upper slim needle antenna
  for (let y = 127; y <= 142; y++) {
    g.set(0, y, 0, y === 134 ? crownWhite : mastMetal);
  }
  g.set(0, 143, 0, beaconRed);

  const group = g.buildGroup(materials, { aoStrength: 0.36, name: 'empire-state-building' });
  group.position.set(LANDMARKS.empireState.x, LANDMARKS.empireState.y, LANDMARKS.empireState.z);
  return group;
}

// ============================================================================
// 4. CHRYSLER BUILDING (Silver Terraced Crown, Stacked Triangular Windows, Narrow Spire)
// ============================================================================
function buildChryslerBuilding(materials) {
  const pal = new VoxelPalette();
  const vs = 0.5;
  const g = new VoxelGrid(-8, 8, 0, 128, -8, 8, pal, vs);

  const brickPale = pal.addVariants(0xc7c2b8, 3, 0.04, BUCKET_MATTE);
  const stripeDark = pal.add(0x464b57, BUCKET_MATTE);
  const silverBright = pal.add(0xdbe3ed, BUCKET_GLASS);
  const silverMid = pal.add(0xb3c0d0, BUCKET_GLASS);
  const silverDark = pal.add(0x7c8a9c, BUCKET_GLASS);
  const winWarm = pal.add(0xffd785, BUCKET_EMISSIVE, 1.48);
  const triGlow = pal.add(0xfff1c4, BUCKET_EMISSIVE, 2.05);
  const triGold = pal.add(0xffc966, BUCKET_EMISSIVE, 1.95);
  const winOff = pal.add(0x283447, BUCKET_GLASS);

  // A. Stepped Art Deco Shaft (y = 0..74)
  const tiers = [
    { y0: 0, y1: 18, r: 6 },
    { y0: 19, y1: 36, r: 5 },
    { y0: 37, y1: 74, r: 4 },
  ];
  for (const t of tiers) {
    for (let y = t.y0; y <= t.y1; y++) {
      for (let x = -t.r; x <= t.r; x++) {
        for (let z = -t.r; z <= t.r; z++) {
          const ax = Math.abs(x), az = Math.abs(z);
          const onShell = (ax === t.r || az === t.r);
          if (!onShell && y < t.y1) continue;
          const isCorner = (ax === t.r && az === t.r);
          // Classic dark charcoal vertical corner stripes on main shaft
          const isStripe = (t.r === 4) && ((ax === t.r && az === t.r - 1) || (az === t.r && ax === t.r - 1));
          let col = isStripe ? stripeDark : brickPale[(x + y + z + 99) % brickPale.length];
          if (!isCorner && !isStripe && y % 2 === 1 && y < t.y1) {
            const h = hash3(x, Math.floor(y / 2), z, 113);
            col = h < 0.36 ? winWarm : winOff;
          }
          g.set(x, y, z, col);
        }
      }
    }
  }

  // Silver Eagle Gargoyles projecting from the 4 corners at y = 66..68!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.set(sx * 5, 67, sz * 5, silverBright);
      g.set(sx * 6, 67, sz * 6, silverBright);
      g.set(sx * 5, 68, sz * 5, silverMid);
    }
  }

  // B. Iconic Silver Terraced Stainless-Steel Crown with Stacked Triangular Windows (y = 75..104)
  const crownTiers = [
    { y0: 75, y1: 80, r: 4.3, archH: 5 },
    { y0: 81, y1: 86, r: 3.6, archH: 5 },
    { y0: 87, y1: 91, r: 2.9, archH: 4 },
    { y0: 92, y1: 96, r: 2.2, archH: 4 },
    { y0: 97, y1: 100, r: 1.6, archH: 3 },
    { y0: 101, y1: 104, r: 1.1, archH: 3 },
  ];

  for (let ti = 0; ti < crownTiers.length; ti++) {
    const ct = crownTiers[ti];
    for (let y = ct.y0; y <= ct.y1; y++) {
      const localY = y - ct.y0;
      const fracY = localY / Math.max(1, ct.y1 - ct.y0);
      // Slight rounded arch profile per terrace
      const rad = ct.r * (1.0 - fracY * 0.14);
      const ir = Math.ceil(rad);

      for (let x = -ir; x <= ir; x++) {
        for (let z = -ir; z <= ir; z++) {
          // Rounded square-oval cross-section for gleaming steel arches
          const d = Math.pow(Math.abs(x) / rad, 2.4) + Math.pow(Math.abs(z) / rad, 2.4);
          if (d > 1.05) continue;
          const isOuter = d >= 0.42 || y === ct.y1;
          if (!isOuter) continue;

          // Stacked triangular sunburst windows on each cardinal arch face!
          const onXFace = Math.abs(x) >= Math.floor(rad) && Math.abs(z) < rad * 0.85;
          const onZFace = Math.abs(z) >= Math.floor(rad) && Math.abs(x) < rad * 0.85;
          let isTriWin = false;
          if ((onXFace || onZFace) && localY >= 1 && localY <= ct.archH - 1) {
            const along = onXFace ? Math.abs(z) : Math.abs(x);
            // Triangular pattern: wider at base of terrace, pointed near arch top
            const maxAlong = Math.max(0, Math.floor((1.0 - fracY * 0.85) * (rad - 0.5)));
            if (along <= maxAlong && ((along + localY) % 2 === 0 || along === 0)) {
              isTriWin = true;
            }
          }

          let col;
          if (isTriWin) {
            col = ti % 2 === 0 ? triGlow : triGold;
          } else if (y === ct.y1 || localY === 0) {
            col = silverBright;
          } else {
            col = ((x + z) & 1) === 0 ? silverMid : silverDark;
          }
          g.set(x, y, z, col);
        }
      }
    }
  }

  // C. Narrow Stainless-Steel Needle Spire (y = 105..125)
  for (let y = 105; y <= 125; y++) {
    g.set(0, y, 0, y === 125 ? triGlow : silverBright);
  }

  const group = g.buildGroup(materials, { aoStrength: 0.34, name: 'chrysler-building' });
  group.position.set(LANDMARKS.chrysler.x, LANDMARKS.chrysler.y, LANDMARKS.chrysler.z);
  return group;
}

// ============================================================================
// 5. BROOKLYN BRIDGE (Paired Open Gothic Arches, Deck, Promenade, Cables, Hangers & Diagonal Stays)
// ============================================================================
function buildBrooklynBridge(materials) {
  const bb = LANDMARKS.brooklynBridge;
  const pal = new VoxelPalette();
  const vs = 0.45;
  // Span in world X: x = 14 (Manhattan ramp) to x = 57 (Brooklyn approach), centered at z = bb.z (19)
  const xMinW = 14, xMaxW = 57;
  const gx0 = Math.floor(xMinW / vs);
  const gx1 = Math.ceil(xMaxW / vs);
  const gy0 = Math.floor(-4 / vs);
  const gy1 = Math.ceil(33 / vs);
  const gz0 = Math.floor(-6 / vs);
  const gz1 = Math.ceil(6 / vs);

  const g = new VoxelGrid(gx0, gx1, gy0, gy1, gz0, gz1, pal, vs);

  const graniteMain = pal.addVariants(0x9a9184, 3, 0.04, BUCKET_MATTE);
  const graniteLight = pal.add(0xb3aa9b, BUCKET_MATTE);
  const graniteDark = pal.add(0x6e685f, BUCKET_MATTE);
  const caissonWet = pal.add(0x4c4d52, BUCKET_MATTE);
  const steelTruss = pal.add(0x49505e, BUCKET_MATTE);
  const roadAsphalt = pal.add(0x2a2f39, BUCKET_MATTE);
  const woodPromenade = pal.addVariants(0x8e6b4c, 3, 0.05, BUCKET_MATTE);
  const lampPost = pal.add(0x272c35, BUCKET_MATTE);
  const lampAmber = pal.add(0xffb454, BUCKET_EMISSIVE, 2.05);
  const archGlow = pal.add(0xffc97d, BUCKET_EMISSIVE, 1.45);
  const towerBeacon = pal.add(0xff5245, BUCKET_EMISSIVE, 2.1);

  // Smooth cambered deck profile (world Y as function of world X)
  const deckYAtX = (wx) => {
    const mid = (bb.xTowerWest + bb.xTowerEast) * 0.5; // 35
    const norm = (wx - mid) / 21.0; // -1 at Manhattan, +1 at Brooklyn
    return 12.6 - norm * norm * 3.8;
  };

  // A. Build Two Iconic Weathered-Granite Gothic Towers with WIDE PAIRED OPEN POINTED ARCHES
  const towerXs = [bb.xTowerWest, bb.xTowerEast]; // 28 and 44
  const towerTopY = 30.8;

  for (const txW of towerXs) {
    const tcx = Math.round(txW / vs);
    const halfThickX = 2; // Slender granite tower depth so open Gothic arches read cleanly even obliquely!
    const halfWidthZ = 11; // Wide pier span housing TWO broad open pointed Gothic arches!

    const yCaissonTop = Math.round(2.5 / vs);
    const yDeck = Math.round(deckYAtX(txW) / vs);
    const yArchBase = yDeck + 1;
    const yArchSpring = Math.round(21.8 / vs);
    const yArchApex = Math.round(27.8 / vs);
    const yTop = Math.round(towerTopY / vs);

    for (let y = gy0; y <= yTop; y++) {
      const zHalf = y <= yCaissonTop ? halfWidthZ + 1 : halfWidthZ;
      const xHalf = y <= yCaissonTop ? halfThickX + 1 : halfThickX;

      for (let gx = tcx - xHalf; gx <= tcx + xHalf; gx++) {
        for (let gz = -zHalf; gz <= zHalf; gz++) {
          // Carve TWO WIDE PAIRED OPEN POINTED GOTHIC ARCHES straight through the entire tower!
          // Twin arches centered at gz = -5.0 and gz = +5.0, each half-width = 3.1 sub-voxels
          // Leaving 3 bold vertical granite piers (center pier gz = -1..1, outer piers |gz| >= 9)
          let inArchVoid = false;
          if (y >= yArchBase && y <= yArchApex) {
            for (const acz of [-5.0, 5.0]) {
              const dz = Math.abs(gz - acz);
              if (y <= yArchSpring) {
                if (dz <= 3.1) inArchVoid = true;
              } else {
                const tArch = (y - yArchSpring) / (yArchApex - yArchSpring);
                const archHalfW = 3.1 * Math.pow(1 - tArch, 0.72);
                if (dz <= archHalfW) inArchVoid = true;
              }
            }
          }
          // Open roadway portals below arch spring
          if (y >= yDeck && y < yArchBase) {
            if ((gz >= -8 && gz <= -2) || (gz >= 2 && gz <= 8)) inArchVoid = true;
          }
          if (inArchVoid) continue;

          // Subtle architectural granite buttresses on the 3 vertical piers
          const isCornice = (y === yTop - 1 || y === yTop - 2);
          const h = hash3(gx, y, gz, 613);
          let col;
          if (y <= yCaissonTop) {
            col = y <= 1 ? caissonWet : graniteDark;
          } else if (isCornice) {
            col = graniteLight;
          } else {
            col = graniteMain[Math.floor(h * graniteMain.length)];
          }
          g.set(gx, y, gz, col);
        }
      }
    }

    // Warm architectural uplight accents at arch springings & top cable saddle beacons
    g.set(tcx, yArchBase, -2, archGlow);
    g.set(tcx, yArchBase, 2, archGlow);
    g.set(tcx, yTop + 1, 0, towerBeacon);
    // Projecting top cornice crown
    for (let gx = tcx - halfThickX - 1; gx <= tcx + halfThickX + 1; gx++) {
      for (let gz = -halfWidthZ - 1; gz <= halfWidthZ + 1; gz++) {
        if (Math.abs(gx - tcx) === halfThickX + 1 || Math.abs(gz) === halfWidthZ + 1) {
          g.set(gx, yTop - 1, gz, graniteLight);
        }
      }
    }
  }

  // B. Stone Approach Anchorages on Manhattan (x = 14..18) and Brooklyn (x = 52..57)
  for (const [ax0, ax1] of [[14, 18.5], [51.5, 57]]) {
    for (let gx = Math.round(ax0 / vs); gx <= Math.round(ax1 / vs); gx++) {
      const wx = gx * vs;
      const yTop = Math.round(deckYAtX(wx) / vs) - 1;
      for (let gz = -9; gz <= 9; gz++) {
        for (let y = Math.round(3 / vs); y <= yTop; y++) {
          // Small vaulted brick/stone arches in the DUMBO/Manhattan approach viaducts
          if (y >= Math.round(4.2 / vs) && y <= yTop - 3 && Math.abs(gz) <= 6 && ((gx % 6) >= 2 && (gx % 6) <= 4)) {
            continue;
          }
          g.set(gx, y, gz, graniteDark);
        }
      }
    }
  }

  // C. Cambered Roadway Deck, Steel Side Trusses, Elevated Wooden Promenade & Amber Lamps
  for (let gx = gx0; gx <= gx1; gx++) {
    const wx = gx * vs;
    const dyW = deckYAtX(wx);
    const gy = Math.round(dyW / vs);

    for (let gz = -9; gz <= 9; gz++) {
      const az = Math.abs(gz);
      // Underside structural girder
      g.set(gx, gy - 1, gz, steelTruss);

      if (az === 9 || az === 2) {
        // Steel stiffening trusses bordering roadways & promenade
        g.set(gx, gy, gz, steelTruss);
        g.set(gx, gy + 1, gz, steelTruss);
        if ((gx & 1) === 0 || az === 9) {
          g.set(gx, gy + 2, gz, steelTruss);
        }
      } else if (az < 2) {
        // Elevated central timber pedestrian promenade!
        g.set(gx, gy, gz, steelTruss);
        g.set(gx, gy + 1, gz, steelTruss);
        const wh = hash2(gx, gz, 99);
        g.set(gx, gy + 2, gz, woodPromenade[Math.floor(wh * woodPromenade.length)]);
      } else {
        // Dual roadway lanes (cars & yellow cabs travel here!)
        g.set(gx, gy, gz, roadAsphalt);
      }
    }

    // Glowing warm amber necklace lamps along the raised promenade & outer deck edges!
    if ((gx % 6) === 0 && Math.abs(wx - bb.xTowerWest) > 2.2 && Math.abs(wx - bb.xTowerEast) > 2.2) {
      g.set(gx, gy + 3, 2, lampPost);
      g.set(gx, gy + 4, 2, lampAmber);
      g.set(gx, gy + 3, -2, lampPost);
      g.set(gx, gy + 4, -2, lampAmber);
    }
  }

  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'brooklyn-bridge';

  const voxelMesh = g.buildGroup(materials, { aoStrength: 0.40, name: 'brooklyn-bridge-voxels' });
  voxelMesh.position.set(0, 0, bb.z);
  bridgeGroup.add(voxelMesh);

  // D. Crisp Suspension Main Cables, Vertical Hangers & Fanning Diagonal Stays!
  // Built as clean dark-steel beams/tubes so they silhouette sharply against the East River water with zero aliasing!
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    roughness: 0.45,
    metalness: 0.65,
  });
  const hangerMat = new THREE.MeshStandardMaterial({
    color: 0x566275,
    roughness: 0.48,
    metalness: 0.55,
  });
  const cableLightMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.1, 1.38, 0.62), // Warm amber cable necklace LEDs (HDR bloom)
    toneMapped: false,
  });

  // 4 parallel main cables across the deck width
  const cableZs = [-3.9, -1.1, 1.1, 3.9];
  const xAnchW = 15.0;
  const xAnchE = 55.5;
  const xTW = bb.xTowerWest; // 27
  const xTE = bb.xTowerEast; // 43
  const ySaddle = towerTopY - 0.6; // ~29.6

  const cableYAtX = (wx) => {
    if (wx < xTW) {
      // West side span catenary from anchorage (x=15, y=deck+1.5) to west tower saddle
      const t = clamp((wx - xAnchW) / (xTW - xAnchW), 0, 1);
      const y0 = deckYAtX(xAnchW) + 1.2;
      return lerp(y0, ySaddle, t * t * 0.72 + t * 0.28);
    } else if (wx <= xTE) {
      // Main center span parabolic suspension sweep! Dips gracefully right down to promenade level at mid-span!
      const mid = (xTW + xTE) * 0.5;
      const half = (xTE - xTW) * 0.5;
      const u = (wx - mid) / half; // -1..+1
      const sagBottom = deckYAtX(mid) + 2.2;
      return sagBottom + (ySaddle - sagBottom) * u * u;
    } else {
      // East side span catenary from east tower saddle to Brooklyn anchorage
      const t = clamp((xAnchE - wx) / (xAnchE - xTE), 0, 1);
      const y0 = deckYAtX(xAnchE) + 1.2;
      return lerp(y0, ySaddle, t * t * 0.72 + t * 0.28);
    }
  };

  // Helper: orient a slender box segment between two 3D points
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const cableMatrices = [];
  const hangerMatrices = [];
  const necklaceMatrices = [];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  const pushBeam = (list, p0, p1, thickness) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.01) return;
    tmpPos.addVectors(p0, p1).multiplyScalar(0.5);
    tmpQ.setFromUnitVectors(upVec, dir.normalize());
    tmpScale.set(thickness, len, thickness);
    tmpM.compose(tmpPos, tmpQ, tmpScale);
    list.push(tmpM.clone());
  };

  for (let ci = 0; ci < cableZs.length; ci++) {
    const cz = bb.z + cableZs[ci];
    const isOuter = (ci === 0 || ci === 3);

    // 1. Main sweeping catenary cable segments
    const steps = 42;
    let prev = null;
    for (let s = 0; s <= steps; s++) {
      const wx = lerp(xAnchW, xAnchE, s / steps);
      const wy = cableYAtX(wx);
      const cur = new THREE.Vector3(wx, wy, cz);
      if (prev) {
        pushBeam(cableMatrices, prev, cur, isOuter ? 0.34 : 0.28);
      }
      // Subtle glowing amber necklace bulbs spaced along the two outer main suspension cables!
      if (isOuter && s > 1 && s < steps - 1 && (s % 2 === 0)) {
        tmpM.makeTranslation(wx, wy + 0.28, cz);
        tmpM.scale(new THREE.Vector3(0.32, 0.32, 0.32));
        necklaceMatrices.push(tmpM.clone());
      }
      prev = cur;
    }

    // 2. Vertical suspender hangers from main cables down to bridge deck
    for (let wx = xAnchW + 1.5; wx <= xAnchE - 1.5; wx += 1.45) {
      if (Math.abs(wx - xTW) < 1.8 || Math.abs(wx - xTE) < 1.8) continue;
      const topY = cableYAtX(wx);
      const botY = deckYAtX(wx) + 0.5;
      if (topY - botY > 0.7) {
        pushBeam(
          hangerMatrices,
          new THREE.Vector3(wx, botY, cz),
          new THREE.Vector3(wx, topY, cz),
          0.11
        );
      }
    }

    // 3. Roebling's iconic fanning DIAGONAL STAY CABLES radiating from each tower saddle!
    for (const txW of towerXs) {
      const saddle = new THREE.Vector3(txW, ySaddle - 0.5, cz);
      // Fan 6 stays to the west and 6 stays to the east of each tower!
      const stayOffsets = [-9.5, -7.6, -5.8, -4.2, -2.8, 2.8, 4.2, 5.8, 7.6, 9.5];
      for (const dx of stayOffsets) {
        const targetX = txW + dx;
        if (targetX < xAnchW + 1 || targetX > xAnchE - 1) continue;
        // Don't cross past the other tower
        if (txW === xTW && targetX > xTE - 2) continue;
        if (txW === xTE && targetX < xTW + 2) continue;
        const target = new THREE.Vector3(targetX, deckYAtX(targetX) + 0.7, cz);
        pushBeam(hangerMatrices, saddle, target, 0.095);
      }
    }
  }

  const makeInstanced = (matrices, mat, castShadow) => {
    const im = new THREE.InstancedMesh(unitBox, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castShadow;
    im.receiveShadow = false;
    return im;
  };

  bridgeGroup.add(makeInstanced(cableMatrices, cableMat, true));
  bridgeGroup.add(makeInstanced(hangerMatrices, hangerMat, false));
  bridgeGroup.add(makeInstanced(necklaceMatrices, cableLightMat, false));

  return { group: bridgeGroup, deckYAtX };
}

// ============================================================================
// 6. TIMES SQUARE & BROADWAY (Red TKTS Steps, Plaza, Animated LED Billboards)
// ============================================================================
function buildTimesSquare(mainGrid, mainPalette, materials) {
  const tsGroup = new THREE.Group();
  tsGroup.name = 'times-square';

  const tsX = LANDMARKS.timesSquare.x; // -13
  const tsZ = LANDMARKS.timesSquare.z; // -38

  // A. Iconic Glowing Red TKTS Stepped Bleachers at the North Tip of the Bowtie Plaza
  const pal = new VoxelPalette();
  const vs = 0.5;
  const g = new VoxelGrid(-10, 10, 0, 16, -12, 12, pal, vs);

  const tktsRed = pal.add(0xff2a44, BUCKET_EMISSIVE, 1.95);
  const tktsRedBright = pal.add(0xff5268, BUCKET_EMISSIVE, 2.15);
  const tktsFrame = pal.add(0x282d38, BUCKET_MATTE);
  const neonCyan = pal.add(0x45e8ff, BUCKET_EMISSIVE, 2.0);
  const neonGold = pal.add(0xffd252, BUCKET_EMISSIVE, 1.95);
  const neonPink = pal.add(0xff4da6, BUCKET_EMISSIVE, 2.0);

  // Rising stepped red glass bleachers facing South (+Z) toward the pedestrian plaza!
  for (let step = 0; step < 8; step++) {
    const zPos = -step; // Steps climb higher going North (-Z)
    const halfW = Math.max(2, 5 - Math.floor(step * 0.35));
    for (let x = -halfW; x <= halfW; x++) {
      for (let y = 0; y <= step; y++) {
        const isTop = (y === step);
        g.set(x, y, zPos, isTop ? (step % 2 === 0 ? tktsRedBright : tktsRed) : tktsFrame);
      }
    }
  }
  // Glowing plaza light columns / bollards framing the pedestrian tables
  for (const [px, pz] of [[-6, 6], [6, 6], [-5, 10], [5, 10]]) {
    g.set(px, 0, pz, tktsFrame);
    g.set(px, 1, pz, tktsFrame);
    g.set(px, 2, pz, px < 0 ? neonCyan : neonGold);
  }
  // Small glowing Broadway marquee canopy on west edge
  g.fillBox(-9, 3, 1, -7, 4, 8, neonPink);

  const tktsMesh = g.buildGroup(materials, { aoStrength: 0.3, name: 'tkts-steps' });
  tktsMesh.position.set(tsX, STREET_Y + 0.5, tsZ - 1);
  tsGroup.add(tktsMesh);

  // B. Dark Media Tower Backing Shells + Animated Canvas2D LED Billboard Panels!
  const darkBacking = mainPalette.add(0x1f2430, BUCKET_MATTE);
  const darkRoofTrim = mainPalette.add(0x363d4d, BUCKET_MATTE);

  // Flanking West/East Broadway media towers + north anchor framing the open Times Square bowtie!
  const mediaTowers = [
    { x0: -16, z0: -45, x1: -12, z1: -43, h: 15 }, // North media anchor right behind red TKTS steps!
    { x0: -21, z0: -43, x1: -18, z1: -33, h: 16 }, // West media wall (faces East into plaza + South!)
    { x0: -9,  z0: -43, x1: -7,  z1: -33, h: 15 }, // East media wall (faces West into plaza + South!)
  ];
  for (const mt of mediaTowers) {
    mainGrid.fillBox(mt.x0, STREET_Y + 1, mt.z0, mt.x1, STREET_Y + mt.h, mt.z1, darkBacking);
    for (let x = mt.x0; x <= mt.x1; x++) {
      mainGrid.set(x, STREET_Y + mt.h, mt.z0, darkRoofTrim);
      mainGrid.set(x, STREET_Y + mt.h, mt.z1, darkRoofTrim);
    }
  }

  // Create 5 animated Canvas2D LED Billboard screens positioned cleanly +0.12 outside the voxel faces (zero clipping/z-fighting!)
  // Note: voxel index k occupies [k, k+1], so x1=-18 has +X face at -17.0, x0=-9 has -X face at -9.0, z1=-43 has +Z face at -42.0, z1=-33 has +Z face at -32.0
  const billboardSpecs = [
    // 1. North anchor towering screen directly above the glowing red TKTS bleachers (faces South into plaza!)
    { pos: [-13.5, STREET_Y + 11.2, -41.88], rotY: 0, w: 4.8, h: 9.6, theme: 'nyc-stack' },
    // 2. West wall broad Broadway marquee facing East across Times Square
    { pos: [-16.88, STREET_Y + 10.2, -37.5], rotY: Math.PI / 2, w: 9.2, h: 9.2, theme: 'broadway' },
    // 3. West wall south-facing corner screen (reads vividly from Harbor!)
    { pos: [-19.0, STREET_Y + 10.5, -31.88], rotY: 0, w: 3.6, h: 9.5, theme: 'cyan-wave' },
    // 4. East wall screen facing West into Times Square
    { pos: [-9.12, STREET_Y + 9.5, -37.5], rotY: -Math.PI / 2, w: 8.8, h: 8.4, theme: 'amber-pulse' },
    // 5. East wall south-facing corner screen (reads vividly from Harbor!)
    { pos: [-7.5, STREET_Y + 9.5, -31.88], rotY: 0, w: 2.8, h: 8.0, theme: 'magenta-grid' },
  ];

  const billboards = [];
  for (let i = 0; i < billboardSpecs.length; i++) {
    const sp = billboardSpecs[i];
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter; // Crisp voxel-pixel billboard aesthetic!
    tex.minFilter = THREE.LinearFilter;

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(1.45, 1.45, 1.45), // Mild HDR pop for bloom
      toneMapped: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(sp.w, sp.h), mat);
    plane.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    plane.rotation.y = sp.rotY;
    tsGroup.add(plane);
    billboards.push({ canvas, ctx, tex, theme: sp.theme, index: i });
  }

  return { group: tsGroup, billboards };
}

// ============================================================================
// 7. CENTRAL PARK (Elongated Footprint, Fall Foliage, Curving Paths, Lake & Bow Bridge)
// ============================================================================
function buildCentralPark(mainGrid, mainPalette, materials) {
  const cp = LANDMARKS.centralPark;
  const cpGroup = new THREE.Group();
  cpGroup.name = 'central-park';

  const parkPath = mainPalette.add(0xa4947a, BUCKET_MATTE);
  const lakeBed = mainPalette.add(0x1b2c40, BUCKET_MATTE);
  const boulder = mainPalette.add(0x7c7f87, BUCKET_MATTE);
  const trunk = mainPalette.add(0x4b3525, BUCKET_MATTE);
  const lampPost = mainPalette.add(0x282d35, BUCKET_MATTE);
  const lampWarm = mainPalette.add(0xffd082, BUCKET_EMISSIVE, 1.65);

  const fallPalettes = [
    mainPalette.addVariants(0xb83a28, 3, 0.06, BUCKET_MATTE), // Deep crimson maple
    mainPalette.addVariants(0xd4672b, 3, 0.06, BUCKET_MATTE), // Burnt orange oak
    mainPalette.addVariants(0xde9e32, 3, 0.06, BUCKET_MATTE), // Golden birch
    mainPalette.addVariants(0xc9ad44, 3, 0.05, BUCKET_MATTE), // Ochre yellow
    mainPalette.addVariants(0x4d6b38, 3, 0.05, BUCKET_MATTE), // Late autumn green
    mainPalette.addVariants(0x2f4a34, 3, 0.04, BUCKET_MATTE), // Dark evergreen pine
  ];

  // Helper: Organic hourglass Lake footprint centered around (lakeX=-1, lakeZ=-64)
  // Narrow waist right at Bow Bridge (z = -64, x = -1)!
  const isLake = (x, z) => {
    const dx = x - cp.lakeX;
    const dz = z - cp.lakeZ;
    // Two lobes (north-west & south-east) pinched at the Bow Bridge waist
    const lobeN = Math.hypot((dx + 1.8) / 5.2, (dz + 5.5) / 4.8);
    const lobeS = Math.hypot((dx - 1.5) / 5.6, (dz - 5.2) / 4.6);
    const waist = Math.hypot(dx / 2.9, dz / 3.4);
    return Math.min(lobeN, lobeS, waist) <= 1.0;
  };

  // A. Carve Lake basin & lay winding gravel paths through Central Park
  for (let z = cp.z0; z <= cp.z1; z++) {
    for (let x = cp.x0; x <= cp.x1; x++) {
      if (isLake(x, z)) {
        mainGrid.set(x, STREET_Y, z, 0);
        mainGrid.set(x, STREET_Y - 1, z, lakeBed);
        continue;
      }
      // Curving pedestrian loop paths + cross-path leading directly onto Bow Bridge!
      const westLoopX = cp.x0 + 3.5 + Math.sin((z - cp.z0) * 0.22) * 2.1;
      const eastLoopX = cp.x1 - 3.5 + Math.cos((z - cp.z0) * 0.19) * 2.1;
      const onWestPath = Math.abs(x - westLoopX) <= 0.9 && z >= cp.z0 + 2 && z <= cp.z1 - 2;
      const onEastPath = Math.abs(x - eastLoopX) <= 0.9 && z >= cp.z0 + 2 && z <= cp.z1 - 2;
      const onBridgeApproach = Math.abs(z - cp.bowBridgeZ) <= 0.9 && Math.abs(x - cp.bowBridgeX) <= 7.5;
      const onSouthPath = Math.abs(z - (cp.z1 - 2)) <= 0.9 && x >= cp.x0 + 2 && x <= cp.x1 - 2;
      const onNorthPath = Math.abs(z - (cp.z0 + 2)) <= 0.9 && x >= cp.x0 + 2 && x <= cp.x1 - 2;

      if (onWestPath || onEastPath || onBridgeApproach || onSouthPath || onNorthPath) {
        mainGrid.set(x, STREET_Y, z, parkPath);
      }
    }
  }

  // B. Central Park Lake reflective water surface (slightly sunken at y = 2.68)
  const lakeGeo = new THREE.PlaneGeometry(16, 23, 1, 1);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x1e3c63,
    roughness: 0.14,
    metalness: 0.55,
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.position.set(cp.lakeX + 0.5, STREET_Y - 0.35, cp.lakeZ + 0.5);
  lakeMesh.receiveShadow = true;
  cpGroup.add(lakeMesh);

  // C. Pale Limestone Arch of BOW BRIDGE spanning the Lake waist (sub-voxel 0.36!)
  const bPal = new VoxelPalette();
  const bVs = 0.36;
  const bg = new VoxelGrid(-13, 13, 0, 12, -5, 5, bPal, bVs);
  const bowPale = bPal.add(0xdad3c4, BUCKET_MATTE);
  const bowCream = bPal.add(0xebe5d7, BUCKET_MATTE);
  const bowStone = bPal.add(0xb3ab9c, BUCKET_MATTE);
  const bowDeck = bPal.add(0x7c624a, BUCKET_MATTE);
  const bowGlobe = bPal.add(0xffe09c, BUCKET_EMISSIVE, 1.8);

  for (let bx = -12; bx <= 12; bx++) {
    const u = bx / 12; // -1..+1
    // Graceful low classical elliptical arch profile!
    const archY = Math.round(5.4 * (1 - u * u * 0.78));
    for (let bz = -3; bz <= 3; bz++) {
      const isRail = Math.abs(bz) === 3;
      // Solid arch deck
      bg.set(bx, archY, bz, isRail ? bowPale : bowDeck);
      // Graceful pale underside arch rib
      if (archY >= 1) {
        bg.set(bx, archY - 1, bz, isRail ? bowCream : bowStone);
      }
      // Open cast-iron pale balustrade railing along both sides
      if (isRail) {
        if ((bx & 1) === 0 || Math.abs(bx) === 12) {
          bg.set(bx, archY + 1, bz, bowCream);
        }
        bg.set(bx, archY + 2, bz, bowPale);
      }
      // Stone end abutments anchoring cleanly into the lakeshore
      if (Math.abs(bx) >= 10) {
        for (let y = 0; y < archY; y++) {
          bg.set(bx, y, bz, bowStone);
        }
      }
    }
    // 4 charming warm vintage globe lamps at the ends & mid-arch
    if (bx === -10 || bx === 10 || bx === 0) {
      bg.set(bx, archY + 3, -3, bowGlobe);
      bg.set(bx, archY + 3, 3, bowGlobe);
    }
  }
  const bowMesh = bg.buildGroup(materials, { aoStrength: 0.35, name: 'bow-bridge' });
  bowMesh.position.set(cp.bowBridgeX + 0.3, STREET_Y - 0.45, cp.bowBridgeZ + 0.5);
  cpGroup.add(bowMesh);

  // D. Layered Autumn Foliage Trees, Glacial Schist Outcrops & Park Lamps
  for (let z = cp.z0 + 1; z <= cp.z1 - 1; z += 2) {
    for (let x = cp.x0 + 1; x <= cp.x1 - 1; x += 2) {
      if (isLake(x, z) || isLake(x + 1, z) || isLake(x - 1, z)) continue;
      // Don't block Bow Bridge sightline!
      if (Math.abs(z - cp.bowBridgeZ) <= 2.5 && Math.abs(x - cp.bowBridgeX) <= 6.5) continue;
      // Keep paths clear
      if (mainGrid.get(x, STREET_Y, z) === parkPath) {
        // Place occasional warm park lamp next to path
        if (hash2(x, z, 719) < 0.09) {
          mainGrid.set(x + 1, STREET_Y + 1, z, lampPost);
          mainGrid.set(x + 1, STREET_Y + 2, z, lampWarm);
        }
        continue;
      }

      const roll = hash2(x, z, 823);
      if (roll < 0.07) {
        // Classic Central Park Manhattan schist boulder outcrop
        mainGrid.set(x, STREET_Y + 1, z, boulder);
        mainGrid.set(x + 1, STREET_Y + 1, z, boulder);
        continue;
      }
      if (roll > 0.54) continue; // Keep inviting open autumn lawns

      const fp = fallPalettes[Math.floor(hash2(x, z, 829) * fallPalettes.length)];
      const treeH = 2 + Math.floor(hash2(x, z, 839) * 3); // 2..4 trunk
      const crownR = treeH >= 4 ? 2 : 1;

      for (let ty = 1; ty <= treeH; ty++) {
        mainGrid.set(x, STREET_Y + ty, z, trunk);
      }
      for (let dy = 0; dy <= crownR + 1; dy++) {
        const layerR = dy === crownR + 1 ? Math.max(0, crownR - 1) : crownR;
        for (let dx = -layerR; dx <= layerR; dx++) {
          for (let dz = -layerR; dz <= layerR; dz++) {
            if (Math.abs(dx) + Math.abs(dz) > layerR + 1) continue;
            if (isLake(x + dx, z + dz)) continue;
            const ch = hash3(x + dx, dy, z + dz, 853);
            mainGrid.set(x + dx, STREET_Y + treeH + dy, z + dz, fp[Math.floor(ch * fp.length)]);
          }
        }
      }
    }
  }

  return { group: cpGroup, lakeMesh };
}
