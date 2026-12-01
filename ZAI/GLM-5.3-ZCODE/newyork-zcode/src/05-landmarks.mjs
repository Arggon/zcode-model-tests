/* ============================================================
   05-landmarks: Construcción detallada de todos los hitos:
   - Empire State Building
   - Chrysler Building
   - One World Trade Center
   - Puente de Brooklyn (torres góticas + paseo + cables/tirantes)
   - Estatua de la Libertad (micro-vóxeles) + Pedestal + Fuerte Wood
   - Times Square (escaleras rojas TKTS + plaza + pantallas)
   - Central Park (follaje otoñal, senderos, lago y Bow Bridge)
   ============================================================ */

const LANDMARK_META = {
  torchPos: { x: LIBERTY_CX, y: 31, z: LIBERTY_CZ },
  bridgeTowersX: [22, 34],
  bridgeZ: 15,
  bridgeDeckY: 9,
  bridgePromY: 11,
  parkLakeCells: [],
  parkPaths: [],
  billboards: [], // { pos, size, rotY, seed, palette }
};

function buildLandmarks(world) {
  const rng = mulberry32(99371);

  /* ----------------------------------------------------------
     1. EMPIRE STATE BUILDING (cx = -5, cz = -34)
     Fuste calizo, bandas verticales de ventanas, hombros Art Déco,
     corona iluminada y mástil esbelto.
     ---------------------------------------------------------- */
  {
    const cx = -5, cz = -34;
    // Plaza de acceso
    world.fillBox(cx - 5, 2, cz - 5, cx + 5, 2, cz + 5, M.PLAZA_TILE);

    const buildTier = (rx, rz, y0, y1, hasWings = false) => {
      for (let y = y0; y <= y1; y++) {
        for (let dx = -rx; dx <= rx; dx++) {
          for (let dz = -rz; dz <= rz; dz++) {
            const ax = Math.abs(dx), az = Math.abs(dz);
            // Recortar esquinas ligeramente en el fuste principal para silueta escalonada Art Déco
            if (hasWings && ax === rx && az === rz) continue;
            const onPerim = (ax === rx || az === rz || (hasWings && ax === rx - 1 && az === rz - 1));
            if (!onPerim && y < y1) continue;
            if (y === y1) {
              world.set(cx + dx, y, cz + dz, onPerim ? M.LIMESTONE_LT : M.ROOF_GRAVEL);
              continue;
            }
            // Bandas verticales de ventanas entre pilastras calizas
            const isRib = (ax === rx && az === rz) || (ax === rx && dz % 2 === 0) || (az === rz && dx % 2 === 0);
            if (isRib || y === y0) {
              world.set(cx + dx, y, cz + dz, (ax === rx && az === rz) ? M.LIMESTONE_LT : M.LIMESTONE);
            } else {
              const r = hash3(cx + dx, y, cz + dz);
              if (r < 0.36) world.set(cx + dx, y, cz + dz, r < 0.22 ? M.WIN_WARM : M.WIN_SOFT);
              else world.set(cx + dx, y, cz + dz, M.GLASS_DARK);
            }
          }
        }
      }
    };

    buildTier(5, 5, 3, 10, false);   // Podio
    buildTier(4, 4, 11, 20, true);   // Primer cuerpo con alas
    buildTier(3, 3, 21, 46, false);  // Fuste principal icónico
    buildTier(2, 2, 47, 55, false);  // Hombros Art Déco superiores

    // Corona iluminada (observatorio + torreón cálido)
    for (let y = 56; y <= 62; y++) {
      const r = y <= 59 ? 2 : 1;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && r === 2) continue;
          const isLit = (y === 57 || y === 58 || y === 60 || y === 61);
          world.set(cx + dx, y, cz + dz, isLit ? (y >= 60 ? M.CROWN_ESB_HI : M.CROWN_ESB) : M.LIMESTONE_LT);
        }
      }
    }
    // Mástil de amarre y antena
    world.fillBox(cx, 63, cz, cx, 66, cz, M.CROWN_ESB_HI);
    for (let y = 67; y <= 78; y++) {
      world.set(cx, y, cz, y === 78 ? M.BEACON_RED : (y % 3 === 0 ? M.CROWN_ESB : M.STEEL_SILVER));
    }
  }

  /* ----------------------------------------------------------
     2. CHRYSLER BUILDING (cx = +14, cz = -37)
     Separación clara respecto al ESB, corona plateada con arcos
     escalonados, ventanas triangulares apiladas y aguja fina.
     ---------------------------------------------------------- */
  {
    const cx = 14, cz = -37;
    world.fillBox(cx - 4, 2, cz - 4, cx + 4, 2, cz + 4, M.PLAZA_TILE);

    // Base y cuerpo principal
    const chrysTier = (r, y0, y1) => {
      for (let y = y0; y <= y1; y++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const onPerim = Math.abs(dx) === r || Math.abs(dz) === r;
            if (!onPerim && y < y1) continue;
            if (y === y1) { world.set(cx + dx, y, cz + dz, M.LIMESTONE_LT); continue; }
            const corner = Math.abs(dx) === r && Math.abs(dz) === r;
            if (corner) world.set(cx + dx, y, cz + dz, M.LIMESTONE_LT);
            else if (y % 2 === 1 && (dx === 0 || dz === 0 || Math.abs(dx) === 1 || Math.abs(dz) === 1)) {
              const h = hash3(cx + dx, y, cz + dz);
              world.set(cx + dx, y, cz + dz, h < 0.34 ? M.WIN_SOFT : M.GLASS_DARK);
            } else {
              world.set(cx + dx, y, cz + dz, M.LIMESTONE);
            }
          }
        }
      }
    };
    chrysTier(4, 3, 12);
    chrysTier(3, 13, 33);
    // Gárgolas Art Déco plateadas sobresaliendo en las esquinas en y = 32
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      world.set(cx + sx * 4, 32, cz + sz * 4, M.CHROME_CROWN);
    }
    chrysTier(2, 34, 40);

    // Corona plateada en 4 arcos escalonados con ventanas triangulares luminosas
    const crownLevels = [
      { y0: 41, y1: 44, r: 3, trim: true },
      { y0: 45, y1: 48, r: 2, trim: false },
      { y0: 49, y1: 52, r: 1, trim: false },
    ];
    for (const lv of crownLevels) {
      for (let y = lv.y0; y <= lv.y1; y++) {
        for (let dx = -lv.r; dx <= lv.r; dx++) {
          for (let dz = -lv.r; dz <= lv.r; dz++) {
            const ax = Math.abs(dx), az = Math.abs(dz);
            if (lv.r >= 2 && ax === lv.r && az === lv.r) continue; // esquinas redondeadas
            const onPerim = (ax === lv.r || az === lv.r || (lv.r >= 2 && ax === lv.r - 1 && az === lv.r - 1));
            if (!onPerim && y < lv.y1) continue;
            // Ventanas triangulares apiladas: centradas en cada cara del arco
            const isWinBand = (y === lv.y0 + 1 || y === lv.y0 + 2);
            const isCenter = (ax === 0 || az === 0 || (lv.r === 3 && (ax === 1 || az === 1) && y === lv.y0 + 1));
            if (isWinBand && isCenter && !(ax === lv.r && az === lv.r)) {
              world.set(cx + dx, y, cz + dz, M.CROWN_CHRY);
            } else {
              world.set(cx + dx, y, cz + dz, M.CHROME_CROWN);
            }
          }
        }
      }
    }
    // Remate piramidal y aguja esbelta de acero inoxidable
    for (let y = 53; y <= 66; y++) {
      world.set(cx, y, cz, y <= 55 ? M.CROWN_CHRY : M.CHROME_CROWN);
    }
  }

  /* ----------------------------------------------------------
     3. ONE WORLD TRADE CENTER (cx = -7, cz = +16)
     Base cuadrada, caras triangulares biseladas de vidrio azulado
     y antena esbelta despejada sobre el Financial District.
     ---------------------------------------------------------- */
  {
    const cx = -7, cz = 16;
    world.fillBox(cx - 5, 2, cz - 5, cx + 5, 2, cz + 5, M.PLAZA_TILE);

    // Base cúbica robusta (y = 3..11, 9×9)
    for (let y = 3; y <= 11; y++) {
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const onPerim = Math.abs(dx) === 4 || Math.abs(dz) === 4;
          if (!onPerim && y < 11) continue;
          const stripe = ((dx + dz) % 2 === 0);
          world.set(cx + dx, y, cz + dz, (y === 3 || y === 11) ? M.STEEL_SILVER : (stripe ? M.GLASS_BLUE : M.GLASS_DARK));
        }
      }
    }

    // Fuste biselado con 8 triángulos alternos (y = 12..50)
    for (let y = 12; y <= 50; y++) {
      const t = (y - 12) / 38; // 0 abajo → 1 arriba
      const rSq = lerp(4.2, 3.1, t);
      const rDia = lerp(7.8, 3.4, t); // corte diagonal progresivo que crea los triángulos
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const ax = Math.abs(dx), az = Math.abs(dz);
          const inside = (ax <= rSq && az <= rSq && (ax + az) <= rDia);
          if (!inside) continue;
          // Comprobar si está en el perímetro de esta rebanada
          const onEdge = (ax + 1 > rSq || az + 1 > rSq || (ax + az + 1) > rDia);
          if (!onEdge && y < 50) continue;

          if (y === 50) {
            world.set(cx + dx, y, cz + dz, M.STEEL_SILVER);
            continue;
          }
          // Caras inclinadas en vidrio reflectante ligeramente distinto para acentuar los triángulos
          const isDiagFace = (ax + az + 1) > rDia && ax < rSq && az < rSq;
          const h = hash3(cx + dx, y, cz + dz);
          if (h < 0.24 && y % 2 === 0) world.set(cx + dx, y, cz + dz, h < 0.14 ? M.WIN_SOFT : M.WIN_COOL);
          else world.set(cx + dx, y, cz + dz, isDiagFace ? M.GLASS_WTC_LT : M.GLASS_WTC);
        }
      }
    }

    // Anillo de comunicaciones luminoso + antena esbelta
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        world.set(cx + dx, 51, cz + dz, (dx === 0 && dz === 0) ? M.WTC_SPIRE : M.STEEL_SILVER);
    world.set(cx, 52, cz, M.WTC_SPIRE);
    for (let y = 53; y <= 66; y++) {
      world.set(cx, y, cz, y === 66 ? M.WTC_SPIRE : (y % 4 === 0 ? M.WTC_SPIRE : M.STEEL_SILVER));
    }
  }

  /* ----------------------------------------------------------
     4. PUENTE DE BROOKLYN (z = 15, x = 12..46)
     Dos torres góticas de piedra con pares de arcos ojivales abiertos,
     tablero vial, paseo peatonal elevado, luces ámbar.
     (Los cables catenarios, péndolas y tirantes diagonales se
      añaden como geometría fina en buildBridgeCables).
     ---------------------------------------------------------- */
  {
    const bz = LANDMARK_META.bridgeZ; // 15
    const deckY = LANDMARK_META.bridgeDeckY; // 9
    const promY = LANDMARK_META.bridgePromY; // 11

    // Tablero vial + barandillas + paseo peatonal elevado de Manhattan a Brooklyn
    for (let x = 11; x <= 46; x++) {
      // Rampas de acceso en los extremos
      let yRoad = deckY;
      if (x < 17) yRoad = Math.round(lerp(3, deckY, (x - 11) / 6));
      else if (x > 40) yRoad = Math.round(lerp(deckY, 3, (x - 40) / 6));
      else {
        // Suave arco central entre torres (y = 9 → 10 en el centro del vano)
        const spanT = (x - 28) / 12;
        yRoad = deckY + Math.round(Math.max(0, 1 - spanT * spanT) * 1.1);
      }

      // Calzadas norte y sur (z = bz-3..bz+3)
      for (let dz = -3; dz <= 3; dz++) {
        const isRail = Math.abs(dz) === 3;
        world.set(x, yRoad - 1, bz + dz, M.BRIDGE_STEEL);
        world.set(x, yRoad, bz + dz, isRail ? M.BRIDGE_STEEL : M.BRIDGE_DECK);
      }
      // Paseo peatonal central elevado (solo en el tramo principal del puente)
      if (x >= 16 && x <= 41) {
        const yP = yRoad + 2;
        world.set(x, yRoad + 1, bz, M.BRIDGE_STEEL);
        world.set(x, yP, bz, M.BRIDGE_PROM);
      }
      // Pilares de mampostería en las aproximaciones de tierra
      if ((x === 14 || x === 17 || x === 39 || x === 42)) {
        for (let y = 3; y < yRoad - 1; y++) {
          for (let dz = -3; dz <= 3; dz++) {
            if (Math.abs(dz) === 3 || Math.abs(dz) === 0) world.set(x, y, bz + dz, M.BRIDGE_STONE);
          }
        }
      }
    }

    // Dos torres monumentales de piedra con PARES DE ARCOS OJIVALES ABIERTOS
    for (const tx of LANDMARK_META.bridgeTowersX) {
      // Cimiento sumergido hasta el lecho del East River
      for (let y = -3; y <= 3; y++) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -4; dz <= 4; dz++) {
            world.set(tx + dx, y, bz + dz, y <= 1 ? M.GRANITE_DK : M.BRIDGE_STONE);
          }
        }
      }
      // Cuerpo de la torre de y = 4 hasta y = 27 (arcos ojivales altos y despejados)
      for (let y = 4; y <= 27; y++) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -4; dz <= 4; dz++) {
            // Dos arcos góticos apuntados abiertos: dejan ver agua y horizonte claramente
            const inArchN = (dz === -2 && y >= 10 && y <= 23) || ((dz === -3 || dz === -1) && y >= 10 && y <= 20);
            const inArchS = (dz ===  2 && y >= 10 && y <= 23) || ((dz ===  1 || dz ===  3) && y >= 10 && y <= 20);
            if (inArchN || inArchS) continue;

            // Cornisas salientes en y = 8, 24 y 27
            const isTrim = (y === 8 || y === 24 || y === 26 || y === 27);
            world.set(tx + dx, y, bz + dz, isTrim ? M.BRIDGE_TRIM : M.BRIDGE_STONE);
          }
        }
      }
      // Cornisa superior ligeramente ensanchada
      for (let dz = -4; dz <= 4; dz++) {
        world.set(tx - 1, 27, bz + dz, M.BRIDGE_TRIM);
        world.set(tx + 1, 27, bz + dz, M.BRIDGE_TRIM);
      }
    }
  }

  /* ----------------------------------------------------------
     5. LIBERTY ISLAND: FUERTE WOOD (ESTRELLA) + PEDESTAL
     (La Estatua de la Libertad se construye en micro-vóxeles
      de alta precisión en buildStatueOfLiberty para lograr los
      7 rayos de la corona, tablilla, túnica y antorcha legibles)
     ---------------------------------------------------------- */
  {
    const lx = LIBERTY_CX, lz = LIBERTY_CZ;
    // Césped y paseos alrededor de Fuerte Wood
    for (let dx = -9; dx <= 9; dx++) {
      for (let dz = -9; dz <= 9; dz++) {
        if (!isLibertyIsland(lx + dx, lz + dz)) continue;
        const r = Math.hypot(dx, dz);
        world.set(lx + dx, 2, lz + dz, r > 7.2 ? M.PLAZA_TILE : M.GRASS_PARK);
      }
    }
    // Muralla estrellada de Fuerte Wood (estrella de 8 puntas en vóxeles)
    for (let dx = -7; dx <= 7; dx++) {
      for (let dz = -7; dz <= 7; dz++) {
        const r = Math.hypot(dx, dz);
        const ang = Math.atan2(dz, dx);
        const starR = 5.4 + 1.35 * Math.cos(ang * 8);
        if (r <= starR) {
          const isWall = r >= starR - 1.35;
          for (let y = 3; y <= (isWall ? 6 : 5); y++) {
            world.set(lx + dx, y, lz + dz, isWall ? M.FORT_WALL : M.PLAZA_TILE);
          }
        }
      }
    }
    // Pequeños focos cálidos iluminando el pedestal desde las puntas del fuerte
    for (const [fx, fz] of [[4, 4], [-4, 4], [4, -4], [-4, -4]]) {
      world.set(lx + fx, 7, lz + fz, M.BRIDGE_LAMP);
    }
    // Pedestal clásico escalonado de piedra (y = 6..16)
    world.fillBox(lx - 3, 6, lz - 3, lx + 3, 8, lz + 3, M.PEDESTAL);
    for (let y = 9; y <= 14; y++) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
          world.set(lx + dx, y, lz + dz, corner ? M.BRIDGE_TRIM : M.PEDESTAL);
        }
      }
    }
    // Cornisa superior del pedestal (y = 15..16)
    world.fillBox(lx - 2, 15, lz - 2, lx + 2, 15, lz + 2, M.BRIDGE_TRIM);
    world.fillBox(lx - 1, 16, lz - 1, lx + 1, 16, lz + 1, M.PEDESTAL);
    // Muelle pequeño en la orilla este de Liberty Island
    for (let x = lx + 8; x <= lx + 11; x++) {
      for (let z = lz - 1; z <= lz + 1; z++) {
        world.set(x, 1, z, M.PIER_DECK);
        if (x === lx + 10) for (let y = 0; y >= -4; y--) world.set(x, y, z, M.PILING);
      }
    }
    world.set(lx + 11, 2, lz, M.IRON_DARK);
    world.set(lx + 11, 3, lz, M.STREET_LAMP);
  }

  /* ----------------------------------------------------------
     6. TIMES SQUARE (x ∈ [-16, -6], z ∈ [-50, -40])
     Plaza peatonal de Broadway, escaleras rojas TKTS,
     edificios con carteles luminosos y pantallas animadas.
     ---------------------------------------------------------- */
  {
    for (let x = -16; x <= -6; x++) {
      for (let z = -50; z <= -40; z++) {
        if (!isManhattan(x, z)) continue;
        world.set(x, 2, z, isBroadwayDiagonal(x, z) ? M.ASPHALT : M.PLAZA_TILE);
      }
    }
    // Escaleras rojas luminosas de TKTS (orientadas al sur hacia la plaza)
    for (let step = 0; step < 5; step++) {
      const z = -45 - step;
      for (let x = -13; x <= -9; x++) {
        for (let y = 3; y <= 3 + step; y++) {
          world.set(x, y, z, y === 3 + step ? M.TKTS_RED : M.IRON_DARK);
        }
      }
    }
    // Torre One Times Square al sur de la plaza (x ∈ [-12..-10], z ∈ [-42..-40])
    for (let y = 3; y <= 20; y++) {
      for (let x = -12; x <= -10; x++) {
        for (let z = -42; z <= -40; z++) {
          const onFront = (z === -42 || z === -40 || x === -12 || x === -10);
          if (!onFront && y < 20) continue;
          let mat = M.CONCRETE_DK;
          if (y >= 5 && y <= 18 && (z === -40 || z === -42)) {
            mat = [M.AD_CYAN, M.AD_MAGENTA, M.AD_GOLD, M.AD_WHITE][(Math.floor(y / 3) + Math.abs(x)) % 4];
          }
          world.set(x, y, z, mat);
        }
      }
    }
    // Mástil de la bola de Año Nuevo
    for (let y = 21; y <= 25; y++) world.set(-11, y, -41, y === 25 ? M.AD_WHITE : M.STEEL_SILVER);

    // Edificios con paneles publicitarios a ambos lados de Times Square
    const tsWalls = [
      { x0: -17, x1: -15, z0: -49, z1: -42, h: 17, faceX: -14.45, rotY: Math.PI / 2 },
      { x0: -8,  x1: -6,  z0: -49, z1: -42, h: 19, faceX: -8.55,  rotY: -Math.PI / 2 },
    ];
    const adCols = [M.AD_MAGENTA, M.AD_CYAN, M.AD_GOLD, M.AD_LIME, M.AD_WHITE];
    for (let idx = 0; idx < tsWalls.length; idx++) {
      const tw = tsWalls[idx];
      for (let y = 3; y <= 3 + tw.h; y++) {
        for (let x = tw.x0; x <= tw.x1; x++) {
          for (let z = tw.z0; z <= tw.z1; z++) {
            const innerFace = (idx === 0 && x === tw.x1) || (idx === 1 && x === tw.x0);
            if (innerFace && y >= 5 && y <= 15 && z >= -48 && z <= -43) {
              world.set(x, y, z, adCols[(Math.floor(y / 3) + Math.abs(z) + idx) % adCols.length]);
            } else {
              world.set(x, y, z, (y % 2 === 0 && hash3(x, y, z) < 0.3) ? M.WIN_WARM : M.CONCRETE_DK);
            }
          }
        }
      }
      // Registrar pantallas dinámicas ligeramente separadas para evitar z-fighting
      LANDMARK_META.billboards.push({
        pos: [tw.faceX, 10.5, -45.5],
        size: [5.4, 7.2],
        rotY: tw.rotY,
        seed: 10 + idx * 7,
      });
    }
    // Pantalla frontal en One Times Square mirando hacia el sur (+Z) y hacia el norte (-Z)
    LANDMARK_META.billboards.push({
      pos: [-11, 12.0, -39.42],
      size: [3.0, 9.5],
      rotY: 0,
      seed: 29,
    });
    LANDMARK_META.billboards.push({
      pos: [-11, 12.0, -42.58],
      size: [3.0, 9.5],
      rotY: Math.PI,
      seed: 41,
    });
  }

  /* ----------------------------------------------------------
     7. CENTRAL PARK (x ∈ [-11, 9], z ∈ [-90, -56])
     Huella alargada, senderos curvos, lago, arco pálido de
     Bow Bridge y capas de follaje otoñal denso.
     ---------------------------------------------------------- */
  {
    // Limpiar y preparar suelo del parque
    for (let z = -90; z <= -56; z++) {
      for (let x = -11; x <= 9; x++) {
        // Lago orgánico en el centro-sur del parque alrededor de (-1, -73)
        const dxL = (x + 1) / 5.6;
        const dzL = (z + 73) / 7.8;
        const wobble = 0.22 * Math.sin(z * 0.45) + 0.16 * Math.cos(x * 0.5);
        const inLake = (dxL * dxL + dzL * dzL + wobble) < 0.78;
        if (inLake) {
          // Cavidad del lago (agua real a y = 1.68 en módulo de agua)
          world.set(x, 2, z, 0);
          world.set(x, 1, z, M.SCHIST_DARK);
          LANDMARK_META.parkLakeCells.push([x, z]);
          continue;
        }
        // Senderos curvos norte-sur y enlace hacia Bow Bridge
        const pathW = Math.round(-7 + Math.sin(z * 0.17) * 2.2);
        const pathE = Math.round( 5 + Math.cos(z * 0.16) * 2.0);
        const onPath = (Math.abs(x - pathW) <= 0.6) || (Math.abs(x - pathE) <= 0.6) || (Math.abs(z + 73) <= 0.6 && Math.abs(x + 1) <= 8);
        if (onPath) {
          world.set(x, 2, z, M.PATH_PARK);
          if (z % 2 === 0) LANDMARK_META.parkPaths.push([x, z]);
        } else {
          world.set(x, 2, z, M.GRASS_PARK);
        }
      }
    }

    // Arco pálido de BOW BRIDGE cruzando el lago en z = -73 (x = -5..+3)
    const brZ = -73;
    for (let x = -6; x <= 4; x++) {
      const t = (x + 1) / 5; // -1..+1
      const archY = 2.4 + (1 - t * t) * 1.9;
      const yi = Math.round(archY);
      world.set(x, yi, brZ, M.BOW_BRIDGE);
      // Estribos en los extremos del puente
      if (Math.abs(x + 1) >= 4) world.set(x, 2, brZ, M.BOW_BRIDGE);
      // Farolita pálida en el centro del arco
      if (x === -1) world.set(x, yi + 1, brZ, M.WIN_SOFT);
    }

    // Arboleda otoñal en capas (pino, oliva, dorado, ámbar, carmesí)
    const folMats = [M.FOL_GOLD, M.FOL_AMBER, M.FOL_CRIMSON, M.FOL_OLIVE, M.FOL_PINE];
    const lakeSet = new Set(LANDMARK_META.parkLakeCells.map(c => c[0] + ',' + c[1]));
    for (let z = -89; z <= -57; z += 2) {
      for (let x = -10; x <= 8; x += 2) {
        if (lakeSet.has(x + ',' + z)) continue;
        if (world.get(x, 2, z) === M.PATH_PARK) continue;
        if (Math.abs(z + 73) <= 4 && Math.abs(x + 1) <= 7) continue; // despejar Bow Bridge y vista del lago
        if (rng() > 0.62) continue;

        const tx = x + (rng() < 0.5 ? 0 : 1);
        const tz = z + (rng() < 0.5 ? 0 : 1);
        if (tx > 8 || tz > -57 || lakeSet.has(tx + ',' + tz) || world.get(tx, 2, tz) !== M.GRASS_PARK) continue;

        const trunkH = 2 + Math.floor(rng() * 2);
        for (let y = 3; y < 3 + trunkH; y++) world.set(tx, y, tz, M.TREE_TRUNK);

        const colMain = folMats[Math.floor(rng() * folMats.length)];
        const colAlt = folMats[Math.floor(rng() * folMats.length)];
        const cy = 3 + trunkH;
        const rad = rng() < 0.45 ? 2 : 1;
        for (let dy = 0; dy <= rad; dy++) {
          const rCur = rad - Math.floor(dy * 0.65);
          for (let dx = -rCur; dx <= rCur; dx++) {
            for (let dz = -rCur; dz <= rCur; dz++) {
              if (Math.abs(dx) + Math.abs(dz) > rCur + (dy === 0 ? 1 : 0)) continue;
              const px = tx + dx, pz = tz + dz;
              if (px < -11 || px > 9 || pz < -90 || pz > -56) continue;
              world.set(px, cy + dy, pz, hash3(px, cy + dy, pz) < 0.72 ? colMain : colAlt);
            }
          }
        }
      }
    }
    // Farolas cálidas a lo largo de los senderos de Central Park
    for (let z = -86; z <= -58; z += 7) {
      const lx = Math.round(-7 + Math.sin(z * 0.17) * 2.2) - 1;
      if (lx >= -11 && world.get(lx, 3, z) === 0) {
        world.set(lx, 3, z, M.IRON_DARK);
        world.set(lx, 4, z, M.STREET_LAMP);
      }
    }
  }
}

