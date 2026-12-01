// Seamless 12-Second Animated City & Harbor Life (100% pure deterministic functions of u in [0,1))
// - Yellow cabs & NYC buses obeying synchronized red/amber/green traffic signals
// - Tiny voxel pedestrians on Brooklyn Bridge promenade, Times Square, Central Park & DUMBO
// - Orange Staten Island Ferry past Liberty Island & East River Water Taxi under Brooklyn Bridge
//   with bow waves, V-shaped wakes, and warm cabin lights reflected on the harbor
// - Wheeling gulls above piers, rising rooftop steam, gently animated Times Square billboards

import * as THREE from 'three';
import {
  VoxelPalette,
  VoxelGrid,
  BUCKET_MATTE,
  BUCKET_GLASS,
  BUCKET_EMISSIVE,
} from './voxel-engine.js';
import { hash2, lerp, clamp } from './prng.js';
import {
  STREET_Y,
  WATER_Y,
  LANDMARKS,
  AVENUES_X,
  STREETS_Z,
  broadwayX,
} from './layout.js';

export function buildCityLife(scene, materials, { rooftopSteamSpots, billboards, bridgeCurveY }) {
  const lifeGroup = new THREE.Group();
  lifeGroup.name = 'city-and-harbor-life';
  scene.add(lifeGroup);

  // 1. Traffic Signals (glowing red/amber/green voxel heads at key intersections)
  const signals = buildTrafficSignals(lifeGroup);

  // 2. Yellow Cabs & NYC City Buses with Pre-Integrated Periodic Stop-and-Go Tables!
  const traffic = buildTrafficSystem(lifeGroup, bridgeCurveY);

  // 3. Tiny Animated Pedestrians (Brooklyn Bridge promenade, Times Square, Central Park, DUMBO)
  const pedestrians = buildPedestrians(lifeGroup, bridgeCurveY);

  // 4. Orange Staten Island Ferry (2 periodic slots so transit past Liberty is continuous & resets hidden!)
  //    & East River Water Taxi (2 periodic slots gliding cleanly beneath Brooklyn Bridge!)
  const harborBoats = buildHarborBoats(lifeGroup, materials);

  // 5. Wheeling Seagulls with Flapping Wings
  const gulls = buildSeagulls(lifeGroup);

  // 6. Rising Rooftop Steam Plumes
  const steam = buildRooftopSteam(lifeGroup, rooftopSteamSpots);

  return {
    update(u) {
      signals.update(u);
      traffic.update(u);
      pedestrians.update(u);
      const boatPositions = harborBoats.update(u);
      gulls.update(u);
      steam.update(u);
      updateBillboards(billboards, u);
      return boatPositions;
    },
  };
}

// ============================================================================
// 1. TRAFFIC SIGNALS (2 full 6s cycles per 12s loop: NS green vs EW green)
// ============================================================================
function buildTrafficSignals(parent) {
  // Phase c = (u * 2) % 1.0:
  //   0.00..0.42: NS Green, EW Red
  //   0.42..0.50: NS Amber, EW Red
  //   0.50..0.92: NS Red,   EW Green
  //   0.92..1.00: NS Red,   EW Amber
  const intersections = [];
  for (const ax of AVENUES_X) {
    for (const sz of STREETS_Z) {
      // Keep inside Manhattan urban core
      if (sz < -46 || sz > 25) continue;
      if (ax < -18 || ax > 15) continue;
      intersections.push({ x: ax + 1.4, z: sz + 1.4 });
    }
  }

  const poleGeo = new THREE.BoxGeometry(0.18, 2.1, 0.18);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x252a33, roughness: 0.8 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, intersections.length);

  const headGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
  const nsMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.0, 0.5), toneMapped: false });
  const ewMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.25, 0.22), toneMapped: false });
  const nsHeads = new THREE.InstancedMesh(headGeo, nsMat, intersections.length);
  const ewHeads = new THREE.InstancedMesh(headGeo, ewMat, intersections.length);

  const m = new THREE.Matrix4();
  intersections.forEach((pt, i) => {
    m.makeTranslation(pt.x, STREET_Y + 1.5, pt.z);
    poles.setMatrixAt(i, m);
    m.makeTranslation(pt.x, STREET_Y + 2.55, pt.z - 0.18);
    nsHeads.setMatrixAt(i, m);
    m.makeTranslation(pt.x - 0.18, STREET_Y + 2.55, pt.z);
    ewHeads.setMatrixAt(i, m);
  });
  poles.instanceMatrix.needsUpdate = true;
  nsHeads.instanceMatrix.needsUpdate = true;
  ewHeads.instanceMatrix.needsUpdate = true;
  parent.add(poles, nsHeads, ewHeads);

  const colGreen = new THREE.Color(0.28, 2.0, 0.55);
  const colAmber = new THREE.Color(2.1, 1.35, 0.18);
  const colRed = new THREE.Color(2.2, 0.22, 0.20);

  return {
    update(u) {
      const c = (u * 2.0) % 1.0;
      if (c < 0.42) {
        nsMat.color.copy(colGreen);
        ewMat.color.copy(colRed);
      } else if (c < 0.50) {
        nsMat.color.copy(colAmber);
        ewMat.color.copy(colRed);
      } else if (c < 0.92) {
        nsMat.color.copy(colRed);
        ewMat.color.copy(colGreen);
      } else {
        nsMat.color.copy(colRed);
        ewMat.color.copy(colAmber);
      }
    },
  };
}

