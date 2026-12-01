/* ============================================================
   03-island: Geometría de la isla flotante de Nueva York:
   - Forma de cuña de puerto + península afilada de Manhattan
   - Hudson (Oeste), East River (Este), Brooklyn waterfront, Liberty Island
   - Estratos geológicos (esquisto gris, tierra marrón, piedra pálida fracturada)
   - Cornisas escalonadas, raíces bajo Central Park, pilotes oscuros y base dentada
   ============================================================ */

/* Consultas geográficas reutilizadas por ciudad, tráfico y agua */
function manhattanBoundsX(z) {
  if (z < -93 || z > 33) return null;
  // Punta sur reconocible (Battery Park) entre z = 14 y z = 33
  if (z > 14) {
    const t = (z - 14) / 19; // 0 en z=14 → 1 en z=33
    const half = lerp(16.5, 1.2, Math.pow(t, 1.35));
    const cx = lerp(0.5, -0.5, t);
    return [Math.round(cx - half), Math.round(cx + half)];
  }
  // Ensanchamiento suave desde Lower Manhattan hacia Midtown y Upper Manhattan
  if (z >= -45) {
    const t = (14 - z) / 59; // 0 en z=14 → 1 en z=-45
    const xMin = lerp(-16, -22, smooth01(t));
    const xMax = lerp(17, 21, smooth01(t));
    return [Math.round(xMin), Math.round(xMax)];
  }
  // Upper Manhattan / Central Park
  const t = (-45 - z) / 48; // 0 en z=-45 → 1 en z=-93
  const xMin = lerp(-22, -19, t);
  const xMax = lerp(21, 18, t);
  return [Math.round(xMin), Math.round(xMax)];
}

function isManhattan(x, z) {
  const b = manhattanBoundsX(z);
  if (!b) return false;
  return x >= b[0] && x <= b[1];
}

function brooklynBoundsX(z) {
  if (z < -26 || z > 42) return null;
  // Frente costero compacto en el lado este del East River
  // Orilla oeste de Brooklyn frente al East River: deja ~18–20 vóxeles de canal abierto
  let xMin = 38;
  if (z > 24) xMin = 38 + Math.round((z - 24) * 0.45);
  else if (z < -8) xMin = 38 + Math.round((-8 - z) * 0.35);
  let xMax = 55;
  if (z > 26) xMax = 55 - Math.round((z - 26) * 0.35);
  if (z < -10) xMax = 55 - Math.round((-10 - z) * 0.45);
  if (xMin >= xMax) return null;
  return [xMin, xMax];
}

function isBrooklyn(x, z) {
  const b = brooklynBoundsX(z);
  if (!b) return false;
  return x >= b[0] && x <= b[1];
}

/* Liberty Island en el puerto delantero-izquierdo */
const LIBERTY_CX = -31, LIBERTY_CZ = 55;
function isLibertyIsland(x, z) {
  const dx = (x - LIBERTY_CX) / 9.2;
  const dz = (z - LIBERTY_CZ) / 8.2;
  const ang = Math.atan2(dz, dx);
  const wob = 1 + 0.08 * Math.sin(ang * 3 + 0.6);
  return (dx * dx + dz * dz) <= wob * wob;
}

/* Envolvente exterior de toda la isla flotante (agua + tierra)
   Devuelve un valor <= 1.0 dentro de la isla; > 1.0 fuera (aire). */
