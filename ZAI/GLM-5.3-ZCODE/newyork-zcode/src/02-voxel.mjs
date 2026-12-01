/* ============================================================
   02-voxel: Mundo de vóxeles compacto (Uint16Array) con paleta
   de materiales (matte / glass / emissive), culling de caras
   vecinas y Ambient Occlusion por vértice (0..3 vecinos).
   ============================================================ */
const VX_MIN_X = -82, VX_MAX_X = 82;    // ancho = 165
const VX_MIN_Y = -48, VX_MAX_Y = 96;    // alto  = 145
const VX_MIN_Z = -106, VX_MAX_Z = 94;   // largo = 201
const VX_SX = VX_MAX_X - VX_MIN_X + 1;
const VX_SY = VX_MAX_Y - VX_MIN_Y + 1;
const VX_SZ = VX_MAX_Z - VX_MIN_Z + 1;
const VX_STRIDE_Y = VX_SX;
const VX_STRIDE_Z = VX_SX * VX_SY;

/* Bucket de renderizado por material */
const B_MATTE = 0;
const B_GLASS = 1;
const B_EMIS  = 2;

/* Paleta de vóxeles: id 0 = vacío */
const PALETTE = [null];
const PAL_MAP = new Map();

function srgbToLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function hexToRgbLin(hex, boost = 1) {
  const r = srgbToLin(((hex >> 16) & 255) / 255) * boost;
  const g = srgbToLin(((hex >> 8) & 255) / 255) * boost;
  const b = srgbToLin((hex & 255) / 255) * boost;
  return [r, g, b];
}

function addMat(name, hex, bucket = B_MATTE, jitter = 0.04, boost = 1.0) {
  if (PAL_MAP.has(name)) return PAL_MAP.get(name);
  const id = PALETTE.length;
  const rgb = hexToRgbLin(hex, boost);
  PALETTE.push({ name, rgb, bucket, jitter, occludes: bucket !== B_EMIS || boost < 1.8 });
  PAL_MAP.set(name, id);
  return id;
}

