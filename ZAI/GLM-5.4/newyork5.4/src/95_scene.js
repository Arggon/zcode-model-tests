// ============================================================================
// 95_scene.js — renderer, sky, lights, water, post chain, the deterministic
// camera path, pose(t) and the renderAt(t) contract.
// ============================================================================
const QS = new URLSearchParams(location.search);
const RENDER_MODE = QS.get('render') === '1';
const FX_FLAGS = new Set((QS.get('fx') || '').split(','));     // debug: ?fx=noreflect,nogtao,nobloom,nowater
const T0_BUILD = performance.now();
const BOOT = []; window.__boot = BOOT; const boot = (m) => BOOT.push(m + ':' + Math.round(performance.now() - T0_BUILD));
boot('start');

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.setPixelRatio(1);
boot('renderer');

// ---- WebGL capability report (used to verify the real GPU is in use) ---------
const GL_INFO = (() => {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    version: gl.getParameter(gl.VERSION),
    glsl: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    maxSamples: gl.getParameter(gl.MAX_SAMPLES),
    aniso: (() => { const e = gl.getExtension('EXT_texture_filter_anisotropic'); return e ? gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 0; })(),
  };
})();
const MAX_ANISO = Math.min(16, GL_INFO.aniso || 1);

const scene = new THREE.Scene();
const FOG_COLOR = linearColor(0x223354);
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0016);
const camera = new THREE.PerspectiveCamera(38, 1, 2, 4000);

// ---- sky dome -----------------------------------------------------------------
const SUN_AZ = 282 * DEG;                                   // where the sun went down (WNW)
const skyUniforms = {
  uZenith: { value: linearColor(0x081536) }, uMid: { value: linearColor(0x16306a) },
  uHorizonCool: { value: linearColor(0x4c4f86) }, uHorizonWarm: { value: linearColor(0xffa060) },
  uBelow: { value: linearColor(0x0b1228) }, uGlowDir: { value: new THREE.Vector3(Math.sin(SUN_AZ), 0, -Math.cos(SUN_AZ)) },
  uTime: { value: 0 },
};
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec3 vDir; uniform vec3 uZenith, uMid, uHorizonCool, uHorizonWarm, uBelow, uGlowDir; uniform float uTime;
    float h21(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float a=h21(i),b=h21(i+vec2(1,0)),c=h21(i+vec2(0,1)),d=h21(i+vec2(1,1)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
    float fbm(vec2 p){ float s=0.0,a=0.5; for(int k=0;k<4;k++){ s+=a*vn(p); a*=0.5; p=p*2.1+vec2(1.7,9.2);} return s; }
    void main(){
      vec3 d = normalize(vDir); float e = d.y;
      vec3 hd = normalize(vec3(d.x, 0.0, d.z) + 1e-5);
      float w = pow(max(0.0, dot(hd, uGlowDir)), 2.2);
      float warmBand = exp(-abs(e) * 28.0) * w;                       // peach hugging the horizon toward the sunset
      vec3 horizon = mix(uHorizonCool, uHorizonWarm, w) * (0.7 + 0.9 * w) + uHorizonWarm * warmBand * 0.9;
      // thin stratus streaks, slowly drifting (loop-periodic)
      float az = atan(d.x, -d.z);
      vec2 cp = vec2(az * 2.2 + 0.06 * sin(uTime * 0.5235987756), (e - 0.02) * 38.0);   // loop-periodic drift (2π/12 s)
      float cl = fbm(cp * vec2(1.0, 0.35) + vec2(0.0, 3.0));
      float band = smoothstep(0.52, 0.78, cl) * smoothstep(0.00, 0.05, e) * (1.0 - smoothstep(0.12, 0.32, e));
      vec3 col = mix(horizon, uMid, smoothstep(0.0, 0.11, e));
      col = mix(col, uZenith, smoothstep(0.10, 0.55, e));
      vec3 cloudCol = mix(uMid * 1.1, horizon * 1.15, 0.35 + 0.5 * w);
      col = mix(col, cloudCol, band * 0.55);
      col = mix(col, uBelow, smoothstep(0.0, -0.16, e));
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), skyMat);
skyMesh.frustumCulled = false; skyMesh.name = 'sky';
scene.add(skyMesh);

// environment lighting generated from the sky itself
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 1.05;
  pmrem.dispose();
}

