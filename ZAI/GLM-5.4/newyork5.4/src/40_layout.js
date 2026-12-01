// ============================================================================
// 40_layout.js — the map. World units: x west(-)/east(+), z south(+)/north(-)
// water surface y=1, street level y=2. Manhattan is a tapered peninsula with a
// round southern tip, the Hudson on its west shore, the East River + Brooklyn
// on the east, Liberty Island in the harbor, everything on one floating slab.
// ============================================================================
const WATER_Y = 1.0, GY = 2;
const GRID = { x0: -104, y0: -48, z0: -216, nx: 214, ny: 108, nz: 364 };

// ---- Manhattan outline ------------------------------------------------------
const W_TAB = [[54, 20], [44, 20], [30, 34], [10, 40], [0, 42], [-12, 46], [-24, 50], [-36, 54], [-84, 54], [-96, 52], [-144, 52], [-156, 46], [-168, 40], [-180, 34], [-190, 28], [-200, 22], [-210, 14]];
const manW = (z) => tableInterp(W_TAB, z);
function manXw(z) {
  if (z >= 44) return -20 - Math.sqrt(Math.max(0, 100 - (z - 44) * (z - 44)));
  if (z > -160) return -30;
  const t = Math.min(1, (-160 - z) / 50); return -30 + 20 * t * t;
}
function manXe(z) {
  if (z >= 44) return -20 + Math.sqrt(Math.max(0, 100 - (z - 44) * (z - 44)));
  if (z > 30) return 34 - z;
  return manXw(z) + manW(z) + 7.5 * Math.exp(-((z + 2) ** 2) / 40);      // bulge at the bridge foot
}
function inManhattan(x, z) {
  if (z > 54 || z < -209) return false;
  let xw = manXw(z), xe = manXe(z);
  if (z < -200) {                       // rounded north cap
    const s = Math.sqrt(Math.max(0, 1 - ((-200 - z) / 9) ** 2));
    const cx = (xw + xe) / 2; xw = cx - (cx - xw) * s; xe = cx + (xe - cx) * s;
  }
  return x >= xw && x <= xe;
}
// ---- Brooklyn ---------------------------------------------------------------
const BS_TAB = [[60, 44], [50, 42], [36, 38], [20, 40], [0, 44], [-20, 48], [-40, 52], [-60, 56], [-80, 58], [-100, 60], [-115, 62]];
const brookXs = (z) => tableInterp(BS_TAB, z) - 4.2 * Math.exp(-((z - 30) ** 2) / 30);   // bulge at the bridge foot
function inBrooklyn(x, z) {
  if (z > 60 || z < -115) return false;
  if (x < brookXs(z)) return false;
  const u = (x - 72) / 34, v = (z + 27) / 89;
  return u ** 6 + v ** 6 <= 1;
}
// ---- Liberty Island + harbor ------------------------------------------------
const LIB = { x: -56, z: 100, rx: 9, rz: 8 };
const inLiberty = (x, z) => ((x - LIB.x) / LIB.rx) ** 2 + ((z - LIB.z) / LIB.rz) ** 2 <= 1;
const inHarbor = (x, z) => ((x - 0) / 100) ** 2 + ((z - 36) / 110) ** 2 <= 1;
const HUD_TAB = [[44, 28], [20, 26], [-60, 22], [-216, 22]];
const hudsonW = (z) => tableInterp(HUD_TAB, z);
function inFootprint(x, z) {
  if (inHarbor(x, z)) return true;
  if (inManhattan(x, z)) return true;
  if (z <= 44 && z >= -214 && x < manXw(z) && x >= manXw(z) - hudsonW(z)) return true;
  if (z <= 60 && z >= -115 && x >= manXe(z) && x <= brookXs(z)) return true;
  if (inBrooklyn(x, z)) return true;
  return false;
}
function landAt(x, z) { return inManhattan(x, z) ? 1 : inBrooklyn(x, z) ? 2 : inLiberty(x, z) ? 3 : 0; }

// ---- street grid ------------------------------------------------------------
const AVES = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
const STREETS = [44, 38, 32, 26, 20, 12, 4, -4, -12, -20, -28, -36, -44, -52, -60, -68, -76, -84, -92, -100, -108, -116, -124, -132, -140, -148, -156, -164, -172, -180, -188, -196];
const BK_AVES = [45, 51, 57, 63, 69, 75, 81, 87, 93, 99];
const BK_STREETS = [44, 36, 28, 20, 12, 4, -4, -12, -20, -28, -36, -44, -52, -60, -68, -76, -84, -92, -100, -108];

