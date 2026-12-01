// ============================================================
// Camera Rig, Seamless 12-Second Harbor Orbit Loop & 10 POIs
// Supports both deterministic ?render=1 posing and damped live exploration
// with shortest-arc yaw & logarithmic zoom fly-to transitions.
// ============================================================
import * as THREE from 'three';
import { clamp, lerp } from './rng.js';
import {
  STREET_Y, LIBERTY_POS, OWTC_POS, BRIDGE_Z, BRIDGE_T1, BRIDGE_T2,
  ESB_POS, CHRYSLER_POS, TIMES_SQ_POS, BOW_BRIDGE,
} from './layout.js';

export const LOOP_DURATION = 12.0;

// Overview base pose: looking in from New York Harbor (South-Southwest)
// Framing Liberty Island (front-left), One WTC & FiDi (center), Brooklyn Bridge (right),
// Empire State & Chrysler (Midtown depth), and the floating rock underside + waterfalls.
export const OVERVIEW_BASE = {
  target: new THREE.Vector3(3.0, 12.0, 6.0),
  yaw: 0.08,         // Harbor approach: Liberty & torch stay cleanly clear of skyline across full 39° sweep
  pitch: 0.27,       // Raised oblique diorama angle showing skyline depth AND jagged rock underside + waterfalls
  dist: 288.0,       // Fits Statue of Liberty, tallest spires, East River span & jagged rock underside inside 1:1 square
};

// All 10 Points of Interest (keys 1-9, 0)
export const POIS = [
  {
    id: 'overview',
    key: '1',
    name: 'Overview (Harbor)',
    district: 'New York Harbor',
    blurb: 'Harbor approach framing Liberty Island, Lower Manhattan, the East River span, and Midtown crowns.',
    target: [OVERVIEW_BASE.target.x, OVERVIEW_BASE.target.y, OVERVIEW_BASE.target.z],
    yaw: OVERVIEW_BASE.yaw,
    pitch: OVERVIEW_BASE.pitch,
    dist: OVERVIEW_BASE.dist,
    resumeOrbit: true,
  },
  {
    id: 'liberty',
    key: '2',
    name: 'Statue of Liberty',
    district: 'Liberty Island',
    blurb: 'Oxidized copper sculpture with seven-ray crown, tablet, and lit torch atop Fort Wood’s star walls.',
    target: [LIBERTY_POS.x, STREET_Y + 23, LIBERTY_POS.z],
    yaw: 0.30,
    pitch: 0.20,
    dist: 64,
  },
  {
    id: 'waterfalls',
    key: '3',
    name: 'Harbor Waterfalls',
    district: 'Floating Island Rim',
    blurb: 'Harbor waters pouring in broad ribbons over layered Manhattan schist, brown soil, pale stone ledges, and mist.',
    target: [-2, -11, 78],
    yaw: -0.14,
    pitch: 0.14,
    dist: 122,
  },
  {
    id: 'lowermanhattan',
    key: '4',
    name: 'Lower Manhattan / One WTC',
    district: 'Financial District',
    blurb: 'Square glass podium rising into tapered triangular crystal facets and a slender lit antenna.',
    target: [OWTC_POS.x, STREET_Y + 34, OWTC_POS.z],
    yaw: -0.44,
    pitch: 0.25,
    dist: 108,
  },
  {
    id: 'brooklynbridge',
    key: '5',
    name: 'Brooklyn Bridge',
    district: 'East River',
    blurb: 'Paired open Gothic stone arches, elevated promenade with pedestrians, catenary cables, and amber lights.',
    target: [(BRIDGE_T1 + BRIDGE_T2) * 0.5, STREET_Y + 14, BRIDGE_Z],
    yaw: 0.36,
    pitch: 0.24,
    dist: 70,
  },
  {
    id: 'dumbo',
    key: '6',
    name: 'DUMBO Waterfront',
    district: 'Brooklyn',
    blurb: 'Historic brick warehouses, cobbled DUMBO streets, rooftop water towers, and Brooklyn Bridge Park.',
    target: [59, STREET_Y + 10, 18],
    yaw: 0.88,
    pitch: 0.30,
    dist: 72,
  },
  {
    id: 'empirestate',
    key: '7',
    name: 'Empire State Building',
    district: 'Midtown South',
    blurb: 'Limestone Art Deco shaft with vertical window bands, stepped shoulders, lit crown, and mooring mast.',
    target: [ESB_POS.x, STREET_Y + 43, ESB_POS.z],
    yaw: -0.34,
    pitch: 0.24,
    dist: 122,
  },
  {
    id: 'chrysler',
    key: '8',
    name: 'Chrysler Building',
    district: 'Midtown East',
    blurb: 'Terraced stainless-steel sunburst arches, stacked triangular windows, and narrow needle spire.',
    target: [CHRYSLER_POS.x, STREET_Y + 39, CHRYSLER_POS.z],
    yaw: 0.46,
    pitch: 0.25,
    dist: 106,
  },
  {
    id: 'timessquare',
    key: '9',
    name: 'Times Square',
    district: 'Midtown West',
    blurb: 'Broadway diagonal carving through the grid with glowing TKTS red steps, changing billboards, and cabs.',
    target: [TIMES_SQ_POS.x, STREET_Y + 6, TIMES_SQ_POS.z - 2],
    yaw: -0.28,
    pitch: 1.06,
    dist: 42,
  },
  {
    id: 'centralpark',
    key: '0',
    name: 'Central Park (Bow Bridge)',
    district: 'Upper Manhattan',
    blurb: 'Layered autumn foliage, curving lantern-lit paths, winding lake, and the pale arch of Bow Bridge.',
    target: [BOW_BRIDGE.x, STREET_Y + 4, BOW_BRIDGE.z],
    yaw: 2.86, // Looking south-southwest over Bow Bridge & autumn trees toward the glowing Midtown skyline!
    pitch: 0.50,
    dist: 58,
  },
];

