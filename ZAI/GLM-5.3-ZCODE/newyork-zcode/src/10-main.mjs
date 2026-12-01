/* ============================================================
   10-main: Inicialización de escena Three.js, iluminación de
   hora azul con sombras suaves, post-proceso ACES + Bloom
   contenido + MSAA, bucle live interactivo y window.renderAt(t)
   determinista cuando ?render=1.
   ============================================================ */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --INJECT_MODULES--

function initDiorama() {
  const width  = window.innerWidth;
  const height = window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: RENDER_MODE,
  });
  renderer.setPixelRatio(RENDER_MODE ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'ny-canvas';
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c1833, 0.00115);

  const camera = new THREE.PerspectiveCamera(38, width / height, 1.0, 960);

  /* --- Iluminación de hora azul (contraste cielo azul profundo / luces cálidas / detalle en acantilados) --- */
  const hemi = new THREE.HemisphereLight(0x6c9be8, 0x2f466e, 0.96);
  scene.add(hemi);

  // Sol recién oculto en el horizonte oeste-suroeste: luz rasante melocotón con sombras suaves
  const sun = new THREE.DirectionalLight(0xffb17c, 1.68);
  sun.position.set(-115, 56, 75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 360;
  sun.shadow.camera.left = -105;
  sun.shadow.camera.right = 105;
  sun.shadow.camera.top = 115;
  sun.shadow.camera.bottom = -115;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  // Luz de relleno azul cielo desde el este para detallar la mampostería del Puente de Brooklyn
  const fill = new THREE.DirectionalLight(0x6394e6, 0.95);
  fill.position.set(115, 44, -55);
  scene.add(fill);

  // Luz ascendente frontal-inferior para revelar claramente los estratos de esquisto, suelo y piedra pálida
  const underFill = new THREE.DirectionalLight(0x6a96cc, 1.08);
  underFill.position.set(16, -78, 125);
  scene.add(underFill);

  /* --- Construcción determinista de todo el mundo voxel --- */
  const world = new VoxelWorld();
  buildIsland(world);
  buildCity(world);
  buildLandmarks(world);

  const voxelMeshes = world.buildMeshes(THREE);
  scene.add(voxelMeshes.matteMesh, voxelMeshes.glassMesh, voxelMeshes.emisMesh);

  // Hitos de precisión complementarios
  const statueGroup = buildStatueOfLiberty(THREE);
  const bridgeCables = buildBridgeCables(THREE);
  const billboards = buildTimesSquareBillboards(THREE);
  scene.add(statueGroup, bridgeCables, billboards.group);

  // Luces puntuales locales cálidas (antorcha de la Libertad, Puente de Brooklyn, Times Square, corona ESB)
  const torchLight = new THREE.PointLight(0xffb347, 26, 36, 1.7);
  torchLight.position.set(LANDMARK_META.torchPos.x, LANDMARK_META.torchPos.y + 0.8, LANDMARK_META.torchPos.z);
  scene.add(torchLight);

  const bridgeLight1 = new THREE.PointLight(0xffa848, 30, 42, 1.6);
  bridgeLight1.position.set(22, 19, 15);
  const bridgeLight2 = new THREE.PointLight(0xffa848, 30, 42, 1.6);
  bridgeLight2.position.set(34, 19, 15);
  scene.add(bridgeLight1, bridgeLight2);

  const tsLight = new THREE.PointLight(0xff72b8, 34, 38, 1.6);
  tsLight.position.set(-11, 13, -44);
  scene.add(tsLight);

  const esbLight = new THREE.PointLight(0xffd785, 28, 42, 1.6);
  esbLight.position.set(-5, 62, -34);
  scene.add(esbLight);

  // Cielo, agua, cascadas y vida animada
  const sky = buildBlueHourSky(THREE);
  const water = buildWaterSystem(THREE);
  const life = buildCityLife(THREE);
  scene.add(sky, water.group, life.group);

  /* --- Post-procesado con MSAA 4× + UnrealBloomPass contenido + ACES OutputPass --- */
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.34, 0.45, 0.96);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  /* Pose completa determinista en tiempo t (en segundos, periódico en LOOP_DUR = 12) */
  function updateSceneAt(t) {
    // Normalizar exactamente al periodo [0, LOOP_DUR): t=12 → 0 exacto
    let tn = t % LOOP_DUR;
    if (tn < 0) tn += LOOP_DUR;
    if (Math.abs(tn - LOOP_DUR) < 1e-9) tn = 0;

    life.update(tn);
    water.update(tn, life.boat0Pos, life.boat1Pos);
    billboards.update(tn);

    // Parpadeo sutil y periódico en la llama de la antorcha (100% determinista)
    const a = (tn / LOOP_DUR) * TAU;
    torchLight.intensity = 25 + Math.sin(a * 4) * 2.5 + Math.cos(a * 7) * 1.4;
    tsLight.color.setHSL(0.92 + 0.08 * Math.sin(a * 2), 0.85, 0.65);
  }

  // Información de GPU / estadísticas para verificación
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const gpuVendor   = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)   : gl.getParameter(gl.VENDOR);
  window.__NY_STATS = {
    gpuRenderer,
    gpuVendor,
    renderMode: RENDER_MODE,
    ...voxelMeshes.stats,
  };

  /* --- MODO RENDER (?render=1): cero UI, cero listeners, cero RAF --- */
  if (RENDER_MODE) {
    window.renderAt = function renderAt(t) {
      let tn = Number(t) % LOOP_DUR;
      if (tn < 0) tn += LOOP_DUR;
      if (Math.abs(tn - LOOP_DUR) < 1e-9) tn = 0;

      updateSceneAt(tn);
      applyPoseToCamera(camera, sampleLoopPose(tn));
      camera.updateMatrixWorld(true);
      composer.render();
      gl.finish();
    };
    window.renderAt(0);
    window.__NY_READY = true;
    return;
  }

  /* --- MODO VIVO INTERACTIVO --- */
  let ui = null;
  const pickTargets = [voxelMeshes.matteMesh, voxelMeshes.glassMesh];

  function handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    if (camCtrl) camCtrl.applyViewOffset(w, h);
    camera.updateProjectionMatrix();
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  }

  const camCtrl = new InteractiveCamera(THREE, camera, renderer.domElement, pickTargets, (state) => {
    if (ui) ui.updateState(state);
  });
  ui = mountLiveUI(camCtrl, handleResize);
  window.addEventListener('resize', handleResize);
  handleResize();

  // Exponer referencia de inspección para pruebas automatizadas del modo vivo
  window.__NY_LIVE = { camCtrl, camera, POIS };

  let lastMs = performance.now();
  let simTime = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, (now - lastMs) / 1000));
    lastMs = now;
    simTime = (simTime + dt) % LOOP_DUR;
    updateSceneAt(simTime);
    camCtrl.update(dt, simTime);
    if (ui) ui.updateCompass(camCtrl.cur.yaw);
    composer.render();
  }
  updateSceneAt(0);
  camCtrl.update(0, 0);
  if (ui) ui.updateCompass(camCtrl.cur.yaw);
  composer.render();
  window.__NY_READY = true;
  requestAnimationFrame(tick);
}

initDiorama();
