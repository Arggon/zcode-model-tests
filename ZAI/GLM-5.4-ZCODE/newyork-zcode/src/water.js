// Custom GLSL Blue-Hour Water (Hudson, East River, Harbor) + Spilling Waterfalls, Spray & Mist
// 100% deterministic & periodic over u = (t % 12) / 12
import * as THREE from 'three';
import { hash2, hash3, lerp, clamp } from './prng.js';
import {
  WATER_Y,
  islandBasinSDF,
  isInManhattan,
  isInBrooklyn,
  isInLibertyIsland,
  WATERFALLS,
  LANDMARKS,
} from './layout.js';

export function buildWaterAndFalls(scene, torchPos) {
  const group = new THREE.Group();
  group.name = 'water-and-falls';

  // 1. Clipped Harbor & River Water Mesh fitting strictly inside the floating island rim!
  const waterGeo = buildClippedWaterGeometry();

  const waterUniforms = {
    uPhase: { value: 0.0 },
    uTorchPos: { value: new THREE.Vector3(torchPos.x, 0, torchPos.z) },
    uFerryPosA: { value: new THREE.Vector3(-20, 0, 54) },
    uFerryPosB: { value: new THREE.Vector3(10, 0, 44) },
    uTaxiPosA: { value: new THREE.Vector3(34.5, 0, 19) },
    uTaxiPosB: { value: new THREE.Vector3(34.5, 0, -10) },
    uBridgeZ: { value: LANDMARKS.brooklynBridge.z },
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
      uniform float uPhase;
      varying vec3 vWorldPos;
      varying float vEdgeFoam;
      varying float vLipSpeed;

      const float TAU = 6.28318530718;

      void main() {
        vEdgeFoam = uv.x;
        vLipSpeed = uv.y;
        vec3 pos = position;

        // Gentle periodic vertical harbor chop
        float t = uPhase * TAU;
        float w1 = sin(pos.x * 0.28 + pos.z * 0.22 + t * 2.0) * 0.09;
        float w2 = cos(pos.x * 0.45 - pos.z * 0.36 + t * 3.0) * 0.06;
        pos.y += (w1 + w2) * (1.0 - vLipSpeed * 0.5);

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      uniform vec3 uTorchPos;
      uniform vec3 uFerryPosA;
      uniform vec3 uFerryPosB;
      uniform vec3 uTaxiPosA;
      uniform vec3 uTaxiPosB;
      uniform float uBridgeZ;

      varying vec3 vWorldPos;
      varying float vEdgeFoam;
      varying float vLipSpeed;

      const float TAU = 6.28318530718;

      // Organic periodic 2D wavelets (zero regular zebra stripes, 100% periodic on uPhase!)
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      vec3 waveNormal(vec2 p, float t) {
        float gx = 0.0;
        float gz = 0.0;

        float a1 = p.x * 0.38 + p.y * 0.29 + t * 2.0;
        gx += cos(a1) * 0.38 * 0.09;
        gz += cos(a1) * 0.29 * 0.09;

        float a2 = -p.x * 0.61 + p.y * 0.52 + t * 3.0;
        gx += cos(a2) * -0.61 * 0.07;
        gz += cos(a2) * 0.52 * 0.07;

        float a3 = p.x * 1.18 - p.y * 0.87 - t * 4.0;
        gx += cos(a3) * 1.18 * 0.045;
        gz += cos(a3) * -0.87 * 0.045;

        float a4 = -p.x * 0.44 - p.y * 1.42 + t * 5.0;
        gx += cos(a4) * -0.44 * 0.035;
        gz += cos(a4) * -1.42 * 0.035;

        // High-frequency organic chop perturbation
        float c1 = vnoise(p * 0.55 + vec2(cos(t) * 0.8, sin(t) * 0.8));
        float c2 = vnoise(p * 1.15 - vec2(sin(t * 2.0) * 0.6, cos(t * 2.0) * 0.6));
        gx += (c1 - 0.5) * 0.22 + (c2 - 0.5) * 0.14;
        gz += (c2 - 0.5) * 0.22 - (c1 - 0.5) * 0.14;

        return normalize(vec3(-gx, 1.0, -gz));
      }

      // Shimmering broken-up light column reflection across dark blue harbor water
      float lightShimmer(vec2 wp, vec2 lightXZ, vec2 viewXZ, float spreadX, float lengthZ, float rip, float t) {
        vec2 d = wp - lightXZ;
        float along = dot(d, viewXZ);
        vec2 perp = d - viewXZ * along;
        float sideDist = length(perp);
        float stretch = smoothstep(-5.0, 2.5, along) * exp(-max(0.0, along) / lengthZ);
        float core = exp(-(sideDist * sideDist) / (spreadX * spreadX));
        // Organic sparkling choppy breakup (no straight stripes!)
        float n = vnoise(wp * vec2(0.75, 1.35) + vec2(rip * 2.2, sin(t * 2.0) * 0.5));
        float sparkle = smoothstep(0.28, 0.82, n * 0.72 + (0.5 + 0.5 * sin(along * 1.1 + rip * 7.0)) * 0.28);
        return core * stretch * (0.28 + 0.92 * sparkle);
      }

      void main() {
        float t = uPhase * TAU;
        vec2 p = vWorldPos.xz;
        vec3 N = waveNormal(p, t);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec2 viewXZ = normalize(vec2(cameraPosition.x - vWorldPos.x, cameraPosition.z - vWorldPos.z));

        // Fresnel reflection factor (kept glossy & dark blue so water never turns washed-out grey!)
        float NdotV = max(0.0, dot(N, V));
        float fresnel = pow(1.0 - NdotV, 3.6);

        // Deep rich blue-hour harbor water base
        vec3 deepWater    = vec3(0.018, 0.058, 0.145);
        vec3 shallowWater = vec3(0.042, 0.125, 0.245);
        vec3 waterBase = mix(deepWater, shallowWater, clamp(vEdgeFoam * 0.75, 0.0, 1.0));

        // Glossy twilight sky + subtle peach horizon reflection
        vec3 R = reflect(-V, N);
        vec3 skyReflBlue  = vec3(0.055, 0.135, 0.305);
        vec3 skyReflPeach = vec3(0.780, 0.420, 0.300);
        float peachFactor = smoothstep(-0.1, 0.45, -R.z) * exp(-max(0.0, R.y) * 4.5);
        vec3 skyRefl = mix(skyReflBlue, skyReflPeach, clamp(peachFactor * 0.55, 0.0, 0.65));

        vec3 col = mix(waterBase, skyRefl, clamp(0.12 + fresnel * 0.62, 0.0, 0.76));

        // Subtle crisp wave-crest specular highlights
        float crest = smoothstep(0.56, 0.88, N.x * 1.4 + N.z * 1.4 + 0.5);
        col += vec3(0.16, 0.28, 0.48) * crest * 0.24;

        // Broken-up colored reflections from NYC landmarks & lights across the dark blue harbor!
        float rip = N.x * 2.4 + N.z * 2.0;

        // 1. Brooklyn Bridge warm amber necklace reflected on East River!
        if (p.x > 16.0 && p.x < 55.0) {
          float dzBridge = abs(p.y - uBridgeZ);
          float bridgeBand = exp(-dzBridge * dzBridge / 95.0);
          float nB = vnoise(p * vec2(0.8, 1.6) + vec2(rip * 2.0, cos(t * 2.0) * 0.5));
          float lampNodes = 0.5 + 0.5 * sin(p.x * 1.3 + rip * 3.0);
          col += vec3(1.0, 0.58, 0.20) * bridgeBand * lampNodes * smoothstep(0.25, 0.85, nB) * 0.68;
        }

        // 2. Statue of Liberty golden torch shimmer
        float torchRefl = lightShimmer(p, uTorchPos.xz, viewXZ, 4.8, 22.0, rip, t);
        col += vec3(1.0, 0.72, 0.28) * torchRefl * 0.62;

        // 3. Lower Manhattan warm golden skyline glow across the foreground harbor
        float fidiRefl = lightShimmer(p, vec2(-4.0, 34.0), viewXZ, 16.0, 34.0, rip, t);
        col += vec3(0.96, 0.64, 0.30) * fidiRefl * 0.44;

        // 4. Midtown & Times Square magenta/cyan/amber glow down the Hudson & East River
        float hudMidRefl = lightShimmer(p, vec2(-22.0, -24.0), viewXZ, 12.0, 42.0, rip, t);
        col += vec3(0.86, 0.42, 0.66) * hudMidRefl * 0.28;

        // 5. DUMBO brick waterfront warm window reflections
        float dumboRefl = lightShimmer(p, vec2(52.0, 12.0), viewXZ, 8.0, 20.0, rip, t);
        col += vec3(0.95, 0.55, 0.28) * dumboRefl * 0.34;

        // 6. Moving Staten Island Ferry warm cabin light reflections!
        float ferryRefl = lightShimmer(p, uFerryPosA.xz, viewXZ, 3.4, 13.0, rip, t)
                        + lightShimmer(p, uFerryPosB.xz, viewXZ, 3.4, 13.0, rip, t);
        col += vec3(1.0, 0.74, 0.34) * ferryRefl * 0.74;

        // 7. Moving East River Water Taxi warm cabin light reflections!
        float taxiRefl = lightShimmer(p, uTaxiPosA.xz, viewXZ, 2.2, 9.5, rip, t)
                       + lightShimmer(p, uTaxiPosB.xz, viewXZ, 2.2, 9.5, rip, t);
        col += vec3(1.0, 0.78, 0.38) * taxiRefl * 0.68;

        // Organic turbulent shoreline foam & frothy crest right at waterfall lips (NO diagonal stripes!)
        float orgFoam = vnoise(p * 0.85 + vec2(sin(t) * 0.7, cos(t) * 0.7));
        float orgFoam2 = vnoise(p * 1.9 - vec2(0.0, t * 1.2));
        float shoreFoam = smoothstep(0.60, 1.0, vEdgeFoam) * smoothstep(0.32, 0.82, orgFoam);
        float lipFoam = smoothstep(0.45, 0.98, vLipSpeed) * (0.48 + 0.52 * orgFoam2);
        col = mix(col, vec3(0.76, 0.89, 0.98), clamp(shoreFoam * 0.34 + lipFoam * 0.72, 0.0, 0.85));

        gl_FragColor = vec4(col, 0.95);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_Y;
  waterMesh.name = 'harbor-water';
  waterMesh.renderOrder = 1;
  group.add(waterMesh);

  // 2. Spilling Waterfall Ribbons (Broad foreground Harbor falls + thinner side falls)
  const fallUniforms = {
    uPhase: { value: 0.0 },
  };

  const fallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: fallUniforms,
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
        // vUv.y: 1.0 at waterfall crest/lip -> 0.0 at bottom mist fade
        // Scroll downward seamlessly with exact integer frequency!
        float scroll1 = vUv.y * 4.0 + uPhase * 4.0;
        float scroll2 = vUv.y * 7.0 + uPhase * 8.0;

        float streakA = 0.5 + 0.5 * sin(vUv.x * 28.0 + sin(scroll1 * 6.2831853) * 0.7);
        float streakB = 0.5 + 0.5 * sin(vUv.x * 52.0 - scroll2 * 6.2831853);
        float verticalPulse = 0.5 + 0.5 * sin(scroll1 * 6.2831853);
        float foam = smoothstep(0.35, 0.92, streakA * 0.62 + streakB * 0.38) * (0.65 + 0.35 * verticalPulse);

        // Edge feathering left/right so waterfall ribbons look organic
        float edgeMask = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        // Bright whitewater crest at top lip, dissolving softly into mist at bottom
        float topCrest = smoothstep(0.75, 0.98, vUv.y);
        float bottomFade = smoothstep(0.0, 0.32, vUv.y);

        vec3 waterCol = vec3(0.24, 0.48, 0.72);
        vec3 foamCol  = vec3(0.84, 0.92, 0.99);
        vec3 col = mix(waterCol, foamCol, clamp(foam * 0.75 + topCrest * 0.65, 0.0, 1.0));

        float alpha = edgeMask * bottomFade * (0.48 + foam * 0.42 + topCrest * 0.25);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });

  // Build curved waterfall ribbon geometry for every waterfall in WATERFALLS
  for (let wi = 0; wi < WATERFALLS.length; wi++) {
    const geo = buildWaterfallRibbon(WATERFALLS[wi]);
    const mesh = new THREE.Mesh(geo, fallMat);
    mesh.renderOrder = 2;
    group.add(mesh);
  }

  // 3. Animated Waterfall Spray Voxels (InstancedMesh, deterministic periodic motion)
  const sprayData = [];
  for (let wi = 0; wi < WATERFALLS.length; wi++) {
    const wf = WATERFALLS[wi];
    const count = Math.round(wf.width * 3.5);
    for (let i = 0; i < count; i++) {
      const r1 = hash2(wi * 100 + i, 17, 601);
      const r2 = hash2(wi * 100 + i, 29, 607);
      const r3 = hash2(wi * 100 + i, 43, 613);
      const phaseOffset = r1;
      const speedCycles = 2 + Math.floor(r2 * 2); // 2 or 3 exact cycles per 12s!
      const along = lerp(0.08, 0.92, r3);
      sprayData.push({ wf, phaseOffset, speedCycles, along, jitter: (r2 - 0.5) * 2.2, size: 0.32 + r1 * 0.38 });
    }
  }

  const sprayGeo = new THREE.BoxGeometry(1, 1, 1);
  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0xcbe4fa,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const sprayMesh = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayData.length);
  sprayMesh.renderOrder = 3;
  group.add(sprayMesh);

  // 4. Layered Translucent Mist Billows beneath the waterfall lips!
  const mistTex = createSoftMistTexture();
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0x8fb4de,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const mistPuffs = [];
  for (let wi = 0; wi < WATERFALLS.length; wi++) {
    const wf = WATERFALLS[wi];
    const numPuffs = Math.max(5, Math.round(wf.width * 0.65));
    for (let i = 0; i < numPuffs; i++) {
      const r1 = hash2(wi * 50 + i, 71, 701);
      const r2 = hash2(wi * 50 + i, 83, 709);
      const sp = new THREE.Sprite(mistMat.clone());
      const baseScale = (7.5 + r1 * 8.5) * wf.strength;
      sp.scale.set(baseScale * 1.45, baseScale * 0.85, 1);
      sp.renderOrder = 4 + wi * 0.01 + i * 0.0001;
      group.add(sp);
      mistPuffs.push({
        sprite: sp,
        wf,
        along: lerp(0.05, 0.95, i / Math.max(1, numPuffs - 1)),
        phaseOff: r2,
        dropFrac: 0.28 + r1 * 0.62,
        baseScale,
      });
    }
  }

  scene.add(group);

  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();

  return {
    waterUniforms,
    update(u, boatPositions) {
      waterUniforms.uPhase.value = u;
      fallUniforms.uPhase.value = u;
      if (boatPositions) {
        waterUniforms.uFerryPosA.value.copy(boatPositions.ferryA);
        waterUniforms.uFerryPosB.value.copy(boatPositions.ferryB);
        waterUniforms.uTaxiPosA.value.copy(boatPositions.taxiA);
        waterUniforms.uTaxiPosB.value.copy(boatPositions.taxiB);
      }

      // Update falling spray droplets (exact integer cycles => seamless loop!)
      for (let i = 0; i < sprayData.length; i++) {
        const s = sprayData[i];
        const p = (u * s.speedCycles + s.phaseOffset) % 1.0;
        const wf = s.wf;
        const outPush = 1.2 + p * 3.8 + Math.sin(p * Math.PI) * 1.1;
        const dropY = WATER_Y - 0.5 - p * p * wf.drop;

        let x, z;
        if (wf.dir === 'front') {
          x = lerp(wf.x0, wf.x1, s.along) + Math.sin(p * Math.PI * 2 + i) * 0.5;
          z = wf.z + outPush + s.jitter * 0.35;
        } else if (wf.dir === 'west') {
          z = lerp(wf.z0, wf.z1, s.along) + Math.sin(p * Math.PI * 2 + i) * 0.4;
          x = wf.x - outPush + s.jitter * 0.35;
        } else {
          z = lerp(wf.z0, wf.z1, s.along) + Math.sin(p * Math.PI * 2 + i) * 0.4;
          x = wf.x + outPush + s.jitter * 0.35;
        }

        const sc = s.size * Math.sin(p * Math.PI);
        tmpPos.set(x, dropY, z);
        tmpScale.set(sc, sc * 1.65, sc);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        sprayMesh.setMatrixAt(i, tmpMat);
      }
      sprayMesh.instanceMatrix.needsUpdate = true;

      // Update soft drifting mist clouds beneath the cliff lip
      for (let i = 0; i < mistPuffs.length; i++) {
        const m = mistPuffs[i];
        const p = (u + m.phaseOff) % 1.0;
        const wf = m.wf;
        const sway = Math.sin(p * Math.PI * 2) * 1.8;
        const outOff = 2.6 + p * 5.2;
        const y = WATER_Y - wf.drop * m.dropFrac - p * 4.5 + Math.sin(p * Math.PI) * 2.2;

        if (wf.dir === 'front') {
          m.sprite.position.set(lerp(wf.x0, wf.x1, m.along) + sway, y, wf.z + outOff);
        } else if (wf.dir === 'west') {
          m.sprite.position.set(wf.x - outOff, y, lerp(wf.z0, wf.z1, m.along) + sway);
        } else {
          m.sprite.position.set(wf.x + outOff, y, lerp(wf.z0, wf.z1, m.along) + sway);
        }

        const grow = 0.78 + p * 0.45;
        m.sprite.scale.set(m.baseScale * 1.55 * grow, m.baseScale * 0.85 * grow, 1);
        m.sprite.material.opacity = Math.sin(p * Math.PI) * 0.24 * wf.strength;
      }
    },
  };
}

