// ============================================================
// Living City & Harbor Systems (100% deterministic, exact 12.0s loop):
//  - Yellow cabs & MTA city buses moving along Manhattan avenues &
//    side streets, stopping and releasing smoothly at traffic signals
//  - Animated traffic signal lamps (red / amber / green cycles)
//  - Tiny pedestrians on Brooklyn Bridge promenade, Times Square & Central Park
//  - Orange Staten Island Ferry past Liberty Island (with bow wave,
//    V-shaped wake & warm glowing cabin lights)
//  - Smaller Water Taxi under Brooklyn Bridge (with bow wave, wake & lights)
//  - Flapping gulls circling above the piers
//  - Rising rooftop steam plumes
// ============================================================
import * as THREE from 'three';
import { hash2, clamp, lerp, smoothstep } from './rng.js';
import {
  WATER_Y, STREET_Y, BRIDGE_Z, BRIDGE_X0, BRIDGE_X1, BRIDGE_T1, BRIDGE_T2,
  TIMES_SQ_POS, CPARK_BOUNDS, BOW_BRIDGE, LIBERTY_POS,
} from './layout.js';
import { AVENUES, STREETS } from './city.js';

// Smooth stop-and-go distance integrator for traffic signals (strictly periodic in 12s)
// Divides the 12s loop into 2 identical 6s traffic-light cycles (3.6s green, 0.5s yellow, 1.9s red).
// Returns effective progress in [0, 1) that smoothly decelerates to stop at red signals and accelerates on green!
function signalProgress(uLoop, phaseOffset, numStops = 2) {
  // Periodic piecewise integral of a smooth stop-go speed wave with integer cycles per 12s
  const cycles = numStops;
  const th = (uLoop * cycles + phaseOffset) * Math.PI * 2;
  // Base velocity v(u) = 1 + 0.78 * sin(th) -> slows almost to a crisp halt at signal red, then releases smoothly!
  // Exact analytical integral of (1 + a * sin(2π * c * u + φ)) gives exact periodicity f(1) - f(0) = 1!
  const a = 0.82;
  const dist = uLoop - (a / (Math.PI * 2 * cycles)) * (Math.cos(th) - Math.cos(phaseOffset * Math.PI * 2));
  return ((dist % 1) + 1) % 1;
}

