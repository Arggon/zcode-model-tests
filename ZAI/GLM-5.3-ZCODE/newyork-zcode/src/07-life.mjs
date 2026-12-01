/* ============================================================
   07-life: Vida urbana y portuaria 100% periódica en 12 s:
   - Taxis amarillos y autobuses con parada/arranque en semáforos
   - Peatones en Puente de Brooklyn, Times Square, Central Park y DUMBO
   - Staten Island Ferry naranja + Water Taxi bajo el Puente de Brooklyn
     con ola de proa, estela en V y reflejo cálido de cabinas
   - Gaviotas aleteando sobre los muelles y vapor en los tejados
   ============================================================ */

/* Función periódica de tráfico con parada en semáforo:
   Cuando stopPhase = 0 (avenidas N-S): se mueve en u ∈ [0, 0.55], frena suave y espera en [0.55, 0.92], arranca en [0.92, 1.0].
   Garantiza f(0) = 0, f(1) = 1 y velocidad continua en el borde! */
function signalizedProgress(u, isCrossStreet) {
  // Desfase de medio ciclo entre avenidas N-S y calles transversales E-O
  const off = isCrossStreet ? 0.5 : 0.0;
  const w = (u + off) % 1;
  // Integrar velocidad periódica: verde ~55% del ciclo, rojo ~45%
  // Usamos una forma analítica exacta cuya integral en [0,1] vale 1:
  // v(w) = 1 + 0.92 * cos(2*pi*w)  →  p(w) = w + (0.92 / TAU) * sin(TAU * w)
  // En w = 0.5 la velocidad casi llega a 0 (parada en rojo) y en w = 0 circula fluido!
  const p = w + (0.94 / TAU) * Math.sin(TAU * w);
  const p0 = off + (0.94 / TAU) * Math.sin(TAU * off);
  return (p - p0 + 1) % 1;
}

