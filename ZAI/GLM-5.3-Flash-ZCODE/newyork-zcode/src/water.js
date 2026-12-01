// ============================================================
// Harbor Water (rich blue-hour waves, zero checkerboard, broken
// colored city & boat reflections), Central Park Lake, Animated
// Waterfall Ribbons, Spray & Rising Mist. Period = exact 12.0s.
// ============================================================
import * as THREE from 'three';
import { hash2 } from './rng.js';
import {
  WATER_Y, STREET_Y, regionAt, isWater, isLand,
  collectWaterfallSegments, isFrontWaterfallX,
} from './layout.js';

export function buildWaterSystem(gridBounds, lakeCells) {
  const group = new THREE.Group();

  // ------------------------------------------------------------
  // 1. Harbor & River surface mesh
  // ------------------------------------------------------------
  const pos = [];
  const uvs = [];
  const shoreArr = []; // x = shore foam, y = waterfall lip
  const idx = [];

  for (let z = gridBounds.minZ; z <= gridBounds.maxZ; z++) {
    for (let x = gridBounds.minX; x <= gridBounds.maxX; x++) {
      if (!isWater(regionAt(x, z))) continue;

      let nearLand = 0;
      let nearFall = 0;
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const r = regionAt(x + dx, z + dz);
          const d = Math.hypot(dx, dz);
          if (isLand(r) && d <= 2.1) nearLand = Math.max(nearLand, 1.0 - d / 2.4);
          if (r === 0 && d <= 2.4) {
            const isFallRim = (z > 45 && isFrontWaterfallX(x)) || Math.abs(x) > 48;
            if (isFallRim) nearFall = Math.max(nearFall, 1.0 - d / 2.6);
          }
        }
      }

      const b = pos.length / 3;
      const y = WATER_Y + 0.14;
      pos.push(
        x,     y, z,
        x + 1, y, z,
        x + 1, y, z + 1,
        x,     y, z + 1
      );
      uvs.push(x, z, x + 1, z, x + 1, z + 1, x, z + 1);
      for (let k = 0; k < 4; k++) shoreArr.push(nearLand, nearFall);
      idx.push(b, b + 3, b + 2, b, b + 2, b + 1);
    }
  }

  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  waterGeo.setAttribute('aShore', new THREE.Float32BufferAttribute(shoreArr, 2));
  waterGeo.setIndex(idx);
  waterGeo.computeVertexNormals();

  const waterUniforms = {
    uPhase: { value: 0 },
    uBoat0: { value: new THREE.Vector3(0, 0, 50) },
    uBoat1: { value: new THREE.Vector3(28, 0, 20) },
    uCameraPos: { value: new THREE.Vector3(0, 80, 220) },
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec2 aShore;
      uniform float uPhase;
      varying vec3 vWorldPos;
      varying vec2 vShore;

      void main() {
        vec3 p = position;
        // Subtle organic multi-directional swell (strictly integer uPhase multipliers)
        float swell =
          sin(dot(p.xz, vec2(0.18, 0.27)) + uPhase * 1.0) * 0.12 +
          sin(dot(p.xz, vec2(-0.31, 0.21)) + uPhase * 2.0) * 0.08 +
          cos(dot(p.xz, vec2(0.42, -0.37)) - uPhase * 3.0) * 0.05;
        p.y += swell * (1.0 - aShore.x * 0.6) * (1.0 - aShore.y * 0.5);
        vShore = aShore;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      uniform vec3 uBoat0;
      uniform vec3 uBoat1;
      uniform vec3 uCameraPos;
      varying vec3 vWorldPos;
      varying vec2 vShore;

      // Smooth deterministic 2D noise (zero orthogonal checkerboard!)
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      // 5 non-orthogonal rotated wave trains (exact 12s periodicity)
      float waveHeight(vec2 p, float ph) {
        float w = 0.0;
        w += sin(dot(p, vec2( 0.29,  0.41)) + ph * 2.0) * 0.34;
        w += sin(dot(p, vec2(-0.53,  0.34)) + ph * 3.0) * 0.24;
        w += sin(dot(p, vec2( 0.71, -0.62)) - ph * 4.0) * 0.16;
        w += sin(dot(p, vec2(-0.22, -0.98)) + ph * 5.0) * 0.11;
        w += sin(dot(p, vec2( 1.24,  0.83)) - ph * 6.0) * 0.07;
        w += (vnoise(p * 0.32 + vec2(sin(ph) * 0.4, cos(ph) * 0.4)) - 0.5) * 0.35;
        return w;
      }

      // Elongated shimmering city reflection broken horizontally by wave facets
      vec3 brokenReflection(vec2 wp, vec2 src, vec3 col, float rx, float rz, float waveSlope) {
        vec2 d = wp - src;
        float dist2 = (d.x * d.x) / (rx * rx) + (d.y * d.y) / (rz * rz);
        float env = exp(-dist2);
        // Sharp glint bands broken by water chop
        float streak = smoothstep(0.05, 0.78, waveSlope * 0.85 + 0.42);
        return col * env * (0.25 + 1.05 * streak);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float eps = 0.28;
        float hC = waveHeight(p, uPhase);
        float hX = waveHeight(p + vec2(eps, 0.0), uPhase);
        float hZ = waveHeight(p + vec2(0.0, eps), uPhase);
        vec3 N = normalize(vec3((hC - hX) * 0.52, 1.0, (hC - hZ) * 0.52));

        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - ndv, 3.4);
        fresnel = clamp(fresnel * 0.78 + 0.08, 0.0, 1.0);

        // Deep rich blue-hour harbor water
        vec3 deepWater = vec3(0.018, 0.048, 0.112);
        vec3 midWater  = vec3(0.036, 0.088, 0.185);
        vec3 skyIndigo = vec3(0.085, 0.165, 0.345);
        vec3 skyPeach  = vec3(0.920, 0.500, 0.310);

        vec3 R = reflect(-V, N);
        float azSunset = smoothstep(-0.25, 0.88, -R.x * 0.72 - R.z * 0.38);
        float horizBand = pow(max(0.0, 1.0 - abs(R.y) * 2.4), 2.2);
        vec3 skyRefl = mix(skyIndigo, skyPeach, horizBand * azSunset * 0.58);

        vec3 color = mix(deepWater, midWater, clamp(hC * 0.32 + 0.48, 0.0, 1.0));
        color = mix(color, skyRefl, fresnel * 0.62);

        // Wave facet slope for crisp broken reflections
        float facet = (hC - hZ) * 2.2 + (vnoise(p * 0.65 + vec2(0.0, sin(uPhase) * 0.5)) - 0.5) * 0.6;

        // Warm amber, peach & cyan reflections broken up across the dark harbor!
        // Lower Manhattan & FiDi golden glow
        color += brokenReflection(p, vec2(-9.0, 44.0),  vec3(1.00, 0.62, 0.24), 16.0, 26.0, facet) * 0.45;
        color += brokenReflection(p, vec2(-12.0, 28.0), vec3(0.38, 0.68, 1.00), 11.0, 22.0, facet) * 0.28;
        // Brooklyn Bridge amber lights dancing on East River
        color += brokenReflection(p, vec2(30.0, 22.0),  vec3(1.00, 0.60, 0.22), 18.0, 15.0, facet) * 0.62;
        // DUMBO warm brick & streetlamps
        color += brokenReflection(p, vec2(48.0, 22.0),  vec3(0.96, 0.52, 0.24),  9.0, 22.0, facet) * 0.38;
        // Statue of Liberty torch & pedestal golden column
        color += brokenReflection(p, vec2(-43.0, 68.0), vec3(1.00, 0.72, 0.30),  8.5, 16.0, facet) * 0.55;
        // Times Square magenta/cyan reflection on Hudson
        color += brokenReflection(p, vec2(-32.0, -34.0),vec3(0.95, 0.32, 0.68), 11.0, 18.0, facet) * 0.32;
        color += brokenReflection(p, vec2(-32.0, -18.0),vec3(0.24, 0.78, 1.00), 10.0, 16.0, facet) * 0.24;

        // Dynamic warm cabin reflections from Staten Island Ferry & Water Taxi
        color += brokenReflection(p, uBoat0.xz + vec2(0.0, 2.5), vec3(1.00, 0.68, 0.26), 6.2, 8.8, facet) * 0.85;
        color += brokenReflection(p, uBoat1.xz + vec2(0.0, 1.8), vec3(1.00, 0.75, 0.34), 4.2, 6.2, facet) * 0.78;

        // Peach twilight specular glint on wave ridges
        vec3 sunDir = normalize(vec3(-0.78, 0.20, -0.35));
        vec3 H = normalize(sunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 64.0);
        color += vec3(1.0, 0.64, 0.42) * spec * 0.68;

        // Subtle shoreline chop foam & bright waterfall lip whitewater
        float fn = vnoise(p * 0.55 + vec2(sin(uPhase) * 0.6, cos(uPhase) * 0.6));
        float shoreFoam = smoothstep(0.42, 0.90, vShore.x + fn * 0.22);
        float lipFoam   = smoothstep(0.22, 0.82, vShore.y + fn * 0.26);
        color = mix(color, vec3(0.55, 0.72, 0.88), shoreFoam * 0.34);
        color = mix(color, vec3(0.84, 0.93, 1.00), lipFoam * 0.78);

        gl_FragColor = vec4(color, 0.93);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // ------------------------------------------------------------
  // 2. Central Park Lake surface
  // ------------------------------------------------------------
  if (lakeCells && lakeCells.length > 0) {
    const lp = [];
    const li = [];
    const ly = STREET_Y - 0.16;
    for (const [x, z] of lakeCells) {
      const b = lp.length / 3;
      lp.push(x, ly, z, x + 1, ly, z, x + 1, ly, z + 1, x, ly, z + 1);
      li.push(b, b + 3, b + 2, b, b + 2, b + 1);
    }
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lGeo.setIndex(li);
    lGeo.computeVertexNormals();
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x163356,
      roughness: 0.14,
      metalness: 0.58,
      emissive: 0x0a172c,
      emissiveIntensity: 0.45,
    });
    group.add(new THREE.Mesh(lGeo, lMat));
  }

  // ------------------------------------------------------------
  // 3. Waterfalls (broad front ribbons + thinner side falls, smooth streaks)
  // ------------------------------------------------------------
  const segments = collectWaterfallSegments();
  const wfPos = [];
  const wfUv = [];
  const wfIdx = [];
  const mistEmitters = [];

  for (const seg of segments) {
    const isFront = seg[0].kind === 'front';
    const dropBase = isFront ? 36 : 25;
    const nPts = seg.length;
    const vDivs = 7;
    const startVert = wfPos.length / 3;

    for (let i = 0; i < nPts; i++) {
      const pt = seg[i];
      const u = i / Math.max(1, nPts - 1);
      const edgeTaper = Math.sin(u * Math.PI);
      const drop = dropBase * (0.58 + 0.42 * Math.pow(edgeTaper, 0.4)) + hash2(pt.x, pt.z) * 4;

      if (i % (isFront ? 3 : 4) === 1) {
        mistEmitters.push({
          x: pt.x + pt.nx * 1.6,
          y: WATER_Y - drop * 0.74,
          z: pt.z + pt.nz * 1.6,
          nx: pt.nx,
          nz: pt.nz,
          scale: isFront ? 2.8 : 1.8,
          phase: hash2(pt.x * 7, pt.z * 11),
        });
      }

      for (let j = 0; j <= vDivs; j++) {
        const v = j / vDivs;
        // Tuck top crest cleanly back into the harbor water so there is zero dark gap at the lip
        const archOut = v === 0 ? -0.85 : Math.sin(v * Math.PI * 0.5) * (isFront ? 2.4 : 1.5);
        const px = pt.x + pt.nx * archOut;
        const py = WATER_Y + 0.16 - Math.pow(v, 1.12) * drop;
        const pz = pt.z + pt.nz * archOut;
        wfPos.push(px, py, pz);
        wfUv.push(u, v);
      }
    }

    const row = vDivs + 1;
    for (let i = 0; i < nPts - 1; i++) {
      for (let j = 0; j < vDivs; j++) {
        const a = startVert + i * row + j;
        const b = startVert + (i + 1) * row + j;
        const c = b + 1;
        const d = a + 1;
        wfIdx.push(a, d, c, a, c, b);
      }
    }
  }

  const wfGeo = new THREE.BufferGeometry();
  wfGeo.setAttribute('position', new THREE.Float32BufferAttribute(wfPos, 3));
  wfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wfUv, 2));
  wfGeo.setIndex(wfIdx);
  wfGeo.computeVertexNormals();

  const wfUniforms = { uLoop: { value: 0 } };

  const wfMat = new THREE.ShaderMaterial({
    uniforms: wfUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uLoop;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        // Long silky vertical curtains (low vertical frequency, smooth horizontal flow)
        float sx = vWorldPos.x * 0.55 + vWorldPos.z * 0.55;
        float flow1 = sin((vUv.y * 2.2 - uLoop * 4.0) * 6.2831853 + sin(sx * 1.7) * 2.4);
        float flow2 = sin((vUv.y * 3.5 - uLoop * 6.0) * 6.2831853 + cos(sx * 2.9) * 3.1);
        float curtain = 0.5 + 0.5 * sin(sx * 2.1 + sin(sx * 0.7));
        float streak = smoothstep(-0.15, 0.88, flow1 * 0.58 + flow2 * 0.42);

        float lipCrest = smoothstep(0.16, 0.0, vUv.y);
        float sideFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float botFade  = smoothstep(1.0, 0.62, vUv.y);

        vec3 waterCol = vec3(0.14, 0.33, 0.56);
        vec3 foamCol  = vec3(0.80, 0.91, 1.00);
        vec3 peach    = vec3(0.95, 0.68, 0.52);

        vec3 col = mix(waterCol, foamCol, clamp(streak * 0.52 * curtain + lipCrest * 0.82, 0.0, 1.0));
        col = mix(col, peach, smoothstep(10.0, -52.0, vWorldPos.x) * 0.18);

        float alpha = clamp((0.36 + streak * 0.34 * curtain + lipCrest * 0.48) * botFade * sideFade, 0.0, 0.86);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const wfMesh = new THREE.Mesh(wfGeo, wfMat);
  wfMesh.renderOrder = 3;
  group.add(wfMesh);

  // ------------------------------------------------------------
  // 4. Rising voxel mist puffs beneath waterfall lips
  // ------------------------------------------------------------
  const mistCount = mistEmitters.length * 4;
  const mistGeo = new THREE.BoxGeometry(1, 1, 1);
  const mistMat = new THREE.MeshLambertMaterial({
    color: 0xbcd8f2,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const mistInst = new THREE.InstancedMesh(mistGeo, mistMat, Math.max(1, mistCount));
  mistInst.renderOrder = 4;
  group.add(mistInst);

  const dummy = new THREE.Object3D();

  function update(t, cameraPos, boat0Pos, boat1Pos) {
    const loop = ((t % 12) + 12) % 12 / 12;
    const phase = loop * Math.PI * 2;
    waterUniforms.uPhase.value = phase;
    wfUniforms.uLoop.value = loop;
    if (cameraPos) waterUniforms.uCameraPos.value.copy(cameraPos);
    if (boat0Pos) waterUniforms.uBoat0.value.copy(boat0Pos);
    if (boat1Pos) waterUniforms.uBoat1.value.copy(boat1Pos);

    let idxM = 0;
    for (let i = 0; i < mistEmitters.length; i++) {
      const e = mistEmitters[i];
      for (let k = 0; k < 4; k++) {
        const age = (loop * 2 + e.phase + k * 0.25) % 1;
        const drift = age * 4.5;
        const rise = Math.sin(age * Math.PI) * 5.0 - (1 - age) * 2.5;
        const sc = e.scale * Math.sin(age * Math.PI) * (0.7 + 0.4 * hash2(i, k));
        dummy.position.set(
          e.x + e.nx * (1.2 + drift) + Math.sin(phase + i + k) * 0.6,
          e.y + rise,
          e.z + e.nz * (1.2 + drift) + Math.cos(phase + i - k) * 0.6
        );
        dummy.scale.set(sc * 1.4, sc * 0.85, sc * 1.4);
        dummy.rotation.set(0, age * Math.PI * 0.5, 0);
        dummy.updateMatrix();
        mistInst.setMatrixAt(idxM++, dummy.matrix);
      }
    }
    mistInst.instanceMatrix.needsUpdate = true;
  }

  return { group, update };
}
