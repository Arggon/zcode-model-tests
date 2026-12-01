/* ============================================================
   04-city: Trazado de calles/avenidas, diagonal de Broadway,
   zonificación (Lower Manhattan, transición baja, Midtown,
   Upper East/West, DUMBO), edificios con ventanas iluminadas,
   tanques de agua, escaleras de incendio y ventilaciones HVAC.
   ============================================================ */

const CITY_META = {
  steamVents: [],     // { x, y, z, phase }
  avenuesX: [-12, -4, 4, 12],
  crossZ: [24, 15, 6, -3, -12, -21, -30, -39, -48, -57, -66, -75, -84],
  trafficLights: [],  // { x, y, z, axis }
  dumboCobbleZ: 21,
};

/* Parcelas reservadas para landmarks y parques */
function isReservedLandmark(x, z) {
  // Battery Park (punta sur de Manhattan)
  if (z >= 25 && z <= 33) return 'battery';
  // One World Trade Center + plaza despejada alrededor
  if (x >= -12 && x <= -1 && z >= 11 && z <= 22) return 'owtc';
  // Acceso Manhattan del Puente de Brooklyn (z ∈ [12, 18], x >= 11)
  if (x >= 11 && z >= 12 && z <= 18) return 'bridge_m';
  // Empire State Building (x=-5, z=-34) + holgura alrededor
  if (x >= -11 && x <= 1 && z >= -40 && z <= -28) return 'esb';
  // Chrysler Building (x=+14, z=-37) + holgura alrededor
  if (x >= 9 && x <= 19 && z >= -43 && z <= -32) return 'chrysler';
  // Times Square & diagonal de Broadway (plaza + escaleras TKTS + vallas)
  if (x >= -17 && x <= -6 && z >= -51 && z <= -40) return 'times_sq';
  // Central Park (alargado norte-sur)
  if (x >= -11 && x <= 9 && z >= -90 && z <= -56) return 'central_park';
  return null;
}

/* Diagonal de Broadway: cruza desde (x=-15, z=-52) hasta (x=-2, z=-18) */
function isBroadwayDiagonal(x, z) {
  if (z < -53 || z > -18) return false;
  const cx = lerp(-14.5, -2.5, (z + 53) / 35);
  return Math.abs(x - cx) <= 1.25;
}

function isStreetCell(x, z) {
  if (!isManhattan(x, z)) return false;
  const res = isReservedLandmark(x, z);
  if (res === 'central_park' || res === 'battery') return false;
  // Avenidas (2 vóxeles de ancho)
  for (const ax of CITY_META.avenuesX) {
    if (x === ax || x === ax + 1) {
      // No cruzar por dentro del ESB, One WTC o Chrysler
      if (res === 'esb' || res === 'owtc' || res === 'chrysler') return false;
      return true;
    }
  }
  // Calles transversales (2 vóxeles de ancho)
  for (const cz of CITY_META.crossZ) {
    if (z === cz || z === cz + 1) {
      if (res === 'esb' || res === 'owtc' || res === 'chrysler') return false;
      return true;
    }
  }
  if (isBroadwayDiagonal(x, z) && res !== 'esb') return true;
  return false;
}

