// ============================================================================
// 85_water.js — harbour/river surface with planar reflection + loop-periodic
// chop, shore mask, waterfall ribbons off the slab's lip, mist, spray, rooftop
// steam, wake ribbons for the boats, and Bow Bridge.
// ============================================================================
// ---- shared procedural noise texture (tileable) ---------------------------------
let noiseTex = null;
function getNoiseTex() {
  if (noiseTex) return noiseTex;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
  const P = 16;                                               // lattice period → tileable
  const lat = (x, y) => hash2(((x % P) + P) % P, ((y % P) + P) % P, 77);
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = lat(xi, yi), b = lat(xi + 1, yi), cc = lat(xi, yi + 1), d = lat(xi + 1, yi + 1); return (a + (b - a) * u) * (1 - v) + (cc + (d - cc) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, a = 0.5, f = 1;
    for (let o = 0; o < 4; o++) { s += a * vn(x / N * P * f, y / N * P * f); a *= 0.5; f *= 2; }
    const val = Math.round(255 * sat(s));
    img.data[(y * N + x) * 4] = val; img.data[(y * N + x) * 4 + 1] = val; img.data[(y * N + x) * 4 + 2] = val; img.data[(y * N + x) * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  noiseTex = new THREE.CanvasTexture(c); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.magFilter = THREE.LinearFilter;
  return noiseTex;
}
function radialTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}

// ---- shore-distance mask (R: distance to land/edge over 8 units, G: inside footprint) ----
function buildShoreMask() {
  const { nx, nz } = GRID, d = new Float32Array(nx * nz), INF = 1e6;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const id = i * nz + k; d[id] = (TERRAIN_FOOT[id] && LAND[id] === 0 && ZONE[id] !== Z_PIER) ? INF : 0; }
  const relax = (i, k, off, w) => { const ii = i + off[0], kk = k + off[1]; if (ii < 0 || ii >= nx || kk < 0 || kk >= nz) return; const v = d[ii * nz + kk] + w; if (v < d[i * nz + k]) d[i * nz + k] = v; };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { relax(i, k, [-1, 0], 1); relax(i, k, [0, -1], 1); relax(i, k, [-1, -1], 1.414); relax(i, k, [-1, 1], 1.414); }
  for (let i = nx - 1; i >= 0; i--) for (let k = nz - 1; k >= 0; k--) { relax(i, k, [1, 0], 1); relax(i, k, [0, 1], 1); relax(i, k, [1, 1], 1.414); relax(i, k, [1, -1], 1.414); }
  const data = new Uint8Array(nx * nz * 4);
  for (let id = 0; id < nx * nz; id++) { data[id * 4] = Math.round(sat(d[id] / 8) * 255); data[id * 4 + 1] = TERRAIN_FOOT[id] ? 255 : 0; data[id * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(data, nz, nx, THREE.RGBAFormat);   // rows = x, columns = z (data is laid out [x][z])
  tex.flipY = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

// ---- water --------------------------------------------------------------------------------
let waterUniforms = null, waterMeshRef = null;
function buildWater(geo) {
  const maskTex = buildShoreMask();
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType });
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {   // (no merge: render-target textures must stay by reference)
      tReflect: { value: rt.texture }, textureMatrix: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uCamPos: { value: new THREE.Vector3() },
      uNoise: { value: getNoiseTex() }, uMask: { value: maskTex },
      uDeep: { value: linearColor(0x08182a) }, uShallow: { value: linearColor(0x12304a) }, uGridOrigin: { value: new THREE.Vector2(GRID.x0, GRID.z0) }, uGridSize: { value: new THREE.Vector2(GRID.nx, GRID.nz) },
    }),
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vWorld; varying vec4 vRefl; varying vec2 vMaskUv;
      uniform mat4 textureMatrix; uniform vec2 uGridOrigin; uniform vec2 uGridSize;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz; vRefl = textureMatrix * wp;
        vMaskUv = vec2((wp.z - uGridOrigin.y) / uGridSize.y, (wp.x - uGridOrigin.x) / uGridSize.x);   // mask is stored [x][z]
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D tReflect, uNoise, uMask; uniform float uTime; uniform vec3 uCamPos, uDeep, uShallow;
      varying vec3 vWorld; varying vec4 vRefl; varying vec2 vMaskUv;
      const float OM = 0.5235987756;                        // 2π / 12 s
      vec2 slope(vec2 p, vec2 dir, float k, float amp, float n, float ph) { return dir * (amp * k * cos(dot(p, dir) * k + n * OM * uTime + ph)); }
      void main() {
        vec3 toCam = uCamPos - vWorld; float dist = length(toCam); vec3 V = toCam / dist;
        float hi = 1.0 - smoothstep(70.0, 260.0, dist);      // fade fine chop with distance (anti-alias)
        vec2 s = vec2(0.0);
        s += slope(vWorld.xz, normalize(vec2(0.8, 0.6)), 0.35, 0.22, 3.0, 0.0);
        s += slope(vWorld.xz, normalize(vec2(-0.6, 0.8)), 0.5, 0.16, 4.0, 1.3);
        s += slope(vWorld.xz, normalize(vec2(0.95, -0.3)), 0.9, 0.08, 7.0, 2.1);
        s += slope(vWorld.xz, normalize(vec2(-0.2, -0.98)), 1.7, 0.04, 11.0, 0.7) * hi;
        s += slope(vWorld.xz, normalize(vec2(0.5, -0.87)), 3.1, 0.02, 19.0, 4.0) * hi;
        s += slope(vWorld.xz, normalize(vec2(-0.9, -0.4)), 5.3, 0.01, 32.0, 1.9) * hi;
        vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
        vec2 ruv = vRefl.xy / max(vRefl.w, 1e-4);
        vec2 distort = N.xz * 0.03;
        vec3 refl = texture2D(tReflect, ruv + distort).rgb;
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        fres = mix(0.28, 1.0, fres);
        vec4 m = texture2D(uMask, vMaskUv);
        vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 0.45, m.r));
        float foam = (1.0 - smoothstep(0.0, 0.07, m.r)) * (0.55 + 0.45 * sin(uTime * OM * 6.0 + vWorld.x * 1.7 + vWorld.z * 1.3));
        vec3 col = mix(base, refl, fres) + foam * vec3(0.10, 0.12, 0.14);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  });
  waterUniforms = mat.uniforms;
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'water'; waterMeshRef = mesh;
  // ---- planar reflection (Reflector's virtual-camera + oblique clip-plane maths) ----
  const reflectorPlane = new THREE.Plane(), normal = new THREE.Vector3(0, 1, 0), reflectorWorldPosition = new THREE.Vector3(0, WATER_Y, 0), cameraWorldPosition = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4(), lookAtPosition = new THREE.Vector3(), clipPlane = new THREE.Vector4(), view = new THREE.Vector3(), target = new THREE.Vector3(), q = new THREE.Vector4();
  const textureMatrix = waterUniforms.textureMatrix.value;
  const virtualCamera = new THREE.PerspectiveCamera();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    view.subVectors(reflectorWorldPosition, cameraWorldPosition);
    if (view.dot(normal) > 0) return;                           // camera below the water: skip
    view.reflect(normal).negate().add(reflectorWorldPosition);
    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);
    target.subVectors(reflectorWorldPosition, lookAtPosition).reflect(normal).negate().add(reflectorWorldPosition);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.far = camera.far; virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtualCamera.projectionMatrix).multiply(virtualCamera.matrixWorldInverse).multiply(mesh.matrixWorld);
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition).applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
    const pm = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + pm.elements[8]) / pm.elements[0];
    q.y = (Math.sign(clipPlane.y) + pm.elements[9]) / pm.elements[5];
    q.z = -1.0; q.w = (1.0 + pm.elements[10]) / pm.elements[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    pm.elements[2] = clipPlane.x; pm.elements[6] = clipPlane.y; pm.elements[10] = clipPlane.z + 1.0 - 0.003; pm.elements[14] = clipPlane.w;
    const currentRenderTarget = renderer.getRenderTarget();
    const currentXrEnabled = renderer.xr.enabled, currentShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
    mesh.visible = false;
    for (const o of HIDE_IN_REFLECTION) o.visible = false;
    renderer.setRenderTarget(rt);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, virtualCamera);
    mesh.visible = true;
    for (const o of HIDE_IN_REFLECTION) o.visible = true;
    renderer.xr.enabled = currentXrEnabled; renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
    renderer.setRenderTarget(currentRenderTarget);
    const viewport = camera.viewport; if (viewport !== undefined) renderer.state.viewport(viewport);
  };
  scene.add(mesh);
  return mesh;
}
const HIDE_IN_REFLECTION = [];     // spray/falls/mist sheets are not mirrored (keeps the water clean)