/* ------------------------------------------------------------
   ESTATUA DE LA LIBERTAD EN MICRO-VÓXELES (escala 0.48)
   Orientada hacia la cámara del puerto para lectura nítida de:
   - Corona de 7 rayos en abanico
   - Rostro esculpido
   - Brazo derecho elevado con antorcha flameante (despejada del skyline)
   - Brazo izquierdo sosteniendo la tablilla
   - Túnica drapeada en cobre oxidado (3 tonos)
   ------------------------------------------------------------ */
function buildStatueOfLiberty(THREE) {
  const group = new THREE.Group();
  // Colocada justo sobre la cima del pedestal en (LIBERTY_CX, 16.5, LIBERTY_CZ)
  group.position.set(LIBERTY_CX, 16.5, LIBERTY_CZ);
  // Mirando hacia el puerto / sur-sureste para que se lean cara, antorcha y tablilla
  group.rotation.y = 0.22;

  const S = 0.48; // tamaño del micro-vóxel
  const blocks = []; // { x, y, z, col, emis }
  const put = (x, y, z, col, emis = false) => blocks.push({ x, y, z, col, emis });

  const C_DK  = 0x3b7266;
  const C_MID = 0x5ca695;
  const C_LT  = 0x80cbb9;
  const C_TAB = 0x70b8a6;
  const C_GLD = 0xffc64b;

  // Base de los pies y falda drapeada amplia (y = 0..14)
  for (let y = 0; y <= 14; y++) {
    const t = y / 14;
    const rx = Math.round(lerp(3.2, 2.0, t));
    const rz = Math.round(lerp(2.6, 1.7, t));
    for (let x = -rx; x <= rx; x++) {
      for (let z = -rz; z <= rz; z++) {
        if ((x * x) / ((rx + 0.4) * (rx + 0.4)) + (z * z) / ((rz + 0.4) * (rz + 0.4)) > 1) continue;
        // Pliegues verticales esculpidos en la túnica
        const fold = Math.sin(x * 1.4 + y * 0.22);
        const col = fold > 0.35 ? C_LT : (fold < -0.35 ? C_DK : C_MID);
        put(x, y, z, col);
      }
    }
  }

  // Torso, toga diagonal y hombros (y = 15..22)
  for (let y = 15; y <= 22; y++) {
    const rx = y >= 20 ? 3 : 2;
    for (let x = -rx; x <= rx; x++) {
      for (let z = -1; z <= 1; z++) {
        if (Math.abs(x) === 3 && Math.abs(z) === 1) continue;
        const sash = Math.abs(x + (y - 18) * 0.45) < 0.9 && z >= 0;
        put(x, y, z, sash ? C_LT : (z < 0 ? C_DK : C_MID));
      }
    }
  }

  // Cuello y cabeza esculpida (y = 23..27)
  put(0, 23, 0, C_MID);
  for (let y = 24; y <= 27; y++) {
    for (let x = -1; x <= 1; x++) {
      for (let z = -1; z <= 1; z++) {
        const isFace = (z === 1 && y >= 25 && y <= 26);
        put(x, y, z, isFace ? C_LT : (z < 0 ? C_DK : C_MID));
      }
    }
  }
  // Nariz / perfil facial sutil hacia +Z
  put(0, 25, 2, C_LT);

  // Corona con diadema + 7 RAYOS conectados sólidamente en abanico (sin huecos flotantes)
  for (let x = -2; x <= 2; x++) { put(x, 28, 1, C_LT); put(x, 27, 1, C_MID); }
  const rayChains = [
    [[-2,28], [-3,28], [-4,29]],
    [[-2,28], [-3,29], [-3,30]],
    [[-1,28], [-1,29], [-2,30], [-2,31]],
    [[ 0,28], [ 0,29], [ 0,30], [ 0,31]],
    [[ 1,28], [ 1,29], [ 2,30], [ 2,31]],
    [[ 2,28], [ 3,29], [ 3,30]],
    [[ 2,28], [ 3,28], [ 4,29]],
  ];
  for (const chain of rayChains) {
    chain.forEach(([rx, ry], idx) => put(rx, ry, 1, idx === chain.length - 1 ? C_LT : C_MID));
  }

  // Brazo izquierdo sosteniendo la TABLILLA (lado +X en espacio local → derecha del observador frontal)
  put(3, 21, 0, C_MID); put(4, 20, 1, C_MID); put(4, 19, 1, C_MID); put(3, 18, 2, C_LT);
  // Tablilla rectangular inclinada en el pecho izquierdo
  for (let ty = 17; ty <= 22; ty++) {
    for (let tx = 2; tx <= 4; tx++) {
      put(tx, ty, 2, (tx === 3 && ty >= 18 && ty <= 21) ? C_LT : C_TAB);
    }
  }

  // Brazo derecho elevado sosteniendo la ANTORCHA (lado -X en espacio local → izquierda del observador, ¡alejado del skyline!)
  put(-3, 22, 0, C_MID);
  put(-4, 23, 0, C_MID);
  put(-4, 24, 0, C_LT);
  put(-4, 25, 0, C_MID);
  put(-4, 26, 0, C_LT);
  put(-4, 27, 0, C_MID);
  put(-4, 28, 0, C_LT);
  put(-4, 29, 0, C_MID);
  put(-4, 30, 0, C_LT);
  // Mango y balcón de la antorcha
  put(-4, 31, 0, C_DK);
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++)
      put(-4 + dx, 32, dz, C_LT);
  // Llama dorada emisiva en la cima de la antorcha
  put(-4, 33, 0, C_GLD, true);
  put(-4, 34, 0, C_GLD, true);
  put(-4, 35, 0, 0xfff0a0, true);
  put(-3, 33, 0, 0xff9a2e, true);
  put(-5, 33, 0, 0xff9a2e, true);

  // Actualizar posición mundial real de la llama para la luz puntual
  const flameLocal = new THREE.Vector3(-4 * S, 34 * S, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), group.rotation.y);
  LANDMARK_META.torchPos = {
    x: LIBERTY_CX + flameLocal.x,
    y: 16.5 + flameLocal.y,
    z: LIBERTY_CZ + flameLocal.z,
  };

  // Instanciar en 2 InstancedMesh (cobre mate + llama emisiva)
  const matteBlocks = blocks.filter(b => !b.emis);
  const emisBlocks  = blocks.filter(b => b.emis);
  const boxGeo = new THREE.BoxGeometry(S, S, S);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  const mMatte = new THREE.InstancedMesh(
    boxGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.28 }),
    matteBlocks.length
  );
  mMatte.castShadow = true;
  mMatte.receiveShadow = true;
  matteBlocks.forEach((b, i) => {
    dummy.position.set(b.x * S, b.y * S + S * 0.5, b.z * S);
    dummy.updateMatrix();
    mMatte.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(b.col);
    mMatte.setColorAt(i, cTmp);
  });
  mMatte.instanceMatrix.needsUpdate = true;
  mMatte.instanceColor.needsUpdate = true;
  group.add(mMatte);

  const mEmis = new THREE.InstancedMesh(
    boxGeo,
    new THREE.MeshBasicMaterial({ toneMapped: true }),
    emisBlocks.length
  );
  emisBlocks.forEach((b, i) => {
    dummy.position.set(b.x * S, b.y * S + S * 0.5, b.z * S);
    dummy.updateMatrix();
    mEmis.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(b.col).multiplyScalar(2.6); // HDR para bloom cálido contenido
    mEmis.setColorAt(i, cTmp);
  });
  mEmis.instanceMatrix.needsUpdate = true;
  mEmis.instanceColor.needsUpdate = true;
  group.add(mEmis);

  return group;
}