/* Definición de materiales del diorama (hora azul) */
const M = {
  // Estratos de roca y subsuelo
  SCHIST_DARK:  addMat('schist_dark',  0x2c3340, B_MATTE, 0.06),
  SCHIST_MID:   addMat('schist_mid',   0x3d4656, B_MATTE, 0.06),
  SCHIST_LIGHT: addMat('schist_light', 0x566071, B_MATTE, 0.06),
  SOIL_DARK:    addMat('soil_dark',    0x46362b, B_MATTE, 0.07),
  SOIL_MID:     addMat('soil_mid',     0x5c4637, B_MATTE, 0.07),
  STONE_PALE:   addMat('stone_pale',   0x7a8089, B_MATTE, 0.06),
  ROOT_WOOD:    addMat('root_wood',    0x4a3525, B_MATTE, 0.08),
  PILING:       addMat('piling',       0x2a221d, B_MATTE, 0.06),
  PIER_DECK:    addMat('pier_deck',    0x51463e, B_MATTE, 0.05),

  // Calles, aceras y plazas
  ASPHALT:      addMat('asphalt',      0x272c36, B_MATTE, 0.04),
  ASPHALT_LINE: addMat('asphalt_line', 0x767a7e, B_MATTE, 0.02),
  CROSSWALK:    addMat('crosswalk',    0x9ea3ab, B_MATTE, 0.02),
  SIDEWALK:     addMat('sidewalk',     0x6d737f, B_MATTE, 0.04),
  COBBLE:       addMat('cobble',       0x5b5552, B_MATTE, 0.09),
  PLAZA_TILE:   addMat('plaza_tile',   0x7d808a, B_MATTE, 0.05),
  SEA_WALL:     addMat('sea_wall',     0x4e5563, B_MATTE, 0.05),

  // Piedra y arquitectura clásica
  LIMESTONE:    addMat('limestone',    0x8f8c86, B_MATTE, 0.04),
  LIMESTONE_LT: addMat('limestone_lt', 0xa9a399, B_MATTE, 0.04),
  LIMESTONE_DK: addMat('limestone_dk', 0x6c6a68, B_MATTE, 0.04),
  GRANITE:      addMat('granite',      0x777678, B_MATTE, 0.05),
  GRANITE_DK:   addMat('granite_dk',   0x55565c, B_MATTE, 0.05),
  BRIDGE_STONE: addMat('bridge_stone', 0x867d73, B_MATTE, 0.06),
  BRIDGE_TRIM:  addMat('bridge_trim',  0xa29688, B_MATTE, 0.04),
  BRIDGE_DECK:  addMat('bridge_deck',  0x3b404b, B_MATTE, 0.03),
  BRIDGE_PROM:  addMat('bridge_prom',  0x8b7359, B_MATTE, 0.05),
  BRIDGE_STEEL: addMat('bridge_steel', 0x626b7a, B_MATTE, 0.04),

  // Ladrillo y bloques residenciales / DUMBO
  BRICK_RED:    addMat('brick_red',    0x7c3f35, B_MATTE, 0.07),
  BRICK_BROWN:  addMat('brick_brown',  0x6a493c, B_MATTE, 0.06),
  BRICK_TAN:    addMat('brick_tan',    0x8b6e56, B_MATTE, 0.06),
  BRICK_DARK:   addMat('brick_dark',   0x503532, B_MATTE, 0.06),
  CONCRETE_DK:  addMat('concrete_dk',  0x484f5c, B_MATTE, 0.05),
  CONCRETE_MD:  addMat('concrete_md',  0x656c78, B_MATTE, 0.05),
  ROOF_TAR:     addMat('roof_tar',     0x353942, B_MATTE, 0.05),
  ROOF_GRAVEL:  addMat('roof_gravel',  0x525761, B_MATTE, 0.06),
  WATER_TOWER:  addMat('water_tower',  0x6c4c36, B_MATTE, 0.07),
  IRON_DARK:    addMat('iron_dark',    0x242830, B_MATTE, 0.03),
  VENT_METAL:   addMat('vent_metal',   0x7c8594, B_MATTE, 0.04),

  // Vidrio y metales arquitectónicos
  GLASS_BLUE:   addMat('glass_blue',   0x38577a, B_GLASS, 0.05),
  GLASS_CYAN:   addMat('glass_cyan',   0x4c789e, B_GLASS, 0.05),
  GLASS_WTC:    addMat('glass_wtc',    0x5a8ab5, B_GLASS, 0.04),
  GLASS_WTC_LT: addMat('glass_wtc_lt', 0x7cb0d8, B_GLASS, 0.04),
  GLASS_DARK:   addMat('glass_dark',   0x233347, B_GLASS, 0.04),
  GLASS_TEAL:   addMat('glass_teal',   0x2f5e68, B_GLASS, 0.05),
  STEEL_SILVER: addMat('steel_silver', 0xb6c1ce, B_GLASS, 0.04),
  CHROME_CROWN: addMat('chrome_crown', 0xd3dde8, B_GLASS, 0.03),

  // Estatua de la Libertad (cobre oxidado) y Fuerte Wood
  COPPER_MID:   addMat('copper_mid',   0x5ea392, B_MATTE, 0.05),
  COPPER_LT:    addMat('copper_lt',    0x7ac4b1, B_MATTE, 0.04),
  COPPER_DK:    addMat('copper_dk',    0x3f786b, B_MATTE, 0.05),
  PEDESTAL:     addMat('pedestal',     0x9a8f7e, B_MATTE, 0.05),
  FORT_WALL:    addMat('fort_wall',    0x7c7468, B_MATTE, 0.06),

  // Central Park y follaje otoñal
  GRASS_PARK:   addMat('grass_park',   0x3c5838, B_MATTE, 0.08),
  PATH_PARK:    addMat('path_park',    0x857d72, B_MATTE, 0.05),
  TREE_TRUNK:   addMat('tree_trunk',   0x453225, B_MATTE, 0.07),
  FOL_PINE:     addMat('fol_pine',     0x2b4b32, B_MATTE, 0.08),
  FOL_OLIVE:    addMat('fol_olive',    0x4d6233, B_MATTE, 0.08),
  FOL_GOLD:     addMat('fol_gold',     0xb7842e, B_MATTE, 0.08),
  FOL_AMBER:    addMat('fol_amber',    0xc46026, B_MATTE, 0.08),
  FOL_CRIMSON:  addMat('fol_crimson',  0x99342a, B_MATTE, 0.08),
  BOW_BRIDGE:   addMat('bow_bridge',   0xc2bbb0, B_MATTE, 0.03),

  // Times Square
  TKTS_RED:     addMat('tkts_red',     0xc92a2a, B_EMIS,  0.02, 1.35),
  AD_CYAN:      addMat('ad_cyan',      0x34d5ff, B_EMIS,  0.02, 1.8),
  AD_MAGENTA:   addMat('ad_magenta',   0xff3b9a, B_EMIS,  0.02, 1.8),
  AD_GOLD:      addMat('ad_gold',      0xffc636, B_EMIS,  0.02, 1.75),
  AD_LIME:      addMat('ad_lime',      0x6cff63, B_EMIS,  0.02, 1.65),
  AD_WHITE:     addMat('ad_white',     0xeff6ff, B_EMIS,  0.02, 1.7),

  // Luces emisivas (ventanas, coronas, antorcha, puente)
  WIN_WARM:     addMat('win_warm',     0xffc978, B_EMIS,  0.07, 1.55),
  WIN_GOLD:     addMat('win_gold',     0xffaa4c, B_EMIS,  0.07, 1.65),
  WIN_SOFT:     addMat('win_soft',     0xffe2ad, B_EMIS,  0.06, 1.25),
  WIN_COOL:     addMat('win_cool',     0x9fd2ff, B_EMIS,  0.06, 1.2),
  CROWN_ESB:    addMat('crown_esb',    0xffe09c, B_EMIS,  0.02, 2.35),
  CROWN_ESB_HI: addMat('crown_esb_hi', 0xfff3cc, B_EMIS,  0.02, 2.75),
  CROWN_CHRY:   addMat('crown_chry',   0xe5f0ff, B_EMIS,  0.02, 2.1),
  WTC_SPIRE:    addMat('wtc_spire',    0xbde4ff, B_EMIS,  0.02, 2.2),
  TORCH_FLAME:  addMat('torch_flame',  0xffb83d, B_EMIS,  0.03, 3.0),
  BRIDGE_LAMP:  addMat('bridge_lamp',  0xffad42, B_EMIS,  0.02, 2.4),
  STREET_LAMP:  addMat('street_lamp',  0xffc56e, B_EMIS,  0.02, 2.0),
  BEACON_RED:   addMat('beacon_red',   0xff2b2b, B_EMIS,  0.01, 2.8),
};