function islandEnvelope(x, z) {
  // Forma orgánica de escudo/gota: ancha en el puerto frontal (z = +50..+78) y estilizada al norte (z = -96)
  // Ancho en X depende de Z
  let halfX;
  if (z > 40) {
    const t = clamp((z - 40) / 40, 0, 1);
    halfX = lerp(58, 36, Math.pow(t, 1.55));
  } else if (z >= -50) {
    halfX = lerp(58, 52, (40 - z) / 90);
  } else {
    const t = clamp((-50 - z) / 48, 0, 1);
    halfX = lerp(52, 26, Math.pow(t, 1.45));
  }
  // Ligeramente asimétrica hacia +X en Brooklyn y -X en Liberty Island
  const cx = z > 30 ? -3 : (z > -20 ? 3 : -1);
  const nx = (x - cx) / halfX;
  const nz = (z + 8) / 88; // cubre aprox z ∈ [-96, +80]
  // Borde suavemente ondulado para aspecto natural de acantilado
  const n = (fbm2(x * 0.06, z * 0.06, 71, 3) - 0.5) * 0.14;
  // Combinación superelíptica para frente ancho y flancos firmes
  const d = Math.pow(Math.abs(nx), 2.4) + Math.pow(Math.abs(nz), 2.6);
  return d + n;
}

function insideIsland(x, z) {
  return islandEnvelope(x, z) <= 1.0;
}

/* Datos exportados para cascadas y niebla */
const ISLAND_META = {
  frontSpills: [],   // { x, z, width, drop }
  sideSpills: [],    // { x, z, side, drop }
  waterCells: [],    // bordes del agua para construir malla precisa de la superficie
};