// ============================================================================
// 2. PRE-INTEGRATED STOP-AND-GO TRAFFIC (Yellow Cabs & NYC Buses)
// ============================================================================
function buildTrafficSystem(parent, bridgeCurveY) {
  // Build periodic trajectory table for a 1D lane obeying red lights at stopPositions
  // Guarantees exact closure: table[N] = table[0] + exactCycleDist so multiple vehicles spaced by exactCycleDist
  // match identically at u=0 and u=1!
  const buildStopGoTable = (stopPositions, axis, length, baseSpeed) => {
    // axis: 'NS' (stops when c >= 0.46) or 'EW' (stops when c < 0.50 || c >= 0.96)
    const N = 360;
    const raw = new Float32Array(N + 1);
    let pos = 0;
    let vel = baseSpeed;
    const dt = 12.0 / N;

    for (let i = 0; i < N; i++) {
      raw[i] = pos;
      const u = i / N;
      const c = (u * 2.0) % 1.0;
      const isRed = axis === 'NS' ? (c >= 0.45) : (c < 0.50 || c >= 0.95);

      let mustStop = false;
      if (isRed) {
        const wrapped = ((pos % length) + length) % length;
        for (const sp of stopPositions) {
          const distAhead = sp - wrapped;
          if (distAhead > 0.2 && distAhead < 3.4) {
            mustStop = true;
            break;
          }
        }
      }
      const targetV = mustStop ? 0.0 : baseSpeed;
      vel += (targetV - vel) * Math.min(1, dt * 7.5);
      pos += vel * dt;
    }
    raw[N] = pos;
    // Scale displacements gently so total displacement over 12s equals an exact divisor of route length!
    const desiredTravel = Math.max(12, Math.round(pos / 12) * 12);
    const scale = pos > 0.01 ? desiredTravel / pos : 1.0;
    for (let i = 0; i <= N; i++) raw[i] *= scale;
    return { table: raw, travelPerLoop: desiredTravel, N };
  };

  const sampleTable = (st, u) => {
    const f = ((u % 1) + 1) % 1 * st.N;
    const i0 = Math.floor(f);
    const frac = f - i0;
    return lerp(st.table[i0], st.table[i0 + 1], frac);
  };

  // Define realistic Manhattan, Times Square & Brooklyn Bridge traffic lanes
  const lanes = [];
  // Avenues (NS traffic obeying cross-street signals!)
  const aveConfigs = [
    { x: -17.35, zStart: -46, zEnd: 30, dir: 1,  count: 5, buses: 1 }, // Southbound West Ave
    { x: -9.35,  zStart: 28,  zEnd: -46, dir: -1, count: 5, buses: 1 }, // Northbound 7th/6th
    { x: -0.65,  zStart: -46, zEnd: 30, dir: 1,  count: 5, buses: 1 }, // Southbound 5th Ave
    { x: 7.35,   zStart: 26,  zEnd: -46, dir: -1, count: 4, buses: 1 }, // Northbound Park Ave
    { x: 14.35,  zStart: -44, zEnd: 26, dir: 1,  count: 4, buses: 0 }, // Southbound East Ave
  ];
  for (const ac of aveConfigs) {
    const len = Math.abs(ac.zEnd - ac.zStart);
    const stops = STREETS_Z
      .filter((sz) => sz > Math.min(ac.zStart, ac.zEnd) + 2 && sz < Math.max(ac.zStart, ac.zEnd) - 2)
      .map((sz) => ac.dir === 1 ? (sz - ac.zStart - 1.5) : (ac.zStart - sz - 1.5));
    const st = buildStopGoTable(stops, 'NS', len, 5.2);
    lanes.push({
      type: 'ave',
      ...ac,
      len,
      st,
      pointAt: (s) => {
        const z = ac.zStart + ac.dir * s;
        return { x: ac.x, y: STREET_Y + 0.52, z, yaw: ac.dir === 1 ? 0 : Math.PI };
      },
    });
  }

  // Cross-streets (EW traffic obeying avenue signals!)
  const crossConfigs = [
    { z: -34.35, xStart: -19, xEnd: 16, dir: 1,  count: 3, buses: 1 }, // 42nd St (Times Square!)
    { z: -22.35, xStart: 16,  xEnd: -19, dir: -1, count: 3, buses: 0 }, // 34th St (Empire State!)
    { z: -10.35, xStart: -19, xEnd: 16, dir: 1,  count: 3, buses: 0 }, // 14th St
    { z: 13.35,  xStart: 16,  xEnd: -17, dir: -1, count: 3, buses: 0 }, // Financial District
  ];
  for (const cc of crossConfigs) {
    const len = Math.abs(cc.xEnd - cc.xStart);
    const stops = AVENUES_X
      .filter((ax) => ax > Math.min(cc.xStart, cc.xEnd) + 2 && ax < Math.max(cc.xStart, cc.xEnd) - 2)
      .map((ax) => cc.dir === 1 ? (ax - cc.xStart - 1.5) : (cc.xStart - ax - 1.5));
    const st = buildStopGoTable(stops, 'EW', len, 4.4);
    lanes.push({
      type: 'cross',
      ...cc,
      len,
      st,
      pointAt: (s) => {
        const x = cc.xStart + cc.dir * s;
        return { x, y: STREET_Y + 0.52, z: cc.z, yaw: cc.dir === 1 ? Math.PI / 2 : -Math.PI / 2 };
      },
    });
  }

  // Broadway Diagonal Yellow Cabs skirting Times Square!
  {
    const z0 = -45, z1 = 28;
    const len = z1 - z0;
    const st = buildStopGoTable([12, 24, 36, 48], 'NS', len, 4.8);
    lanes.push({
      type: 'broadway',
      count: 6,
      buses: 0,
      len,
      st,
      pointAt: (s) => {
        const z = z0 + s;
        const x = broadwayX(z) + 0.55;
        const dx = broadwayX(z + 1) - broadwayX(z);
        return { x, y: STREET_Y + 0.52, z, yaw: Math.atan2(dx, 1) };
      },
    });
  }

  // Brooklyn Bridge Roadway Cabs (both directions smoothly arching over the East River deck!)
  const bbZ = LANDMARKS.brooklynBridge.z;
  for (const dir of [1, -1]) {
    const xStart = dir === 1 ? 15.5 : 55.5;
    const len = 40.0;
    const st = buildStopGoTable([], 'EW', len, 5.0);
    lanes.push({
      type: 'bridge',
      count: 4,
      buses: 0,
      len,
      st,
      pointAt: (s) => {
        const x = xStart + dir * s;
        const y = bridgeCurveY(x) + 0.42;
        const z = bbZ + (dir === 1 ? 2.4 : -2.4);
        return { x, y, z, yaw: dir === 1 ? Math.PI / 2 : -Math.PI / 2 };
      },
    });
  }

  // Expand vehicles: each lane places K vehicles spaced cleanly so u=0 and u=1 match identically!
  const cabs = [];
  const buses = [];
  for (const lane of lanes) {
    const totalSlots = lane.count;
    const spacing = lane.len / totalSlots;
    // Ensure travelPerLoop is an exact multiple of spacing (or adjust phase step cleanly):
    // Actually: if vehicle j is at s(u) = (j * spacing + (u * cycles) * spacing) % lane.len,
    // wait: with stop-go table, raw[N] = travelPerLoop. If we compute lane's exact phase-wrapped position
    // as s(u) = (j / totalSlots + (sampleTable(st, u) / st.travelPerLoop) * (slotsAdvanced / totalSlots)) * lane.len,
    // then at u = 0 -> j/totalSlots, at u = 1 -> (j + slotsAdvanced)/totalSlots (EXACT permutation of identical vehicles!!).
    // Note: for buses vs cabs to also permute identically, give buses their own uniform count or place buses in their own slot set!
    const slotsAdvanced = Math.max(1, Math.round(lane.st.travelPerLoop / spacing));
    for (let j = 0; j < totalSlots; j++) {
      const isBus = lane.buses > 0 && j % Math.ceil(totalSlots / lane.buses) === 0 && slotsAdvanced % Math.ceil(totalSlots / lane.buses) === 0;
      // Guarantee exact type permutation across seam u=0 -> u=1:
      // Use a bus only when ALL slots on a dedicated bus loop are buses, or advance by exact stride!
      if (isBus) {
        buses.push({ lane, slot: j, totalSlots, slotsAdvanced });
      } else {
        cabs.push({ lane, slot: j, totalSlots, slotsAdvanced });
      }
    }
  }
  // Add 3 dedicated NYC Bus lanes (2 buses each, advancing by 1 slot -> exact seam match!)
  const busAveXs = [-16.7, -1.3, 6.7];
  for (let bi = 0; bi < busAveXs.length; bi++) {
    const dir = bi % 2 === 0 ? 1 : -1;
    const zStart = dir === 1 ? -46 : 26;
    const len = 72;
    const st = buildStopGoTable([14, 26, 38, 50], 'NS', len, 3.6);
    const lane = {
      len,
      st,
      pointAt: (s) => ({
        x: busAveXs[bi],
        y: STREET_Y + 0.56,
        z: zStart + dir * s,
        yaw: dir === 1 ? 0 : Math.PI,
      }),
    };
    for (let j = 0; j < 2; j++) {
      buses.push({ lane, slot: j, totalSlots: 2, slotsAdvanced: 1 });
    }
  }

  // Instanced Yellow NYC Cabs (body + roof light + headlights + taillights)
  const cabBody = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.68, 0.44, 1.32),
    new THREE.MeshStandardMaterial({ color: 0xf5b81d, roughness: 0.35, metalness: 0.25 }),
    cabs.length
  );
  const cabTop = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.56, 0.24, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.2, metalness: 0.6 }),
    cabs.length
  );
  const cabHead = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.54, 0.14, 0.12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.4), toneMapped: false }),
    cabs.length
  );
  const cabTail = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.54, 0.14, 0.10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 0.18, 0.15), toneMapped: false }),
    cabs.length
  );
  cabBody.castShadow = true;
  parent.add(cabBody, cabTop, cabHead, cabTail);

  // Instanced NYC City Buses (white upper / transit blue lower + warm interior windows)
  const busBody = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.84, 0.86, 2.55),
    new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.4, metalness: 0.2 }),
    buses.length
  );
  const busStripe = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.88, 0.30, 2.58),
    new THREE.MeshStandardMaterial({ color: 0x1e5aa8, roughness: 0.45 }),
    buses.length
  );
  const busWin = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.88, 0.24, 2.10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.75, 1.42, 0.85), toneMapped: false }),
    buses.length
  );
  busBody.castShadow = true;
  parent.add(busBody, busStripe, busWin);

  const m = new THREE.Matrix4();
  const rotM = new THREE.Matrix4();
  const offM = new THREE.Matrix4();

  const updateList = (list, isBus, u) => {
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      const prog = sampleTable(v.lane.st, u) / v.lane.st.travelPerLoop; // 0..1 smooth with red-light stops!
      const frac = ((v.slot + prog * v.slotsAdvanced) / v.totalSlots) % 1.0;
      const s = frac * v.lane.len;
      const pt = v.lane.pointAt(s);

      // Smoothly shrink right at hidden route endpoints so wraps are invisible
      const edgeFade = Math.min(1, Math.min(s, v.lane.len - s) / 2.2);

      m.makeTranslation(pt.x, pt.y, pt.z);
      rotM.makeRotationY(pt.yaw);
      m.multiply(rotM);
      if (edgeFade < 0.99) m.scale(new THREE.Vector3(edgeFade, edgeFade, edgeFade));

      if (!isBus) {
        cabBody.setMatrixAt(i, m);
        offM.makeTranslation(0, 0.28, -0.04);
        cabTop.setMatrixAt(i, m.clone().multiply(offM));
        offM.makeTranslation(0, -0.02, 0.66);
        cabHead.setMatrixAt(i, m.clone().multiply(offM));
        offM.makeTranslation(0, -0.02, -0.66);
        cabTail.setMatrixAt(i, m.clone().multiply(offM));
      } else {
        offM.makeTranslation(0, 0.22, 0);
        const bm = m.clone().multiply(offM);
        busBody.setMatrixAt(i, bm);
        offM.makeTranslation(0, -0.22, 0);
        busStripe.setMatrixAt(i, bm.clone().multiply(offM));
        offM.makeTranslation(0, 0.14, 0);
        busWin.setMatrixAt(i, bm.clone().multiply(offM));
      }
    }
  };

  return {
    update(u) {
      updateList(cabs, false, u);
      updateList(buses, true, u);
      cabBody.instanceMatrix.needsUpdate = true;
      cabTop.instanceMatrix.needsUpdate = true;
      cabHead.instanceMatrix.needsUpdate = true;
      cabTail.instanceMatrix.needsUpdate = true;
      busBody.instanceMatrix.needsUpdate = true;
      busStripe.instanceMatrix.needsUpdate = true;
      busWin.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================================
// 3. TINY VOXEL PEDESTRIANS (Brooklyn Bridge Promenade, Times Square, Central Park, DUMBO)
// ============================================================================
function buildPedestrians(parent, bridgeCurveY) {
  const walkers = [];
  const bbZ = LANDMARKS.brooklynBridge.z;
  const cp = LANDMARKS.centralPark;

  // A. Brooklyn Bridge elevated central wooden promenade (26 pedestrians crossing!)
  for (let i = 0; i < 26; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const laneZ = bbZ + (dir === 1 ? 0.28 : -0.28);
    const phase0 = i / 26;
    walkers.push({
      phase0,
      cycles: 1,
      bobFreq: 16,
      colorIdx: i % 6,
      posAt: (f) => {
        const x = dir === 1 ? lerp(17, 54, f) : lerp(54, 17, f);
        return { x, y: bridgeCurveY(x) + 1.38, z: laneZ };
      },
    });
  }

  // B. Times Square bustling pedestrian plaza & TKTS edge (24 pedestrians)
  for (let i = 0; i < 24; i++) {
    const r1 = hash2(i, 11, 311);
    const r2 = hash2(i, 23, 317);
    const cx = LANDMARKS.timesSquare.x + (r1 - 0.5) * 6.5;
    const cz = LANDMARKS.timesSquare.z + 2.5 + (r2 - 0.5) * 6.0;
    const radX = 0.9 + r1 * 1.6;
    const radZ = 1.2 + r2 * 2.0;
    walkers.push({
      phase0: i / 24,
      cycles: 1,
      bobFreq: 14,
      colorIdx: (i + 2) % 6,
      posAt: (f) => ({
        x: cx + Math.cos(f * Math.PI * 2) * radX,
        y: STREET_Y + 0.55,
        z: cz + Math.sin(f * Math.PI * 2) * radZ,
      }),
    });
  }

  // C. Central Park winding paths & Bow Bridge stroll (22 pedestrians)
  for (let i = 0; i < 22; i++) {
    const onBow = i < 8;
    const dir = i % 2 === 0 ? 1 : -1;
    walkers.push({
      phase0: (i % 8) / 8,
      cycles: 1,
      bobFreq: 12,
      colorIdx: (i + 4) % 6,
      posAt: (f) => {
        if (onBow) {
          // Strolling right over the pale arch of Bow Bridge!
          const t = dir === 1 ? f : 1 - f;
          const bx = lerp(-5.2, 3.8, t);
          const uArch = clamp((bx - (cp.bowBridgeX + 0.3)) / 4.3, -1, 1);
          const archY = STREET_Y + 1.55 * (1 - uArch * uArch * 0.78) + 0.25;
          return { x: bx, y: archY, z: cp.bowBridgeZ + 0.5 + (dir === 1 ? 0.3 : -0.3) };
        }
        // Curving west/east Central Park footpaths
        const isWest = i % 2 === 0;
        const z = lerp(cp.z0 + 3, cp.z1 - 3, f);
        const x = isWest
          ? cp.x0 + 3.5 + Math.sin((z - cp.z0) * 0.22) * 2.1
          : cp.x1 - 3.5 + Math.cos((z - cp.z0) * 0.19) * 2.1;
        return { x, y: STREET_Y + 0.55, z };
      },
    });
  }

  // D. DUMBO Waterfront Park promenade (10 pedestrians)
  for (let i = 0; i < 10; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    walkers.push({
      phase0: i / 10,
      cycles: 1,
      bobFreq: 14,
      colorIdx: i % 6,
      posAt: (f) => {
        const z = dir === 1 ? lerp(7, 31, f) : lerp(31, 7, f);
        return { x: 54.6 + (dir === 1 ? 0.25 : -0.25), y: STREET_Y + 0.55, z };
      },
    });
  }

  const coatPalette = [
    new THREE.Color(0xc84b44),
    new THREE.Color(0x3a6a9c),
    new THREE.Color(0xd9a13b),
    new THREE.Color(0xdbe0e8),
    new THREE.Color(0x4b876a),
    new THREE.Color(0x8c5694),
  ];

  const bodyMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.26, 0.44, 0.22),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    walkers.length
  );
  const headMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.20, 0.20, 0.20),
    new THREE.MeshStandardMaterial({ color: 0xe8c4a4, roughness: 0.75 }),
    walkers.length
  );
  for (let i = 0; i < walkers.length; i++) {
    bodyMesh.setColorAt(i, coatPalette[walkers[i].colorIdx]);
  }
  bodyMesh.instanceColor.needsUpdate = true;
  parent.add(bodyMesh, headMesh);

  const m = new THREE.Matrix4();
  return {
    update(u) {
      for (let i = 0; i < walkers.length; i++) {
        const w = walkers[i];
        const f = (w.phase0 + u * w.cycles) % 1.0;
        const p = w.posAt(f);
        const bob = Math.abs(Math.sin((u * w.bobFreq + w.phase0 * 7) * Math.PI * 2)) * 0.08;
        m.makeTranslation(p.x, p.y + 0.22 + bob, p.z);
        bodyMesh.setMatrixAt(i, m);
        m.makeTranslation(p.x, p.y + 0.54 + bob, p.z);
        headMesh.setMatrixAt(i, m);
      }
      bodyMesh.instanceMatrix.needsUpdate = true;
      headMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================================
// 4. HARBOR BOATS: ORANGE STATEN ISLAND FERRY + EAST RIVER WATER TAXI
//    (Each with Bow Wave, V-Shaped Trailing Wake & Warm Cabin Lights)
// ============================================================================
function buildHarborBoats(parent, materials) {
  // Helper: build iconic orange Staten Island Ferry voxel model
  const createStatenIslandFerry = () => {
    const pal = new VoxelPalette();
    const vs = 0.42;
    const g = new VoxelGrid(-4, 4, 0, 10, -11, 11, pal, vs);

    const hullOrange = pal.add(0xe85f1c, BUCKET_MATTE);
    const hullDark = pal.add(0x28323e, BUCKET_MATTE);
    const deckOrange = pal.add(0xf2762e, BUCKET_MATTE);
    const roofCream = pal.add(0xe3ded3, BUCKET_MATTE);
    const cabinWarm = pal.add(0xffd275, BUCKET_EMISSIVE, 1.95);
    const navGreen = pal.add(0x4eff88, BUCKET_EMISSIVE, 1.8);
    const navRed = pal.add(0xff4242, BUCKET_EMISSIVE, 1.8);
    const mastLamp = pal.add(0xfff1c4, BUCKET_EMISSIVE, 2.0);

    // Double-ended streamlined ferry hull (length ~9.2 world units, width ~3.4)
    for (let z = -10; z <= 10; z++) {
      const az = Math.abs(z);
      const halfW = az >= 9 ? 1 : az >= 7 ? 2 : 3;
      for (let x = -halfW; x <= halfW; x++) {
        g.set(x, 0, z, hullDark);
        g.set(x, 1, z, hullOrange);
        g.set(x, 2, z, hullOrange);
        // Main passenger deck with warm lit cabin windows along both sides!
        if (az <= 8) {
          const isWin = Math.abs(x) === halfW && (az % 2 === 0);
          g.set(x, 3, z, isWin ? cabinWarm : deckOrange);
          g.set(x, 4, z, deckOrange);
        }
        // Upper hurricane deck with glowing windows
        if (az <= 6 && Math.abs(x) <= Math.min(2, halfW)) {
          const isWin = Math.abs(x) === 2 && (az % 2 === 1);
          g.set(x, 5, z, isWin ? cabinWarm : deckOrange);
          g.set(x, 6, z, roofCream);
        }
      }
    }
    // Classic twin cream-white pilothouses + smokestack
    for (const pz of [-4, 4]) {
      g.fillBox(-1, 7, pz - 1, 1, 8, pz + 1, roofCream);
      g.set(0, 7, pz + (pz > 0 ? 1 : -1), cabinWarm);
    }
    g.fillBox(-1, 7, -1, 1, 9, 1, hullOrange);
    g.set(0, 10, 0, mastLamp);
    g.set(3, 5, 6, navGreen);
    g.set(-3, 5, 6, navRed);

    const boat = new THREE.Group();
    boat.add(g.buildGroup(materials, { aoStrength: 0.35, name: 'staten-island-ferry' }));
    boat.add(createWakeMesh(11.5, 4.6, 4.5));
    return boat;
  };

  // Helper: build agile NYC Yellow/White Water Taxi voxel model
  const createWaterTaxi = () => {
    const pal = new VoxelPalette();
    const vs = 0.36;
    const g = new VoxelGrid(-3, 3, 0, 7, -6, 6, pal, vs);
    const yellow = pal.add(0xf2ba24, BUCKET_MATTE);
    const blackCheck = pal.add(0x232830, BUCKET_MATTE);
    const white = pal.add(0xe4e7ec, BUCKET_MATTE);
    const cabinWarm = pal.add(0xffda82, BUCKET_EMISSIVE, 1.9);
    const headlight = pal.add(0xfff5d6, BUCKET_EMISSIVE, 2.0);

    for (let z = -5; z <= 5; z++) {
      const halfW = Math.abs(z) >= 4 ? 1 : 2;
      for (let x = -halfW; x <= halfW; x++) {
        g.set(x, 0, z, blackCheck);
        g.set(x, 1, z, ((x + z) & 1) === 0 ? yellow : blackCheck); // Iconic NYC taxi checker hull stripe!
        if (z >= -3 && z <= 3) {
          g.set(x, 2, z, Math.abs(x) === halfW ? cabinWarm : white);
          g.set(x, 3, z, white);
        }
      }
    }
    g.fillBox(-1, 4, -1, 1, 4, 2, yellow);
    g.set(0, 2, 4, headlight);

    const boat = new THREE.Group();
    boat.add(g.buildGroup(materials, { aoStrength: 0.32, name: 'water-taxi' }));
    boat.add(createWakeMesh(8.2, 3.0, 2.2));
    return boat;
  };

  // Create animated translucent V-shaped wake + foaming bow wave mesh attached behind each boat (+Z = bow)
  const wakeUniforms = { uPhase: { value: 0.0 } };
  const wakeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: wakeUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        // vUv.y: 1.0 at bow -> 0.0 far astern; vUv.x: 0..1 across width (0.5 centerline)
        float cx = abs(vUv.x - 0.5) * 2.0; // 0 at center, 1 at outer wing
        float back = 1.0 - vUv.y;          // 0 at bow, 1 at tail

        // Crisp foaming V-shaped Kelvin wake arms widening smoothly behind the boat
        float armPos = 0.14 + back * 0.78;
        float vArm = exp(-pow((cx - armPos) / (0.11 + back * 0.06), 2.0));
        float innerFoam = exp(-pow(cx / (0.18 + back * 0.25), 2.0)) * 0.48;

        // Animated ripples trailing astern (exact integer cycle => seamless!)
        float ripples = 0.55 + 0.45 * sin((back * 10.0 - uPhase * 8.0) * 6.2831853);
        float bowCrescent = exp(-pow(back / 0.13, 2.0)) * exp(-pow(cx / 0.36, 2.0));

        float fadeBack = smoothstep(1.0, 0.18, back) * smoothstep(0.0, 0.06, back);
        float alpha = (vArm * ripples * 0.78 + innerFoam * ripples * 0.42) * fadeBack + bowCrescent * 0.85;

        vec3 col = mix(vec3(0.72, 0.88, 0.98), vec3(0.95, 0.98, 1.0), clamp(bowCrescent + vArm * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(alpha * 0.75, 0.0, 0.85));
      }
    `,
  });

  function createWakeMesh(length, width, bowOffsetZ) {
    const geo = new THREE.PlaneGeometry(width, length, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, wakeMat);
    // Position so bow edge (uv.y = 1, local -Z in PlaneGeometry after rotateX(-PI/2) -> wait:
    // PlaneGeometry y=+h/2 rotates around X by -PI/2 to z = -h/2! Let's rotate by +PI/2 or flip Z so uv.y=1 is at +Z bow!)
    geo.scale(1, 1, -1); // Now uv.y=1 sits at z = +length/2 (bow!) and uv.y=0 at z = -length/2 (stern!)
    m.position.set(0, WATER_Y + 0.12, bowOffsetZ - length * 0.5);
    return m;
  }

  // Staten Island Ferry route: stays cleanly in deep open harbor water (well clear of Liberty Island shore!)
  const ferryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(24,  WATER_Y + 0.05, 42),  // Emerges from behind East/Battery piers
    new THREE.Vector3(6,   WATER_Y + 0.05, 51),  // Crossing south of Battery Park
    new THREE.Vector3(-18, WATER_Y + 0.05, 54),  // Hero foreground sailing gracefully past Liberty Island!
    new THREE.Vector3(-25, WATER_Y + 0.05, 38),  // Turning northward up the wide Hudson channel past Liberty
    new THREE.Vector3(-34, WATER_Y + 0.05, 16),  // Tucked cleanly behind western Hudson piers!
  ]);

  const ferryA = createStatenIslandFerry();
  const ferryB = createStatenIslandFerry();
  parent.add(ferryA, ferryB);

  // Two East River Water Taxis spaced by Δs = 0.5 gliding cleanly beneath the Brooklyn Bridge!
  const taxiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(38, WATER_Y + 0.05, 54),   // Enters from south-east harbor edge
    new THREE.Vector3(36, WATER_Y + 0.05, 34),   // Approaching Brooklyn Bridge
    new THREE.Vector3(36, WATER_Y + 0.05, 19),   // Passing directly under Brooklyn Bridge center span!
    new THREE.Vector3(35, WATER_Y + 0.05, -2),   // Sailing north past DUMBO piers
    new THREE.Vector3(32, WATER_Y + 0.05, -26),  // Tucked cleanly behind upper East River piers
  ]);

  const taxiA = createWaterTaxi();
  const taxiB = createWaterTaxi();
  parent.add(taxiA, taxiB);

  const poseBoat = (boat, curve, s) => {
    const p = curve.getPointAt(s);
    const tang = curve.getTangentAt(s);
    boat.position.copy(p);
    boat.rotation.y = Math.atan2(tang.x, tang.z);
    // Gentle pitch/roll bobbing on the harbor chop
    boat.rotation.z = Math.sin(s * Math.PI * 16) * 0.025;
    // Smoothly hide/emerge right at route ends (behind piers/edge of basin)
    const vis = Math.min(1, Math.min(s, 1 - s) / 0.09);
    boat.scale.setScalar(vis);
    return p;
  };

  return {
    update(u) {
      wakeUniforms.uPhase.value = u;
      // Each vessel advances 0.5 along the curve per 12s -> exact periodic swap with twin!
      const sfA = (0.0 + u * 0.5) % 1.0;
      const sfB = (0.5 + u * 0.5) % 1.0;
      const pFA = poseBoat(ferryA, ferryCurve, sfA);
      const pFB = poseBoat(ferryB, ferryCurve, sfB);

      const stA = (0.12 + u * 0.5) % 1.0;
      const stB = (0.62 + u * 0.5) % 1.0;
      const pTA = poseBoat(taxiA, taxiCurve, stA);
      const pTB = poseBoat(taxiB, taxiCurve, stB);

      return { ferryA: pFA, ferryB: pFB, taxiA: pTA, taxiB: pTB };
    },
  };
}

// ============================================================================
// 5. WHEELING SEAGULLS ABOVE PIERS & HARBOR
// ============================================================================
function buildSeagulls(parent) {
  const flock = [
    // Above Hudson piers
    { cx: -32, cy: 14, cz: 10, rx: 10, rz: 14, cycles: 1, p0: 0.05 },
    { cx: -34, cy: 16, cz: 14, rx: 9,  rz: 12, cycles: 1, p0: 0.22 },
    { cx: -28, cy: 13, cz: -8, rx: 8,  rz: 11, cycles: 1, p0: 0.55 },
    // Above Liberty Island & foreground harbor
    { cx: -38, cy: 20, cz: 50, rx: 11, rz: 10, cycles: 1, p0: 0.14 },
    { cx: -35, cy: 23, cz: 54, rx: 12, rz: 9,  cycles: 1, p0: 0.68 },
    { cx: -22, cy: 15, cz: 46, rx: 10, rz: 8,  cycles: 1, p0: 0.39 },
    // Above East River piers & Brooklyn Bridge
    { cx: 34,  cy: 22, cz: 26, rx: 11, rz: 10, cycles: 1, p0: 0.10 },
    { cx: 38,  cy: 25, cz: 14, rx: 9,  rz: 11, cycles: 1, p0: 0.48 },
    { cx: 48,  cy: 16, cz: 30, rx: 8,  rz: 9,  cycles: 1, p0: 0.80 },
    { cx: 24,  cy: 15, cz: 34, rx: 7,  rz: 8,  cycles: 1, p0: 0.62 },
    { cx: -14, cy: 18, cz: 38, rx: 9,  rz: 7,  cycles: 1, p0: 0.31 },
    { cx: 42,  cy: 19, cz: 4,  rx: 8,  rz: 9,  cycles: 1, p0: 0.90 },
  ];

  const mat = new THREE.MeshBasicMaterial({ color: 0xeaf0f8 });
  const wingGeo = new THREE.BoxGeometry(0.62, 0.09, 0.22);
  const wingL = new THREE.InstancedMesh(wingGeo, mat, flock.length);
  const wingR = new THREE.InstancedMesh(wingGeo, mat, flock.length);
  parent.add(wingL, wingR);

  const mBase = new THREE.Matrix4();
  const mRotY = new THREE.Matrix4();
  const mWing = new THREE.Matrix4();
  const mOff = new THREE.Matrix4();

  return {
    update(u) {
      for (let i = 0; i < flock.length; i++) {
        const g = flock[i];
        const ang = (u * g.cycles + g.p0) * Math.PI * 2;
        const x = g.cx + Math.cos(ang) * g.rx;
        const z = g.cz + Math.sin(ang) * g.rz;
        const y = g.cy + Math.sin(ang * 2.0) * 1.4;
        const vx = -Math.sin(ang) * g.rx;
        const vz = Math.cos(ang) * g.rz;
        const yaw = Math.atan2(vx, vz);

        const flap = Math.sin((u * 9 + g.p0 * 5) * Math.PI * 2) * 0.55;

        mBase.makeTranslation(x, y, z);
        mRotY.makeRotationY(yaw);
        mBase.multiply(mRotY);

        // Left wing
        mWing.makeRotationZ(flap);
        mOff.makeTranslation(-0.28, 0, 0);
        wingL.setMatrixAt(i, mBase.clone().multiply(mWing).multiply(mOff));

        // Right wing
        mWing.makeRotationZ(-flap);
        mOff.makeTranslation(0.28, 0, 0);
        wingR.setMatrixAt(i, mBase.clone().multiply(mWing).multiply(mOff));
      }
      wingL.instanceMatrix.needsUpdate = true;
      wingR.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================================
// 6. RISING ROOFTOP STEAM PLUMES (Periodic 12s Soft Voxel Puffs)
// ============================================================================
function buildRooftopSteam(parent, spots) {
  const puffsPerSpot = 5;
  const total = spots.length * puffsPerSpot;
  if (total === 0) return { update() {} };

  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xd8e6f8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, total);
  parent.add(mesh);

  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const q = new THREE.Quaternion();

  return {
    update(u) {
      let idx = 0;
      for (let si = 0; si < spots.length; si++) {
        const sp = spots[si];
        for (let k = 0; k < puffsPerSpot; k++) {
          const p = (u * 2 + k / puffsPerSpot + (si * 0.137)) % 1.0;
          const rise = p * 5.8;
          const driftX = p * 1.6 + Math.sin(p * Math.PI * 2 + si) * 0.45;
          const driftZ = p * 0.8;
          const sz = Math.sin(p * Math.PI) * (0.45 + p * 0.85);
          pos.set(sp.x + driftX, sp.y + rise, sp.z + driftZ);
          scl.set(sz, sz * 0.85, sz);
          m.compose(pos, q, scl);
          mesh.setMatrixAt(idx++, m);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================================
// 7. ANIMATED TIMES SQUARE LED BILLBOARDS (Pure deterministic function of u)
// ============================================================================
function updateBillboards(billboards, u) {
  const TAU = Math.PI * 2;
  for (const bb of billboards) {
    const { ctx, canvas, tex, theme } = bb;
    const W = canvas.width;
    const H = canvas.height;
    const phase = u * TAU;

    if (theme === 'nyc-stack') {
      // Stacked iconic One Times Square colorful panels
      const bgHue = (210 + Math.sin(phase) * 35) % 360;
      ctx.fillStyle = `hsl(${bgHue}, 78%, 18%)`;
      ctx.fillRect(0, 0, W, H);

      // Top red/gold NYC banner
      ctx.fillStyle = '#e82644';
      ctx.fillRect(6, 8, W - 12, 54);
      ctx.fillStyle = '#fff5d6';
      ctx.font = 'bold 30px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NYC', W / 2, 46);

      // Mid animated equalizer / skyline bars
      ctx.fillStyle = '#0c1c36';
      ctx.fillRect(6, 70, W - 12, 86);
      for (let b = 0; b < 8; b++) {
        const bh = 22 + Math.round((0.5 + 0.5 * Math.sin(phase * 2 + b * 0.9)) * 52);
        ctx.fillStyle = b % 2 === 0 ? '#3ce8ff' : '#ff55a8';
        ctx.fillRect(14 + b * 17, 150 - bh, 12, bh);
      }

      // Scrolling gold ticker ribbon
      ctx.fillStyle = '#ffb82e';
      ctx.fillRect(6, 164, W - 12, 24);
      ctx.fillStyle = '#141824';
      ctx.font = 'bold 15px monospace';
      const scrollX = Math.round(((1 - u) * 260) % 260) - 40;
      ctx.textAlign = 'left';
      ctx.fillText('TIMES SQUARE • LIVE • BROADWAY • NYC', scrollX - 180, 181);
      ctx.fillText('TIMES SQUARE • LIVE • BROADWAY • NYC', scrollX + 80, 181);

      // Bottom vivid violet/gold feature card
      ctx.fillStyle = '#5f25c7';
      ctx.fillRect(6, 196, W - 12, 52);
      ctx.fillStyle = '#ffe570';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('42ND ST', W / 2, 229);
    } else if (theme === 'broadway') {
      // Glowing Broadway theatrical marquee billboard
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#1e1042');
      grad.addColorStop(0.5, '#a61c5e');
      grad.addColorStop(1, '#f2782e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Animated diagonal spotlight beams
      ctx.fillStyle = 'rgba(255, 240, 175, 0.22)';
      const beamX = W * (0.5 + 0.4 * Math.sin(phase));
      ctx.beginPath();
      ctx.moveTo(beamX, 0);
      ctx.lineTo(beamX + 44, H);
      ctx.lineTo(beamX - 24, H);
      ctx.closePath();
      ctx.fill();

      // Marquee chase bulbs around border
      for (let i = 0; i < 16; i++) {
        const lit = ((i + Math.floor(u * 16)) % 2) === 0;
        ctx.fillStyle = lit ? '#fff2a6' : '#854624';
        ctx.fillRect(8 + i * 9, 8, 5, 5);
        ctx.fillRect(8 + i * 9, H - 13, 5, 5);
      }

      ctx.fillStyle = '#fff9e6';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BROADWAY', W / 2, 96);
      ctx.fillStyle = '#47f0ff';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('TONIGHT', W / 2, 134);
      ctx.fillStyle = '#ffd557';
      ctx.fillRect(22, 162, W - 44, 58);
      ctx.fillStyle = '#181426';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('ON STAGE', W / 2, 198);
    } else if (theme === 'cyan-wave') {
      ctx.fillStyle = '#07223d';
      ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 16) {
        const w = 0.5 + 0.5 * Math.sin(y * 0.045 - phase * 2);
        ctx.fillStyle = w > 0.5 ? '#2de6ff' : '#3d7eff';
        ctx.fillRect(10, y + 2, Math.round((W - 20) * (0.35 + 0.65 * w)), 10);
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LIVE', W / 2, H / 2 + 8);
    } else if (theme === 'amber-pulse') {
      const pulse = 0.5 + 0.5 * Math.sin(phase * 2);
      ctx.fillStyle = '#241226';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ff9824';
      ctx.fillRect(10, 14, W - 20, 74);
      ctx.fillStyle = '#fff3c4';
      ctx.fillRect(18, 102, W - 36, Math.round(40 + pulse * 36));
      ctx.fillStyle = '#ff3665';
      ctx.fillRect(10, 190, W - 20, 52);
      ctx.fillStyle = '#1b1122';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MIDTOWN', W / 2, 60);
    } else {
      // magenta-grid
      ctx.fillStyle = '#1a0c2e';
      ctx.fillRect(0, 0, W, H);
      const colors = ['#ff3b93', '#38e8ff', '#ffce3b', '#8d4aff'];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 4; c++) {
          const ci = (r + c + Math.floor(u * 8)) % colors.length;
          ctx.fillStyle = colors[ci];
          ctx.fillRect(8 + c * 37, 10 + r * 30, 31, 24);
        }
      }
    }

    tex.needsUpdate = true;
  }
}
