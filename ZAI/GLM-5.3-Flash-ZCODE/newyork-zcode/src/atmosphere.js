// ============================================================
// Blue Hour Atmosphere, Sky Dome (deep indigo zenith + vivid
// peach sunset horizon band), Soft Shadows & Landmark Lighting
// ============================================================
import * as THREE from 'three';
import {
  STREET_Y, LIBERTY_POS, BRIDGE_Z, BRIDGE_T1, BRIDGE_T2,
  ESB_POS, CHRYSLER_POS, TIMES_SQ_POS, OWTC_POS,
} from './layout.js';

export function buildAtmosphere(scene, renderer, torchWorldPos) {
  // Very light aerial perspective so skyline & rock strata stay sharp and high-contrast
  scene.fog = new THREE.FogExp2(0x0f1e3f, 0.00062);

  // ------------------------------------------------------------
  // 1. Deep Blue-Hour Sky Dome with Rich Peach Horizon Band
  // ------------------------------------------------------------
  const skyGeo = new THREE.SphereGeometry(620, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 d = normalize(vDir);
        float y = d.y;

        // Deep saturated blue-hour twilight palette
        vec3 zenith   = vec3(0.022, 0.048, 0.140); // deep midnight blue
        vec3 midSky   = vec3(0.062, 0.130, 0.305); // rich cobalt blue hour
        vec3 lowBlue  = vec3(0.135, 0.215, 0.410); // horizon twilight blue
        vec3 peach    = vec3(0.950, 0.515, 0.330); // warm post-sunset peach band
        vec3 apricot  = vec3(1.000, 0.690, 0.440); // sunset core glow
        vec3 nadir    = vec3(0.018, 0.036, 0.090); // deep blue void below island

        vec3 col;
        if (y >= 0.0) {
          col = mix(lowBlue, midSky, smoothstep(0.0, 0.22, y));
          col = mix(col, zenith, smoothstep(0.18, 0.68, y));
        } else {
          col = mix(lowBlue * 0.72, nadir, smoothstep(0.0, -0.34, y));
        }

        // Crisp peach band right along the horizon, brightest toward sunset (west-northwest)
        vec3 sunsetAz = normalize(vec3(-0.72, 0.0, -0.58));
        float azMatch = dot(normalize(vec3(d.x, 0.0, d.z)), sunsetAz) * 0.5 + 0.5;
        float band = exp(-pow((y - 0.015) * 11.5, 2.0));
        float wideGlow = exp(-pow((y - 0.045) * 5.8, 2.0));

        col = mix(col, peach, band * (0.44 + 0.52 * pow(azMatch, 1.3)));
        col += apricot * wideGlow * pow(azMatch, 2.4) * 0.34;

        // Subtle deterministic dusk stars in upper twilight sky
        if (y > 0.18) {
          vec3 cell = floor(d * 210.0);
          float st = hash31(cell);
          if (st > 0.9968) {
            float bright = (st - 0.9968) / 0.0032 * smoothstep(0.18, 0.48, y);
            col += vec3(0.88, 0.93, 1.0) * bright * 0.6;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // PMREM environment map for glass towers & oxidized copper
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(skyGeo, skyMat));
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;
  pmrem.dispose();

  // ------------------------------------------------------------
  // 2. Blue-Hour Lighting Rig (warm peach rim + cool twilight fill + cliff bounce)
  // ------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0x5c86cf, 0x2b3954, 1.05);
  scene.add(hemi);

  // Low post-sunset sun from west-southwest casting soft warm-peach highlights & soft shadows
  const sun = new THREE.DirectionalLight(0xffac76, 1.65);
  sun.position.set(-150, 72, 42);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 380;
  sun.shadow.camera.left = -135;
  sun.shadow.camera.right = 135;
  sun.shadow.camera.top = 135;
  sun.shadow.camera.bottom = -135;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 2.2;
  scene.add(sun);

  // Cool sky fill from south-east to bring out Brooklyn Bridge stonework & cliff faces
  const fillLight = new THREE.DirectionalLight(0x7caae8, 0.98);
  fillLight.position.set(115, 58, 125);
  scene.add(fillLight);

  // Upward blue-slate bounce illuminating the jagged floating-island underside
  const underLight = new THREE.DirectionalLight(0x5273ab, 0.68);
  underLight.position.set(10, -95, 95);
  scene.add(underLight);

  // ------------------------------------------------------------
  // 3. Landmark Practical Point Lights
  // ------------------------------------------------------------
  const addPoint = (color, intensity, dist, decay, x, y, z) => {
    const l = new THREE.PointLight(color, intensity, dist, decay);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };

  const torchPos = torchWorldPos || new THREE.Vector3(LIBERTY_POS.x, STREET_Y + 34, LIBERTY_POS.z);
  addPoint(0xffca6b, 46, 52, 1.4, torchPos.x, torchPos.y + 1.0, torchPos.z);
  addPoint(0xffaa55, 22, 32, 1.5, LIBERTY_POS.x, STREET_Y + 14, LIBERTY_POS.z + 4);

  // Brooklyn Bridge warm amber glow across stone towers & arches
  addPoint(0xffa84a, 42, 50, 1.4, BRIDGE_T1, STREET_Y + 18, BRIDGE_Z + 4);
  addPoint(0xffa84a, 42, 50, 1.4, BRIDGE_T2, STREET_Y + 18, BRIDGE_Z + 4);

  // Empire State & Chrysler crowns
  addPoint(0xffd082, 48, 62, 1.35, ESB_POS.x, STREET_Y + 72, ESB_POS.z + 3);
  addPoint(0xdbeeff, 36, 48, 1.4, CHRYSLER_POS.x, STREET_Y + 66, CHRYSLER_POS.z + 3);

  // Times Square vivid glow
  addPoint(0xff4aa2, 34, 38, 1.4, TIMES_SQ_POS.x - 1, STREET_Y + 12, TIMES_SQ_POS.z + 2);
  addPoint(0x2fd0ff, 28, 36, 1.4, TIMES_SQ_POS.x + 2, STREET_Y + 11, TIMES_SQ_POS.z - 5);

  // One WTC spire halo
  addPoint(0xb8dcff, 26, 46, 1.4, OWTC_POS.x, STREET_Y + 64, OWTC_POS.z);

  // Soft warm lantern glow over Central Park Bow Bridge & autumn canopy
  addPoint(0xffc978, 30, 40, 1.35, -3, STREET_Y + 14, -71);

  return { skyMesh, sun };
}