/* ------------------------------------------------------------
   CABLES CATENARIOS, PÉNDOLAS VERTICALES Y TIRANTES DIAGONALES
   DEL PUENTE DE BROOKLYN (nítidos contra el agua del East River)
   ------------------------------------------------------------ */
function buildBridgeCables(THREE) {
  const group = new THREE.Group();
  const bz = LANDMARK_META.bridgeZ;
  const [t1, t2] = LANDMARK_META.bridgeTowersX; // 22 y 34
  const xStart = 12, xEnd = 45;
  const topY = 26.4;

  const matMain   = new THREE.MeshStandardMaterial({ color: 0xbec7d4, roughness: 0.45, metalness: 0.55 });
  const matHanger = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 0.5,  metalness: 0.45 });
  const matLight  = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.55) });

  // Altura del tablero en función de x
  const deckAt = (x) => {
    if (x < 17) return lerp(3.4, 9.4, (x - 11) / 6);
    if (x > 40) return lerp(9.4, 3.4, (x - 40) / 6);
    const s = (x - 28) / 12;
    return 9.4 + Math.max(0, 1 - s * s) * 1.1;
  };
  // Altura catenaria de los 4 cables principales
  const cableAt = (x) => {
    if (x <= t1) {
      const u = (x - xStart) / (t1 - xStart); // 0 en anclaje → 1 en torre 1
      return lerp(5.2, topY, Math.pow(u, 1.55));
    } else if (x >= t2) {
      const u = (xEnd - x) / (xEnd - t2);     // 0 en anclaje → 1 en torre 2
      return lerp(5.2, topY, Math.pow(u, 1.55));
    } else {
      const u = (x - (t1 + t2) * 0.5) / ((t2 - t1) * 0.5); // -1..+1
      return 12.6 + (topY - 12.6) * u * u;
    }
  };

  // Helper: añade segmento cilíndrico delgado entre p0 y p1
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
  const segMatrices = [];
  const addSeg = (x0, y0, z0, x1, y1, z1, rad, bucket) => {
    const a = new THREE.Vector3(x0, y0, z0);
    const b = new THREE.Vector3(x1, y1, z1);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 0.05) return;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(rad, len, rad));
    bucket.push(m);
  };

  const mainMats = [];
  const hangMats = [];
  const bulbPos  = [];

  // 4 cables catenarios paralelos (2 exteriores, 2 interiores flanqueando el paseo)
  const cableZOffsets = [-3.1, -0.9, 0.9, 3.1];
  for (const dz of cableZOffsets) {
    const z = bz + dz;
    const steps = 44;
    for (let i = 0; i < steps; i++) {
      const xa = lerp(xStart, xEnd, i / steps);
      const xb = lerp(xStart, xEnd, (i + 1) / steps);
      addSeg(xa, cableAt(xa), z, xb, cableAt(xb), z, 0.14, mainMats);
      // Cuentas de luz ámbar siguiendo los cables exteriores (icónica silueta nocturna del puente)
      if (Math.abs(dz) > 2 && i % 3 === 1 && xa > 14 && xa < 43) {
        bulbPos.push([xa, cableAt(xa) + 0.18, z]);
      }
    }
    // Péndolas verticales desde el cable hasta el tablero
    for (let x = 14; x <= 43; x += 1.4) {
      if (Math.abs(x - t1) < 1.2 || Math.abs(x - t2) < 1.2) continue;
      const yc = cableAt(x);
      const yd = deckAt(x);
      if (yc > yd + 0.5) addSeg(x, yd, z, x, yc, z, 0.055, hangMats);
    }
    // Tirantes diagonales en abanico saliendo de lo alto de cada torre (firma visual del Puente de Brooklyn!)
    for (const tx of [t1, t2]) {
      for (let k = 1; k <= 5; k++) {
        const off = k * 2.0;
        for (const dir of [-1, 1]) {
          const destX = tx + dir * off;
          if (destX < xStart + 1 || destX > xEnd - 1) continue;
          if (destX > t1 + 1 && destX < t2 - 1 && Math.abs(destX - tx) > 5.8) continue;
          addSeg(tx, topY - 0.6, z, destX, deckAt(destX), z, 0.05, hangMats);
        }
      }
    }
  }

  const mkInst = (mats, material) => {
    const im = new THREE.InstancedMesh(cylGeo, material, mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    return im;
  };
  group.add(mkInst(mainMats, matMain));
  group.add(mkInst(hangMats, matHanger));

  // Luces en guirnalda sobre los cables + farolas estilizadas a lo largo del tablero y cimas
  for (let x = 15; x <= 42; x += 3) {
    if (Math.abs(x - t1) < 1.5 || Math.abs(x - t2) < 1.5) continue;
    const yd = deckAt(x);
    bulbPos.push([x, yd + 0.95, bz - 3.05], [x, yd + 0.95, bz + 3.05]);
  }
  for (const tx of [t1, t2]) {
    bulbPos.push([tx, topY + 1.35, bz - 3.6], [tx, topY + 1.35, bz], [tx, topY + 1.35, bz + 3.6]);
  }
  const bulbGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  const bulbs = new THREE.InstancedMesh(bulbGeo, matLight, bulbPos.length);
  const dm = new THREE.Object3D();
  bulbPos.forEach(([x, y, z], i) => {
    dm.position.set(x, y, z);
    dm.updateMatrix();
    bulbs.setMatrixAt(i, dm.matrix);
  });
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(bulbs);

  return group;
}

