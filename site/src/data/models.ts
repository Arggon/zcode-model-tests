import type { ModelProfile } from './types';

export const MODELS: ModelProfile[] = [
  {
    id: 'glm-5-4',
    name: 'GLM-5.4',
    provider: 'ZAI',
    family: 'GLM-5',
    tier: 'Flagship',
    accentDot: '#ff6b4a',
    summary:
      'Arquitectura modular de alta precisión. En el diorama 3D de Nueva York separó la escena en 13 módulos compilables (incluyendo navegación orbital interactiva por teclado y panel de 10 puntos de interés), reflejos planares reales en el agua, mesher voxel con AO horneado y determinismo byte a byte entre sesiones.',
    strengths: [
      'Modularización limpia y pipeline reproducible (13 módulos src/ + build.mjs + caché CDN + nav-test.mjs)',
      'Reflejos planares con plano de recorte oblicuo y determinismo cross-session al sembrar el ruido de GTAOPass',
      'Iteración interactiva impecable: navegación WASD/ratón/táctil y panel de 10 POI con vuelos suaves de 1.8 s',
    ],
    repoFolder: 'ZAI/GLM-5.4',
  },
  {
    id: 'glm-5-3',
    name: 'GLM-5.3',
    provider: 'ZAI',
    family: 'GLM-5',
    tier: 'Estándar',
    accentDot: '#e5a93c',
    summary:
      'Equilibrio notable entre velocidad de ejecución (~35 min en Nueva York 3D) y versatilidad. Destaca por resolver la animación del pelícano con cinemática inversa de dos segmentos en Python además de una segunda ilustración detallada.',
    strengths: [
      'Velocidad de iteración alta con 4 pasadas visuales en ~35 minutos',
      'Resolución algorítmica creativa (script Python con cinemática inversa para el pedaleo)',
      'Entregables sólidos en formato único autocontenido (103 KB en Three.js)',
    ],
    repoFolder: 'ZAI/GLM-5.3',
  },
  {
    id: 'glm-5-3-flash',
    name: 'GLM-5.3-Flash',
    provider: 'ZAI',
    family: 'GLM-5',
    tier: 'Rápido',
    accentDot: '#49b6a8',
    summary:
      'Variante rápida de la familia GLM-5. Completó el diorama 3D completo de Nueva York en ~33 minutos incluyendo verificación SHA-256 de determinismo, shaders GLSL de cielo/agua, GTAO y video supersampleado 1620² → 1080².',
    strengths: [
      'Menor tiempo de build en el diorama 3D (~33 min) manteniendo GTAO + UnrealBloom',
      'Bucle C∞ determinista verificado con SHA-256 y 3 pasadas visuales',
      'Ilustración vectorial costera cohesionada con exportación directa a MP4',
    ],
    repoFolder: 'ZAI/GLM-5.3-Flash',
  },
  {
    id: 'inkling-2-mini',
    name: 'Inkling-2-mini',
    provider: 'Inkling',
    family: 'Inkling-2',
    tier: 'Compacto',
    accentDot: '#6ea8fe',
    summary:
      'Modelo compacto probado en arte generativo autocontenido. Entregó Aurora, una aplicación de un solo archivo HTML (18 KB) sin dependencias, con RNG reproducible mulberry32, presets cromáticos, exportación PNG y soporte HiDPI.',
    strengths: [
      'Cero dependencias externas en un entregable ultraligero de 18 KB',
      'Rigor técnico: semilla reproducible visible, HiDPI y controles en vivo',
      'Interfaz responsive verificada en Chromium headless',
    ],
    repoFolder: 'Inkling-2-mini',
  },
  {
    id: 'hungergdemo',
    name: 'Modelo por etiquetar',
    provider: 'Pendiente',
    family: 'HungerGDemo',
    tier: 'Full-Stack',
    accentDot: '#9da3ae',
    unlabeled: true,
    summary:
      'Carpeta HungerGDemo sin identificador de modelo registrado aún. Generó CodeLens Live: una aplicación Node.js completa sin dependencias externas que analiza código JS, dibuja el grafo de dependencias, aplica parches seguros y ejecuta tests reales con node --test.',
    strengths: [
      'Full-stack cero dependencias (server.mjs + motor compartido + frontend + 5 tests propios)',
      'Flujo real analizar → corregir → verificar con ejecución aislada de node --test',
      'Diseño de interfaz pulido y accesible en español con diffs antes/después',
    ],
    repoFolder: 'HungerGDemo',
  },
];

export const MODELS_BY_ID: Record<string, ModelProfile> = Object.fromEntries(
  MODELS.map((m) => [m.id, m])
);
