// Blue-Hour Sky Dome, Lighting Rig, Soft Shadows & Deterministic Post-Processing Composer
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LANDMARKS } from './layout.js';

export function buildAtmosphere(scene, renderer, camera, width, height, torchPos, isRenderMode = false) {
  // 1. Procedural Blue-Hour Twilight Sky Dome
  // Deep rich twilight cobalt/indigo overhead + tight luminous peach sunset ribbon at the horizon
  // + deep midnight slate below the floating island so waterfalls & cliff strata pop!
  const skyUniforms = {
    uPhase: { value: 0.0 },
    uSunDir: { value: new THREE.Vector3(-0.35, 0.05, -0.93).normalize() },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        // Smooth continuous blue-hour twilight dome (zero hard seam at horizon!)
        float y = dir.y + 0.085;

        vec3 abyssCol   = vec3(0.020, 0.044, 0.108); // Deep twilight navy below island
        vec3 midBlueCol = vec3(0.052, 0.115, 0.275); // Rich cobalt twilight sky
        vec3 zenithCol  = vec3(0.016, 0.038, 0.118); // Midnight indigo overhead
        vec3 coralBand  = vec3(0.540, 0.255, 0.370); // Soft dusk violet-coral
        vec3 peachBand  = vec3(0.950, 0.560, 0.365); // Luminous post-sunset peach horizon

        float sunAlign = max(0.0, dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))));
        float azWeight = 0.56 + 0.44 * pow(sunAlign, 1.35);

        // Continuous vertical base gradient from abyss -> twilight cobalt -> midnight zenith
        vec3 col = mix(abyssCol, midBlueCol, smoothstep(-0.26, 0.04, y));
        col = mix(col, zenithCol, smoothstep(0.08, 0.34, y));

        // Smooth C-infinity Gaussian coral & peach sunset glow centered softly on the horizon
        float coralGlow = exp(-pow((y - 0.015) / 0.115, 2.0)) * azWeight;
        float peachGlow = exp(-pow((y - 0.005) / 0.062, 2.0)) * azWeight;
        col = mix(col, coralBand, clamp(coralGlow * 0.62, 0.0, 0.72));
        col += peachBand * peachGlow * 0.72;

        // Subtle deterministic twilight stars in the upper blue sky
        if (y > 0.11) {
          vec3 cell = floor(dir * 290.0);
          float h = hash31(cell);
          if (h > 0.9962) {
            float twinkle = 0.65 + 0.35 * sin(6.2831853 * uPhase + h * 190.0);
            float starMask = smoothstep(0.11, 0.28, y) * twinkle;
            col += vec3(0.75, 0.86, 1.0) * starMask * 0.50;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(640, 48, 32), skyMat);
  skyMesh.name = 'blue-hour-sky';
  scene.add(skyMesh);

  // Crisp subtle blue-hour atmospheric depth fog
  scene.fog = new THREE.FogExp2(0x0d1b38, 0.00085);

  // 2. Blue-Hour Lighting Rig
  // Cool twilight sky + lifted slate-blue underside fill so dark cliff strata & bridge arches preserve rich detail!
  const hemiLight = new THREE.HemisphereLight(0x6b94d4, 0x364a70, 1.28);
  scene.add(hemiLight);

  // Warm peach post-sunset low directional key light
  const sunKey = new THREE.DirectionalLight(0xffb47d, 1.75);
  sunKey.position.set(-108, 76, -84);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(4096, 4096);
  sunKey.shadow.camera.near = 20;
  sunKey.shadow.camera.far = 380;
  const d = 132;
  sunKey.shadow.camera.left = -d;
  sunKey.shadow.camera.right = d;
  sunKey.shadow.camera.top = d;
  sunKey.shadow.camera.bottom = -d;
  sunKey.shadow.bias = -0.00045;
  sunKey.shadow.normalBias = 0.085;
  scene.add(sunKey);

  // Cool blue-hour harbor rim/fill light (front-right, modeling Liberty copper, bridge stonework & front cliff faces!)
  const harborFill = new THREE.DirectionalLight(0x8bb2ea, 0.92);
  harborFill.position.set(78, 36, 140);
  scene.add(harborFill);

  // Dedicated cool-blue underside bounce light sculpting the jagged rock strata & stalactites below the island!
  const underFill = new THREE.DirectionalLight(0x6c8ec4, 0.88);
  underFill.position.set(-28, -95, 95);
  scene.add(underFill);

  // Localized warm landmark accent lights
  const addAccent = (color, intensity, distance, x, y, z) => {
    const pt = new THREE.PointLight(color, intensity, distance, 1.55);
    pt.position.set(x, y, z);
    scene.add(pt);
    return pt;
  };

  const torchLight = addAccent(0xffb852, 24, 28, torchPos.x, torchPos.y + 0.5, torchPos.z);
  addAccent(0xff4a88, 34, 34, LANDMARKS.timesSquare.x, 13, LANDMARKS.timesSquare.z + 1);
  addAccent(0x45d4ff, 26, 30, LANDMARKS.timesSquare.x + 2, 11, LANDMARKS.timesSquare.z + 4);
  addAccent(0xffaa52, 28, 34, LANDMARKS.brooklynBridge.xTowerWest, 19, LANDMARKS.brooklynBridge.z);
  addAccent(0xffaa52, 28, 34, LANDMARKS.brooklynBridge.xTowerEast, 19, LANDMARKS.brooklynBridge.z);
  addAccent(0xffcf78, 30, 36, LANDMARKS.empireState.x, 58, LANDMARKS.empireState.z);
  addAccent(0xffbe75, 20, 36, -4, 14, 22);

  // 3. Deterministic Post-Processing Pipeline: HalfFloat MSAA -> Restrained UnrealBloom -> ACES OutputPass
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: isRenderMode ? 0 : 4,
  });

  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.34,
    0.40,
    0.90
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  function renderDeterministic() {
    // Clear composer ping-pong & bloom buffers deterministically so frame state never leaks from prior frames
    renderer.setRenderTarget(composer.readBuffer);
    renderer.clear(true, true, true);
    renderer.setRenderTarget(composer.writeBuffer);
    renderer.clear(true, true, true);
    renderer.setRenderTarget(null);
    composer.render(0);
  }

  return {
    composer,
    bloomPass,
    renderDeterministic,
    update(u) {
      skyUniforms.uPhase.value = u;
      torchLight.intensity = 24 + Math.sin(u * Math.PI * 2 * 6) * 2.2 + Math.cos(u * Math.PI * 2 * 10) * 1.1;
    },
    resize(w, h) {
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    },
  };
}
