// Main Entrypoint: Builds Floating Voxel NYC Diorama, Isolates ?render=1 Mode, Wires Live Mode
import * as THREE from 'three';
import { VoxelPalette, VoxelGrid, createVoxelMaterials } from './voxel-engine.js';
import { LOOP_DURATION } from './layout.js';
import { createIslandPalette, buildFloatingIsland } from './island.js';
import { createCityPalette, buildCityFabric } from './city.js';
import { buildAllLandmarks } from './landmarks.js';
import { buildAtmosphere } from './atmosphere.js';
import { buildWaterAndFalls } from './water.js';
import { buildCityLife } from './life.js';
import { CAMERA_FOV, evalHarborOrbit, applySphericalPose } from './camera-loop.js';
import { mountLiveControlsAndUI } from './controls-ui.js';

// Injected by scripts/build.mjs (inline live-mode CSS string)
const LIVE_CSS = typeof __NYC_LIVE_CSS__ !== 'undefined' ? __NYC_LIVE_CSS__ : '';

const params = new URLSearchParams(window.location.search);
const IS_RENDER_MODE = params.get('render') === '1';

// 1. Canvas & WebGL2 Renderer
const canvas = document.createElement('canvas');
canvas.id = 'nyc-canvas';
document.body.style.margin = '0';
document.body.style.padding = '0';
document.body.style.overflow = 'hidden';
document.body.style.background = '#060d1f';
document.body.appendChild(canvas);

const initW = window.innerWidth || 1080;
const initH = window.innerHeight || 1080;

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: IS_RENDER_MODE,
});
// In ?render=1 mode use exact pixelRatio = 1 so supersampled viewport dimensions match bit-for-bit!
renderer.setPixelRatio(IS_RENDER_MODE ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(initW, initH, false);
canvas.style.width = '100vw';
canvas.style.height = '100vh';

// 2. Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CAMERA_FOV, initW / initH, 1.0, 1400);

// 3. Build Shared Voxel Materials & Master Voxel Volume (220 x 96 x 200)
const materials = createVoxelMaterials();
const mainPalette = new VoxelPalette();
const islandPal = createIslandPalette(mainPalette);
const cityPal = createCityPalette(mainPalette);

const mainGrid = new VoxelGrid(-74, 78, -48, 44, -96, 80, mainPalette, 1.0);

// Build floating island rock strata, roots, piers, seawalls, streets
buildFloatingIsland(mainGrid, islandPal);

// Build Manhattan graduated city blocks, rooftop water towers, fire escapes, DUMBO warehouses
const { rooftopSteamSpots } = buildCityFabric(mainGrid, cityPal);

// Build high-detail sub-voxel hero landmarks (also carves Central Park lake & places Times Square walls)
const landmarks = buildAllLandmarks(mainGrid, mainPalette, materials);

// Greedy-mesh the entire main island + city + Central Park + DUMBO volume into crisp AO-baked geometry!
const mainCityGroup = mainGrid.buildGroup(materials, { aoStrength: 0.45, name: 'nyc-floating-island' });
scene.add(mainCityGroup);
scene.add(landmarks.group);

// 4. Atmosphere, Blue-Hour Sky, Soft Shadows & Post-Processing
const rtW = IS_RENDER_MODE ? initW : Math.round(initW * renderer.getPixelRatio());
const rtH = IS_RENDER_MODE ? initH : Math.round(initH * renderer.getPixelRatio());
const atmosphere = buildAtmosphere(scene, renderer, camera, rtW, rtH, landmarks.torchPos, IS_RENDER_MODE);

// 5. Clipped GLSL Harbor Water, Spilling Waterfalls, Spray & Mist
const waterSystem = buildWaterAndFalls(scene, landmarks.torchPos);

// 6. Seamless 12-Second Animated City & Harbor Life
const cityLife = buildCityLife(scene, materials, {
  rooftopSteamSpots,
  billboards: landmarks.billboards,
  bridgeCurveY: landmarks.bridgeCurveY,
});

// Deterministic scene-pose helper for any time t in seconds
function poseSceneAt(t) {
  // Exact periodic wrapping modulo 12.0s so t=12 produces bit-identical inputs to t=0!
  const wrapped = ((t % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
  // Snap tiny floating-point epsilon near 12.0 back to exact 0.0
  const cleanT = Math.abs(wrapped - LOOP_DURATION) < 1e-9 || Math.abs(wrapped) < 1e-9 ? 0.0 : wrapped;
  const u = cleanT / LOOP_DURATION;

  const boatPositions = cityLife.update(u);
  waterSystem.update(u, boatPositions);
  atmosphere.update(u);
  return u;
}

if (IS_RENDER_MODE) {
  // STRICT RENDER MODE: zero UI, zero listeners, zero rAF loop!
  window.renderAt = function renderAt(t) {
    const u = poseSceneAt(Number(t) || 0);
    const pose = evalHarborOrbit(u);
    camera.clearViewOffset();
    applySphericalPose(camera, pose.target, pose.yaw, pose.pitch, pose.distance);
    camera.updateMatrixWorld(true);
    atmosphere.renderDeterministic();
    // Ensure GPU finishes presenting before synchronous capture
    renderer.getContext().finish();
  };

  // Warm up shaders & render initial deterministic frame at t=0
  window.renderAt(0);
  window.__sceneReady = true;
} else {
  // LIVE INTERACTIVE MODE: full keyboard/mouse/touch navigation + editorial POI panel + smooth loop
  const controls = mountLiveControlsAndUI({
    camera,
    canvas,
    scene,
    cssText: LIVE_CSS,
    onResize(w, h) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      atmosphere.resize(Math.round(w * dpr), Math.round(h * dpr));
    },
  });

  // Expose helper for live testing/inspection without affecting normal playback
  window.__sceneReady = true;

  let prevNow = performance.now();
  let simTime = 0;

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - prevNow) / 1000));
    prevNow = now;
    simTime += dt;

    poseSceneAt(simTime);
    controls.update(dt, simTime);
    atmosphere.composer.render();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