// Broadway: diagonal carving through the grid (null where it shares 6th Ave)
function bwayX(z) {
  if (z < -156 || z > 38) return null;
  if (z < -100) return -21 - 3 * ((-z - 100) / 56);
  if (z < -76) return -21 + 6 * ((z + 100) / 24);
  if (z < -60) return -15 + 6 * ((-76 - z) / 16);
  if (z < -44) return -9 + 6 * ((-60 - z) / 16);
  if (z < 0) return -9;
  return -9 - 7 * (z / 38);
}
const onBroadway = (x, z) => { const b = bwayX(z); return b !== null && Math.abs(x - b) <= 1.05; };

// ---- zones ------------------------------------------------------------------
const Z_NONE = 0, Z_PARK = 1, Z_PLAZA = 2, Z_LANDMARK = 3, Z_BATTERY = 4, Z_SPARK = 5, Z_MEMORIAL = 6, Z_BKPARK = 7, Z_PIER = 8, Z_TERMINAL = 9, Z_LAWN = 10, Z_WATER = 11, Z_PATH = 12, Z_REDSTEPS = 13;
const LAND = new Uint8Array(GRID.nx * GRID.nz), ZONE = new Uint8Array(GRID.nx * GRID.nz), HMAX = new Float32Array(GRID.nx * GRID.nz).fill(999);
const ROAD = new Uint8Array(GRID.nx * GRID.nz);        // 1 avenue cell, 2 street cell, 3 broadway, 4 crosswalk, 5 other asphalt
const mIdx = (x, z) => (Math.floor(x - GRID.x0)) * GRID.nz + Math.floor(z - GRID.z0);
const cellKey = (i, k) => i * GRID.nz + k;
function eachCellInRect(x0, z0, x1, z1, fn) {   // integer cell coords [x0,x1) × [z0,z1)
  for (let x = Math.ceil(x0); x < x1; x++) for (let z = Math.ceil(z0); z < z1; z++) {
    if (x < GRID.x0 || x >= GRID.x0 + GRID.nx || z < GRID.z0 || z >= GRID.z0 + GRID.nz) continue;
    fn(x, z, mIdx(x, z));
  }
}
const setZone = (x0, z0, x1, z1, code) => eachCellInRect(x0, z0, x1, z1, (x, z, id) => { ZONE[id] = code; });
const setHmax = (x0, z0, x1, z1, h) => eachCellInRect(x0, z0, x1, z1, (x, z, id) => { HMAX[id] = Math.min(HMAX[id], h); });
// cap heights inside a 2D corridor (segment A→B, half width w)
function corridor(xa, za, xb, zb, w, h) {
  const dx = xb - xa, dz = zb - za, L2 = dx * dx + dz * dz;
  const minx = Math.min(xa, xb) - w, maxx = Math.max(xa, xb) + w, minz = Math.min(za, zb) - w, maxz = Math.max(za, zb) + w;
  eachCellInRect(Math.floor(minx), Math.floor(minz), Math.ceil(maxx), Math.ceil(maxz), (x, z, id) => {
    const t = sat(((x + 0.5 - xa) * dx + (z + 0.5 - za) * dz) / L2);
    const px = xa + dx * t, pz = za + dz * t;
    if ((x + 0.5 - px) ** 2 + (z + 0.5 - pz) ** 2 <= w * w) HMAX[id] = Math.min(HMAX[id], h);
  });
}

// ---- landmarks & features (world coordinates) --------------------------------
const LM = {
  esb: { x: -6, z: -64, w: 4, d: 6 },
  chrysler: { x: 18, z: -80.5, w: 4, d: 5 },
  owtc: { x: -20, z: 34, w: 9, d: 9 },
  woolworth: { x: -15, z: 0.5, w: 4, d: 5 },
  municipal: { x: 6, z: -24.5, w: 4, d: 5 },
  metlife: { x: -0.5, z: -45.5, w: 3, d: 3 },
  rock: { x: -12, z: -89, w: 4, d: 4 },
  patricks: { x: -6, z: -85.5, w: 4, d: 3 },
  msg: { x: -18.5, z: -64, r: 2.1 },
  grandcentral: { x: 0, z: -80.5, w: 4, d: 5 },
  onetimes: { x: -13.5, z: -73.5 },
  cityhall: { x: -2, z: -12 },
  castleclinton: { x: -21, z: 48 },
  bow: { x: -11, z: -123 },
};
const CP = { x0: -14, z0: -155, x1: -4, z1: -101 };            // Central Park
const LAKE = { x0: -13.5, z0: -130, z1: -114 };                 // lake bounding box (shape defined in terrain)
const RES = { x0: -12.5, z0: -150, x1: -5.5, z1: -143 };        // reservoir
const TS = { x0: -22, z0: -100, x1: -14, z1: -77 };             // Times Square pedestrian area
const BB = { mx: 12, mz: -4, bx: 39, bz: 33 };                  // Brooklyn Bridge shore feet
const BB_DIR = (() => { const dx = BB.bx - BB.mx, dz = BB.bz - BB.mz, L = Math.hypot(dx, dz); return { x: dx / L, z: dz / L, L }; })();

