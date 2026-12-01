// Spatial master plan & coordinate geometry for Floating Voxel NYC Diorama
// Coordinate convention:
//   Y = up (water surface = 0.0; Manhattan street level = 3; island rock extends down to ~-46)
//   +Z = South (New York Harbor foreground toward initial camera)
//   -Z = North (Midtown -> Central Park toward back)
//   -X = West (Hudson River, Liberty Island in foreground-west)
//   +X = East (East River, Brooklyn Bridge, Brooklyn / DUMBO waterfront)

import { clamp, lerp, smoothRange } from './prng.js';

export const WATER_Y = 0.0;
export const STREET_Y = 3;
export const LOOP_DURATION = 12.0;

// Signed / boolean footprint helpers for Manhattan peninsula
export function manhattanBounds(z) {
  if (z < -88 || z > 42) return null;

  // Tapered southern tip (Battery Park): z from +14 to +42
  if (z > 14) {
    const t = (z - 14) / 28;
    const curve = Math.pow(1 - t * t, 0.56);
    const centerX = lerp(-2.0, -3.5, t);
    const halfW = 21.5 * curve;
    if (halfW < 1.2) return null;
    return { west: centerX - halfW, east: centerX + halfW };
  }

  // Mid-Manhattan & Central Park: z from -88 to +14
  const northT = clamp((-z - 40) / 48, 0, 1);
  const west = lerp(-23.5, -21.0, northT) + Math.sin(z * 0.045) * 1.1;
  const east = lerp(19.5, 20.5, northT) + Math.cos(z * 0.04) * 1.0;
  return { west, east };
}

export function isInManhattan(x, z, margin = 0) {
  const b = manhattanBounds(z);
  if (!b) return false;
  return x >= b.west + margin && x <= b.east - margin;
}

// Brooklyn / DUMBO waterfront bank on the far (+X) side of the East River
export function brooklynBounds(z) {
  if (z < -22 || z > 44) return null;
  const t = (z + 22) / 66;
  const riverEdge = 51.5 + Math.sin(t * Math.PI) * 2.2 + (t > 0.68 ? (t - 0.68) * 13 : 0);
  const outerEdge = 75.0 - Math.pow(Math.abs(t - 0.48) * 1.6, 2.2) * 17;
  if (outerEdge - riverEdge < 3) return null;
  return { west: riverEdge, east: outerEdge };
}

export function isInBrooklyn(x, z, margin = 0) {
  const b = brooklynBounds(z);
  if (!b) return false;
  return x >= b.west + margin && x <= b.east - margin;
}

// Liberty Island out in the foreground harbor (-X, +Z) — well inside 1:1 square frame across 40° sweep
export const LIBERTY = {
  cx: -39,
  cz: 52,
  islandRadius: 10.5,
  groundY: 3,
};

export function isInLibertyIsland(x, z, margin = 0) {
  const dx = x - LIBERTY.cx;
  const dz = z - LIBERTY.cz;
  const rx = (LIBERTY.islandRadius - margin) * 1.04;
  const rz = (LIBERTY.islandRadius - margin) * 0.94;
  return (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz) <= 1.0;
}

// Floating island outer basin boundary (water + cliff boundary)
export function islandBasinSDF(x, z) {
  const normZ = clamp((z + 92) / 164, 0, 1);

  let westLip = -44 - Math.sin(normZ * Math.PI) * 19;
  const dLib = Math.hypot(x - LIBERTY.cx, z - LIBERTY.cz);
  if (z > 28) {
    westLip -= smoothRange(28, 54, z) * 5;
  }

  let eastLip = 45 + Math.sin(clamp((z + 75) / 145, 0, 1) * Math.PI) * 35;
  if (z < -26) {
    eastLip = lerp(43, 35, clamp((-z - 26) / 66, 0, 1));
  }

  const frontCurve = 71.5 - Math.pow((x + 4) / 76, 2) * 17.5 + Math.sin(x * 0.11) * 2.0;
  const backCurve = -91.5 + Math.pow((x + 2) / 42, 2) * 9.0 + Math.cos(x * 0.14) * 1.6;

  const dWest = westLip - x;
  const dEast = x - eastLip;
  const dFront = z - frontCurve;
  const dBack = backCurve - z;

  const maxD = Math.max(dWest, dEast, dFront, dBack);
  const organic = Math.sin(x * 0.13 + z * 0.09) * 1.5 + Math.cos(x * 0.07 - z * 0.12) * 1.3;
  const libRoom = dLib - 18.0;
  return Math.min(maxD + organic, libRoom);
}