// ---- particle puffs (instanced billboards, pure functions of t) -----------------------------
const PUFF_VERT = `
  attribute vec3 aOrigin; attribute vec4 aParams; attribute vec4 aParams2;
  uniform float uTime, uPeriod;
  varying vec2 vUv; varying float vAlpha; varying float vAge;
  void main() {
    float age = fract(uTime / uPeriod + aParams.x);
    vec3 p = aOrigin + aParams2.xyz * age * aParams.y + 0.35 * vec3(sin(age * 6.2831853 + aParams.x * 31.0), 0.0, cos(age * 6.2831853 + aParams.x * 17.0)) * age * aParams.y;
    float size = mix(aParams.z, aParams.w, sqrt(age));
    vAlpha = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.45, 1.0, age)) * aParams2.w;
    vAge = age;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    mv.xy += position.xy * size;
    gl_Position = projectionMatrix * mv;
    vUv = uv;
  }`;
const PUFF_FRAG = `
  uniform sampler2D uTex; uniform vec3 uColor; uniform float uTime;
  varying vec2 vUv; varying float vAlpha; varying float vAge;
  void main() { float a = texture2D(uTex, vUv).a * vAlpha; gl_FragColor = vec4(uColor, a); }`;
class Puffs {
  constructor(count, { period, color, seed = 1 }) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = new THREE.PlaneGeometry(1, 1).index; geo.attributes.position = new THREE.PlaneGeometry(1, 1).attributes.position; geo.attributes.uv = new THREE.PlaneGeometry(1, 1).attributes.uv;
    this.origin = new Float32Array(count * 3); this.params = new Float32Array(count * 4); this.params2 = new Float32Array(count * 4);
    this.count = count; this.period = period;
    this.uniforms = { uTime: { value: 0 }, uPeriod: { value: period }, uTex: { value: radialTex() }, uColor: { value: linearColor(color) } };
    // additive (order-independent) blending: overlapping instances in one instanced draw have no guaranteed fragment order,
    // and alpha blending would then round differently from run to run — breaking the bit-exact renderAt contract
    // alpha-to-coverage instead of blending: with the depth test deciding every MSAA sample the result does not depend on
    // fragment order (overlapping instances in one instanced draw have none), which keeps renderAt(t) bit-exact.
    const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, transparent: false, depthWrite: true, alphaToCoverage: true });
    geo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(this.origin, 3));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(this.params, 4));
    geo.setAttribute('aParams2', new THREE.InstancedBufferAttribute(this.params2, 4));
    geo.instanceCount = count;
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
  }
  set(i, origin, phase, speed, size0, size1, drift, alpha) {
    this.origin.set(origin, i * 3); this.params.set([phase, speed, size0, size1], i * 4); this.params2.set([drift[0], drift[1], drift[2], alpha], i * 4);
  }
  commit() { const g = this.mesh.geometry; g.attributes.aOrigin.needsUpdate = g.attributes.aParams.needsUpdate = g.attributes.aParams2.needsUpdate = true; }
}