function buildCity(world) {
  const rng = mulberry32(42197);

  // 1. Pintar calles, pasos de peatones y aceras de Manhattan
  for (let z = -93; z <= 33; z++) {
    const bx = manhattanBoundsX(z);
    if (!bx) continue;
    for (let x = bx[0]; x <= bx[1]; x++) {
      const res = isReservedLandmark(x, z);
      if (res === 'central_park') {
        world.set(x, 2, z, M.GRASS_PARK);
        continue;
      }
      if (res === 'battery') {
        // Parque arbolado y paseo marítimo en la punta sur
        const distTip = Math.hypot(x, z - 31);
        world.set(x, 2, z, (x === bx[0] || x === bx[1] || z >= 31 || distTip > 7.5) ? M.PLAZA_TILE : M.GRASS_PARK);
        continue;
      }
      if (isStreetCell(x, z)) {
        // Detectar cruces para líneas y pasos de cebra
        let onAv = false, onCr = false;
        for (const ax of CITY_META.avenuesX) if (x === ax || x === ax + 1) onAv = true;
        for (const cz of CITY_META.crossZ) if (z === cz || z === cz + 1) onCr = true;
        let mat = M.ASPHALT;
        if (!onAv && onCr && ((x % 4 === 0) && z % 2 === 0)) mat = M.ASPHALT_LINE;
        else if (onAv && !onCr && ((z % 4 === 0) && x % 2 === 0)) mat = M.ASPHALT_LINE;
        world.set(x, 2, z, mat);
      } else {
        world.set(x, 2, z, M.SIDEWALK);
      }
    }
  }

  // Semáforos y farolas en intersecciones clave de Manhattan
  for (const ax of CITY_META.avenuesX) {
    for (const cz of CITY_META.crossZ) {
      if (cz < -52 || cz > 25) continue;
      if (!isManhattan(ax - 1, cz - 1)) continue;
      const res = isReservedLandmark(ax - 1, cz - 1);
      if (res && res !== 'times_sq') continue;
      // Poste de farola / semáforo en esquina
      const sx = ax - 1, sz = cz - 1;
      world.set(sx, 3, sz, M.IRON_DARK);
      world.set(sx, 4, sz, M.IRON_DARK);
      world.set(sx, 5, sz, M.STREET_LAMP);
      CITY_META.trafficLights.push({ x: sx, y: 4.5, z: sz });
    }
  }

  // Arbolitos en Battery Park (punta sur)
  const batteryTrees = [[-4, 27], [3, 27], [-1, 29], [5, 25], [-6, 25]];
  for (const [tx, tz] of batteryTrees) {
    if (!isManhattan(tx, tz)) continue;
    world.set(tx, 3, tz, M.TREE_TRUNK);
    const fol = rng() < 0.4 ? M.FOL_GOLD : M.FOL_OLIVE;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        if (Math.abs(dx) + Math.abs(dz) <= 1) world.set(tx + dx, 4, tz + dz, fol);
    world.set(tx, 5, tz, fol);
  }

  // 2. Generador de edificios modulares con detalle arquitectónico
  const wallStyles = [
    { wall: M.BRICK_RED,   trim: M.LIMESTONE_DK, roof: M.ROOF_TAR,    kind: 'brick' },
    { wall: M.BRICK_BROWN, trim: M.BRICK_TAN,    roof: M.ROOF_TAR,    kind: 'brick' },
    { wall: M.BRICK_TAN,   trim: M.LIMESTONE,    roof: M.ROOF_GRAVEL, kind: 'brick' },
    { wall: M.LIMESTONE,   trim: M.LIMESTONE_LT, roof: M.ROOF_GRAVEL, kind: 'stone' },
    { wall: M.GRANITE,     trim: M.LIMESTONE,    roof: M.ROOF_TAR,    kind: 'stone' },
    { wall: M.CONCRETE_MD, trim: M.CONCRETE_DK,  roof: M.ROOF_GRAVEL, kind: 'mod' },
    { wall: M.GLASS_BLUE,  trim: M.CONCRETE_DK,  roof: M.ROOF_TAR,    kind: 'glass' },
    { wall: M.GLASS_DARK,  trim: M.STEEL_SILVER, roof: M.ROOF_TAR,    kind: 'glass' },
    { wall: M.GLASS_TEAL,  trim: M.CONCRETE_DK,  roof: M.ROOF_TAR,    kind: 'glass' },
  ];

  // Mapa de ocupación para no solapar edificios
  const occupied = new Set();
  const key2 = (x, z) => x + ',' + z;

  const canPlaceBox = (x0, z0, x1, z1, landFn, skipStreet = true) => {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        if (!landFn(x, z)) return false;
        if (occupied.has(key2(x, z))) return false;
        if (skipStreet && isStreetCell(x, z)) return false;
        if (landFn === isManhattan) {
          if (isReservedLandmark(x, z) !== null) return false;
          // No pegar justo en el acantilado exterior (dejar 1 vóxel de paseo marítimo)
          const b = manhattanBoundsX(z);
          if (!b || x <= b[0] || x >= b[1]) return false;
        }
      }
    }
    return true;
  };

  const placeBuilding = (x0, z0, x1, z1, h, style, opts = {}) => {
    const yBase = 3;
    const yTop = yBase + h - 1;
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++)
        occupied.add(key2(x, z));

    // Retranqueo superior en torres altas (setback estilo Art Déco / NYC)
    const hasSetback = h >= 15 && (x1 - x0 >= 3) && (z1 - z0 >= 3);
    const sbY = hasSetback ? yBase + Math.floor(h * 0.68) : yTop + 10;

    for (let y = yBase; y <= yTop; y++) {
      const shrink = y >= sbY ? 1 : 0;
      const ax = x0 + shrink, bx = x1 - shrink;
      const az = z0 + shrink, bz = z1 - shrink;
      const isCornerH = (y === yBase || y === yTop || y === sbY - 1);

      for (let z = az; z <= bz; z++) {
        for (let x = ax; x <= bx; x++) {
          const onEdgeX = (x === ax || x === bx);
          const onEdgeZ = (z === az || z === bz);
          const isPerim = onEdgeX || onEdgeZ;
          if (!isPerim && y < yTop) continue; // interior hueco (ahorra vóxeles y tiempo)

          if (y === yTop) {
            // Borde parapeto + techo
            world.set(x, y, z, isPerim ? style.trim : style.roof);
            continue;
          }
          if (onEdgeX && onEdgeZ) {
            // Pilastras de esquina
            world.set(x, y, z, style.kind === 'glass' ? style.trim : style.wall);
            continue;
          }
          if (y === yBase) {
            // Planta baja: escaparates cálidos ocasionales
            const litShop = rng() < 0.34;
            world.set(x, y, z, litShop ? M.WIN_WARM : style.trim);
            continue;
          }
          if (isCornerH) {
            world.set(x, y, z, style.trim);
            continue;
          }

          // Patrón de ventanas en fachadas
          const winRow = (y - yBase) % 2 === 1;
          const winCol = style.kind === 'glass' ? true : (((x + z) % 2) === 0);
          if (winRow && winCol) {
            const pLit = style.kind === 'glass' ? 0.36 : 0.30;
            const r = rng();
            if (r < pLit * 0.55) world.set(x, y, z, M.WIN_WARM);
            else if (r < pLit * 0.80) world.set(x, y, z, M.WIN_GOLD);
            else if (r < pLit * 0.92) world.set(x, y, z, M.WIN_SOFT);
            else if (r < pLit) world.set(x, y, z, M.WIN_COOL);
            else world.set(x, y, z, style.kind === 'glass' ? style.wall : M.GLASS_DARK);
          } else {
            world.set(x, y, z, style.wall);
          }
        }
      }
    }

    // Escaleras de incendio metálicas en bloques medios de ladrillo
    if (style.kind === 'brick' && h >= 6 && h <= 14 && rng() < 0.45) {
      const sideX = rng() < 0.5 ? x0 - 1 : x1 + 1;
      const midZ = Math.round((z0 + z1) * 0.5);
      if (isManhattan(sideX, midZ) && !isStreetCell(sideX, midZ)) {
        for (let y = yBase + 1; y < yTop; y += 2) {
          world.set(sideX, y, midZ, M.IRON_DARK);
          if (midZ + 1 <= z1) world.set(sideX, y, midZ + 1, M.IRON_DARK);
        }
      }
    }

    // Props de tejado: tanque de agua de madera, caseta de ascensor, HVAC, vapor
    const shrinkTop = hasSetback ? 1 : 0;
    const rx0 = x0 + shrinkTop + 1, rx1 = x1 - shrinkTop - 1;
    const rz0 = z0 + shrinkTop + 1, rz1 = z1 - shrinkTop - 1;
    const cx = Math.round((x0 + x1) * 0.5);
    const cz = Math.round((z0 + z1) * 0.5);

    if (rx1 >= rx0 && rz1 >= rz0) {
      const propR = rng();
      if (style.kind !== 'glass' && propR < 0.42) {
        // Tanque de agua clásico de Nueva York (patas + barril madera + gorro)
        const wx = rx0, wz = rz0;
        world.set(wx, yTop + 1, wz, M.IRON_DARK);
        world.set(wx, yTop + 2, wz, M.WATER_TOWER);
        world.set(wx, yTop + 3, wz, M.WATER_TOWER);
        world.set(wx, yTop + 4, wz, M.CONCRETE_DK);
      }
      // Unidad de ventilación / HVAC
      if (rng() < 0.65) {
        world.set(rx1, yTop + 1, rz1, M.VENT_METAL);
        if (rng() < 0.35 && CITY_META.steamVents.length < 36) {
          CITY_META.steamVents.push({ x: rx1, y: yTop + 1.8, z: rz1, phase: rng() });
        }
      }
      // Antena / baliza roja en torres altas
      if (h >= 19 && rng() < 0.5) {
        for (let k = 1; k <= 3; k++) world.set(cx, yTop + k, cz, M.STEEL_SILVER);
        world.set(cx, yTop + 4, cz, M.BEACON_RED);
      }
    } else if (rng() < 0.32 && style.kind === 'brick') {
      // Tejado pequeño con ventilación
      world.set(cx, yTop + 1, cz, M.VENT_METAL);
    }
  };

  // 3. Poblar bloques de Manhattan por zona con alturas cuidadosamente escalonadas
  // Dividir entre calles/avenidas
  const xBands = [[-21, -13], [-10, -5], [-2, 3], [6, 11], [14, 20]];
  const zBands = [];
  const zEdges = [30, 26, 23, 17, 14, 8, 5, -1, -4, -10, -13, -19, -22, -28, -31, -37, -40, -46, -49, -55, -58, -64, -67, -73, -76, -82, -85, -91];
  for (let i = 0; i < zEdges.length; i += 2) {
    zBands.push([zEdges[i + 1], zEdges[i]]);
  }

  for (const [zb0, zb1] of zBands) {
    for (const [xb0, xb1] of xBands) {
      // Subdividir cada manzana en 1 o 2 parcelas
      const subs = [];
      const w = xb1 - xb0 + 1, d = zb1 - zb0 + 1;
      if (w >= 6 && rng() < 0.65) {
        const mid = xb0 + Math.floor(w / 2);
        subs.push([xb0, zb0, mid - 1, zb1], [mid, zb0, xb1, zb1]);
      } else if (d >= 6 && rng() < 0.55) {
        const mid = zb0 + Math.floor(d / 2);
        subs.push([xb0, zb0, xb1, mid - 1], [xb0, mid, xb1, zb1]);
      } else {
        subs.push([xb0, zb0, xb1, zb1]);
      }

      for (const [sx0, sz0, sx1, sz1] of subs) {
        // Recortar parcela para que quepa en Manhattan y fuera de calles/landmarks
        let ax = sx0, bx = sx1, az = sz0, bz = sz1;
        while (ax <= bx && !canPlaceBox(ax, az, bx, bz, isManhattan)) {
          if (bx - ax >= bz - az) { if (rng() < 0.5) ax++; else bx--; }
          else { if (rng() < 0.5) az++; else bz--; }
        }
        if (bx - ax < 1 || bz - az < 1) continue;

        const cz = (az + bz) * 0.5;
        const cx = (ax + bx) * 0.5;

        // Altura según distrito (dejando claros bajos alrededor de siluetas icónicas)
        let hMin, hMax, stylePool;
        if (cz >= 4) {
          // Lower Manhattan / Financial District: agrupado pero dejando a One WTC dominar claramente
          const distWTC = Math.hypot(cx + 7, cz - 16);
          if (distWTC < 11) { hMin = 7; hMax = 15; }
          else { hMin = 10; hMax = 24; }
          stylePool = [3, 4, 5, 6, 7, 8, 1];
        } else if (cz >= -16) {
          // SoHo / Tribeca / Midtown South: valle urbano de bloques medios de ladrillo/piedra
          // ¡Crucial para que Lower Manhattan y Midtown tengan gran separación de profundidad!
          hMin = 5; hMax = 11;
          stylePool = [0, 1, 2, 3, 4];
        } else if (cz >= -53) {
          // Midtown: grilla más alta con claros alrededor del Empire State (-5,-34), Chrysler (+14,-37) y Times Square (-11,-44)
          const dESB = Math.hypot(cx + 5, cz + 34);
          const dChr = Math.hypot(cx - 14, cz + 37);
          const nearTS = (cx <= -6 && cz >= -41 && cz <= -30);
          if (nearTS) { hMin = 6; hMax = 10; } // despejar la entrada sur a Times Square / escaleras TKTS
          else if (dESB < 11 || dChr < 10) { hMin = 8; hMax = 16; }
          else if (cx < -10 && cz < -38 && cz > -51) { hMin = 12; hMax = 18; }
          else { hMin = 11; hMax = 25; }
          stylePool = [3, 4, 5, 6, 7, 8, 2];
        } else {
          // Upper West Side & Upper East Side bordeando Central Park
          hMin = 7; hMax = 15;
          stylePool = [0, 1, 2, 3, 4];
        }

        const h = hMin + Math.floor(rng() * (hMax - hMin + 1));
        const style = wallStyles[stylePool[Math.floor(rng() * stylePool.length)]];
        placeBuilding(ax, az, bx, bz, h, style);
      }
    }
  }

  // 4. Frente costero de Brooklyn / DUMBO (almacenes de ladrillo, calle adoquinada y parque)
  for (let z = -26; z <= 42; z++) {
    const bx = brooklynBoundsX(z);
    if (!bx) continue;
    for (let x = bx[0]; x <= bx[1]; x++) {
      // Parque costero junto al estribo del Puente de Brooklyn (x ∈ [38..44], z ∈ [7..20])
      if (x <= 44 && z >= 6 && z <= 19) {
        const isPath = (x === 39 || z === 15);
        world.set(x, 2, z, isPath ? M.PLAZA_TILE : M.GRASS_PARK);
      } else if (z >= 20 && z <= 23) {
        // Calle adoquinada de DUMBO (vista icónica hacia el puente)
        world.set(x, 2, z, M.COBBLE);
      } else if (x === 46 || x === 47) {
        // Avenida costera de Brooklyn
        world.set(x, 2, z, M.ASPHALT);
      } else if (z === -4 || z === -5) {
        world.set(x, 2, z, M.ASPHALT);
      } else {
        world.set(x, 2, z, M.SIDEWALK);
      }
    }
  }

  // Árboles en el parque costero de Brooklyn junto al puente
  const bkTrees = [[40, 8], [42, 10], [41, 18], [43, 17], [39, 12], [41, 7]];
  for (const [tx, tz] of bkTrees) {
    world.set(tx, 3, tz, M.TREE_TRUNK);
    const fol = rng() < 0.5 ? M.FOL_GOLD : (rng() < 0.5 ? M.FOL_AMBER : M.FOL_OLIVE);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        if (Math.abs(dx) + Math.abs(dz) <= 1) world.set(tx + dx, 4, tz + dz, fol);
    world.set(tx, 5, tz, fol);
  }

  // Farolas en la calle adoquinada de DUMBO y paseo costero
  for (const [lx, lz] of [[40, 20], [45, 20], [50, 20], [39, 10], [39, 25]]) {
    if (isBrooklyn(lx, lz)) {
      world.set(lx, 3, lz, M.IRON_DARK);
      world.set(lx, 4, lz, M.STREET_LAMP);
    }
  }

  // Almacenes clásicos de ladrillo en DUMBO (bajos y cálidos, 5–10 vóxeles)
  const dumboLots = [
    [40, 24, 44, 30, 7, 0],
    [48, 24, 53, 30, 9, 1],
    [41, 32, 46, 36, 6, 0],
    [48, 32, 52, 36, 7, 2],
    [48, 12, 53, 18, 10, 0],
    [48,  4, 53, 10, 8, 1],
    [40, -2, 44,  4, 7, 0],
    [48, -2, 53,  3, 8, 2],
    [41, -13, 45, -7, 8, 1],
    [48, -13, 52, -7, 9, 0],
    [43, -20, 48, -15, 7, 2],
  ];
  for (const [x0, z0, x1, z1, h, stIdx] of dumboLots) {
    let ok = true;
    for (let z = z0; z <= z1 && ok; z++)
      for (let x = x0; x <= x1 && ok; x++)
        if (!isBrooklyn(x, z)) ok = false;
    if (ok) placeBuilding(x0, z0, x1, z1, h, wallStyles[stIdx]);
  }
}