/* ------------------------------------------------------------
   PANTALLAS DINÁMICAS DE TIMES SQUARE (shader determinista en t)
   Gráficos suaves y cambiantes en bucle perfecto de 12 s
   ------------------------------------------------------------ */
function buildTimesSquareBillboards(THREE) {
  const group = new THREE.Group();
  const uniformsList = [];

  for (const bb of LANDMARK_META.billboards) {
    const u = {
      uTime: { value: 0 },
      uSeed: { value: bb.seed },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSeed;
        varying vec2 vUv;
        void main() {
          float phase = uTime / 12.0; // bucle exacto 0..1
          float a = phase * 6.2831853;
          // Cuadrícula LED voxelizada
          vec2 cell = floor(vUv * vec2(12.0, 22.0)) / vec2(12.0, 22.0);
          float band = sin(cell.y * 12.0 - a * 2.0 + uSeed);
          float sweep = 0.5 + 0.5 * sin(cell.x * 8.0 + a * 1.0 + uSeed * 1.7);
          // Paleta neón cálida/cibernética cambiando suavemente
          vec3 c1 = vec3(1.55, 0.28, 0.72); // magenta
          vec3 c2 = vec3(0.22, 1.30, 1.75); // cian
          vec3 c3 = vec3(1.65, 1.18, 0.24); // oro
          vec3 col = mix(c1, c2, smoothstep(-0.5, 0.5, band));
          col = mix(col, c3, smoothstep(0.55, 0.95, sweep));
          // Barras tipo rótulo luminoso
          float bar = step(0.42, fract(cell.y * 4.0 + phase * 1.0 + uSeed * 0.13));
          col *= mix(0.65, 1.25, bar);
          // Sutil rejilla de píxel
          vec2 f = fract(vUv * vec2(12.0, 22.0));
          float grid = smoothstep(0.04, 0.14, f.x) * smoothstep(0.04, 0.14, f.y);
          gl_FragColor = vec4(col * mix(0.7, 1.0, grid), 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(bb.size[0], bb.size[1]), mat);
    mesh.position.set(bb.pos[0], bb.pos[1], bb.pos[2]);
    mesh.rotation.y = bb.rotY;
    group.add(mesh);
    uniformsList.push(u);
  }

  return {
    group,
    update(t) {
      for (const u of uniformsList) u.uTime.value = t;
    },
  };
}