function buildClippedWaterGeometry() {
  // Grid cells across the island basin; emit only quads inside basin SDF (water surface!)
  const step = 1.5;
  const xMin = -72, xMax = 76;
  const zMin = -94, zMax = 78;
  const nx = Math.ceil((xMax - xMin) / step);
  const nz = Math.ceil((zMax - zMin) / step);

  const positions = [];
  const uvs = [];
  const indices = [];
  const vertIndex = new Int32Array((nx + 1) * (nz + 1)).fill(-1);

  const nearWaterfallLip = (x, z) => {
    let best = 0;
    for (const wf of WATERFALLS) {
      if (wf.dir === 'front') {
        const mid = (wf.x0 + wf.x1) * 0.5;
        const halfW = (wf.x1 - wf.x0) * 0.5 + 1.5;
        const wx = clamp(1.0 - Math.pow((x - mid) / halfW, 2.0), 0, 1);
        const wz = clamp((z - (wf.z - 6.5)) / 6.5, 0, 1);
        if (wx > 0 && wz > 0 && z <= wf.z + 2.5) {
          best = Math.max(best, wx * wz * wz);
        }
      } else if (wf.dir === 'west') {
        const mid = (wf.z0 + wf.z1) * 0.5;
        const halfW = (wf.z1 - wf.z0) * 0.5 + 1.5;
        const wz = clamp(1.0 - Math.pow((z - mid) / halfW, 2.0), 0, 1);
        const wx = clamp(((wf.x + 6.0) - x) / 6.0, 0, 1);
        if (wx > 0 && wz > 0 && x >= wf.x - 2.5) {
          best = Math.max(best, wz * wx * wx);
        }
      } else if (wf.dir === 'east') {
        const mid = (wf.z0 + wf.z1) * 0.5;
        const halfW = (wf.z1 - wf.z0) * 0.5 + 1.5;
        const wz = clamp(1.0 - Math.pow((z - mid) / halfW, 2.0), 0, 1);
        const wx = clamp((x - (wf.x - 6.0)) / 6.0, 0, 1);
        if (wx > 0 && wz > 0 && x <= wf.x + 2.5) {
          best = Math.max(best, wz * wx * wx);
        }
      }
    }
    return best;
  };

  const landProximity = (x, z) => {
    // Smooth foam mask near Manhattan, Brooklyn, and Liberty shorelines
    const check = (dx, dz) =>
      isInManhattan(x + dx, z + dz) || isInBrooklyn(x + dx, z + dz) || isInLibertyIsland(x + dx, z + dz);
    if (check(0, 0)) return 1.0;
    if (check(1.8, 0) || check(-1.8, 0) || check(0, 1.8) || check(0, -1.8)) return 0.75;
    if (check(3.5, 0) || check(-3.5, 0) || check(0, 3.5) || check(0, -3.5)) return 0.35;
    return 0.0;
  };

  let vCount = 0;
  const getVert = (ix, iz) => {
    const k = iz * (nx + 1) + ix;
    if (vertIndex[k] !== -1) return vertIndex[k];
    const x = xMin + ix * step;
    const z = zMin + iz * step;
    positions.push(x, 0, z);
    uvs.push(landProximity(x, z), nearWaterfallLip(x, z));
    vertIndex[k] = vCount++;
    return vertIndex[k];
  };

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const cx = xMin + (ix + 0.5) * step;
      const cz = zMin + (iz + 0.5) * step;
      // Keep water strictly inside the outer rock basin (with slight lip spill at waterfall notches)
      const lip = nearWaterfallLip(cx, cz);
      const threshold = lip > 0.3 ? 0.9 : -0.75;
      if (islandBasinSDF(cx, cz) > threshold) continue;
      // Skip deeply interior land cells (saves fillrate)
      if (isInManhattan(cx, cz, 2.5) || isInBrooklyn(cx, cz, 2.5) || isInLibertyIsland(cx, cz, 2.5)) continue;

      const a = getVert(ix, iz);
      const b = getVert(ix + 1, iz);
      const c = getVert(ix + 1, iz + 1);
      const d = getVert(ix, iz + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWaterfallRibbon(wf) {
  // Smoothly arching waterfall curtain spilling over the rock lip and plunging down
  const segW = 14;
  const segH = 16;
  const pos = [];
  const uvs = [];
  const idx = [];

  for (let iy = 0; iy <= segH; iy++) {
    const v = iy / segH; // 0 = crest, 1 = bottom plunge
    // Parabolic ballistic arc over the lip, then vertical plunge
    const outDist = Math.sin(Math.min(1, v * 2.2) * Math.PI * 0.5) * 3.0 + v * 1.2;
    const y = WATER_Y - 0.1 - Math.pow(v, 1.32) * wf.drop;

    for (let ix = 0; ix <= segW; ix++) {
      const u = ix / segW;
      const archWave = Math.sin(u * Math.PI) * 0.85;
      let x, z;
      if (wf.dir === 'front') {
        x = lerp(wf.x0, wf.x1, u);
        z = wf.z + outDist + archWave * (0.4 + v * 0.6);
      } else if (wf.dir === 'west') {
        z = lerp(wf.z0, wf.z1, u);
        x = wf.x - outDist - archWave * (0.4 + v * 0.6);
      } else {
        z = lerp(wf.z0, wf.z1, u);
        x = wf.x + outDist + archWave * (0.4 + v * 0.6);
      }
      pos.push(x, y, z);
      uvs.push(u, 1.0 - v);
    }
  }

  for (let iy = 0; iy < segH; iy++) {
    for (let ix = 0; ix < segW; ix++) {
      const a = iy * (segW + 1) + ix;
      const b = a + 1;
      const c = a + (segW + 1);
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

function createSoftMistTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(215, 232, 255, 0.92)');
  grad.addColorStop(0.45, 'rgba(175, 205, 240, 0.52)');
  grad.addColorStop(0.8, 'rgba(130, 165, 210, 0.14)');
  grad.addColorStop(1.0, 'rgba(110, 145, 195, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