function buildCityLife(THREE) {
  const group = new THREE.Group();
  const rng = mulberry32(314159);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  /* ----------------------------------------------------------
     1. TRÁFICO: TAXIS AMARILLOS, AUTOBUSES Y SEMÁFOROS
     ---------------------------------------------------------- */
  const vehicles = [];

  // Avenidas norte-sur (con paradas sincronizadas en semáforos)
  const aveSpecs = [
    { x: -12, zMin: -54, zMax: 22, dir:  1, count: 6 },
    { x: -11, zMin: -54, zMax: 22, dir: -1, count: 6 },
    { x:  -4, zMin: -54, zMax: 23, dir:  1, count: 5 },
    { x:  -3, zMin: -54, zMax: 23, dir: -1, count: 5 },
    { x:   4, zMin: -54, zMax: 23, dir:  1, count: 5 },
    { x:   5, zMin: -54, zMax: 23, dir: -1, count: 5 },
    { x:  12, zMin: -54, zMax: 21, dir:  1, count: 5 },
    { x:  13, zMin: -54, zMax: 21, dir: -1, count: 5 },
  ];
  for (const a of aveSpecs) {
    for (let i = 0; i < a.count; i++) {
      const isBus = (i === 0 && (a.x === -12 || a.x === 4 || a.x === 12));
      vehicles.push({
        kind: isBus ? 'bus' : 'cab',
        axis: 'z',
        lane: a.x,
        min: a.zMin, max: a.zMax,
        dir: a.dir,
        phase: (i + 0.25 * rng()) / a.count,
        y: 2.75,
        cross: false,
      });
    }
  }

  // Calles transversales este-oeste (incluyendo entorno de Times Square y Lower Manhattan)
  const crossSpecs = [
    { z: -48, xMin: -20, xMax: 18, dir:  1, count: 4 },
    { z: -39, xMin: -20, xMax: 18, dir: -1, count: 4 },
    { z: -21, xMin: -19, xMax: 18, dir:  1, count: 4 },
    { z:  -3, xMin: -17, xMax: 17, dir: -1, count: 4 },
    { z:   6, xMin: -16, xMax: 16, dir:  1, count: 4 },
    { z:  24, xMin: -10, xMax: 10, dir: -1, count: 3 },
  ];
  for (const c of crossSpecs) {
    for (let i = 0; i < c.count; i++) {
      vehicles.push({
        kind: (i === 0 && c.z === -21) ? 'bus' : 'cab',
        axis: 'x',
        lane: c.z + (c.dir > 0 ? 0.45 : -0.45),
        min: c.xMin, max: c.xMax,
        dir: c.dir,
        phase: (i + 0.3 * rng()) / c.count,
        y: 2.75,
        cross: true,
      });
    }
  }

  // Taxis cruzando el Puente de Brooklyn (continuo sobre la calzada del puente)
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    vehicles.push({
      kind: 'cab',
      axis: 'bridge',
      lane: LANDMARK_META.bridgeZ + (dir > 0 ? 1.8 : -1.8),
      min: 12, max: 45,
      dir,
      phase: (Math.floor(i / 2) + 0.15) / 3,
      y: 9.65,
      cross: false,
    });
  }

  // Taxis adicionales bordeando la plaza de Times Square en la diagonal de Broadway
  for (let i = 0; i < 4; i++) {
    vehicles.push({
      kind: 'cab',
      axis: 'broadway',
      phase: i / 4,
      dir: 1,
      y: 2.75,
      cross: false,
    });
  }

  // Meshes instanciados para carrocería de vehículos, faros delanteros y luces traseras
  const cabBodyMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.76, 0.56, 1.48),
    new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25 }),
    vehicles.length
  );
  cabBodyMesh.castShadow = true;
  const headLightMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.62, 0.20, 0.18),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.15, 1.75) }),
    vehicles.length
  );
  const tailLightMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.62, 0.18, 0.16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.25, 0.2) }),
    vehicles.length
  );
  // Colorear cada vehículo (taxis amarillos icónicos y buses MTA azul/blanco)
  vehicles.forEach((v, i) => {
    cTmp.setHex(v.kind === 'bus' ? 0x3b76c4 : 0xf4c222);
    cabBodyMesh.setColorAt(i, cTmp);
  });
  cabBodyMesh.instanceColor.needsUpdate = true;
  group.add(cabBodyMesh, headLightMesh, tailLightMesh);

  // Indicadores luminosos de semáforos (rojo/verde alternando en sincronía)
  const tlNS = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.28, 0.28, 0.28),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    CITY_META.trafficLights.length
  );
  CITY_META.trafficLights.forEach((tl, i) => {
    dummy.position.set(tl.x + 0.25, tl.y, tl.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    tlNS.setMatrixAt(i, dummy.matrix);
  });
  tlNS.instanceMatrix.needsUpdate = true;
  group.add(tlNS);

  /* ----------------------------------------------------------
     2. PEATONES DIMINUTOS (Puente de Brooklyn, Times Sq, Central Park, DUMBO)
     ---------------------------------------------------------- */
  const peds = [];
  const pedColors = [0xd65a4a, 0x4b87c8, 0xe8b84b, 0xdfe4ea, 0x8659b8, 0x56a374];

  // Paseo elevado del Puente de Brooklyn
  for (let i = 0; i < 24; i++) {
    peds.push({
      zone: 'bridge',
      dir: i % 2 === 0 ? 1 : -1,
      zOff: (rng() - 0.5) * 0.65,
      phase: rng(),
      speed: 1, // entero → bucle perfecto en 12 s
      col: pedColors[i % pedColors.length],
    });
  }
  // Plaza peatonal de Times Square
  for (let i = 0; i < 28; i++) {
    peds.push({
      zone: 'timessq',
      cx: lerp(-14.5, -7.8, rng()),
      cz: lerp(-46.5, -42.5, rng()),
      rad: 0.7 + rng() * 1.4,
      phase: rng(),
      col: pedColors[i % pedColors.length],
    });
  }
  // Senderos de Central Park y Bow Bridge
  for (let i = 0; i < 26; i++) {
    peds.push({
      zone: i < 6 ? 'bowbridge' : 'park',
      side: i % 2 === 0 ? -1 : 1,
      phase: rng(),
      dir: i % 3 === 0 ? -1 : 1,
      col: pedColors[i % pedColors.length],
    });
  }
  // Calle adoquinada de DUMBO y parque costero
  for (let i = 0; i < 12; i++) {
    peds.push({
      zone: 'dumbo',
      zOff: 20.5 + rng() * 2.4,
      phase: rng(),
      dir: i % 2 === 0 ? 1 : -1,
      col: pedColors[i % pedColors.length],
    });
  }

  const pedMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.28, 0.72, 0.28),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    peds.length
  );
  peds.forEach((p, i) => { cTmp.setHex(p.col); pedMesh.setColorAt(i, cTmp); });
  pedMesh.instanceColor.needsUpdate = true;
  group.add(pedMesh);

  /* ----------------------------------------------------------
     3. EMBARCACIONES: STATEN ISLAND FERRY + WATER TAXI
     Cada una con ola de proa, estela en V y cabina cálida iluminada
     ---------------------------------------------------------- */
  function createVessel(kind) {
    const g = new THREE.Group();
    const isFerry = kind === 'ferry';

    if (isFerry) {
      // Staten Island Ferry naranja icónico
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.75, 6.2),
        new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.7 })
      );
      hull.position.y = 0.25;
      g.add(hull);

      const lowerDeck = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.85, 5.6),
        new THREE.MeshStandardMaterial({ color: 0xe8611a, roughness: 0.48 }) // naranja Staten Island Ferry
      );
      lowerDeck.position.y = 0.95;
      g.add(lowerDeck);

      // Ventanas cálidas iluminadas de la cabina (ambos costados)
      const cabinGlow = new THREE.Mesh(
        new THREE.BoxGeometry(2.48, 0.44, 4.4),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.65, 0.65) })
      );
      cabinGlow.position.y = 1.05;
      g.add(cabinGlow);

      const upperDeck = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.65, 4.5),
        new THREE.MeshStandardMaterial({ color: 0xe8611a, roughness: 0.48 })
      );
      upperDeck.position.y = 1.68;
      g.add(upperDeck);

      const upperWin = new THREE.Mesh(
        new THREE.BoxGeometry(2.16, 0.34, 3.4),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.55, 0.62) })
      );
      upperWin.position.y = 1.72;
      g.add(upperWin);

      // Puente de mando blanco + chimenea naranja
      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.55, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xeef2f7, roughness: 0.5 })
      );
      bridge.position.y = 2.25;
      g.add(bridge);

      const stack = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.85, 0.75),
        new THREE.MeshStandardMaterial({ color: 0xd94e14, roughness: 0.5 })
      );
      stack.position.set(0, 2.75, -0.2);
      g.add(stack);
    } else {
      // Water Taxi más pequeño (amarillo y blanco con cabina cálida)
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.48, 3.3),
        new THREE.MeshStandardMaterial({ color: 0xf0be1d, roughness: 0.42 })
      );
      hull.position.y = 0.22;
      g.add(hull);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.62, 2.0),
        new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.5 })
      );
      cabin.position.set(0, 0.72, -0.1);
      g.add(cabin);

      const win = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.34, 1.55),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 1.7, 0.72) })
      );
      win.position.set(0, 0.74, -0.1);
      g.add(win);
    }

    // Ola de proa + estela espumosa en V (geometría plana pegada sobre el agua a y = 0.14)
    const wakeLen = isFerry ? 13.5 : 8.5;
    const wakeW   = isFerry ? 5.6 : 3.4;
    const bowZ    = isFerry ? 3.2 : 1.75;

    const wakeUniforms = { uTime: { value: 0 } };
    const wakeGeo = new THREE.PlaneGeometry(wakeW, wakeLen, 12, 16);
    wakeGeo.rotateX(-Math.PI / 2);
    wakeGeo.translate(0, 0.16, bowZ - wakeLen * 0.5);
    const wakeMat = new THREE.ShaderMaterial({
      uniforms: wakeUniforms,
      transparent: true,
      depthWrite: false,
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
          // vUv.y = 1 en la proa, 0 al final de la estela
          float back = 1.0 - vUv.y;
          float cx = abs(vUv.x - 0.5) * 2.0; // 0 en centro, 1 en borde
          // Brazos de la V ensanchándose hacia atrás
          float arm = back * 0.88 + 0.08;
          float vLine = exp(-pow((cx - arm) * 9.0, 2.0));
          // Ola de proa concentrada delante
          float bow = exp(-pow(back * 8.0, 2.0)) * exp(-pow(cx * 3.5, 2.0));
          // Turbulencia central de la hélice
          float prop = exp(-pow(cx * 5.0, 2.0)) * smoothstep(0.05, 0.25, back) * (1.0 - back);
          // Ondas animadas periódicas en 12 s
          float phase = (uTime / 12.0) * 6.2831853;
          float rip = 0.72 + 0.28 * sin(back * 26.0 - phase * 6.0);
          float alpha = (vLine * 0.72 + bow * 0.95 + prop * 0.35) * rip * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.92, back);
          vec3 col = mix(vec3(0.55, 0.80, 0.95), vec3(0.92, 0.97, 1.0), clamp(bow + vLine * 0.6, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(alpha * 0.78, 0.0, 0.85));
        }
      `,
    });
    const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
    g.add(wakeMesh);

    return { group: g, wakeUniforms };
  }

  const ferry = createVessel('ferry');
  const taxi  = createVessel('taxi');
  group.add(ferry.group, taxi.group);

  // Curva cerrada suave y continua para el Staten Island Ferry:
  // Pasa en primer plano entre Liberty Island (-31, 55) y Lower Manhattan (-1, 33)
  const ferryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-44, 0.05, 36),
    new THREE.Vector3(-31, 0.05, 68),
    new THREE.Vector3(-10, 0.05, 60),
    new THREE.Vector3(  8, 0.05, 44),
    new THREE.Vector3( -7, 0.05, 37),
    new THREE.Vector3(-23, 0.05, 39),
    new THREE.Vector3(-40, 0.05, 22),
  ], true, 'centripetal');

  // Curva cerrada suave para el Water Taxi bajo el Puente de Brooklyn a lo largo del East River:
  const taxiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(28.5, 0.05, 46),
    new THREE.Vector3(28.5, 0.05, 24),
    new THREE.Vector3(28.0, 0.05, 14), // pasa justo bajo el vano central del Puente de Brooklyn!
    new THREE.Vector3(28.5, 0.05, -2),
    new THREE.Vector3(31.5, 0.05, -22),
    new THREE.Vector3(33.5, 0.05,  4),
    new THREE.Vector3(32.5, 0.05, 32),
  ], true, 'centripetal');

  /* ----------------------------------------------------------
     4. GAVIOTAS ALETEANDO SOBRE LOS MUELLES
     ---------------------------------------------------------- */
  const gulls = [];
  const gullCenters = [
    [-26, 16,  14, 7.5],
    [-24, 14,  -6, 6.5],
    [-14, 15,  42, 8.0],
    [ 27, 17,  26, 6.0],
    [-31, 13,  48, 5.5],
  ];
  for (let i = 0; i < 15; i++) {
    const gc = gullCenters[i % gullCenters.length];
    gulls.push({
      cx: gc[0] + (rng() - 0.5) * 3,
      cy: gc[1] + (rng() - 0.5) * 2.5,
      cz: gc[2] + (rng() - 0.5) * 3,
      rad: gc[3] * (0.75 + rng() * 0.4),
      phase: rng(),
      dir: i % 2 === 0 ? 1 : -1,
      flapHz: 3 + (i % 3), // entero → loop perfecto
    });
  }
  const wingGeo = new THREE.BoxGeometry(0.45, 0.07, 0.18);
  const gullMat = new THREE.MeshStandardMaterial({ color: 0xeff4fa, roughness: 0.7 });
  const gullWingsL = new THREE.InstancedMesh(wingGeo, gullMat, gulls.length);
  const gullWingsR = new THREE.InstancedMesh(wingGeo, gullMat, gulls.length);
  group.add(gullWingsL, gullWingsR);

  /* ----------------------------------------------------------
     5. VAPOR EN TEJADOS (sprites suaves periódicos de CITY_META.steamVents)
     ---------------------------------------------------------- */
  const steamTex = makeSoftPuffTexture(THREE);
  const steamPuffs = [];
  const PUFFS_PER_VENT = 3;
  for (const sv of CITY_META.steamVents) {
    for (let k = 0; k < PUFFS_PER_VENT; k++) {
      const sm = new THREE.SpriteMaterial({
        map: steamTex,
        color: 0xdbe8f8,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(sm);
      group.add(sp);
      steamPuffs.push({
        sprite: sp,
        x: sv.x, y: sv.y, z: sv.z,
        phase: (sv.phase + k / PUFFS_PER_VENT) % 1,
      });
    }
  }

  const boat0Pos = new THREE.Vector3();
  const boat1Pos = new THREE.Vector3();
  const tmpTan   = new THREE.Vector3();

  // Altura del tablero del puente para vehículos y peatones
  const bridgeDeckY = (x) => {
    if (x < 17) return lerp(3.55, 9.55, (x - 11) / 6);
    if (x > 40) return lerp(9.55, 3.55, (x - 40) / 6);
    const s = (x - 28) / 12;
    return 9.55 + Math.max(0, 1 - s * s) * 1.1;
  };

  return {
    group,
    boat0Pos,
    boat1Pos,
    update(t) {
      const u = ((t % LOOP_DUR) + LOOP_DUR) % LOOP_DUR / LOOP_DUR; // [0, 1)

      // Color del semáforo N-S sincronizado con signalizedProgress
      const nsSpeed = 1 + 0.94 * Math.cos(TAU * u);
      const tlCol = nsSpeed > 0.45 ? 0x2cff6e : (nsSpeed > 0.15 ? 0xffbf2e : 0xff3636);
      tlNS.material.color.setHex(tlCol);

      // 1. Posicionar todos los vehículos
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        let x = 0, y = v.y, z = 0, yaw = 0, vis = 1;
        const lenScale = v.kind === 'bus' ? 1.55 : 1.0;
        const hScale   = v.kind === 'bus' ? 1.35 : 1.0;

        if (v.axis === 'z') {
          const p = (signalizedProgress(u, false) + v.phase) % 1;
          z = v.dir > 0 ? lerp(v.min, v.max, p) : lerp(v.max, v.min, p);
          x = v.lane;
          yaw = v.dir > 0 ? 0 : Math.PI;
          // Ocultar suavemente en los 2 extremos para evitar saltos visibles
          if (p < 0.04 || p > 0.96) vis = 0.001;
          if (!isManhattan(Math.round(x), Math.round(z)) || isReservedLandmark(Math.round(x), Math.round(z)) === 'esb' || isReservedLandmark(Math.round(x), Math.round(z)) === 'owtc' || isReservedLandmark(Math.round(x), Math.round(z)) === 'chrysler') vis = 0.001;
        } else if (v.axis === 'x') {
          const p = (signalizedProgress(u, true) + v.phase) % 1;
          x = v.dir > 0 ? lerp(v.min, v.max, p) : lerp(v.max, v.min, p);
          z = v.lane;
          yaw = v.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          if (p < 0.04 || p > 0.96) vis = 0.001;
          if (!isManhattan(Math.round(x), Math.round(z)) || isReservedLandmark(Math.round(x), Math.round(z)) === 'esb' || isReservedLandmark(Math.round(x), Math.round(z)) === 'owtc' || isReservedLandmark(Math.round(x), Math.round(z)) === 'chrysler') vis = 0.001;
        } else if (v.axis === 'bridge') {
          const p = (u + v.phase) % 1;
          x = v.dir > 0 ? lerp(v.min, v.max, p) : lerp(v.max, v.min, p);
          z = v.lane;
          y = bridgeDeckY(x) + 0.15;
          yaw = v.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          if (p < 0.03 || p > 0.97) vis = 0.001;
        } else if (v.axis === 'broadway') {
          const p = (signalizedProgress(u, false) + v.phase) % 1;
          z = lerp(-52, -24, p);
          x = lerp(-14.5, -4.6, (z + 53) / 35);
          yaw = Math.atan2(9.9, 28);
          if (p < 0.04 || p > 0.96) vis = 0.001;
        }

        dummy.position.set(x, y + (hScale - 1) * 0.25, z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(vis, hScale * vis, lenScale * vis);
        dummy.updateMatrix();
        cabBodyMesh.setMatrixAt(i, dummy.matrix);

        // Faros delanteros (+Z local) y traseros (-Z local)
        const fwd = 0.76 * lenScale;
        const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
        dummy.position.set(x + sinY * fwd, y - 0.06, z + cosY * fwd);
        dummy.scale.set(vis, vis, vis);
        dummy.updateMatrix();
        headLightMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x - sinY * fwd, y - 0.06, z - cosY * fwd);
        dummy.updateMatrix();
        tailLightMesh.setMatrixAt(i, dummy.matrix);
      }
      cabBodyMesh.instanceMatrix.needsUpdate = true;
      headLightMesh.instanceMatrix.needsUpdate = true;
      tailLightMesh.instanceMatrix.needsUpdate = true;

      // 2. Peatones diminutos animados
      for (let i = 0; i < peds.length; i++) {
        const p = peds[i];
        const w = (u * (p.speed || 1) + p.phase) % 1;
        const bob = Math.abs(Math.sin(w * TAU * 6)) * 0.09;
        let x = 0, y = 2.85, z = 0;

        if (p.zone === 'bridge') {
          // Ida y vuelta suave en el paseo elevado (nunca desaparece)
          const tPos = 0.5 - 0.5 * Math.cos((w * TAU) * p.dir);
          x = lerp(17.5, 39.5, tPos);
          z = LANDMARK_META.bridgeZ + p.zOff;
          y = bridgeDeckY(x) + 2.35 + bob;
        } else if (p.zone === 'timessq') {
          const ang = w * TAU;
          x = p.cx + Math.cos(ang) * p.rad;
          z = p.cz + Math.sin(ang) * p.rad * 0.8;
          y = 2.85 + bob;
        } else if (p.zone === 'bowbridge') {
          const tPos = 0.5 - 0.5 * Math.cos(w * TAU);
          x = lerp(-5.5, 3.5, tPos);
          const arch = 1 - Math.pow((x + 1) / 5, 2);
          z = -73;
          y = 3.0 + arch * 1.9 + bob;
        } else if (p.zone === 'park') {
          const tPos = 0.5 - 0.5 * Math.cos(w * TAU);
          z = lerp(-88, -58, tPos);
          x = p.side < 0 ? (-7 + Math.sin(z * 0.17) * 2.2) : (5 + Math.cos(z * 0.16) * 2.0);
          y = 2.85 + bob;
        } else {
          const tPos = 0.5 - 0.5 * Math.cos(w * TAU);
          x = lerp(39.5, 51.5, tPos);
          z = p.zOff;
          y = 2.85 + bob;
        }

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, w * TAU, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pedMesh.setMatrixAt(i, dummy.matrix);
      }
      pedMesh.instanceMatrix.needsUpdate = true;

      // 3. Staten Island Ferry y Water Taxi con balanceo sutil sobre el agua
      const uFerry = (u + 0.16) % 1; // en t = 0 pasa en primer plano junto a Liberty Island!
      ferryCurve.getPointAt(uFerry, boat0Pos);
      ferryCurve.getTangentAt(uFerry, tmpTan);
      ferry.group.position.copy(boat0Pos);
      ferry.group.position.y = 0.08 + Math.sin(u * TAU * 4) * 0.06;
      ferry.group.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
      ferry.group.rotation.z = Math.sin(u * TAU * 3) * 0.025;
      ferry.wakeUniforms.uTime.value = t;

      const uTaxi = (u + 0.24) % 1; // en t = 0 pasa justo debajo del Puente de Brooklyn!
      taxiCurve.getPointAt(uTaxi, boat1Pos);
      taxiCurve.getTangentAt(uTaxi, tmpTan);
      taxi.group.position.copy(boat1Pos);
      taxi.group.position.y = 0.08 + Math.cos(u * TAU * 5) * 0.05;
      taxi.group.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
      taxi.group.rotation.z = Math.cos(u * TAU * 4) * 0.035;
      taxi.wakeUniforms.uTime.value = t;

      // 4. Gaviotas sobre los muelles
      for (let i = 0; i < gulls.length; i++) {
        const g = gulls[i];
        const ang = (u + g.phase) * TAU * g.dir;
        const gx = g.cx + Math.cos(ang) * g.rad;
        const gz = g.cz + Math.sin(ang) * g.rad * 0.85;
        const gy = g.cy + Math.sin(ang * 2) * 0.85;
        const yaw = Math.atan2(-Math.sin(ang) * g.dir, Math.cos(ang) * g.dir);
        const flap = Math.sin((u * g.flapHz + g.phase) * TAU) * 0.55;

        // Ala izquierda
        dummy.position.set(gx, gy, gz);
        dummy.rotation.set(0, yaw, flap);
        dummy.translateX(-0.22);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gullWingsL.setMatrixAt(i, dummy.matrix);

        // Ala derecha
        dummy.position.set(gx, gy, gz);
        dummy.rotation.set(0, yaw, -flap);
        dummy.translateX(0.22);
        dummy.updateMatrix();
        gullWingsR.setMatrixAt(i, dummy.matrix);
      }
      gullWingsL.instanceMatrix.needsUpdate = true;
      gullWingsR.instanceMatrix.needsUpdate = true;

      // 5. Vapor suave elevándose desde tejados de Manhattan
      for (let i = 0; i < steamPuffs.length; i++) {
        const sp = steamPuffs[i];
        const p = (u + sp.phase) % 1;
        const rise = p * 6.2;
        const driftX = p * 2.2 + Math.sin(p * TAU) * 0.35;
        const fade = Math.sin(p * Math.PI);
        const sc = 0.7 + p * 1.9;
        sp.sprite.position.set(sp.x + driftX, sp.y + rise, sp.z - p * 0.7);
        sp.sprite.scale.set(sc, sc, 1);
        sp.sprite.material.opacity = fade * 0.32;
      }
    },
  };
}