function buildLayout() {
  // land masks
  for (let i = 0; i < GRID.nx; i++) for (let k = 0; k < GRID.nz; k++) {
    const x = GRID.x0 + i + 0.5, z = GRID.z0 + k + 0.5;
    LAND[i * GRID.nz + k] = landAt(x, z);
  }
  // parks
  setZone(CP.x0, CP.z0, CP.x1, CP.z1, Z_PARK);
  setZone(-30, -160, -28, -96, Z_SPARK);                  // Riverside Park strip
  setZone(-30, 44, 0, 54, Z_BATTERY);                    // the Battery
  setZone(-30, 40, -10, 44, Z_BATTERY);
  setZone(-8, -31, -4, -26, Z_SPARK);                    // Union Square
  setZone(-8, -47, -4, -43, Z_SPARK);                    // Madison Square
  setZone(-26, -99, -22, -88, Z_SPARK);                  // Times Square church square stub
  // landmark reservations
  const res = (o, pad = 0) => setZone(Math.floor(o.x - o.w / 2) - pad, Math.floor(o.z - o.d / 2) - pad, Math.ceil(o.x + o.w / 2) + pad, Math.ceil(o.z + o.d / 2) + pad, Z_LANDMARK);
  res(LM.esb); res(LM.chrysler); res(LM.woolworth); res(LM.municipal); res(LM.metlife); res(LM.rock); res(LM.patricks); res(LM.grandcentral);
  setZone(Math.floor(LM.msg.x - 2.5), -67, Math.ceil(LM.msg.x + 2.5), -61, Z_LANDMARK);
  setZone(-29, 29, -13, 39, Z_LANDMARK);                  // 1WTC superblock
  setZone(-29, 40, -13, 47, Z_MEMORIAL);                  // 9/11 memorial plaza
  setZone(-16, -84, -14, -77, Z_LANDMARK);                 // One Times Square
  setZone(-9, 33, -2, 39, Z_LANDMARK);                     // Staten Island Ferry terminal
  setZone(43, 43, 45, 45, Z_LANDMARK);                     // carousel pavilion (Brooklyn park)
  // Times Square plaza
  setZone(TS.x0, TS.z0, TS.x1, TS.z1, Z_PLAZA);
  setZone(-21, -95, -18, -92, Z_REDSTEPS);
  // bridge approach corridors (rotated rectangles in the bridge's local frame)
  for (let i = 0; i < GRID.nx; i++) for (let k = 0; k < GRID.nz; k++) {
    if (LAND[i * GRID.nz + k] !== 1 && LAND[i * GRID.nz + k] !== 2) continue;
    const l = BR.toLocal(GRID.x0 + i + 0.5, GRID.z0 + k + 0.5);
    if (Math.abs(l.z) <= 3.6 && ((l.x >= -45 && l.x <= -14) || (l.x >= 14 && l.x <= 45))) { ZONE[i * GRID.nz + k] = Z_LANDMARK; }
  }
  setZone(-7, -19, 3, -7, Z_SPARK);                      // City Hall Park (restore over corridor)
  // Brooklyn waterfront park + DUMBO
  setZone(36, 4, 46, 48, Z_BKPARK);
  // clearance around landmark silhouettes
  setHmax(-12, -72, 0, -56, 15);                          // around ESB
  setHmax(12, -86, 24, -74, 14);                          // around Chrysler
  setHmax(-30, 22, -12, 48, 30);                          // FiDi stays below 1WTC
  // view corridors from the harbour camera
  corridor(-33, 380, -19, -94, 2.3, 8);                   // camera → red steps
  corridor(-33, 380, -12, -77, 2.0, 10);                  // camera → 42nd St billboards
  corridor(-14, 60, -10, -110, 4.0, 9);                   // low-rise valley letting Central Park read
  corridor(LIB.x, LIB.z, LIB.x + 160 * Math.tan(19.8 * DEG), LIB.z - 160, 2.6, 10);   // torch sightline
}