// ---- waterfalls -----------------------------------------------------------------------------
const FALL_VERT = `
  #include <common>
  #include <fog_pars_vertex>
  varying vec2 vUv; varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vUv = uv;
    vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const FALL_FRAG = `
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D uNoise; uniform float uTime; uniform vec3 uColor;
  varying vec2 vUv; varying vec3 vWorld;
  void main() {
    float vt = vUv.y * 4.0 - uTime * (4.0 / 2.4);                 // 5 traversals per 12 s loop
    float n1 = texture2D(uNoise, vec2(vUv.x * 2.5, vt)).r;
    float n2 = texture2D(uNoise, vec2(vUv.x * 7.0 + 0.3, vt * 2.0 + 0.5)).r;
    float vv = clamp(vUv.y, 0.0, 1.0);
    float streak = smoothstep(0.52, 0.80, n1 * 0.6 + n2 * 0.4 + (1.0 - vv) * 0.22);
    float fade = pow(1.0 - vv, 1.7);                               // dissolves into mist well above the foot
    float edge = smoothstep(0.0, 0.10, vUv.x) * smoothstep(0.0, 0.10, 1.0 - vUv.x);
    float lip = 1.0 - smoothstep(0.0, 0.05, vv);                  // bright foam edge where water leaves the lip
    float a = clamp((streak * 0.5 * fade + lip * 0.8) * edge, 0.0, 1.0);
    vec3 col = uColor * (0.55 + 0.55 * streak) + vec3(0.3) * lip;
    gl_FragColor = vec4(col, a);
    #include <fog_fragment>
  }`;
function fallRibbon(lipPts, normals, depth) {
  const n = lipPts.length, M = 14, pos = [], uv = [], idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j <= M; j++) {
    const s = j / M, bulge = 1.3 * Math.sqrt(s);
    pos.push(lipPts[i][0] + normals[i][0] * bulge, WATER_Y + 0.02 - s * depth, lipPts[i][2] + normals[i][2] * bulge);
    uv.push(i / (n - 1), s);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function buildFalls(group) {
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uNoise: { value: getNoiseTex() }, uTime: { value: 0 }, uColor: { value: linearColor(0x8aa2c0) } }), vertexShader: FALL_VERT, fragmentShader: FALL_FRAG, transparent: false, depthWrite: true, alphaToCoverage: true, side: THREE.DoubleSide, fog: true });
  FALL_UNIFORMS = mat.uniforms;
  const geos = [];
  const lipZ = (x) => 36 + 110 * Math.sqrt(Math.max(0, 1 - (x / 100) ** 2));
  const ellNormal = (x, z) => { const nx = x / (100 * 100), nz = (z - 36) / (110 * 110), l = Math.hypot(nx, nz); return [nx / l, 0, nz / l]; };
  // broad ribbons across the front of the harbour
  for (const [x0, x1, depth] of [[-64, -48, 15], [-34, -16, 18], [-6, 12, 20], [24, 40, 17], [52, 66, 14]]) {
    const pts = [], nrm = []; const n = Math.max(4, Math.round((x1 - x0) / 1.5));
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lipZ(x); pts.push([x, WATER_Y, z]); nrm.push(ellNormal(x, z)); }
    geos.push(fallRibbon(pts, nrm, depth));
  }
  // thinner falls down the Hudson's western edge and Brooklyn's eastern edge
  const ellW = (z) => { const t = (z - 36) / 110; return Math.abs(t) >= 1 ? null : -100 * Math.sqrt(1 - t * t); };
  const ellE = (z) => { const t = (z - 36) / 110; return Math.abs(t) >= 1 ? null : 100 * Math.sqrt(1 - t * t); };
  const bkE = (z) => { const t = Math.abs((z + 27) / 89); return t >= 1 ? null : 72 + 34 * Math.pow(1 - Math.pow(t, 6), 1 / 6); };
  const westEdge = (z) => { const e = ellW(z), h = manXw(z) - hudsonW(z); return e === null ? h : Math.min(e, h); };
  for (const zc of [-190, -165, -140, -115, -92, -80]) {                 // Hudson's west edge (north of the harbour bulge)
    const pts = [], nrm = []; for (let i = 0; i <= 4; i++) { const z = zc - 2 + i; pts.push([westEdge(z), WATER_Y, z]); nrm.push([-1, 0, 0]); }
    geos.push(fallRibbon(pts, nrm, 11 + (((zc % 3) + 3) % 3)));
  }
  for (const zc of [-40, -8, 24]) {                                       // harbour's western flank (ellipse)
    const pts = [], nrm = []; for (let i = 0; i <= 4; i++) { const z = zc - 4 + i * 2, x = ellW(z); pts.push([x, WATER_Y, z]); nrm.push(ellNormal(x, z)); }
    geos.push(fallRibbon(pts, nrm, 13));
  }
  for (const zc of [-62, -34, -6, 18, 40]) {                              // Brooklyn's eastern edge
    const pts = [], nrm = []; for (let i = 0; i <= 4; i++) { const z = zc - 3 + i * 1.5, x = bkE(z) ?? bkE(z - 1); pts.push([x, WATER_Y, z]); nrm.push([1, 0, 0]); }
    geos.push(fallRibbon(pts, nrm, 11));
  }
  for (const zc of [-2, 26]) {                                            // harbour's eastern flank
    const pts = [], nrm = []; for (let i = 0; i <= 4; i++) { const z = zc - 4 + i * 2, x = Math.min(ellE(z) ?? 100, bkE(z) ?? 104); pts.push([x, WATER_Y, z]); nrm.push(ellNormal(x, z)); }
    geos.push(fallRibbon(pts, nrm, 12));
  }
  const m = new THREE.Mesh(mergeGeometries(geos, false), mat); m.name = 'waterfalls'; m.frustumCulled = false; m.renderOrder = 5;
  group.add(m); NO_AO.push(m); HIDE_IN_REFLECTION.push(m);
}
let FALL_UNIFORMS = null;

// ---- wake ribbons (rebuilt each pose from the boat's path) --------------------------------
const WAKE_VERT = `varying vec2 vUv; varying float vKind; attribute float aKind; void main() { vUv = uv; vKind = aKind; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const WAKE_FRAG = `
  uniform sampler2D uNoise; uniform vec3 uColor; varying vec2 vUv; varying float vKind;
  void main() {
    // clamp first: pow() of a negative base (interpolation can land a hair outside [0,1]) is NaN on the GPU
    float behind = clamp(vUv.y, 0.0, 1.0);                              // 0 at boat → 1 at tail
    float lat = clamp(abs(vUv.x), 0.0, 1.0);
    float prof = vKind > 0.5 ? pow(1.0 - lat, 3.0) : pow(1.0 - lat, 0.6);   // thin Kelvin arms / broad centre wash
    float n = texture2D(uNoise, vec2(vUv.x * 1.5 + 0.2, behind * 7.0)).r;
    float fade = pow(1.0 - behind, 1.4) * smoothstep(0.0, 0.03, behind);
    float a = prof * fade * (0.35 + 0.65 * smoothstep(0.3, 0.8, n)) * (vKind > 0.5 ? 0.75 : 0.6);
    gl_FragColor = vec4(uColor, a);
  }`;
class Wake {
  constructor(scene, samples = 34) {
    this.S = samples; this.L = 16;                                       // wake length in world units
    const vcount = 3 * (samples + 1) * 2;
    this.pos = new Float32Array(vcount * 3); this.uv = new Float32Array(vcount * 2); this.kind = new Float32Array(vcount);
    const idx = [];
    for (let s = 0; s < 3; s++) for (let i = 0; i < samples; i++) { const a = s * (samples + 1) * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1));
    for (let s = 0; s < 3; s++) for (let i = 0; i <= samples; i++) { const a = s * (samples + 1) * 2 + i * 2; this.kind[a] = this.kind[a + 1] = s === 0 ? 0 : 1; this.uv[a * 2] = -1; this.uv[a * 2 + 2] = 1; this.uv[a * 2 + 1] = this.uv[a * 2 + 3] = i / samples; }
    g.setIndex(idx);
    this.uniforms = { uNoise: { value: getNoiseTex() }, uColor: { value: linearColor(0xdfe8f0) } };
    // alpha-to-coverage (no blending): order-independent, so the frame is bit-exact regardless of draw order
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG, transparent: false, depthWrite: true, alphaToCoverage: true, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'wake';
    scene.add(this.mesh); NO_AO.push(this.mesh);
    this._p = new THREE.Vector3(); this._t = new THREE.Vector3();
  }
  update(curve, u, width) {
    const S = this.S, L = curve.getLength(), P = this.pos;
    for (let i = 0; i <= S; i++) {
      const back = (i / S) * this.L, uu = ((u - back / L) % 1 + 1) % 1;
      curve.getPointAt(uu, this._p); curve.getTangentAt(uu, this._t);
      const tx = this._t.x, tz = this._t.z, nx = -tz, nz = tx;                // left normal
      const d = back;                                                         // distance behind the boat
      const wc = width * (0.55 + 0.12 * d), wa = width * 0.9 + d * Math.tan(19.5 * DEG);   // centre wash half-width, Kelvin arm offset
      const y = WATER_Y + 0.025;
      const put = (s, off, hw) => { const a = (s * (S + 1) * 2 + i * 2) * 3; P[a] = this._p.x + nx * (off - hw); P[a + 1] = y; P[a + 2] = this._p.z + nz * (off - hw); P[a + 3] = this._p.x + nx * (off + hw); P[a + 4] = y; P[a + 5] = this._p.z + nz * (off + hw); };
      put(0, 0, wc);
      put(1, wa, 0.28 + 0.02 * d); put(2, -wa, 0.28 + 0.02 * d);
    }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.computeBoundingSphere();
  }
}

