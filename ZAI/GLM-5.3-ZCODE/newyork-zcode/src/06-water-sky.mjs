/* ============================================================
   06-water-sky: Cielo de hora azul profundo con banda melocotón
   en el horizonte, agua marina con chop orgánico multi-dirección
   y reflejos coloreados rotos, cascadas frontales y laterales,
   spray y niebla volumétrica suave bajo el labio de la isla.
   Todo estrictamente periódico en LOOP_DUR = 12 s.
   ============================================================ */

/* Textura radial suave generada en código para niebla y vapor (cero assets externos) */
function makeSoftPuffTexture(THREE) {
  const sz = 64;
  const cvs = document.createElement('canvas');
  cvs.width = sz; cvs.height = sz;
  const ctx = cvs.getContext('2d');
  const g = ctx.createRadialGradient(sz / 2, sz / 2, 2, sz / 2, sz / 2, sz / 2);
  g.addColorStop(0.0, 'rgba(225, 240, 255, 0.85)');
  g.addColorStop(0.45, 'rgba(180, 212, 242, 0.42)');
  g.addColorStop(0.78, 'rgba(135, 178, 222, 0.10)');
  g.addColorStop(1.0, 'rgba(110, 155, 205, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, sz, sz);
  const tex = new THREE.CanvasTexture(cvs);
  tex.needsUpdate = true;
  return tex;
}

function buildBlueHourSky(THREE) {
  const geo = new THREE.SphereGeometry(540, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.74, 0.03, -0.67).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vDir;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        // Cielo hora azul profundo: índigo oscuro arriba, cobalto intenso medio, banda melocotón al horizonte
        vec3 zenith  = vec3(0.012, 0.028, 0.088);
        vec3 midSky  = vec3(0.042, 0.098, 0.245);
        vec3 lowSky  = vec3(0.115, 0.165, 0.315);
        vec3 peach   = vec3(0.92, 0.46, 0.28);
        vec3 amber   = vec3(1.05, 0.64, 0.38);
        vec3 abyss   = vec3(0.014, 0.028, 0.072);

        vec3 col;
        if (h >= 0.0) {
          col = mix(lowSky, midSky, smoothstep(0.0, 0.18, h));
          col = mix(col, zenith, smoothstep(0.16, 0.68, h));
        } else {
          col = mix(lowSky * 0.62, abyss, smoothstep(0.0, -0.34, h));
        }

        // Banda nítida de melocotón justo en el horizonte (hora azul recién puesto el sol)
        float band = exp(-pow((h - 0.008) / 0.068, 2.0));
        float sunAlign = 0.58 + 0.42 * max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))));
        col = mix(col, peach, band * 0.68 * sunAlign);
        float sunGlow = pow(max(0.0, dot(d, uSunDir)), 10.0) * smoothstep(-0.06, 0.14, h);
        col += amber * sunGlow * 0.48;

        // Nubes bajas crepusculares tenues
        float cloudBand = exp(-pow((h - 0.065) / 0.045, 2.0));
        float ang = atan(d.z, d.x);
        float cPat = sin(ang * 5.0 + 1.2) * cos(ang * 11.0 - 0.5) * 0.5 + 0.5;
        col += vec3(0.42, 0.20, 0.20) * cloudBand * cPat * 0.13;

        // Estrellas tenues en el cenit azul profundo
        if (h > 0.22) {
          vec2 sg = floor(vec2(ang * 95.0, h * 190.0));
          float st = hash21(sg);
          if (st > 0.996) {
            float br = smoothstep(0.22, 0.60, h) * (st - 0.996) * 260.0;
            col += vec3(0.84, 0.91, 1.0) * br;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildWaterSystem(THREE) {
  const group = new THREE.Group();

  // 1. Malla exacta de la superficie del agua (y = 0.05) + lago de Central Park (y = 1.72)
  const pos = [], uvs = [], shoreAttr = [], idx = [];
  let vCount = 0;

  for (let z = -98; z <= 84; z++) {
    for (let x = -64; x <= 64; x++) {
      if (!insideIsland(x, z)) continue;
      if (isManhattan(x, z) || isBrooklyn(x, z) || isLibertyIsland(x, z)) continue;

      let nearShore = 0;
      if (isManhattan(x + 1, z) || isManhattan(x - 1, z) || isManhattan(x, z + 1) || isManhattan(x, z - 1) ||
          isBrooklyn(x + 1, z) || isBrooklyn(x - 1, z) || isBrooklyn(x, z + 1) || isBrooklyn(x, z - 1) ||
          isLibertyIsland(x + 1, z) || isLibertyIsland(x - 1, z) || isLibertyIsland(x, z + 1) || isLibertyIsland(x, z - 1)) {
        nearShore = 0.62;
      }
      if (!insideIsland(x, z + 1) || !insideIsland(x + 1, z) || !insideIsland(x - 1, z)) {
        nearShore = 0.95;
      }

      const x0 = x - 0.5, x1 = x + 0.5, z0 = z - 0.5, z1 = z + 0.5;
      const y = 0.05;
      pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
      uvs.push(x0, z0, x1, z0, x1, z1, x0, z1);
      shoreAttr.push(nearShore, nearShore, nearShore, nearShore);
      idx.push(vCount, vCount + 2, vCount + 1, vCount, vCount + 3, vCount + 2);
      vCount += 4;
    }
  }
  for (const [lx, lz] of LANDMARK_META.parkLakeCells) {
    const x0 = lx - 0.5, x1 = lx + 0.5, z0 = lz - 0.5, z1 = lz + 0.5;
    const y = 1.72;
    pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    uvs.push(x0, z0, x1, z0, x1, z1, x0, z1);
    shoreAttr.push(0.22, 0.22, 0.22, 0.22);
    idx.push(vCount, vCount + 2, vCount + 1, vCount, vCount + 3, vCount + 2);
    vCount += 4;
  }

  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  waterGeo.setAttribute('aShore', new THREE.Float32BufferAttribute(shoreAttr, 1));
  waterGeo.setIndex(idx);
  waterGeo.computeVertexNormals();

  const waterUniforms = {
    uTime:  { value: 0 },
    uBoat0: { value: new THREE.Vector3(-8, 0, 56) },
    uBoat1: { value: new THREE.Vector3(28, 0, 20) },
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: `
      uniform float uTime;
      attribute float aShore;
      varying vec3 vWorld;
      varying float vShore;
      void main() {
        float phase = (uTime / 12.0) * 6.2831853;
        vec3 p = position;
        // Oleaje sutil multidireccional periódico en 12 s
        float w1 = sin(p.x * 0.24 + p.z * 0.15 + phase * 2.0) * 0.055;
        float w2 = cos(p.x * 0.13 - p.z * 0.31 + phase * 3.0) * 0.045;
        p.y += (w1 + w2) * (1.0 - aShore * 0.5);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vShore = aShore;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBoat0;
      uniform vec3 uBoat1;
      varying vec3 vWorld;
      varying float vShore;

      // Ruido suave 2D para chop marino orgánico (sin rayas periódicas uniformes)
      float hash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      // Campo de altura de olas 100% periódico en phase ∈ [0, 2π)
      float waveH(vec2 p, float phase) {
        // Dos capas desplazándose en direcciones cruzadas con mezcla cíclica sin salto
        vec2 d1 = vec2(cos(phase), sin(phase)) * 0.65;
        vec2 d2 = vec2(sin(phase * 2.0), -cos(phase * 2.0)) * 0.45;
        float h = 0.0;
        h += vnoise(p * 0.38 + d1) * 0.45;
        h += vnoise(p * 0.82 - d2 + vec2(11.3, 4.7)) * 0.30;
        h += vnoise(p * 1.65 + d1 * 1.6 + vec2(27.1, 19.4)) * 0.16;
        h += vnoise(p * 3.10 - d2 * 1.4 + vec2(3.7, 41.2)) * 0.09;
        return h;
      }

      void main() {
        float phase = (uTime / 12.0) * 6.2831853;
        vec2 p = vWorld.xz;

        // Normales por diferencias finitas sobre el campo de olas orgánico
        float eps = 0.32;
        float h0 = waveH(p, phase);
        float hx = waveH(p + vec2(eps, 0.0), phase);
        float hz = waveH(p + vec2(0.0, eps), phase);
        vec3 N = normalize(vec3((h0 - hx) * 1.35, 1.0, (h0 - hz) * 1.35));
        vec3 V = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

        // Agua fría y profunda de hora azul
        vec3 deepCol    = vec3(0.018, 0.052, 0.118);
        vec3 shallowCol = vec3(0.036, 0.105, 0.185);
        vec3 R = reflect(-V, N);
        // Reflejo sutil del cielo índigo + horizonte melocotón
        float hor = exp(-pow((R.y - 0.04) / 0.18, 2.0));
        vec3 skyRefl = mix(vec3(0.055, 0.125, 0.285), vec3(0.72, 0.38, 0.28), hor * 0.58);
        vec3 col = mix(deepCol, shallowCol, vShore * 0.5);
        col = mix(col, skyRefl, clamp(fresnel * 0.65 + 0.08, 0.0, 0.72));

        // Destellos fragmentados para reflejos de luces urbanas sobre las crestas
        float glint = smoothstep(0.46, 0.76, h0) * (0.55 + 0.45 * abs(N.x * 3.0 + N.z * 2.5));
        float sparkle = 0.35 + 0.65 * glint;

        // Reflejos cálidos rotos de Lower Manhattan y One WTC sobre la cuña del puerto
        float rLower = exp(-pow((p.x + 1.5) / 16.0, 2.0)) * exp(-pow((p.y - 39.0) / 17.0, 2.0));
        col += vec3(1.05, 0.62, 0.24) * rLower * sparkle * 0.52;
        float rWtc = exp(-pow((p.x + 7.5) / 8.5, 2.0)) * exp(-pow((p.y - 34.0) / 15.0, 2.0));
        col += vec3(0.28, 0.68, 1.05) * rWtc * sparkle * 0.44;

        // Reflejos ámbar del Puente de Brooklyn sobre el East River
        float rBridge = exp(-pow((p.x - 28.0) / 11.5, 2.0)) * exp(-pow((p.y - 18.0) / 12.0, 2.0));
        col += vec3(1.25, 0.70, 0.22) * rBridge * sparkle * 0.62;

        // Reflejo dorado de la antorcha y focos de Liberty Island
        float rLib = exp(-pow((p.x + 31.0) / 8.5, 2.0)) * exp(-pow((p.y - 61.0) / 10.0, 2.0));
        col += vec3(1.15, 0.72, 0.25) * rLib * sparkle * 0.44;

        // Reflejos cálidos de las cabinas del Staten Island Ferry y Water Taxi
        float dB0 = length((p - uBoat0.xz) * vec2(0.42, 0.34));
        col += vec3(1.40, 0.76, 0.26) * exp(-dB0 * dB0 * 0.42) * (0.55 + 0.45 * sparkle) * 0.62;
        float dB1 = length((p - uBoat1.xz) * vec2(0.62, 0.52));
        col += vec3(1.25, 0.78, 0.32) * exp(-dB1 * dB1 * 0.65) * (0.55 + 0.45 * sparkle) * 0.52;

        // Reflejo lejano de Times Square / Midtown sobre el Hudson
        float rMid = exp(-pow((p.x + 26.0) / 11.0, 2.0)) * exp(-pow((p.y + 38.0) / 18.0, 2.0));
        col += vec3(0.92, 0.40, 0.62) * rMid * sparkle * 0.30;

        // Espuma blanca sutil solo junto a orillas y labios de cascada
        float foam = smoothstep(0.56, 0.98, vShore * (0.68 + 0.45 * h0));
        col = mix(col, vec3(0.68, 0.84, 0.96), foam * 0.45);

        gl_FragColor = vec4(col, 0.93);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 2. Cascadas cayendo por el frente (+Z, cintas anchas) y costados (-X, +X, cintas finas)
  const fallUniforms = { uTime: { value: 0 } };
  const fallMat = new THREE.ShaderMaterial({
    uniforms: fallUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float phase = uTime / 12.0; // 0..1 exacto
        float yFlow1 = fract(vUv.y * 3.0 + phase * 6.0);
        float yFlow2 = fract(vUv.y * 5.0 + phase * 9.0 + sin(vUv.x * 14.0) * 0.2);
        float streak1 = 0.5 + 0.5 * sin(vUv.x * 24.0 + sin(yFlow1 * 6.2831853) * 1.4);
        float streak2 = 0.5 + 0.5 * cos(vUv.x * 38.0 - yFlow2 * 6.2831853);
        float rib = mix(streak1, streak2, 0.45);

        float topFoam = smoothstep(0.78, 1.0, vUv.y);
        float botFade = smoothstep(0.0, 0.36, vUv.y);
        float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

        vec3 waterCol = vec3(0.24, 0.48, 0.72);
        vec3 foamCol  = vec3(0.84, 0.93, 1.00);
        vec3 col = mix(waterCol, foamCol, clamp(rib * 0.62 + topFoam * 0.78, 0.0, 1.0));
        float alpha = (0.34 + 0.48 * rib + 0.36 * topFoam) * botFade * sideFade;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
      }
    `,
  });

  // Plano curvado en el labio superior siguiendo el perfil exacto del borde (cero recortes con la roca!)
  const makeFallCurtain = (width, drop, profileZ = null, avgZ = 0) => {
    const segX = profileZ ? Math.max(8, profileZ.length - 1) : 10;
    const g = new THREE.PlaneGeometry(width, drop, segX, 16);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const yNorm = clamp((pa.getY(i) + drop * 0.5) / drop, 0, 1);
      const out = (1 - Math.pow(yNorm, 2.1)) * 2.2 + 0.35;
      let zOff = 0;
      if (profileZ) {
        const u = clamp((pa.getX(i) + width * 0.5) / width, 0, 1);
        const fi = u * (profileZ.length - 1);
        const i0 = Math.floor(fi), i1 = Math.min(profileZ.length - 1, i0 + 1);
        zOff = lerp(profileZ[i0], profileZ[i1], fi - i0) - avgZ;
      }
      pa.setZ(i, out + zOff);
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };

  const mistSpecs = [];
  for (const sp of ISLAND_META.frontSpills) {
    const m = new THREE.Mesh(makeFallCurtain(sp.width, sp.drop, sp.profileZ, sp.z), fallMat);
    m.position.set((sp.x0 + sp.x1) * 0.5, -sp.drop * 0.5 + 0.08, sp.z);
    group.add(m);
    const nMist = Math.max(4, Math.round(sp.width * 0.5));
    for (let k = 0; k < nMist; k++) {
      const u = (k + 0.5) / nMist;
      const fx = lerp(sp.x0 + 0.8, sp.x1 - 0.8, u);
      const pz = sp.profileZ ? sp.profileZ[Math.min(sp.profileZ.length - 1, Math.floor(u * sp.profileZ.length))] : sp.z;
      mistSpecs.push({ x: fx, y: -4.5, z: pz + 2.2, scale: 8.0, phase: (k * 0.23) % 1 });
      mistSpecs.push({ x: fx, y: -sp.drop * 0.72, z: pz + 2.8, scale: 11.5, phase: ((k * 0.29) + 0.5) % 1 });
    }
  }
  for (const sp of ISLAND_META.sideSpills) {
    const m = new THREE.Mesh(makeFallCurtain(sp.width, sp.drop), fallMat);
    m.position.set(sp.x, -sp.drop * 0.5 + 0.08, (sp.z0 + sp.z1) * 0.5);
    m.rotation.y = sp.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    group.add(m);
    for (let k = 0; k < 3; k++) {
      const fz = lerp(sp.z0 + 0.5, sp.z1 - 0.5, (k + 0.5) / 3);
      mistSpecs.push({ x: sp.x + sp.side * 1.9, y: -6.0, z: fz, scale: 7.0, phase: (k * 0.33 + 0.15) % 1 });
      mistSpecs.push({ x: sp.x + sp.side * 2.6, y: -sp.drop * 0.62, z: fz, scale: 9.5, phase: (k * 0.33 + 0.65) % 1 });
    }
  }

  // 3. Niebla suave con Sprites de textura gaussiana (cero polígonos duros!)
  const puffTex = makeSoftPuffTexture(THREE);
  const mistSprites = [];
  for (const ms of mistSpecs) {
    const sm = new THREE.SpriteMaterial({
      map: puffTex,
      color: 0xaad0ee,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    sp.position.set(ms.x, ms.y, ms.z);
    sp.scale.set(ms.scale, ms.scale * 0.68, 1);
    group.add(sp);
    mistSprites.push({ sprite: sp, spec: ms });
  }

  // Gotas de spray brillante cayendo desde el labio
  const sprayList = [];
  const sRng = mulberry32(77123);
  for (const sp of ISLAND_META.frontSpills) {
    for (let i = 0; i < Math.round(sp.width * 1.8); i++) {
      sprayList.push({
        x: lerp(sp.x0, sp.x1, sRng()),
        z: sp.z + 0.5 + sRng() * 1.5,
        drop: sp.drop * 0.82,
        phase: sRng(),
        speed: 1 + Math.floor(sRng() * 2),
        size: 0.24 + sRng() * 0.22,
      });
    }
  }
  const sprayMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xd8eefc, transparent: true, opacity: 0.68, depthWrite: false }),
    sprayList.length
  );
  group.add(sprayMesh);

  const dummy = new THREE.Object3D();

  return {
    group,
    puffTex,
    update(t, boat0Pos, boat1Pos) {
      waterUniforms.uTime.value = t;
      fallUniforms.uTime.value = t;
      if (boat0Pos) waterUniforms.uBoat0.value.copy(boat0Pos);
      if (boat1Pos) waterUniforms.uBoat1.value.copy(boat1Pos);

      const u = (t % LOOP_DUR) / LOOP_DUR;
      for (let i = 0; i < mistSprites.length; i++) {
        const { sprite, spec } = mistSprites[i];
        const a = ((u + spec.phase) % 1) * TAU;
        const puff = 0.84 + 0.24 * Math.sin(a);
        sprite.position.set(
          spec.x + Math.sin(a + i) * 0.9,
          spec.y + Math.sin(a) * 1.4,
          spec.z + Math.cos(a) * 0.7
        );
        sprite.scale.set(spec.scale * puff * 1.15, spec.scale * puff * 0.72, 1);
      }

      for (let i = 0; i < sprayList.length; i++) {
        const s = sprayList[i];
        const p = (u * s.speed + s.phase) % 1;
        const y = 0.1 - p * p * s.drop;
        const fade = Math.sin(p * Math.PI);
        dummy.position.set(s.x, y, s.z + p * 2.2);
        dummy.scale.setScalar(s.size * (0.4 + 0.8 * fade));
        dummy.rotation.set(p * 3, p * 2, 0);
        dummy.updateMatrix();
        sprayMesh.setMatrixAt(i, dummy.matrix);
      }
      sprayMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