// Key Landmark Coordinates — spaced cleanly so ALL 5 silhouettes separate across the entire 40° orbit!
// Left-to-right from Harbor: Liberty (-39,52) -> One WTC (-11,17) -> Empire State (+2,-23) -> Chrysler (+15,-31) -> Brooklyn Bridge (+28..44,19)
export const LANDMARKS = {
  liberty: { x: LIBERTY.cx, y: LIBERTY.groundY, z: LIBERTY.cz },
  oneWTC: { x: -11, y: STREET_Y, z: 17, clearR: 8.5 },
  empireState: { x: 2, y: STREET_Y, z: -23, clearR: 8.5 },
  chrysler: { x: 15, y: STREET_Y, z: -31, clearR: 7.0 },
  timesSquare: { x: -14, y: STREET_Y, z: -37, clearR: 8.5 },
  brooklynBridge: {
    z: 19,
    xManhattan: 19,
    xTowerWest: 28,
    xTowerEast: 44,
    xBrooklyn: 54,
    deckY: 11.8,
  },
  dumbo: { x: 62, y: STREET_Y, z: 11 },
  centralPark: {
    x0: -13,
    x1: 12,
    z0: -83,
    z1: -49,
    lakeX: -1,
    lakeZ: -64,
    bowBridgeX: -1,
    bowBridgeZ: -64,
  },
};

export const AVENUES_X = [-18, -10, -2, 6, 14];
export const STREETS_Z = [-46, -34, -22, -10, 2, 13, 24, 33];

export function broadwayX(z) {
  return -14 + ((z + 37) / 73) * 11.0;
}

export function isOnBroadway(x, z) {
  if (z < -47 || z > 34) return false;
  return Math.abs(x - broadwayX(z)) <= 1.7;
}

export function isInTimesSquarePlaza(x, z) {
  const bx = broadwayX(z);
  return z >= -43 && z <= -30 && Math.abs(x - bx) <= 5.0;
}

export function isInCentralPark(x, z) {
  const cp = LANDMARKS.centralPark;
  return x >= cp.x0 && x <= cp.x1 && z >= cp.z0 && z <= cp.z1;
}

export function isManhattanRoad(x, z) {
  if (!isInManhattan(x, z, 1)) return false;
  if (isInCentralPark(x, z)) return false;
  if (isOnBroadway(x, z)) return true;
  for (const ax of AVENUES_X) {
    if (Math.abs(x - ax) <= 1.0 && z >= -84 && z <= 35) return true;
  }
  for (const sz of STREETS_Z) {
    if (Math.abs(z - sz) <= 1.0) return true;
  }
  return false;
}

// Waterfall spill locations along the basin cliff lip
export const WATERFALLS = [
  // Broad foreground harbor cascades
  { x0: -25, x1: -9,  z: 69.5, dir: 'front', width: 16, drop: 30, strength: 1.0 },
  { x0: -3,  x1: 15,  z: 68.5, dir: 'front', width: 18, drop: 32, strength: 1.05 },
  { x0: 21,  x1: 35,  z: 64.5, dir: 'front', width: 14, drop: 28, strength: 0.9 },
  // Thinner western Hudson side cascades
  { z0: 12, z1: 22, x: -62.5, dir: 'west', width: 10, drop: 24, strength: 0.65 },
  { z0: -28, z1: -20, x: -60.0, dir: 'west', width: 8, drop: 22, strength: 0.55 },
  // Thinner eastern side cascade south of Brooklyn
  { z0: 42, z1: 50, x: 58.0, dir: 'east', width: 8, drop: 22, strength: 0.55 },
];