/* Almacenamiento denso del mundo de vóxeles */
class VoxelWorld {
  constructor() {
    this.data = new Uint16Array(VX_SX * VX_SY * VX_SZ);
    this.count = 0;
  }
  idx(x, y, z) {
    return (x - VX_MIN_X) + (y - VX_MIN_Y) * VX_STRIDE_Y + (z - VX_MIN_Z) * VX_STRIDE_Z;
  }
  inBounds(x, y, z) {
    return x >= VX_MIN_X && x <= VX_MAX_X && y >= VX_MIN_Y && y <= VX_MAX_Y && z >= VX_MIN_Z && z <= VX_MAX_Z;
  }
  set(x, y, z, id) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!this.inBounds(x, y, z)) return;
    const i = this.idx(x, y, z);
    const prev = this.data[i];
    if (prev === 0 && id !== 0) this.count++;
    else if (prev !== 0 && id === 0) this.count--;
    this.data[i] = id;
  }
  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return 0;
    return this.data[this.idx(x, y, z)];
  }
  fillBox(x0, y0, z0, x1, y1, z1, id) {
    const ax = Math.max(VX_MIN_X, Math.round(Math.min(x0, x1)));
    const bx = Math.min(VX_MAX_X, Math.round(Math.max(x0, x1)));
    const ay = Math.max(VX_MIN_Y, Math.round(Math.min(y0, y1)));
    const by = Math.min(VX_MAX_Y, Math.round(Math.max(y0, y1)));
    const az = Math.max(VX_MIN_Z, Math.round(Math.min(z0, z1)));
    const bz = Math.min(VX_MAX_Z, Math.round(Math.max(z0, z1)));
    for (let z = az; z <= bz; z++) {
      const zo = (z - VX_MIN_Z) * VX_STRIDE_Z;
      for (let y = ay; y <= by; y++) {
        let off = zo + (y - VX_MIN_Y) * VX_STRIDE_Y + (ax - VX_MIN_X);
        for (let x = ax; x <= bx; x++, off++) {
          const prev = this.data[off];
          if (prev === 0 && id !== 0) this.count++;
          else if (prev !== 0 && id === 0) this.count--;
          this.data[off] = id;
        }
      }
    }
  }
  /* Construye los 3 meshes (matte, glass, emissive) con culling + AO por vértice */
  buildMeshes(THREE) {
    // 6 caras: dirección, 4 vértices en sentido CCW, y vectores tangentes u, v para muestreo de AO
    const FACES = [
      { d: [ 1, 0, 0], n: [ 1, 0, 0], shade: 0.90, v: [[1,0,1],[1,0,0],[1,1,0],[1,1,1]], ao: [[0,-1, 1],[0,-1,-1],[0, 1,-1],[0, 1, 1]] },
      { d: [-1, 0, 0], n: [-1, 0, 0], shade: 0.78, v: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]], ao: [[0,-1,-1],[0,-1, 1],[0, 1, 1],[0, 1,-1]] },
      { d: [ 0, 1, 0], n: [ 0, 1, 0], shade: 1.00, v: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], ao: [[-1,0, 1],[ 1,0, 1],[ 1,0,-1],[-1,0,-1]] },
      { d: [ 0,-1, 0], n: [ 0,-1, 0], shade: 0.56, v: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], ao: [[-1,0,-1],[ 1,0,-1],[ 1,0, 1],[-1,0, 1]] },
      { d: [ 0, 0, 1], n: [ 0, 0, 1], shade: 0.94, v: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], ao: [[-1,-1,0],[ 1,-1,0],[ 1, 1,0],[-1, 1,0]] },
      { d: [ 0, 0,-1], n: [ 0, 0,-1], shade: 0.74, v: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], ao: [[ 1,-1,0],[-1,-1,0],[-1, 1,0],[ 1, 1,0]] },
    ];
    const AO_CURVE = [1.0, 0.80, 0.62, 0.44]; // 0, 1, 2, 3 oclusores

    const buckets = [
      { pos: [], nor: [], col: [], idx: [] },
      { pos: [], nor: [], col: [], idx: [] },
      { pos: [], nor: [], col: [], idx: [] },
    ];

    const data = this.data;
    const isSolidAt = (x, y, z) => {
      if (x < VX_MIN_X || x > VX_MAX_X || y < VX_MIN_Y || y > VX_MAX_Y || z < VX_MIN_Z || z > VX_MAX_Z) return 0;
      return data[(x - VX_MIN_X) + (y - VX_MIN_Y) * VX_STRIDE_Y + (z - VX_MIN_Z) * VX_STRIDE_Z];
    };

    for (let z = VX_MIN_Z; z <= VX_MAX_Z; z++) {
      const zo = (z - VX_MIN_Z) * VX_STRIDE_Z;
      for (let y = VX_MIN_Y; y <= VX_MAX_Y; y++) {
        const yo = zo + (y - VX_MIN_Y) * VX_STRIDE_Y;
        for (let x = VX_MIN_X; x <= VX_MAX_X; x++) {
          const id = data[yo + (x - VX_MIN_X)];
          if (id === 0) continue;
          const mat = PALETTE[id];
          const b = buckets[mat.bucket];
          const jit = 1 + (hash3(x, y, z) * 2 - 1) * mat.jitter;
          const r0 = mat.rgb[0] * jit, g0 = mat.rgb[1] * jit, b0 = mat.rgb[2] * jit;
          const isEmis = mat.bucket === B_EMIS;

          for (let f = 0; f < 6; f++) {
            const F = FACES[f];
            const nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2];
            if (isSolidAt(nx, ny, nz) !== 0) continue; // cara oculta

            const baseV = b.pos.length / 3;
            const aos = [1, 1, 1, 1];
            const faceShade = isEmis ? 1.0 : F.shade;

            for (let k = 0; k < 4; k++) {
              const vv = F.v[k];
              b.pos.push(x + vv[0] - 0.5, y + vv[1] - 0.5, z + vv[2] - 0.5);
              b.nor.push(F.n[0], F.n[1], F.n[2]);

              let aoFactor = 1.0;
              if (!isEmis) {
                const a = F.ao[k];
                // 2 lados + 1 esquina en el plano de la cara vecina (nx,ny,nz)
                let s1 = 0, s2 = 0, cr = 0;
                if (F.d[0] !== 0) {
                  s1 = isSolidAt(nx, ny + a[1], nz) ? 1 : 0;
                  s2 = isSolidAt(nx, ny, nz + a[2]) ? 1 : 0;
                  cr = isSolidAt(nx, ny + a[1], nz + a[2]) ? 1 : 0;
                } else if (F.d[1] !== 0) {
                  s1 = isSolidAt(nx + a[0], ny, nz) ? 1 : 0;
                  s2 = isSolidAt(nx, ny, nz + a[2]) ? 1 : 0;
                  cr = isSolidAt(nx + a[0], ny, nz + a[2]) ? 1 : 0;
                } else {
                  s1 = isSolidAt(nx + a[0], ny, nz) ? 1 : 0;
                  s2 = isSolidAt(nx, ny + a[1], nz) ? 1 : 0;
                  cr = isSolidAt(nx + a[0], ny + a[1], nz) ? 1 : 0;
                }
                const occ = (s1 && s2) ? 3 : (s1 + s2 + cr);
                aoFactor = AO_CURVE[occ];
              }
              aos[k] = aoFactor;
              const mult = faceShade * aoFactor;
              b.col.push(r0 * mult, g0 * mult, b0 * mult);
            }
            // Volteo de diagonal según AO para evitar anisotropía de sombreado
            if (aos[0] + aos[2] > aos[1] + aos[3]) {
              b.idx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
            } else {
              b.idx.push(baseV + 1, baseV + 2, baseV + 3, baseV + 1, baseV + 3, baseV);
            }
          }
        }
      }
    }

    const mkGeom = (b) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.idx);
      g.computeBoundingSphere();
      return g;
    };

    const matteMesh = new THREE.Mesh(
      mkGeom(buckets[B_MATTE]),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, metalness: 0.05 })
    );
    matteMesh.castShadow = true;
    matteMesh.receiveShadow = true;

    const glassMesh = new THREE.Mesh(
      mkGeom(buckets[B_GLASS]),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.68 })
    );
    glassMesh.castShadow = true;
    glassMesh.receiveShadow = true;

    const emisMesh = new THREE.Mesh(
      mkGeom(buckets[B_EMIS]),
      new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true })
    );
    emisMesh.castShadow = false;
    emisMesh.receiveShadow = false;

    return { matteMesh, glassMesh, emisMesh, stats: {
      voxels: this.count,
      matteTris: buckets[B_MATTE].idx.length / 3,
      glassTris: buckets[B_GLASS].idx.length / 3,
      emisTris:  buckets[B_EMIS].idx.length / 3,
    }};
  }
}