// ---- lights -----------------------------------------------------------------------
const hemi = new THREE.HemisphereLight(0x6f8fc8, 0x1c1e2a, 0.55); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffb88a, 1.15);
{
  const az = 245 * DEG, el = 14 * DEG, L = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const C = new THREE.Vector3(-10, 0, -30);
  key.position.copy(C).addScaledVector(L, 420); key.target.position.copy(C); scene.add(key.target);
  key.castShadow = true; key.shadow.mapSize.set(3072, 3072);
  const sc = key.shadow.camera; sc.left = -215; sc.right = 215; sc.top = 92; sc.bottom = -92; sc.near = 100; sc.far = 800;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.35;
  scene.add(key);
}
const fillLight = new THREE.DirectionalLight(0x8aa6dc, 0.38);
fillLight.position.set(220, 260, 160); scene.add(fillLight);
const afterglow = new THREE.DirectionalLight(0xff9c78, 0.48);          // last light from the SSW horizon lifting the south faces
{ const az = 200 * DEG, el = 7 * DEG; afterglow.position.set(Math.sin(az) * Math.cos(el) * 300, Math.sin(el) * 300, -Math.cos(az) * Math.cos(el) * 300); scene.add(afterglow); }

// ---- build the world ------------------------------------------------------------------
const BUILD_LOG = {};
function timed(name, fn) { const t = performance.now(); const r = fn(); BUILD_LOG[name] = Math.round(performance.now() - t); return r; }
let voxelMat, voxelMatGlossy;
timed('atlas', () => { buildAtlasTextures(MAX_ANISO); voxelMat = makeVoxelMaterial({ emissive: 0.92 }); voxelMatGlossy = makeVoxelMaterial({ roughness: 0.16, metalness: 0.55, env: 1.7, emissive: 0.92 }); });
boot('atlas');

const WORLD = new Vox(GRID.x0, GRID.y0, GRID.z0, GRID.nx, GRID.ny, GRID.nz, 1);
timed('layout', () => { buildLayout(); buildRoads(); });
boot('layout');
timed('park-zones', buildParkZones);
timed('terrain', () => buildTerrain(WORLD));
boot('terrain');
const STATIC_GROUP = new THREE.Group(); STATIC_GROUP.name = 'static'; scene.add(STATIC_GROUP);
const addStaticMesh = (res, name) => {
  let last = null;
  for (const [key, mat] of [['matte', voxelMat], ['glossy', voxelMatGlossy]]) {
    const geo = res && res[key]; if (!geo) continue;
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.name = name + '-' + key; STATIC_GROUP.add(m); last = m;
  }
  return last;
};
timed('props-setup', buildStreetProps);
timed('city', () => buildCity(WORLD));
boot('city');
if (typeof buildLandmarks === 'function') timed('landmarks', () => buildLandmarks(WORLD, STATIC_GROUP));
if (typeof buildBridge === 'function') timed('bridge', () => buildBridge(STATIC_GROUP));
timed('details', () => finalizeDetails(STATIC_GROUP));
timed('piers', () => buildPiers(WORLD));
timed('park-trees', buildParkTrees);
timed('mesh-world', () => addStaticMesh(meshVox(WORLD), 'world'));
boot('mesh-world');
timed('props-build', () => finalizeProps(STATIC_GROUP));