// Deterministic seamless 12-second harbor orbit pose (matching position AND velocity at t=0 and t=12)
// Sweeps ~39 degrees total (+/- 0.34 rad) with subtle push-in and pullback, visibly moving from frame 0.
export function orbitPoseAt(t) {
  const loop = ((t % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION / LOOP_DURATION;
  const a = loop * Math.PI * 2;
  return {
    targetX: OVERVIEW_BASE.target.x + 2.5 * Math.sin(a),
    targetY: OVERVIEW_BASE.target.y + 1.2 * Math.sin(a),
    targetZ: OVERVIEW_BASE.target.z + 2.0 * (Math.cos(a) - 1.0),
    yaw: OVERVIEW_BASE.yaw + 0.34 * Math.sin(a), // ~39 deg total sweep; max velocity at t=0
    pitch: OVERVIEW_BASE.pitch + 0.025 * Math.sin(a - 0.5),
    dist: OVERVIEW_BASE.dist - 12.0 * Math.cos(a) + 4.5 * Math.sin(a * 2.0),
  };
}

export function shortestAngleDelta(from, to) {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function applySphericalCamera(camera, pose) {
  const cosP = Math.cos(pose.pitch);
  const sinP = Math.sin(pose.pitch);
  const sinY = Math.sin(pose.yaw);
  const cosY = Math.cos(pose.yaw);
  camera.position.set(
    pose.targetX + pose.dist * cosP * sinY,
    pose.targetY + pose.dist * sinP,
    pose.targetZ + pose.dist * cosP * cosY
  );
  camera.lookAt(pose.targetX, pose.targetY, pose.targetZ);
}

// ============================================================
// Interactive Camera Controller (live mode only)
// ============================================================
export class LiveCameraController {
  constructor(camera) {
    this.camera = camera;
    const init = orbitPoseAt(0);
    // Current smoothed state
    this.cur = { ...init };
    // Desired target state (damped toward)
    this.goal = { ...init };

    this.autoOrbit = true;
    this.orbitTime = 0;
    this.orbitOrigin = { ...init }; // allows resuming auto-orbit smoothly from ANY pose
    this.orbitBasePhase = 0;

    // Active fly-to transition
    this.fly = null;
    this.activePoiId = 'overview';

    // Clamp bounds for focus target over the island
    this.bounds = {
      minX: -62, maxX: 74,
      minY: -18, maxY: 85,
      minZ: -92, maxZ: 88,
      minPitch: 0.08, maxPitch: 1.38,
      minDist: 22, maxDist: 330,
    };

    // Panel frustum offset (pixels shifted to keep diorama centered in unobstructed area)
    this.viewOffsetPx = 0;
    this.targetViewOffsetPx = 0;
  }

  setPanelOffset(px) {
    this.targetViewOffsetPx = px;
  }

  clampGoal() {
    this.goal.targetX = clamp(this.goal.targetX, this.bounds.minX, this.bounds.maxX);
    this.goal.targetY = clamp(this.goal.targetY, this.bounds.minY, this.bounds.maxY);
    this.goal.targetZ = clamp(this.goal.targetZ, this.bounds.minZ, this.bounds.maxZ);
    this.goal.pitch = clamp(this.goal.pitch, this.bounds.minPitch, this.bounds.maxPitch);
    this.goal.dist = clamp(this.goal.dist, this.bounds.minDist, this.bounds.maxDist);
  }

  breakAutoOrbit() {
    if (this.autoOrbit) {
      this.autoOrbit = false;
      this.goal = { ...this.cur };
    }
    this.fly = null;
  }

  toggleAutoOrbit() {
    if (this.autoOrbit) {
      this.autoOrbit = false;
      this.goal = { ...this.cur };
      return false;
    } else {
      // Resume smoothly from the CURRENT pose without jumping!
      this.fly = null;
      this.autoOrbit = true;
      this.orbitTime = 0;
      this.orbitOrigin = { ...this.cur };
      return true;
    }
  }

  flyToPoi(poi, duration = 1.75) {
    this.autoOrbit = false;
    this.activePoiId = poi.id;
    const from = { ...this.cur };
    const to = {
      targetX: poi.target[0],
      targetY: poi.target[1],
      targetZ: poi.target[2],
      yaw: from.yaw + shortestAngleDelta(from.yaw, poi.yaw),
      pitch: poi.pitch,
      dist: poi.dist,
    };
    this.fly = {
      from,
      to,
      elapsed: 0,
      duration,
      resumeOrbit: !!poi.resumeOrbit,
    };
  }

  flyToPoint(pt) {
    this.breakAutoOrbit();
    const from = { ...this.cur };
    const targetDist = clamp(from.dist * 0.62, 34, 145);
    this.fly = {
      from,
      to: {
        targetX: clamp(pt.x, this.bounds.minX, this.bounds.maxX),
        targetY: clamp(pt.y, this.bounds.minY, this.bounds.maxY),
        targetZ: clamp(pt.z, this.bounds.minZ, this.bounds.maxZ),
        yaw: from.yaw,
        pitch: clamp(from.pitch, 0.16, 0.95),
        dist: targetDist,
      },
      elapsed: 0,
      duration: 1.25,
      resumeOrbit: false,
    };
  }

  // Pan horizontally along camera ground-projected forward & right axes
  panLocal(rightDelta, forwardDelta) {
    this.breakAutoOrbit();
    const sinY = Math.sin(this.goal.yaw);
    const cosY = Math.cos(this.goal.yaw);
    // Right vector in XZ is (cosY, -sinY); Forward into screen is (-sinY, -cosY)
    this.goal.targetX += cosY * rightDelta - sinY * forwardDelta;
    this.goal.targetZ += -sinY * rightDelta - cosY * forwardDelta;
    this.clampGoal();
  }

  orbitDelta(dYaw, dPitch) {
    this.breakAutoOrbit();
    this.goal.yaw += dYaw;
    this.goal.pitch += dPitch;
    this.clampGoal();
  }

  elevateDelta(dY) {
    this.breakAutoOrbit();
    this.goal.targetY += dY;
    this.clampGoal();
  }

  zoomFactor(factor, cursorWorldPoint = null) {
    this.breakAutoOrbit();
    const oldDist = this.goal.dist;
    const newDist = clamp(oldDist * factor, this.bounds.minDist, this.bounds.maxDist);
    if (cursorWorldPoint && Math.abs(newDist - oldDist) > 1e-4) {
      const pull = 1 - newDist / oldDist;
      this.goal.targetX = lerp(this.goal.targetX, cursorWorldPoint.x, pull * 0.55);
      this.goal.targetZ = lerp(this.goal.targetZ, cursorWorldPoint.z, pull * 0.55);
    }
    this.goal.dist = newDist;
    this.clampGoal();
  }

  update(dt, viewportW, viewportH) {
    const safeDt = Math.min(dt, 0.1);

    if (this.fly) {
      this.fly.elapsed += safeDt;
      const raw = clamp(this.fly.elapsed / this.fly.duration, 0, 1);
      // Quintic ease-in-out
      const e = raw < 0.5
        ? 16 * raw * raw * raw * raw * raw
        : 1 - Math.pow(-2 * raw + 2, 5) / 2;

      const f = this.fly.from;
      const to = this.fly.to;
      this.cur.targetX = lerp(f.targetX, to.targetX, e);
      this.cur.targetY = lerp(f.targetY, to.targetY, e);
      this.cur.targetZ = lerp(f.targetZ, to.targetZ, e);
      this.cur.yaw     = lerp(f.yaw, to.yaw, e);
      this.cur.pitch   = lerp(f.pitch, to.pitch, e);
      // Logarithmic zoom easing (feels perceptually uniform across huge distance ratios)
      this.cur.dist    = Math.exp(lerp(Math.log(f.dist), Math.log(to.dist), e));
      this.goal = { ...this.cur };

      if (raw >= 1) {
        const resume = this.fly.resumeOrbit;
        this.fly = null;
        if (resume) {
          this.autoOrbit = true;
          this.orbitTime = 0;
          this.orbitOrigin = { ...this.cur };
        }
      }
    } else if (this.autoOrbit) {
      this.orbitTime = (this.orbitTime + safeDt) % LOOP_DURATION;
      const a = (this.orbitTime / LOOP_DURATION) * Math.PI * 2;
      // Gentle periodic sweep relative to orbitOrigin (matches exact harbor loop when at overview!)
      const isOverviewOrigin = Math.abs(this.orbitOrigin.dist - OVERVIEW_BASE.dist) < 20 &&
                               Math.abs(this.orbitOrigin.targetX - OVERVIEW_BASE.target.x) < 12;
      if (isOverviewOrigin) {
        const p = orbitPoseAt(this.orbitTime);
        this.cur = p;
        this.goal = { ...p };
      } else {
        // Resumed from a custom pose: smooth continuous orbit around current focus!
        this.cur.targetX = this.orbitOrigin.targetX;
        this.cur.targetY = this.orbitOrigin.targetY;
        this.cur.targetZ = this.orbitOrigin.targetZ;
        this.cur.yaw     = this.orbitOrigin.yaw + 0.35 * Math.sin(a);
        this.cur.pitch   = this.orbitOrigin.pitch + 0.022 * Math.sin(a);
        this.cur.dist    = this.orbitOrigin.dist * (1.0 - 0.045 * Math.sin(a * 0.5));
        this.goal = { ...this.cur };
      }
    } else {
      // Exponential damping toward manual goal
      const alpha = 1 - Math.exp(-10.5 * safeDt);
      this.cur.targetX = lerp(this.cur.targetX, this.goal.targetX, alpha);
      this.cur.targetY = lerp(this.cur.targetY, this.goal.targetY, alpha);
      this.cur.targetZ = lerp(this.cur.targetZ, this.goal.targetZ, alpha);
      this.cur.yaw     = lerp(this.cur.yaw,     this.goal.yaw,     alpha);
      this.cur.pitch   = lerp(this.cur.pitch,   this.goal.pitch,   alpha);
      this.cur.dist    = Math.exp(lerp(Math.log(this.cur.dist), Math.log(this.goal.dist), alpha));
    }

    // Smooth camera frustum offset when POI side panel opens/closes on desktop
    const offAlpha = 1 - Math.exp(-11.0 * safeDt);
    this.viewOffsetPx = lerp(this.viewOffsetPx, this.targetViewOffsetPx, offAlpha);
    if (Math.abs(this.viewOffsetPx) > 0.25 && viewportW > 0 && viewportH > 0) {
      // Shift view window right so rendered diorama shifts left into the open area
      this.camera.setViewOffset(viewportW, viewportH, this.viewOffsetPx * 0.5, 0, viewportW, viewportH);
    } else {
      this.camera.clearViewOffset();
    }

    applySphericalCamera(this.camera, this.cur);
  }
}