// ---- Bow Bridge (Central Park) ---------------------------------------------------------------
function buildBowBridge(group) {
  const cx = LM.bow.x, cz = LM.bow.z, y0 = WATER_Y + 0.15;
  const geos = [];
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, x = lerp(-13.4, -8.3, t); pts.push(new THREE.Vector3(x, y0 + 0.95 * Math.sin(Math.PI * t), cz)); }
  geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.09, 6, false));
  const deck = []; for (let i = 0; i <= 16; i++) { const t = i / 16; deck.push(new THREE.Vector3(lerp(-13.4, -8.3, t), GY + 0.25 + 0.35 * Math.sin(Math.PI * t), cz)); }
  const deckCurve = new THREE.CatmullRomCurve3(deck);
  geos.push(new THREE.TubeGeometry(deckCurve, 24, 0.42, 4, false));                         // square-ish deck (4 radial segs)
  for (const dz of [-0.42, 0.42]) { const r = deck.map(p => new THREE.Vector3(p.x, p.y + 0.3, p.z + dz)); geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r), 24, 0.04, 5, false)); }
  for (let i = 1; i < 8; i++) { const p = deckCurve.getPointAt(i / 8); for (const dz of [-0.42, 0.42]) geos.push(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 4).translate(p.x, p.y + 0.15, p.z + dz)); }
  const m = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshStandardMaterial({ color: 0xe9e2cc, roughness: 0.6, metalness: 0.05 }));
  m.name = 'bow-bridge'; m.castShadow = true; group.add(m);
  // pale uplight so the arch reads at dusk
  detail(glowGeo(new THREE.SphereGeometry(0.1, 6, 5).translate(cx, GY + 0.9, cz), 0xffe8c0, 1.6), 'glow');
}