// ---- water surface (placeholder until 85_water.js replaces the material) --------------
function footprintGeometry() {
  const { nx, nz, x0, z0 } = GRID; const pos = [], idx = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz;) {
    const id = i * nz + k;
    if (!TERRAIN_FOOT[id]) { k++; continue; }
    let k2 = k; while (k2 < nz && TERRAIN_FOOT[i * nz + k2]) k2++;
    const b = pos.length / 3;
    pos.push(x0 + i, WATER_Y, z0 + k, x0 + i + 1, WATER_Y, z0 + k, x0 + i + 1, WATER_Y, z0 + k2, x0 + i, WATER_Y, z0 + k2);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    k = k2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const NO_AO = [];   // objects excluded from the GTAO g-buffer (particles, wakes, falls)
let waterMesh = null;
timed('water', () => { waterMesh = FX_FLAGS.has('nowater') ? null : buildWater(footprintGeometry()); });
if (!FX_FLAGS.has('noeffects')) timed('effects', buildEffects);
let DYN = { update: (t) => {} };   // installed below
if (!FX_FLAGS.has('nodyn')) DYN = timed('dynamics', buildDynamics);

// ---- camera path: slow raised orbit, 38° sweep, seamless -------------------------------
const CAM = { R0: 340, push: 9, H0: 90, hAmp: 3, pitch: 14 * DEG, target: new THREE.Vector3(-14, 0, 21), a0: -3 * DEG, amp: 19 * DEG };
const DBG_CAM = QS.get('cam') ? QS.get('cam').split(',').map(Number) : null;   // ?cam=cx,cy,cz,tx,ty,tz[,fov] — fixed inspection camera
if (DBG_CAM && DBG_CAM[6]) { camera.fov = DBG_CAM[6]; camera.updateProjectionMatrix(); }
let NAV = null;                                   // controlador de navegación en vivo (96_nav.js); null en modo render
function cinematicPose(t, outPos, outLook) {     // pose del recorrido automático, sin tocar la cámara
  const a = CAM.a0 + CAM.amp * Math.sin(OMEGA * t);
  const R = CAM.R0 - CAM.push * Math.cos(OMEGA * t);
  const H = CAM.H0 - CAM.hAmp * Math.cos(OMEGA * t);
  outPos.set(CAM.target.x + R * Math.sin(a), H, CAM.target.z + R * Math.cos(a));
  outLook.set(CAM.target.x, H - R * Math.tan(CAM.pitch), CAM.target.z);
}
CAM.look = new THREE.Vector3();
function cameraPose(t) {
  if (DBG_CAM) { camera.position.set(DBG_CAM[0], DBG_CAM[1], DBG_CAM[2]); camera.lookAt(DBG_CAM[3], DBG_CAM[4], DBG_CAM[5]); return; }
  if (NAV && NAV.active) { NAV.apply(camera, t); return; }   // el usuario tiene el control
  cinematicPose(t, camera.position, CAM.look);
  camera.lookAt(CAM.look);
}

// ---- dynamic systems (defined in 90_dynamic.js) -------------------------------------------

// ---- post-processing ------------------------------------------------------------------------
let composer = null, gtaoPass = null, bloomPass = null;
function buildPost(W, H) {
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 8 }));
  composer.addPass(new RenderPass(scene, camera));
  if (!FX_FLAGS.has('nogtao')) {
  // GTAOPass construye un SimplexNoise() para el denoise de Poisson, y three.js siembra su tabla con Math.random():
  // sin esto la textura de ruido cambia en cada carga de página y la oclusión difiere entre sesiones.
  { const realRandom = Math.random; Math.random = mulberry32(0x6A0D51E); gtaoPass = new GTAOPass(scene, camera, W, H); Math.random = realRandom; }
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.0, thickness: 1.0, scale: 1.0, samples: 16, distanceFallOff: 1.0, screenSpaceRadius: false });
  gtaoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 12 });
  gtaoPass.blendIntensity = 0.75;
  { const ov = gtaoPass.overrideVisibility.bind(gtaoPass); gtaoPass.overrideVisibility = () => { ov(); for (const o of NO_AO) o.visible = false; }; }
  composer.addPass(gtaoPass);
  }
  bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.32, 0.55, 0.86);
  if (!FX_FLAGS.has('nobloom')) composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}

// ---- sizing ------------------------------------------------------------------------------------
let VW = 1, VH = 1;
function setSize(w, h) {
  VW = w; VH = h;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (NAV) NAV.layout(w, h);                       // en vivo: hueco para el panel de navegación
  if (composer) composer.setSize(w, h);
}

// ---- pose + render contract ---------------------------------------------------------------------
function pose(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  cameraPose(t);
  skyUniforms.uTime.value = t;
  if (waterUniforms) { waterUniforms.uTime.value = t; waterUniforms.uCamPos.value.copy(camera.position); }
  updateEffects(t);
  DYN.update(t);
}
function renderAt(t) {
  pose(t);
  if (renderer.shadowMap.needsUpdate === false && !renderer.__shadowDone) { renderer.shadowMap.needsUpdate = true; renderer.__shadowDone = true; }
  composer.render();
  return true;
}
window.renderAt = renderAt;
window.__info = GL_INFO;

async function grabFrame(t, url) {
  renderAt(t);
  const gl = renderer.getContext();
  const px = new Uint8Array(VW * VH * 4);
  gl.readPixels(0, 0, VW, VH, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const r = await fetch(url, { method: 'POST', body: px });
  return r.ok;
}
window.grabFrame = grabFrame;

// ---- boot -----------------------------------------------------------------------------------------
const LIVE_SCALE = Math.min(2, Math.max(1.5, devicePixelRatio || 1));   // en vivo: mínimo 1,5× (supersolape) para bordes limpios y niebla suave
const W0 = RENDER_MODE ? parseInt(QS.get('w') || '2160', 10) : Math.floor(innerWidth * LIVE_SCALE);
const H0 = RENDER_MODE ? parseInt(QS.get('h') || '2160', 10) : Math.floor(innerHeight * LIVE_SCALE);
setSize(W0, H0);
buildPost(W0, H0);
boot('post');
if (!RENDER_MODE) addEventListener('resize', () => setSize(Math.floor(innerWidth * LIVE_SCALE), Math.floor(innerHeight * LIVE_SCALE)));
boot('pre-render'); renderAt(0);
boot('first-frame');
BUILD_LOG.total = Math.round(performance.now() - T0_BUILD);
window.__log = { ...BUILD_LOG, quads: Math.round(MESHER_STATS.quads), renderer: GL_INFO.renderer, dyn: DYN.stats ? DYN.stats() : null };
window.__ready = true;

if (!RENDER_MODE) {
  const start = performance.now();
  let last = start;
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const t = ((now - start) / 1000) % LOOP;
    if (NAV) NAV.update(Math.min(0.05, (now - last) / 1000));
    last = now;
    pose(t);
    composer.render();
  });
}
