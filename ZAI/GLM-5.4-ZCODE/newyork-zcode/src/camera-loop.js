// Seamless 12-Second Harbor Camera Orbit & Authoritative 10-POI Catalog
import * as THREE from 'three';
import { LANDMARKS } from './layout.js';

export const CAMERA_FOV = 34;

// Base Harbor overview pose: looks in from New York Harbor (+Z, slightly West)
// Keeps Statue of Liberty, tallest spires, Brooklyn Bridge/DUMBO, and full jagged rock underside + waterfalls
// comfortably framed inside the 1:1 square across the entire 40° sweep!
export const OVERVIEW_POSE = {
  target: new THREE.Vector3(3.0, 5.5, 4.0),
  baseYaw: -0.04,     // Sweeps -22.3 deg to +17.7 deg (exact 40.0 deg total) => all 5 silhouettes cleanly separated at EVERY frame!
  sweepAmp: 0.349066, // 20 deg each side => exact 40.0 deg total sweep!
  basePitch: 0.375,   // ~21.5 deg raised view showing rock strata, waterfalls & deep Manhattan grid
  pitchAmp: 0.024,
  baseDist: 284.0,
  distAmp: 15.0,
};

/**
 * Evaluate exact C-infinity seamless camera pose at normalized loop phase u in [0, 1).
 * Guaranteed: pose(0) === pose(1) in both position and velocity, with immediate motion at frame 0!
 */
export function evalHarborOrbit(u) {
  const TAU = Math.PI * 2;
  const ang = u * TAU;
  // sin(0) = 0 with maximum derivative at u=0 => visible motion from frame 1, exact seam match at u=1!
  const yaw = OVERVIEW_POSE.baseYaw + OVERVIEW_POSE.sweepAmp * Math.sin(ang);
  const pitch = OVERVIEW_POSE.basePitch + OVERVIEW_POSE.pitchAmp * Math.sin(ang - 0.45);
  // Subtle push-in & pullback (periodic cosine)
  const distance = OVERVIEW_POSE.baseDist - OVERVIEW_POSE.distAmp * Math.sin(ang + 0.55);

  const target = OVERVIEW_POSE.target.clone();
  // Tiny horizontal target drift to keep all 4 silhouettes balanced through the 40 deg arc
  target.x += Math.sin(ang) * 2.5;
  return { target, yaw, pitch, distance };
}

export function applySphericalPose(camera, target, yaw, pitch, distance) {
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  camera.position.set(
    target.x + distance * cosP * sinY,
    target.y + distance * sinP,
    target.z + distance * cosP * cosY
  );
  camera.lookAt(target);
}

// 10 Points of Interest (keys 1-9, 0)
export const POIS = [
  {
    id: 'overview',
    key: '1',
    name: 'Overview (Harbor)',
    zone: 'New York Harbor',
    meta: '40° Harbor Orbit',
    desc: 'Panoramic blue-hour view looking in from New York Harbor across Liberty Island, Lower Manhattan, the Brooklyn Bridge, and Midtown.',
    target: [3.0, 5.5, 4.0],
    yaw: -0.04,
    pitch: 0.375,
    distance: 284,
    resumeOrbit: true,
  },
  {
    id: 'liberty',
    key: '2',
    name: 'Statue of Liberty',
    zone: 'Liberty Island',
    meta: 'Fort Wood · Copper',
    desc: 'Oxidized copper figure with seven-ray crown, tablet, and raised torch atop her granite pedestal inside Fort Wood’s star walls.',
    target: [LANDMARKS.liberty.x, 15.5, LANDMARKS.liberty.z],
    yaw: 0.34,
    pitch: 0.24,
    distance: 52,
  },
  {
    id: 'waterfalls',
    key: '3',
    name: 'Harbor Waterfalls',
    zone: 'Southern Cliff Lip',
    meta: 'Schist Strata · Mist',
    desc: 'Broad harbor cascades spilling over layered Manhattan schist, weathered soil, pale fractured veins, and a jagged underside.',
    target: [2.0, -9.0, 62.0],
    yaw: -0.18,
    pitch: 0.14,
    distance: 105,
  },
  {
    id: 'one-wtc',
    key: '4',
    name: 'Lower Manhattan / One WTC',
    zone: 'Financial District',
    meta: 'Tapered Glass · Spire',
    desc: 'Square base rising into eight tapered triangular glass faces and a slender antenna above the tight Financial District canyons.',
    target: [LANDMARKS.oneWTC.x + 2, 30.0, LANDMARKS.oneWTC.z + 2],
    yaw: -0.46,
    pitch: 0.28,
    distance: 92,
  },
  {
    id: 'brooklyn-bridge',
    key: '5',
    name: 'Brooklyn Bridge',
    zone: 'East River Span',
    meta: 'Gothic Arches · Stays',
    desc: 'Twin granite towers with paired open Gothic arches, timber promenade, looping suspension cables, vertical hangers, and diagonal stays.',
    target: [36.0, 17.5, LANDMARKS.brooklynBridge.z],
    yaw: -0.44,
    pitch: 0.24,
    distance: 72,
  },
  {
    id: 'dumbo',
    key: '6',
    name: 'DUMBO Waterfront',
    zone: 'Brooklyn Bank',
    meta: 'Brick Lofts · Cobbles',
    desc: 'Red-brick industrial warehouses, cobbled DUMBO streets, and the autumn waterfront park framing the Brooklyn Bridge approach.',
    target: [58.0, 9.5, 13.0],
    yaw: -0.78,
    pitch: 0.30,
    distance: 62,
  },
  {
    id: 'empire-state',
    key: '7',
    name: 'Empire State Building',
    zone: 'Midtown South',
    meta: 'Art Deco · Lit Crown',
    desc: 'Limestone shaft with recessed vertical window bands, stepped Art Deco shoulders, illuminated gold crown, and slender mooring mast.',
    target: [LANDMARKS.empireState.x, 36.0, LANDMARKS.empireState.z],
    yaw: 0.34,
    pitch: 0.25,
    distance: 92,
  },
  {
    id: 'chrysler',
    key: '8',
    name: 'Chrysler Building',
    zone: 'Midtown East',
    meta: 'Silver Crown · Spire',
    desc: 'Art Deco tower crowned with gleaming terraced stainless-steel arches, stacked glowing triangular sunburst windows, and needle spire.',
    target: [LANDMARKS.chrysler.x, 36.0, LANDMARKS.chrysler.z],
    yaw: 0.52,
    pitch: 0.26,
    distance: 80,
  },
  {
    id: 'times-square',
    key: '9',
    name: 'Times Square',
    zone: 'Broadway Bowtie',
    meta: 'TKTS Steps · LEDs',
    desc: 'Broadway’s diagonal carving through Midtown with glowing red TKTS bleachers, animated billboard panels, plaza walkers, and yellow cabs.',
    target: [LANDMARKS.timesSquare.x, 9.5, LANDMARKS.timesSquare.z - 1.5],
    yaw: 0.16,
    pitch: 0.56,
    distance: 32,
  },
  {
    id: 'central-park',
    key: '0',
    name: 'Central Park (Bow Bridge)',
    zone: 'Upper Manhattan',
    meta: 'Fall Foliage · Lake',
    desc: 'Elongated autumn oasis of crimson and gold foliage, curving paths, a quiet lake, and the pale limestone arch of Bow Bridge.',
    target: [LANDMARKS.centralPark.bowBridgeX, 5.5, LANDMARKS.centralPark.bowBridgeZ],
    yaw: -2.42,
    pitch: 0.56,
    distance: 52,
  },
];