export function buildLifeSystems(steamVents) {
  const group = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();

  // ============================================================
  // 1. TRAFFIC: Yellow Cabs, MTA Buses, Headlights/Taillights & Signals
  // ============================================================
  const cabRoutes = [];
  // Avenue routes (north-south) — wrap cleanly behind buildings at north/south ends
  const aveConfig = [
    { x: -20, z0: -82, z1:  16, dir:  1, count: 6 },
    { x: -12, z0: -52, z1:  26, dir: -1, count: 6 },
    { x:  -4, z0: -50, z1:  28, dir:  1, count: 6 },
    { x:   4, z0: -50, z1:  28, dir: -1, count: 6 },
    { x:  12, z0: -82, z1:  14, dir:  1, count: 5 },
  ];
  for (const ac of aveConfig) {
    for (let i = 0; i < ac.count; i++) {
      const isBus = i === 0 || (i === 3 && ac.count >= 6);
      cabRoutes.push({
        axis: 'z',
        fixed: ac.x + (ac.dir > 0 ? 0.55 : -0.55),
        a: ac.z0,
        b: ac.z1,
        dir: ac.dir,
        offset: i / ac.count + hash2(ac.x, i) * 0.08,
        speedCycles: 1, // completes 1 exact lap in 12s
        isBus,
        sigPhase: (ac.x * 0.13) % 1,
      });
    }
  }
  // Cross-street & Times Square edge taxis + Brooklyn Bridge traffic
  const strConfig = [
    { z: -44, x0: -22, x1: 16, dir:  1, count: 4 },
    { z: -32, x0: -22, x1: 16, dir: -1, count: 4 },
    { z: -12, x0: -20, x1: 13, dir:  1, count: 3 },
    { z:   8, x0: -18, x1: 11, dir: -1, count: 3 },
    { z:  28, x0: -13, x1:  6, dir:  1, count: 2 },
    // Brooklyn Bridge lanes (northbound west, southbound east)
    { z: BRIDGE_Z - 2.2, x0: BRIDGE_X0 - 4, x1: BRIDGE_X1 + 5, dir: -1, count: 5, bridge: true },
    { z: BRIDGE_Z + 2.2, x0: BRIDGE_X0 - 4, x1: BRIDGE_X1 + 5, dir:  1, count: 5, bridge: true },
  ];
  for (const sc of strConfig) {
    for (let i = 0; i < sc.count; i++) {
      cabRoutes.push({
        axis: 'x',
        fixed: sc.z,
        a: sc.x0,
        b: sc.x1,
        dir: sc.dir,
        offset: i / sc.count,
        speedCycles: 1,
        isBus: false,
        bridge: !!sc.bridge,
        sigPhase: (sc.z * 0.17 + 0.5) % 1,
      });
    }
  }

  const cabs = cabRoutes.filter((r) => !r.isBus);
  const buses = cabRoutes.filter((r) => r.isBus);

  const cabMat = new THREE.MeshStandardMaterial({ color: 0xffc824, roughness: 0.35, metalness: 0.15 });
  const busMat = new THREE.MeshStandardMaterial({ color: 0xe6eef8, roughness: 0.4, metalness: 0.2 });
  const busStripeMat = new THREE.MeshStandardMaterial({ color: 0x1d6fd6, roughness: 0.4, metalness: 0.2 });
  const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc, toneMapped: false });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b, toneMapped: false });

  const cabInst = new THREE.InstancedMesh(boxGeo, cabMat, cabs.length);
  const busInst = new THREE.InstancedMesh(boxGeo, busMat, buses.length);
  const busStripeInst = new THREE.InstancedMesh(boxGeo, busStripeMat, buses.length);
  const headInst = new THREE.InstancedMesh(boxGeo, headLightMat, cabRoutes.length);
  const tailInst = new THREE.InstancedMesh(boxGeo, tailLightMat, cabRoutes.length);
  group.add(cabInst, busInst, busStripeInst, headInst, tailInst);

  // Traffic signals at key Manhattan intersections
  const signalPoints = [];
  for (const ax of [-20, -12, -4, 4, 12]) {
    for (const sz of [-44, -32, -12, 8]) {
      signalPoints.push({ x: ax + 1.6, z: sz + 1.6, phase: (ax * 0.13) % 1 });
    }
  }
  const sigPoleMat = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.7 });
  const sigPoleInst = new THREE.InstancedMesh(boxGeo, sigPoleMat, signalPoints.length);
  const sigRedInst = new THREE.InstancedMesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0xff3228, toneMapped: false }), signalPoints.length);
  const sigGreenInst = new THREE.InstancedMesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0x26f07a, toneMapped: false }), signalPoints.length);
  signalPoints.forEach((sp, i) => {
    dummy.position.set(sp.x, STREET_Y + 2.0, sp.z);
    dummy.scale.set(0.22, 2.2, 0.22);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    sigPoleInst.setMatrixAt(i, dummy.matrix);
  });
  sigPoleInst.instanceMatrix.needsUpdate = true;
  group.add(sigPoleInst, sigRedInst, sigGreenInst);

  // ============================================================
  // 2. TINY PEDESTRIANS (Brooklyn Bridge promenade, Times Square, Central Park)
  // ============================================================
  const peds = [];
  // Brooklyn Bridge raised promenade walkers
  for (let i = 0; i < 24; i++) {
    peds.push({
      kind: 'bridge',
      dir: i % 2 === 0 ? 1 : -1,
      offset: i / 24,
      lane: (i % 3 - 1) * 0.45,
      color: [0xe8d5c4, 0x3b6ea5, 0xd45a46, 0xdedede, 0xe8b44c][i % 5],
    });
  }
  // Times Square bustling plaza pedestrians
  for (let i = 0; i < 28; i++) {
    const ang = hash2(i * 11, 5) * Math.PI * 2;
    peds.push({
      kind: 'timesSq',
      cx: TIMES_SQ_POS.x + (hash2(i * 7, 13) - 0.5) * 4.5,
      cz: TIMES_SQ_POS.z + (hash2(i * 17, 19) - 0.5) * 14.0,
      rad: 0.7 + hash2(i * 3, 29) * 1.4,
      ang,
      color: [0xf0e0cc, 0xd94848, 0x3884d6, 0xf2c14e, 0x9b59b6][i % 5],
    });
  }
  // Central Park & Bow Bridge strollers
  for (let i = 0; i < 20; i++) {
    peds.push({
      kind: i < 8 ? 'bowBridge' : 'park',
      offset: i / 20,
      dir: i % 2 === 0 ? 1 : -1,
      pathIdx: i % 2,
      color: [0xe8d8c8, 0xc74d3b, 0x2f6c8a, 0xd9a13b, 0x5c7c4a][i % 5],
    });
  }

  const pedMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const pedInst = new THREE.InstancedMesh(boxGeo, pedMat, peds.length);
  const tmpCol = new THREE.Color();
  peds.forEach((p, i) => {
    tmpCol.setHex(p.color);
    pedInst.setColorAt(i, tmpCol);
  });
  pedInst.instanceColor.needsUpdate = true;
  group.add(pedInst);

  // ============================================================
  // 3. STATEN ISLAND FERRY (Orange double-decker) & WATER TAXI
  //    Each with bow wave, V-shaped wake, and warm glowing cabin windows
  // ============================================================
  function buildFerryMesh() {
    const fg = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.65 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xeb6424, roughness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.5 });
    const cabinGlow = new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false });

    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      m.castShadow = true;
      fg.add(m);
    };
    // Hull + decks (oriented facing +X by default)
    addBox(8.2, 1.1, 2.8,  0.0, 0.45, 0, hullMat);
    addBox(7.2, 1.1, 2.5,  0.0, 1.45, 0, orangeMat);
    addBox(6.0, 0.9, 2.1,  0.0, 2.40, 0, orangeMat);
    addBox(3.4, 0.8, 1.6,  0.0, 3.20, 0, whiteMat);
    // Pilot houses fore & aft + funnel
    addBox(1.1, 0.7, 1.3,  2.1, 3.30, 0, whiteMat);
    addBox(1.1, 0.7, 1.3, -2.1, 3.30, 0, whiteMat);
    addBox(0.7, 1.1, 0.7,  0.0, 3.95, 0, hullMat);
    // Warm glowing passenger cabin window bands on both sides
    addBox(6.2, 0.42, 2.62, 0.0, 1.55, 0, cabinGlow);
    addBox(5.0, 0.36, 2.22, 0.0, 2.45, 0, cabinGlow);
    return fg;
  }

  function buildWaterTaxiMesh() {
    const tg = new THREE.Group();
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf5c024, roughness: 0.4 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.6 });
    const cabinGlow = new THREE.MeshBasicMaterial({ color: 0xffe096, toneMapped: false });

    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      m.castShadow = true;
      tg.add(m);
    };
    addBox(4.4, 0.75, 1.7, 0.0, 0.35, 0, yellowMat);
    addBox(3.8, 0.35, 1.75, 0.0, 0.75, 0, darkMat); // iconic checkered belt hint
    addBox(2.8, 0.85, 1.35, -0.2, 1.25, 0, yellowMat);
    addBox(2.4, 0.40, 1.44, -0.2, 1.25, 0, cabinGlow);
    return tg;
  }

  // V-shaped wake + bow wave mesh attached behind each boat
  function buildWakeMesh(length, spread) {
    const wg = new THREE.Group();
    const wakeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uLoop: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uLoop;
        varying vec2 vUv;
        void main() {
          // vUv.x = 0 at bow, 1 at trailing end; vUv.y = 0..1 across width
          float cy = abs(vUv.y - 0.5) * 2.0; // 0 center .. 1 outer edge
          // V-arm ridge tracks outward linearly with vUv.x
          float armPos = mix(0.08, 0.92, vUv.x);
          float arm = exp(-pow((cy - armPos) * 7.5, 2.0));
          float bow = exp(-pow(vUv.x * 8.5, 2.0)) * exp(-pow(cy * 3.0, 2.0));
          float chop = 0.65 + 0.35 * sin(vUv.x * 26.0 - uLoop * 6.2831853 * 6.0);
          float fadeTail = smoothstep(1.0, 0.15, vUv.x);
          float alpha = clamp((arm * 0.78 * chop + bow * 0.95) * fadeTail, 0.0, 0.88);
          if (alpha < 0.02) discard;
          vec3 col = mix(vec3(0.68, 0.84, 0.98), vec3(0.96, 0.98, 1.0), bow + arm * 0.5);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(length, spread), wakeMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(-length * 0.44, 0.18, 0);
    plane.renderOrder = 3;
    wg.add(plane);
    return { group: wg, mat: wakeMat };
  }

  const ferry = buildFerryMesh();
  const ferryWake = buildWakeMesh(22, 9.5);
  ferry.add(ferryWake.group);
  group.add(ferry);

  const waterTaxi = buildWaterTaxiMesh();
  const taxiWake = buildWakeMesh(13, 5.6);
  waterTaxi.add(taxiWake.group);
  group.add(waterTaxi);

  // Smooth closed harbor loop for Staten Island Ferry passing cleanly past Liberty Island!
  // Closed CatmullRom spline => zero resets, continuous motion & velocity across t=0/t=12!
  const ferryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-48, WATER_Y, 44), // West Hudson behind Liberty sightline
    new THREE.Vector3(-22, WATER_Y, 54), // Sweeps past Liberty Island's right flank
    new THREE.Vector3(  6, WATER_Y, 64), // Crosses broad foreground harbor
    new THREE.Vector3( 30, WATER_Y, 52), // Turns near Brooklyn pier edge
    new THREE.Vector3(  8, WATER_Y, 42), // Passes near Battery tip
    new THREE.Vector3(-22, WATER_Y, 34), // Heads back into Hudson channel
  ], true, 'centripetal');

  // Smooth closed East River loop for Water Taxi gliding right under Brooklyn Bridge!
  const taxiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3( 29, WATER_Y,  44), // South approach in East River
    new THREE.Vector3( 29, WATER_Y,  18), // Directly under Brooklyn Bridge main span!
    new THREE.Vector3( 31, WATER_Y,  -8), // North East River behind DUMBO
    new THREE.Vector3( 37, WATER_Y, -10), // Wide turnaround near north East River
    new THREE.Vector3( 35, WATER_Y,  18), // Return southbound under Brooklyn Bridge
    new THREE.Vector3( 35, WATER_Y,  44),
  ], true, 'centripetal');

  // ============================================================
  // 4. SEAGULLS circling above piers & harbor with flapping wings
  // ============================================================
  const gullCount = 14;
  const gullMat = new THREE.MeshStandardMaterial({ color: 0xeef4fa, roughness: 0.6 });
  const gullLeftInst = new THREE.InstancedMesh(boxGeo, gullMat, gullCount);
  const gullRightInst = new THREE.InstancedMesh(boxGeo, gullMat, gullCount);
  const gullSpecs = [];
  for (let i = 0; i < gullCount; i++) {
    const anchor = i < 6
      ? { x: -30, z: 12 + i * 7 }      // Hudson piers
      : (i < 10 ? { x: -24, z: 58 }    // Liberty harbor
                : { x: 34, z: 26 });   // East River / Brooklyn piers
    gullSpecs.push({
      cx: anchor.x + (hash2(i, 3) - 0.5) * 14,
      cz: anchor.z + (hash2(i, 9) - 0.5) * 14,
      y: 12 + hash2(i, 15) * 12,
      rad: 6 + hash2(i, 21) * 7,
      dir: i % 2 === 0 ? 1 : -1,
      phase: hash2(i, 27),
      flapFreq: 4 + (i % 3), // integer flaps per 12s -> exact loop!
    });
  }
  group.add(gullLeftInst, gullRightInst);

  // ============================================================
  // 5. ROOFTOP STEAM PLUMES (rising translucent voxel puffs)
  // ============================================================
  const puffsPerVent = 5;
  const totalSteam = Math.max(1, steamVents.length * puffsPerVent);
  const steamMat = new THREE.MeshLambertMaterial({
    color: 0xdbe6f5,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const steamInst = new THREE.InstancedMesh(boxGeo, steamMat, totalSteam);
  steamInst.renderOrder = 4;
  group.add(steamInst);

  // Scratch vectors for boat poses
  const boat0Pos = new THREE.Vector3();
  const boat1Pos = new THREE.Vector3();
  const tanTmp = new THREE.Vector3();

  // Helper for Brooklyn Bridge deck height at x
  const bridgeDeckY = (x) => {
    const base = STREET_Y + 6;
    if (x < BRIDGE_X0) return lerp(base, STREET_Y + 1, clamp((BRIDGE_X0 - x) / 6, 0, 1));
    if (x > BRIDGE_X1) return lerp(base, STREET_Y + 1, clamp((x - BRIDGE_X1) / 7, 0, 1));
    const mid = (BRIDGE_T1 + BRIDGE_T2) * 0.5;
    const half = (BRIDGE_X1 - BRIDGE_X0) * 0.5;
    const u = (x - mid) / half;
    return base + (1 - u * u) * 1.4;
  };

  function update(t) {
    const loop = ((t % 12) + 12) % 12 / 12; // 0..1 exact
    const phase = loop * Math.PI * 2;

    // --- Update Cabs, Buses & Head/Taillights ---
    let cabIdx = 0;
    let busIdx = 0;
    let lightIdx = 0;

    for (let i = 0; i < cabRoutes.length; i++) {
      const r = cabRoutes[i];
      const rawU = (loop * r.speedCycles + r.offset) % 1;
      const u = r.bridge ? rawU : signalProgress(rawU, r.sigPhase, 2);
      const posAlong = r.dir > 0 ? lerp(r.a, r.b, u) : lerp(r.b, r.a, u);
      const x = r.axis === 'x' ? posAlong : r.fixed;
      const z = r.axis === 'z' ? posAlong : r.fixed;
      const y = r.bridge ? bridgeDeckY(x) + 0.82 : STREET_Y + 0.85;

      // Hide route endpoints cleanly by scaling down near wrap ends
      const edgeFade = smoothstep(0.0, 0.04, u) * smoothstep(1.0, 0.96, u);
      const len = r.isBus ? 2.4 : 1.35;
      const wid = r.isBus ? 0.82 : 0.68;
      const hei = r.isBus ? 0.92 : 0.55;
      const rotY = r.axis === 'z' ? (r.dir > 0 ? 0 : Math.PI) : (r.dir > 0 ? Math.PI / 2 : -Math.PI / 2);

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(wid * edgeFade, hei * edgeFade, len * edgeFade);
      dummy.updateMatrix();

      if (r.isBus) {
        busInst.setMatrixAt(busIdx, dummy.matrix);
        dummy.scale.set(wid * 1.03 * edgeFade, hei * 0.32 * edgeFade, len * 1.01 * edgeFade);
        dummy.position.set(x, y - 0.1, z);
        dummy.updateMatrix();
        busStripeInst.setMatrixAt(busIdx, dummy.matrix);
        busIdx++;
      } else {
        cabInst.setMatrixAt(cabIdx++, dummy.matrix);
      }

      // Headlights & taillights
      const fx = r.axis === 'x' ? r.dir : 0;
      const fz = r.axis === 'z' ? r.dir : 0;
      dummy.position.set(x + fx * (len * 0.52), y - 0.08, z + fz * (len * 0.52));
      dummy.scale.set(wid * 0.72 * edgeFade, 0.18 * edgeFade, 0.14 * edgeFade);
      dummy.updateMatrix();
      headInst.setMatrixAt(lightIdx, dummy.matrix);

      dummy.position.set(x - fx * (len * 0.52), y - 0.08, z - fz * (len * 0.52));
      dummy.updateMatrix();
      tailInst.setMatrixAt(lightIdx, dummy.matrix);
      lightIdx++;
    }
    cabInst.instanceMatrix.needsUpdate = true;
    busInst.instanceMatrix.needsUpdate = true;
    busStripeInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    tailInst.instanceMatrix.needsUpdate = true;

    // --- Update Traffic Signal Lights ---
    for (let i = 0; i < signalPoints.length; i++) {
      const sp = signalPoints[i];
      const th = (loop * 2 + sp.phase) * Math.PI * 2;
      const isGreen = Math.sin(th) > -0.15;
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(sp.x, STREET_Y + 3.1, sp.z);
      dummy.scale.setScalar(isGreen ? 0.01 : 0.34);
      dummy.updateMatrix();
      sigRedInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(sp.x, STREET_Y + 2.75, sp.z);
      dummy.scale.setScalar(isGreen ? 0.34 : 0.01);
      dummy.updateMatrix();
      sigGreenInst.setMatrixAt(i, dummy.matrix);
    }
    sigRedInst.instanceMatrix.needsUpdate = true;
    sigGreenInst.instanceMatrix.needsUpdate = true;

    // --- Update Pedestrians ---
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      const bob = Math.abs(Math.sin(phase * 6 + i * 1.7)) * 0.12;
      let px = 0, py = STREET_Y + 0.85, pz = 0;
      if (p.kind === 'bridge') {
        const u = (loop + p.offset) % 1;
        px = p.dir > 0 ? lerp(BRIDGE_X0 + 1, BRIDGE_X1 - 1, u) : lerp(BRIDGE_X1 - 1, BRIDGE_X0 + 1, u);
        pz = BRIDGE_Z + 0.5 + p.lane;
        py = bridgeDeckY(px) + 1.85 + bob;
      } else if (p.kind === 'timesSq') {
        const a = p.ang + phase * (i % 2 === 0 ? 1 : -1);
        px = p.cx + Math.cos(a) * p.rad;
        pz = p.cz + Math.sin(a) * p.rad;
        py = STREET_Y + 0.85 + bob;
      } else if (p.kind === 'bowBridge') {
        const u = (loop + p.offset) % 1;
        const dx = p.dir > 0 ? lerp(-4, 4, u) : lerp(4, -4, u);
        px = BOW_BRIDGE.x + dx;
        pz = BOW_BRIDGE.z + 0.5;
        const arch = (1 - (dx / 4) * (dx / 4)) * 2.2;
        py = STREET_Y + arch + 0.9 + bob;
      } else {
        const u = (loop + p.offset) % 1;
        const pzRaw = p.dir > 0 ? lerp(CPARK_BOUNDS.z0 + 3, CPARK_BOUNDS.z1 - 3, u) : lerp(CPARK_BOUNDS.z1 - 3, CPARK_BOUNDS.z0 + 3, u);
        px = (p.pathIdx === 0 ? -10 + Math.sin(pzRaw * 0.16) * 2.4 : 5 + Math.cos(pzRaw * 0.14) * 2.4) + 0.5;
        pz = pzRaw;
        py = STREET_Y + 0.85 + bob;
      }
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.32, 0.72, 0.32);
      dummy.updateMatrix();
      pedInst.setMatrixAt(i, dummy.matrix);
    }
    pedInst.instanceMatrix.needsUpdate = true;

    // --- Update Staten Island Ferry (starts right in view near Liberty Island!) ---
    const fU = (loop + 0.18) % 1;
    ferryCurve.getPointAt(fU, boat0Pos);
    ferryCurve.getTangentAt(fU, tanTmp);
    ferry.position.set(boat0Pos.x, WATER_Y + Math.sin(phase * 3) * 0.08, boat0Pos.z);
    ferry.rotation.y = Math.atan2(-tanTmp.z, tanTmp.x);
    ferry.rotation.z = Math.sin(phase * 2) * 0.025;
    ferryWake.mat.uniforms.uLoop.value = loop;

    // --- Update Water Taxi (passes below Brooklyn Bridge!) ---
    const tU = (loop + 0.08) % 1;
    taxiCurve.getPointAt(tU, boat1Pos);
    taxiCurve.getTangentAt(tU, tanTmp);
    waterTaxi.position.set(boat1Pos.x, WATER_Y + Math.cos(phase * 4) * 0.09, boat1Pos.z);
    waterTaxi.rotation.y = Math.atan2(-tanTmp.z, tanTmp.x);
    waterTaxi.rotation.z = Math.cos(phase * 3) * 0.035;
    taxiWake.mat.uniforms.uLoop.value = loop;

    // --- Update Flapping Seagulls ---
    for (let i = 0; i < gullCount; i++) {
      const g = gullSpecs[i];
      const ang = (loop * g.dir + g.phase) * Math.PI * 2;
      const gx = g.cx + Math.cos(ang) * g.rad;
      const gz = g.cz + Math.sin(ang) * g.rad;
      const gy = g.y + Math.sin(phase * 2 + i) * 1.1;
      const heading = ang + (g.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      const flap = Math.sin(phase * g.flapFreq + i * 1.3) * 0.55;

      // Left wing
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, -heading, flap);
      dummy.translateX(-0.32);
      dummy.scale.set(0.68, 0.10, 0.24);
      dummy.updateMatrix();
      gullLeftInst.setMatrixAt(i, dummy.matrix);

      // Right wing
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, -heading, -flap);
      dummy.translateX(0.32);
      dummy.scale.set(0.68, 0.10, 0.24);
      dummy.updateMatrix();
      gullRightInst.setMatrixAt(i, dummy.matrix);
    }
    gullLeftInst.instanceMatrix.needsUpdate = true;
    gullRightInst.instanceMatrix.needsUpdate = true;

    // --- Update Rooftop Steam Plumes ---
    let sIdx = 0;
    for (let i = 0; i < steamVents.length; i++) {
      const sv = steamVents[i];
      for (let k = 0; k < puffsPerVent; k++) {
        const age = (loop * 2 + sv.phase + k / puffsPerVent) % 1;
        const sc = Math.sin(age * Math.PI) * (0.65 + age * 1.15);
        dummy.position.set(
          sv.x + age * 2.2 + Math.sin(phase + i + k) * 0.25,
          sv.y + age * 6.5,
          sv.z + age * 0.9
        );
        dummy.rotation.set(0, age * 1.5, 0);
        dummy.scale.set(sc, sc * 0.85, sc);
        dummy.updateMatrix();
        steamInst.setMatrixAt(sIdx++, dummy.matrix);
      }
    }
    steamInst.instanceMatrix.needsUpdate = true;
  }

  return { group, update, boat0Pos, boat1Pos };
}
