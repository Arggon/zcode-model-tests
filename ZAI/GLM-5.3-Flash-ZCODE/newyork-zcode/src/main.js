// ============================================================
// Main Entrypoint: Scene Assembly, Post-Processing (ACES + Restrained Bloom
// + MSAA), Deterministic ?render=1 Mode (window.renderAt(t)) & Live Mode
// ============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { VoxelGrid } from './voxel.js';
import { buildIsland } from './layout.js';
import {
  buildEmpireState, buildChrysler, buildOneWTC,
  buildBrooklynBridge, buildBrooklynBridgeCables,
  buildLibertyIsland, buildStatueOfLibertyMesh,
  buildTimesSquare, buildTimesSquareScreens,
  buildCentralPark, buildDumboWaterfront,
} from './landmarks.js';
import { buildCityFabric } from './city.js';
import { buildWaterSystem } from './water.js';
import { buildLifeSystems } from './life.js';
import { buildAtmosphere } from './atmosphere.js';
import {
  LOOP_DURATION, orbitPoseAt, applySphericalCamera, LiveCameraController,
} from './camera.js';
import { mountLiveUI } from './ui.js';

const params = new URLSearchParams(window.location.search);
const RENDER_MODE = params.get('render') === '1';

// 1. Renderer setup (clean AA, ACES Filmic, preserveDrawingBuffer in render mode)
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: RENDER_MODE,
});
renderer.setPixelRatio(RENDER_MODE ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

// 2. Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 1.0, 1200);

// 3. Build Voxel World (deterministic grid)
const GRID_BOUNDS = { minX: -74, maxX: 86, minY: -46, maxY: 102, minZ: -102, maxZ: 94 };
const grid = new VoxelGrid(
  GRID_BOUNDS.minX, GRID_BOUNDS.maxX,
  GRID_BOUNDS.minY, GRID_BOUNDS.maxY,
  GRID_BOUNDS.minZ, GRID_BOUNDS.maxZ
);

buildIsland(grid);
const { steamVents } = buildCityFabric(grid);
buildDumboWaterfront(grid);
const lakeCells = buildCentralPark(grid);
buildTimesSquare(grid);
buildLibertyIsland(grid);
buildOneWTC(grid);
buildBrooklynBridge(grid);
buildEmpireState(grid);
buildChrysler(grid);

const voxelMeshes = grid.buildMeshes();
const worldGroup = new THREE.Group();
worldGroup.add(voxelMeshes.matteMesh, voxelMeshes.glassMesh, voxelMeshes.emissiveMesh);

// Add high-detail sub-voxel Statue of Liberty, Brooklyn Bridge cables, and Times Square animated screens
const libertyStatue = buildStatueOfLibertyMesh();
worldGroup.add(libertyStatue.group);
worldGroup.add(buildBrooklynBridgeCables());
const tsScreens = buildTimesSquareScreens();
worldGroup.add(tsScreens.group);

scene.add(worldGroup);

// 4. Water, Waterfalls, Life Systems & Blue-Hour Atmosphere
const waterSystem = buildWaterSystem(GRID_BOUNDS, lakeCells);
scene.add(waterSystem.group);

const lifeSystem = buildLifeSystems(steamVents);
scene.add(lifeSystem.group);

buildAtmosphere(scene, renderer, libertyStatue.torchWorldPos);

// 5. Deterministic Post-Processing Pipeline (MSAA RenderTarget + Restrained Bloom + ACES Output)
function createComposer(w, h) {
  const pr = RENDER_MODE ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const rt = new THREE.WebGLRenderTarget(Math.floor(w * pr), Math.floor(h * pr), {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const comp = new EffectComposer(renderer, rt);
  comp.setPixelRatio(pr);
  comp.setSize(w, h);

  const renderPass = new RenderPass(scene, camera);
  comp.addPass(renderPass);

  // Restrained bloom: makes lit crowns, torch, Times Square, bridge lamps & window highlights glow softly
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(w, h),
    0.26,  // restrained cinema bloom
    0.38,  // soft radius
    0.90   // high threshold so stone, water & billboards stay crisp
  );
  comp.addPass(bloomPass);

  const outputPass = new OutputPass();
  comp.addPass(outputPass);
  return { comp, bloomPass };
}

let { comp: composer, bloomPass } = createComposer(window.innerWidth, window.innerHeight);

// Update all deterministic animated elements to exact time t (seconds)
function poseWorldAt(t) {
  // Normalize t modulo 12.0 so renderAt(12) === renderAt(0) down to the last bit!
  const wrapped = ((t % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
  const cleanT = Math.abs(wrapped - LOOP_DURATION) < 1e-9 || Math.abs(wrapped) < 1e-9 ? 0 : wrapped;
  lifeSystem.update(cleanT);
  tsScreens.update(cleanT);
  waterSystem.update(cleanT, camera.position, lifeSystem.boat0Pos, lifeSystem.boat1Pos);
}

// ============================================================
// Branch strictly between ?render=1 (clean, zero UI/listeners) and Live mode
// ============================================================
if (RENDER_MODE) {
  // Zero UI, zero input listeners, zero rAF.
  // Pose frame 0 immediately and expose synchronous deterministic window.renderAt(t).
  window.renderAt = function renderAt(t) {
    const wrapped = ((t % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
    const cleanT = Math.abs(wrapped - LOOP_DURATION) < 1e-9 || Math.abs(wrapped) < 1e-9 ? 0 : wrapped;
    const pose = orbitPoseAt(cleanT);
    camera.clearViewOffset();
    applySphericalCamera(camera, pose);
    camera.updateMatrixWorld(true);
    poseWorldAt(cleanT);
    composer.render();
  };

  window.renderAt(0);
  window.__NY_READY__ = {
    mode: 'render',
    voxels: voxelMeshes.stats.solidCount,
    faces: voxelMeshes.stats.faceCount,
  };
} else {
  const controller = new LiveCameraController(camera);
  const ui = mountLiveUI(renderer.domElement, controller, [
    voxelMeshes.matteMesh,
    voxelMeshes.glassMesh,
    waterSystem.group,
  ]);

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  });

  // Expose light inspection handle for automated live-mode QA testing
  window.__NY_LIVE__ = {
    controller,
    ui,
    getState: () => ({
      autoOrbit: controller.autoOrbit,
      activePoi: controller.activePoiId,
      pose: { ...controller.cur },
      viewOffsetPx: controller.viewOffsetPx,
    }),
  };

  let lastNow = performance.now();
  let worldTime = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastNow) * 0.001, 0.1);
    lastNow = now;
    worldTime = (worldTime + dt) % LOOP_DURATION;

    ui.step(dt);
    controller.update(dt, window.innerWidth, window.innerHeight);
    camera.updateMatrixWorld(true);
    poseWorldAt(worldTime);
    composer.render();
  }

  controller.update(0, window.innerWidth, window.innerHeight);
  poseWorldAt(0);
  composer.render();
  window.__NY_READY__ = {
    mode: 'live',
    voxels: voxelMeshes.stats.solidCount,
    faces: voxelMeshes.stats.faceCount,
  };
  requestAnimationFrame(animate);
}