function buildIsland(world) {
  const rng = mulberry32(104729);

  // 1. Subsuelo estratificado + superficie base de tierra/lecho marino
  for (let z = -98; z <= 84; z++) {
    for (let x = -64; x <= 64; x++) {
      const env = islandEnvelope(x, z);
      if (env > 1.0) continue;

      const onManh = isManhattan(x, z);
      const onBkln = isBrooklyn(x, z);
      const onLib  = isLibertyIsland(x, z);
      const isLand = onManh || onBkln || onLib;

      // Profundidad del acantilado: más hondo en el centro de Manhattan, estrechándose hacia el labio
      const edgeDist = clamp(1.0 - env, 0, 1); // 0 en borde exterior, ~1 en centro
      const crag = fbm2(x * 0.11, z * 0.11, 211, 3);
      const spire = Math.pow(fbm2(x * 0.22, z * 0.22, 353, 2), 2);
      const centerBonus = onManh ? 10 : (onBkln ? 5 : (onLib ? 4 : 0));

      // Cornisas escalonadas cerca del borde (stepped ledges)
      const rawDepth = 5 + Math.pow(edgeDist, 0.72) * (27 + centerBonus) + crag * 9 + spire * 7;
      const stepped = Math.floor(rawDepth / 3) * 3 + Math.round((rawDepth % 3) * 0.6);
      const minY = -clamp(Math.round(stepped), 4, 43);

      // Tope de roca: tierra firme llega hasta y = 2 (calles/suelo); bajo el agua queda lecho marino en y = -2
      const topY = isLand ? 2 : -2;

      // Estrato pálido fracturado con ondulación natural (bien legible en el acantilado)
      const paleCenter = -12 + Math.round((fbm2(x * 0.08, z * 0.08, 509, 2) - 0.5) * 4);

      // ¿Es borde de costa de tierra firme?
      const isShore = isLand && (!isManhattan(x + 1, z) && !isBrooklyn(x + 1, z) && !isLibertyIsland(x + 1, z) ||
                                 !isManhattan(x - 1, z) && !isBrooklyn(x - 1, z) && !isLibertyIsland(x - 1, z) ||
                                 !isManhattan(x, z + 1) && !isBrooklyn(x, z + 1) && !isLibertyIsland(x, z + 1) ||
                                 !isManhattan(x, z - 1) && !isBrooklyn(x, z - 1) && !isLibertyIsland(x, z - 1));

      for (let y = minY; y <= topY; y++) {
        // Cornisas escalonadas más marcadas en los estratos del acantilado exterior
        if (edgeDist < 0.22 && y < -3) {
          const ledge = (y % 6 === 0 || y % 6 === -1) ? 0.045 : 0;
          if (edgeDist + ledge < Math.abs(y) * 0.0055) continue;
        }
        let mat;
        if (y >= 1 && isLand) {
          mat = isShore ? M.SEA_WALL : M.SIDEWALK;
        } else if (y === 0 && isLand) {
          mat = isShore ? M.SEA_WALL : M.SOIL_MID;
        } else if (y >= -5) {
          mat = (hash3(x, y, z) < 0.5) ? M.SOIL_DARK : M.SOIL_MID;
        } else if (Math.abs(y - paleCenter) <= 2) {
          // Estrato de piedra pálida fracturada
          mat = (hash3(x, y, z) < 0.78) ? M.STONE_PALE : M.SCHIST_LIGHT;
        } else if (y >= -10) {
          mat = (hash3(x, y, z) < 0.55) ? M.SCHIST_MID : M.SCHIST_LIGHT;
        } else if (y >= -22) {
          const r = hash3(x, y, z);
          mat = r < 0.45 ? M.SCHIST_DARK : (r < 0.78 ? M.SCHIST_MID : M.SOIL_MID);
        } else {
          mat = (hash3(x, y, z) < 0.65) ? M.SCHIST_DARK : M.SCHIST_MID;
        }
        world.set(x, y, z, mat);
      }

      // Labio rocoso perimetral bajo el agua para contener el puerto, excepto en las aberturas de las cascadas
      if (!isLand && edgeDist < 0.065) {
        // Aberturas frontales amplias para las cintas de cascada del puerto (+Z)
        const isFrontSpill = z > 66 && (
          (x >= -24 && x <= -6) ||
          (x >= 2 && x <= 22) ||
          (x >= -38 && x <= -30)
        );
        // Aberturas laterales delgadas en el oeste (Hudson) y este (East River / Brooklyn)
        const isWestSpill = x < -44 && ((z >= 10 && z <= 18) || (z >= -24 && z <= -18) || (z >= 40 && z <= 46));
        const isEastSpill = x > 44 && ((z >= 42 && z <= 48) || (z >= -32 && z <= -25));
        if (!isFrontSpill && !isWestSpill && !isEastSpill) {
          world.set(x, -1, z, M.SCHIST_MID);
          if (edgeDist < 0.03) world.set(x, 0, z, M.SCHIST_DARK);
        } else {
          // Piedra pulida del labio de la cascada justo bajo el agua
          world.set(x, -2, z, M.SCHIST_LIGHT);
        }
      }
    }
  }

  // 2. Pilotes oscuros bajo los muelles y bordes de calles de Lower Manhattan & Hudson
  const addPier = (xStart, zCenter, lenX, widthZ, dirX) => {
    const z0 = zCenter - Math.floor(widthZ / 2);
    const z1 = z0 + widthZ - 1;
    for (let i = 0; i < lenX; i++) {
      const x = xStart + i * dirX;
      for (let z = z0; z <= z1; z++) {
        world.set(x, 1, z, M.PIER_DECK);
        // Pilotes oscuros cada 2 vóxeles descendiendo hasta el lecho rocoso
        if (i % 2 === 1 && (z === z0 || z === z1)) {
          for (let y = 0; y >= -5; y--) world.set(x, y, z, M.PILING);
        }
      }
    }
    // Farola cálida en la punta del muelle
    const tipX = xStart + (lenX - 1) * dirX;
    world.set(tipX, 2, zCenter, M.IRON_DARK);
    world.set(tipX, 3, zCenter, M.STREET_LAMP);
  };

  // Muelles del río Hudson (lado oeste de Manhattan)
  addPier(-15,  19, 6, 3, -1);
  addPier(-17,   8, 8, 3, -1);
  addPier(-19,  -5, 9, 4, -1);
  addPier(-20, -19, 8, 3, -1);
  addPier(-22, -35, 8, 4, -1);
  addPier(-21, -55, 7, 3, -1);

  // Muelles pequeños en la costa sur del East River (Manhattan) y Brooklyn
  addPier(15, 22, 4, 3, 1);
  addPier(17,  4, 4, 3, 1);
  addPier(37, 29, 4, 3, -1);
  addPier(37,  2, 4, 3, -1);

  // Pilotes oscuros bajo la cornisa costera de Lower Manhattan y Battery Park
  for (let z = 6; z <= 32; z += 3) {
    const b = manhattanBoundsX(z);
    if (!b) continue;
    for (const sx of [b[0], b[1]]) {
      for (let y = 0; y >= -5; y--) {
        if (world.get(sx, y, z) === 0 || y === 0) world.set(sx, y, z, M.PILING);
      }
    }
  }

  // 3. Raíces delgadas sobresaliendo por debajo de Central Park (y acantilado norte)
  for (let i = 0; i < 34; i++) {
    const rx = Math.round(lerp(-14, 12, rng()));
    const rz = Math.round(lerp(-92, -58, rng()));
    // Buscar la cara inferior rocosa en (rx, rz)
    let botY = 0;
    for (let y = -4; y >= -44; y--) {
      if (world.get(rx, y, rz) !== 0) botY = y;
    }
    if (botY < -8) {
      const len = 3 + Math.floor(rng() * 7);
      let cx = rx, cz = rz;
      for (let k = 1; k <= len; k++) {
        if (k % 3 === 0) cx += rng() < 0.5 ? -1 : 1;
        if (k % 4 === 0) cz += rng() < 0.5 ? -1 : 1;
        world.set(cx, botY - k, cz, M.ROOT_WOOD);
      }
    }
  }
  // Algunas raíces visibles en los estratos del acantilado norte
  for (let z = -94; z <= -70; z += 4) {
    for (const side of [-1, 1]) {
      let edgeX = 0;
      for (let x = side * 4; Math.abs(x) < 50; x += side) {
        if (insideIsland(x, z)) edgeX = x;
      }
      if (Math.abs(edgeX) > 10) {
        const len = 4 + Math.floor(rng() * 6);
        for (let y = -2; y >= -2 - len; y--) {
          world.set(edgeX + side, y, z, M.ROOT_WOOD);
        }
      }
    }
  }

  // 4. Registrar puntos exactos de caída de las cascadas (siguiendo el contorno real de la isla)
  const frontBands = [
    { x0: -22, x1: -8 },
    { x0:   4, x1: 20 },
    { x0: -36, x1: -31 },
  ];
  for (const band of frontBands) {
    const profileZ = [];
    for (let x = band.x0; x <= band.x1; x++) {
      let ez = 55;
      for (let z = 55; z <= 84; z++) if (insideIsland(x, z)) ez = z;
      profileZ.push(ez + 0.65);
    }
    const avgZ = profileZ.reduce((a, b) => a + b, 0) / profileZ.length;
    ISLAND_META.frontSpills.push({
      x0: band.x0, x1: band.x1, z: avgZ,
      profileZ,
      width: band.x1 - band.x0 + 1,
      drop: 23 + (band.x1 - band.x0) * 0.25,
    });
  }

  // Laterales (-X oeste y +X este)
  const westBands = [
    { z0: 40, z1: 46 },
    { z0: 10, z1: 18 },
    { z0: -24, z1: -18 },
  ];
  for (const b of westBands) {
    const midZ = Math.round((b.z0 + b.z1) * 0.5);
    let edgeX = -30;
    for (let x = -30; x >= -62; x--) {
      if (insideIsland(x, midZ)) edgeX = x;
    }
    ISLAND_META.sideSpills.push({
      x: edgeX - 0.65, z0: b.z0, z1: b.z1, side: -1,
      width: b.z1 - b.z0 + 1, drop: 22,
    });
  }
  const eastBands = [
    { z0: 42, z1: 48 },
    { z0: -32, z1: -25 },
  ];
  for (const b of eastBands) {
    const midZ = Math.round((b.z0 + b.z1) * 0.5);
    let edgeX = 30;
    for (let x = 30; x <= 62; x++) {
      if (insideIsland(x, midZ)) edgeX = x;
    }
    ISLAND_META.sideSpills.push({
      x: edgeX + 0.65, z0: b.z0, z1: b.z1, side: 1,
      width: b.z1 - b.z0 + 1, drop: 22,
    });
  }
}
