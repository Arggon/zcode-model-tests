import generatedCatalog from './generated-catalog.json';
import type { ExecutionMode, ModelProfile } from './types';

const CURATED_MODELS: Record<string, Partial<ModelProfile>> = {
  'glm-5-4': {
    tier: 'Flagship · Base',
    accentDot: '#ff6b4a',
    summary:
      'Entorno base sin plugins de ZCode. En el diorama 3D de Nueva York separó la escena en 13 módulos compilables (incluyendo navegación orbital interactiva por teclado y panel de 10 puntos de interés), reflejos planares reales en el agua, mesher voxel con AO horneado y determinismo byte a byte entre sesiones.',
    strengths: [
      'Modularización limpia y pipeline reproducible (13 módulos src/ + build.mjs + caché CDN + nav-test.mjs)',
      'Reflejos planares con plano de recorte oblicuo y determinismo cross-session al sembrar el ruido de GTAOPass',
      'Iteración interactiva impecable: navegación WASD/ratón/táctil y panel de 10 POI con vuelos suaves de 1.8 s',
    ],
  },
  'glm-5-3': {
    tier: 'Estándar · Base',
    accentDot: '#e5a93c',
    summary:
      'Entorno base sin plugins de ZCode. Equilibrio notable entre velocidad de ejecución (~35 min en Nueva York 3D) y versatilidad. Destaca por resolver la animación del pelícano con cinemática inversa de dos segmentos en Python además de una segunda ilustración detallada.',
    strengths: [
      'Velocidad de iteración alta con 4 pasadas visuales en ~35 minutos',
      'Resolución algorítmica creativa (script Python con cinemática inversa para el pedaleo)',
      'Entregables sólidos en formato único autocontenido (103 KB en Three.js)',
    ],
  },
  'glm-5-3-flash': {
    tier: 'Rápido · Base',
    accentDot: '#49b6a8',
    summary:
      'Entorno base sin plugins de ZCode. Variante rápida de la familia GLM-5 que completó el diorama 3D completo de Nueva York en ~33 minutos incluyendo verificación SHA-256 de determinismo, shaders GLSL de cielo/agua, GTAO y video supersampleado 1620² → 1080².',
    strengths: [
      'Menor tiempo de build en el diorama 3D (~33 min) manteniendo GTAO + UnrealBloom',
      'Bucle C∞ determinista verificado con SHA-256 y 3 pasadas visuales',
      'Ilustración vectorial costera cohesionada con exportación directa a MP4',
    ],
  },
  'glm-5-4-zcode': {
    tier: 'Flagship · ZCode Plugins',
    accentDot: '#ff8a65',
    summary:
      'GLM-5.4 con el ecosistema completo de plugins de ZCode activo (browser-use, design, generación de imagen/video/3D, VectorCraft, PhotoCraft, SoundCraft, PDFCraft, Blender, Godot). Permite comparar el salto real frente a GLM-5.4 en modo base.',
    strengths: [
      'Acceso completo a plugins oficiales de ZCode para pipelines multimedia, verificación en navegador y diseño SOTA',
      'Auto-integración inmediata al sitio mediante benchmark.json o detección de artefactos',
      'Comparación directa 1:1 contra GLM-5.4 (sin plugins) sobre el mismo prompt',
    ],
  },
  'glm-5-3-zcode': {
    tier: 'Estándar · ZCode Plugins',
    accentDot: '#f2c14e',
    summary:
      'GLM-5.3 con todos los plugins de ZCode habilitados para pruebas completas de extremo a extremo. Los resultados generados en ZAI/GLM-5.3-ZCODE/ se incorporan automáticamente al catálogo y al comparador.',
    strengths: [
      'Evaluación completa con herramientas y plugins oficiales de ZCode activos',
      'Sincronización automática de HTML en vivo, videos, imágenes, SVG, audio y notas',
      'Comparación directa contra GLM-5.3 base y contra GLM-5.4-ZCODE',
    ],
  },
  'glm-5-3-flash-zcode': {
    tier: 'Rápido · ZCode Plugins',
    accentDot: '#5cd6c6',
    summary:
      'GLM-5.3-Flash con todos los plugins de ZCode habilitados para medir velocidad + calidad cuando un modelo rápido orquesta herramientas especializadas de ZCode.',
    strengths: [
      'Combina baja latencia del modelo Flash con capacidades especializadas de plugins ZCode',
      'Ideal para medir relación coste/velocidad/calidad frente a modelos flagship',
      'Detección automática de nuevas entregas en ZAI/GLM-5.3-Flash-ZCODE/',
    ],
  },
};

const FALLBACK_DOTS = ['#6ea8fe', '#a78bfa', '#f472b6', '#38bdf8', '#4ade80'];

const MODEL_ORDER = [
  'glm-5-4',
  'glm-5-4-zcode',
  'glm-5-3',
  'glm-5-3-zcode',
  'glm-5-3-flash',
  'glm-5-3-flash-zcode',
];

interface RawGeneratedModel {
  id: string;
  name: string;
  provider: string;
  family: string;
  tier: string;
  mode: string;
  baseModelId?: string;
  repoFolder: string;
}

export const MODELS: ModelProfile[] = (generatedCatalog.models as RawGeneratedModel[])
  .map((raw, idx): ModelProfile => {
    const curated = CURATED_MODELS[raw.id];
    const mode: ExecutionMode = raw.mode === 'zcode-plugins' ? 'zcode-plugins' : 'base';
    return {
      id: raw.id,
      name: curated?.name ?? raw.name,
      provider: curated?.provider ?? raw.provider,
      family: curated?.family ?? raw.family,
      tier: curated?.tier ?? raw.tier,
      mode,
      baseModelId: raw.baseModelId,
      accentDot: curated?.accentDot ?? FALLBACK_DOTS[idx % FALLBACK_DOTS.length],
      summary:
        curated?.summary ??
        `Modelo auto-descubierto en ${raw.repoFolder} (${mode === 'zcode-plugins' ? 'con plugins de ZCode activos' : 'modo base sin plugins'}).`,
      strengths: curated?.strengths ?? [
        `Carpeta fuente monitoreada automáticamente: ${raw.repoFolder}`,
        mode === 'zcode-plugins'
          ? 'Entorno con plugins de ZCode habilitados'
          : 'Entorno base sin plugins de ZCode',
      ],
      repoFolder: raw.repoFolder,
    };
  })
  .sort((a, b) => {
    const ia = MODEL_ORDER.indexOf(a.id);
    const ib = MODEL_ORDER.indexOf(b.id);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.name.localeCompare(b.name);
  });

export const MODELS_BY_ID: Record<string, ModelProfile> = Object.fromEntries(
  MODELS.map((m) => [m.id, m])
);

export const CATALOG_STATS = {
  artifactCount: generatedCatalog.artifactCount as number,
  generatedAt: generatedCatalog.generatedAt as string,
};