// ---- effects container -------------------------------------------------------------------------
const FX = { falls: null, mist: null, mistLow: null, spray: null, steam: null, wakes: [] };
function buildEffects() {
  buildFalls(scene);
  // mist beneath the lip (drifting soft billboards) + a low haze layer under the slab
  FX.mist = new Puffs(160, { period: 12, color: 0x8fa4c4, seed: 3 });
  { const lipZ = (x) => 36 + 110 * Math.sqrt(Math.max(0, 1 - (x / 100) ** 2)); let i = 0;
    for (const [x0, x1] of [[-70, 70]]) for (let k = 0; k < 100 && i < 100; k++) { const x = lerp(x0, x1, hash2(k, 1, 5)), z = lipZ(x) + 1 + hash2(k, 2, 5) * 2; FX.mist.set(i++, [x, -8 - hash2(k, 3, 5) * 14, z], hash2(k, 4, 5), 1, 3 + hash2(k, 5, 5) * 4, 7 + hash2(k, 6, 5) * 7, [rr(-0.6, 0.6), 0.35, rr(0.2, 0.9)], 0.07); }
    for (let k = 0; i < 160; k++) { const z = -200 + hash2(k, 7, 5) * 240; const x = (hash2(k, 8, 5) < 0.5) ? -1 : 1; FX.mist.set(i++, [x * (56 + hash2(k, 9, 5) * 20), -4 - hash2(k, 10, 5) * 12, z], hash2(k, 11, 5), 1, 3 + hash2(k, 12, 5) * 4, 6 + hash2(k, 13, 5) * 6, [x * 0.5, 0.3, rr(-0.4, 0.4)], 0.06); }
    FX.mist.commit(); }
  FX.mistLow = new Puffs(46, { period: 12, color: 0x5a6a8e, seed: 4 });
  { for (let k = 0; k < 46; k++) FX.mistLow.set(k, [rr(-110, 110), -54 - rr(0, 14), rr(-60, 150)], hash2(k, 1, 9), 1, 40 + hash2(k, 2, 9) * 30, 60 + hash2(k, 3, 9) * 36, [rr(-0.5, 0.5), 0.15, rr(-0.3, 0.3)], 0.035); FX.mistLow.commit(); }
  // spray at the foot of the front falls
  FX.spray = new Puffs(240, { period: 2.4, color: 0xdfe8f2, seed: 5 });
  { const lipZ = (x) => 36 + 110 * Math.sqrt(Math.max(0, 1 - (x / 100) ** 2)); const bands = [[-66, -44], [-36, -12], [-4, 20], [28, 48], [54, 70]]; let i = 0;
    for (let k = 0; i < 240; k++) { const b = bands[k % bands.length]; const x = lerp(b[0], b[1], hash2(k, 1, 7)); const z = lipZ(x) + 1.5 + hash2(k, 2, 7) * 1.5; FX.spray.set(i++, [x, -9 - hash2(k, 3, 7) * 5, z], hash2(k, 4, 7), 1, 0.5 + hash2(k, 5, 7) * 0.6, 1.4 + hash2(k, 6, 7) * 1.2, [rr(-0.8, 0.8), 1.4 + hash2(k, 8, 7), 1.0 + hash2(k, 9, 7)], 0.16); }
    FX.spray.commit(); }
  // rooftop steam from mid-rise blocks (sources registered by the city generator)
  FX.steam = new Puffs(Math.max(1, STEAM_SOURCES.length * 5), { period: 4, color: 0xdde3ea, seed: 6 });
  { let i = 0; for (const s of STEAM_SOURCES) for (let k = 0; k < 5; k++) FX.steam.set(i++, [s[0] + rr(-0.2, 0.2), s[1], s[2] + rr(-0.2, 0.2)], k / 5 + rr(-0.05, 0.05), 1, 0.35, 1.4 + rr(0, 0.6), [0.9 + rr(-0.2, 0.2), 1.9 + rr(-0.3, 0.3), 0.35 + rr(-0.15, 0.15)], 0.3);
    FX.steam.commit(); }
  for (const p of [FX.mist, FX.mistLow, FX.spray, FX.steam]) { scene.add(p.mesh); NO_AO.push(p.mesh); }
  HIDE_IN_REFLECTION.push(FX.spray.mesh, FX.mistLow.mesh);
  buildBowBridge(STATIC_GROUP);
}
function updateEffects(t) {
  if (FALL_UNIFORMS) FALL_UNIFORMS.uTime.value = t;
  for (const p of [FX.mist, FX.mistLow, FX.spray, FX.steam]) if (p) p.uniforms.uTime.value = t;
}
