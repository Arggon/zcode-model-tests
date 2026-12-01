import type { Benchmark } from './types';

export const BENCHMARKS: Benchmark[] = [
  {
    id: 'newyork-voxel',
    code: 'EXP-01',
    title: 'Diorama 3D Voxel de Nueva York (Hora Azul)',
    shortTitle: 'Nueva York 3D Voxel',
    category: '3d-webgl',
    categoryLabel: '3D / WebGL',
    viewerKind: 'voxel-3d',
    featured: true,
    dateLabel: 'Nov–Dic 2026',
    harness: 'ZCode · Chromium GPU (RTX 3090) · FFmpeg',
    summary:
      'Comparativa directa entre GLM-5.3, GLM-5.3-Flash y GLM-5.4 construyendo desde cero un diorama voxel flotante de Nueva York en hora azul en Three.js, con loop determinista perfecto de 12 segundos (1080×1080 @ 30 fps) y escena WebGL autocontenida.',
    evaluationFocus: [
      'Fidelidad arquitectónica de landmarks (Estatua de la Libertad, One WTC, Puente de Brooklyn, Empire State, Chrysler, Times Square, Central Park)',
      'Calidad de shaders de agua, reflejos, cascadas, iluminación en hora azul y post-procesado',
      'Determinismo matemático (renderAt(0) === renderAt(12) bit-idéntico) y continuidad de tráfico y barcos',
      'Arquitectura de código, tiempo de construcción y disciplina de verificación visual',
    ],
    promptStatus: 'verified',
    promptText: `Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of New York City on a floating island at blue hour. The first frame looks in from New York Harbor. The Statue of Liberty leads the eye toward Lower Manhattan, the Brooklyn Bridge cuts across the East River, and the lit Empire State Building anchors Midtown farther back. Build enough depth between these silhouettes that all four read clearly as the camera moves.

Island and composition
Shape Manhattan into a long, tapered peninsula with a recognizable southern tip. Run the Hudson along its western shore and the East River along its eastern shore. Let them meet in a broad wedge of harbor in the foreground. Put a compact Brooklyn waterfront on the far side of the East River and Liberty Island out in the harbor. Compress distances while preserving those relationships.
Cut the island into layered voxel strata of grey schist, weathered brown soil, and pale fractured stone. Add stepped ledges, slivers of roots below Central Park, dark pier pilings below the streets, and a jagged underside. Let the harbor spill over the front in broad ribbons, with thinner falls along the sides and mist beneath the lip. Keep the channels wide enough for moving boats and their wakes.
Let the density change from the tight streets and piers of Lower Manhattan to Midtown's taller street grid, then open into Central Park. Scatter water towers, fire escapes, rooftop vents and lit windows across the surrounding mid-rise blocks. Leave gaps and lower roofs around the landmark silhouettes.

Landmarks
Empire State Building and Chrysler Building. Model the Empire State Building with a limestone shaft, vertical window bands, stepped Art Deco shoulders, a lit crown, and a slim mast. Give the Chrysler Building enough separation to show its silver crown, stacked triangular windows, and narrow spire.
One World Trade Center. Use a square base, tapered triangular glass faces, and a slender antenna. Give it room above the clustered Financial District towers so its silhouette stays legible.
Brooklyn Bridge. Build two stone towers with paired, open Gothic arches, a roadway and raised promenade, looping suspension cables, vertical hangers, and diagonal stays. Show the deck and cables against the open water. On the Brooklyn bank, put brick warehouses, a cobbled DUMBO street, and a waterfront park at the bridge approach.
Statue of Liberty. Render the oxidized copper figure in stepped voxels with a seven-ray crown, sculpted robe, tablet, and a raised torch. Set it on a stone pedestal within Fort Wood's star-shaped walls. Angle the figure and camera so the face, torch arm, and tablet are readable at island scale.
Times Square and Central Park. Carve out Broadway's diagonal through the grid with the red steps, colored billboard panels, a pedestrian plaza, and yellow taxis at its edges. Give Central Park an elongated footprint, layered fall foliage, curving paths, a lake, and the pale arch of Bow Bridge.

Street and harbor life
Move yellow cabs and city buses along the avenues, stop and release traffic at signals, and animate tiny pedestrians on the Brooklyn Bridge promenade, in Times Square, and along park paths. Add rooftop steam, gently changing billboard graphics, and enough movement on side streets to feel like a lived-in city.
Run an orange Staten Island Ferry past Liberty Island and a smaller water taxi below the Brooklyn Bridge. Give each a bow wave, a V-shaped wake, and warm cabin lights reflected on the water. Move gulls above the piers and animate chop, waterfall spray, and mist. Hide route resets behind piers, buildings, or the edge of the primary view.

Camera and lighting
Set the scene just after sunset. Use a deep blue sky with a band of peach at the horizon, cool stone and water, warm apartment windows, and amber bridge lights. Let colored reflections break up across the harbor. Use soft shadows, ambient occlusion, ACES tone mapping, restrained bloom, and clean antialiasing. Preserve detail in the dark cliff faces and the bridge's stonework.
Make a seamless 12-second loop at 30 fps with visible movement from frame one. Use a slow raised orbit that sweeps across roughly 40 degrees total and returns with a subtle push-in and pullback. Keep the Statue of Liberty, tallest spires, East River span, and rock underside comfortably inside the square frame throughout. Match camera position and velocity across the seam and keep traffic, ferries, and effects moving continuously through it.

Delivery
Work only inside \`newyork5.4\` folder (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

new-york.html is the single self-contained file. The only external dependency allowed is three.js (core plus examples/jsm addons) from an exact pinned version on jsDelivr or unpkg via an import map. Generate all models, textures, lighting and lettering in code. Opened normally, the page plays the loop live. With ?render=1, expose window.renderAt(t) with time in seconds. It must pose the whole scene and render exactly one frame independent of the wall clock or previously rendered frames. renderAt(12) must produce the same image as renderAt(0).
new-york.mp4 is rendered from that same file at 1080×1080, 30 fps, and exactly 12.0 seconds (360 frames). Encode H.264 High, yuv420p, CRF 18 or lower, and -movflags +faststart. The video is silent and contains no added titles, overlays, or UI.
Capture frames at t = frame / 30 for frame indices 0 through 359. Drive the machine's Chrome or Edge with locally installed playwright-core or puppeteer-core, call renderAt for each frame, and pipe the frames into ffmpeg.
Verify the WebGL renderer uses the real GPU with WEBGL_debug_renderer_info. If Chrome falls back to SwiftShader on Windows, try --use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist or run headed.
Capture at a higher resolution and downscale for crisp edges. Verify the output with ffprobe.
stills/ contains 3–4 PNG frames extracted from the finished video.
NOTES.md records what you built, key techniques, the exact render command, and total build time.
Inspect renders during the build. Check that the Brooklyn Bridge arches and cables read against the water, Liberty's torch stays clear of the skyline, and the Midtown crowns remain distinct through the orbit. Fix visible z-fighting, clipping, aliasing and motion discontinuities. Verify that seeking to a time twice gives the same image and that the endpoint matches the opening frame. Watch the encoded loop across its seam and review frames from the start, every three seconds and the end.

In your final reply, provide the absolute paths to new-york.html and new-york.mp4, the ffprobe resolution, fps, frame count, duration and file size, and a 3–5 line summary.`,
    promptNote:
      'Prompt base idéntico para GLM-5.4, GLM-5.3 y GLM-5.3-Flash (variando únicamente la carpeta de entrega). GLM-5.4 recibió además una segunda iteración interactiva en la misma sesión de ZCode.',
    followUpPrompts: [
      {
        id: 'ny-54-nav',
        label: 'ITERACIÓN 2 · NAVEGACIÓN INTERACTIVA',
        modelId: 'glm-5-4',
        text: 'I want to be able to navigate with my keyboard over the city, zoom in and zoom out, also a panel with buttons that leads me to points of interest at the pagoda.',
        outcome:
          'Añadió src/96_nav.js (cámara orbital WASD/flechas, Q/E, R/F, T/G, +/-, Shift, ratón y táctil) + panel con 10 puntos de interés, teclas 1–0, brújula, setViewOffset y corrección del determinismo entre sesiones en GTAOPass. Puedes probarlo directamente desde «Abrir 3D en vivo».',
      },
    ],
    metricColumns: [
      { key: 'buildTime', label: 'Tiempo de build', mono: true },
      { key: 'htmlSize', label: 'Escena HTML', mono: true },
      { key: 'mp4Size', label: 'Video MP4', mono: true },
      { key: 'architecture', label: 'Arquitectura' },
      { key: 'supersampling', label: 'Supersampling', mono: true },
      { key: 'renderTech', label: 'Motor / Post-FX' },
      { key: 'interactive', label: 'Modo interactivo' },
      { key: 'determinism', label: 'Determinismo', mono: true },
    ],
    submissions: [
      {
        modelId: 'glm-5-4',
        label: 'GLM-5.4',
        subtitle: 'Mesher voxel + reflejos planares + navegación teclado & 10 POI (13 módulos)',
        repoPath: 'ZAI/GLM-5.4/newyork5.4',
        buildTime: '~3 h 15 min + iteración nav',
        deliverableSize: '227 KB HTML · 11.83 MB MP4',
        architecture: 'Modular (13 módulos src/ → build.mjs)',
        videoSrc: 'artifacts/newyork-voxel/glm-5-4/new-york.mp4',
        liveHtmlSrc: 'artifacts/newyork-voxel/glm-5-4/new-york.html',
        notesArtifactPath: 'artifacts/newyork-voxel/glm-5-4/NOTES.md',
        stills: [
          { timeSec: 0, label: '0.0 s', src: 'artifacts/newyork-voxel/glm-5-4/still_00s.png' },
          { timeSec: 3, label: '3.0 s', src: 'artifacts/newyork-voxel/glm-5-4/still_03s.png' },
          { timeSec: 6, label: '6.0 s', src: 'artifacts/newyork-voxel/glm-5-4/still_06s.png' },
          { timeSec: 9, label: '9.0 s', src: 'artifacts/newyork-voxel/glm-5-4/still_09s.png' },
        ],
        highlights: [
          'Mesher voxel denso (Uint32) que emite solo caras expuestas con AO de 4 esquinas y luz emisiva horneada por vértice',
          'Agua con reflejo planar real (plano de recorte oblicuo) y máscara de distancia a la costa para espuma',
          'Iteración 2 (src/96_nav.js): navegación orbital con WASD/flechas/Q-E/R-F/T-G/±/Shift, ratón/táctil y panel de 10 POI (teclas 1–0, Esc, Espacio, H) sin tocar ?render=1',
          'Corrigió el no-determinismo entre sesiones de GTAOPass (SimplexNoise con Math.random sembrado) logrando PNG byte-idénticos entre cargas independientes',
        ],
        metrics: {
          buildTime: '~3 h 15 min + nav',
          htmlSize: '227 KB',
          mp4Size: '11.83 MB',
          architecture: 'Modular (13 src/*.js)',
          supersampling: '2160² → 1080² (2×)',
          renderTech: 'Voxel Mesher + Planar Water + GTAO + MSAA 8×',
          interactive: 'Teclado + Ratón + Panel 10 POI',
          determinism: 'SHA-256 cross-session',
        },
      },
      {
        modelId: 'glm-5-3',
        label: 'GLM-5.3',
        subtitle: 'InstancedMesh en 4 cubetas + shaders GLSL + build en 35 min',
        repoPath: 'ZAI/GLM-5.3/newyork5.3',
        buildTime: '35 min 31 s',
        deliverableSize: '103.1 KB HTML · 10.1 MB MP4',
        architecture: 'Monolítico autocontenido (three@0.170.0)',
        videoSrc: 'artifacts/newyork-voxel/glm-5-3/new-york.mp4',
        liveHtmlSrc: 'artifacts/newyork-voxel/glm-5-3/new-york.html',
        notesArtifactPath: 'artifacts/newyork-voxel/glm-5-3/NOTES.md',
        stills: [
          { timeSec: 0, label: '0.0 s', src: 'artifacts/newyork-voxel/glm-5-3/still_00s.png' },
          { timeSec: 3, label: '3.0 s', src: 'artifacts/newyork-voxel/glm-5-3/still_03s.png' },
          { timeSec: 6, label: '6.0 s', src: 'artifacts/newyork-voxel/glm-5-3/still_06s.png' },
          { timeSec: 9, label: '9.0 s', src: 'artifacts/newyork-voxel/glm-5-3/still_09s.png' },
        ],
        highlights: [
          'Cuatro cubetas InstancedMesh (matte con bisel procedural, glass, metal, emissive) con pocas llamadas de dibujo',
          'Domo de cielo GLSL con estrellas puntuales, nubes FBM rotadas y banda crepuscular melocotón-coral',
          '4 pasadas visuales iterativas y render GPU supersampleado 1.5× completado en 35m 31s totales',
          'Bucle C∞ con riel doble de 24 s para ferris/taxis acuáticos ocultando reinicios tras muelles',
        ],
        metrics: {
          buildTime: '35 min 31 s',
          htmlSize: '103.1 KB',
          mp4Size: '10.1 MB',
          architecture: 'HTML monolítico',
          supersampling: '1620² → 1080² (1.5×)',
          renderTech: '4× InstancedMesh + Bloom + MSAA 4×',
          interactive: 'Solo órbita loop',
          determinism: 'SHA-256 bit-exacto',
        },
      },
      {
        modelId: 'glm-5-3-flash',
        label: 'GLM-5.3-Flash',
        subtitle: 'Build más rápido (~33 min) con GTAO + bloom + three@0.174.0',
        repoPath: 'ZAI/GLM-5.3-Flash/newyork5.3flash',
        buildTime: '~33 min',
        deliverableSize: '107.4 KB HTML · 9.3 MB MP4',
        architecture: 'Monolítico autocontenido (three@0.174.0)',
        videoSrc: 'artifacts/newyork-voxel/glm-5-3-flash/new-york.mp4',
        liveHtmlSrc: 'artifacts/newyork-voxel/glm-5-3-flash/new-york.html',
        notesArtifactPath: 'artifacts/newyork-voxel/glm-5-3-flash/NOTES.md',
        stills: [
          { timeSec: 0, label: '0.0 s', src: 'artifacts/newyork-voxel/glm-5-3-flash/still_00s.png' },
          { timeSec: 3, label: '3.0 s', src: 'artifacts/newyork-voxel/glm-5-3-flash/still_03s.png' },
          { timeSec: 6, label: '6.0 s', src: 'artifacts/newyork-voxel/glm-5-3-flash/still_06s.png' },
          { timeSec: 9, label: '9.0 s', src: 'artifacts/newyork-voxel/glm-5-3-flash/still_09s.png' },
        ],
        highlights: [
          'Tiempo total más corto (~33 min) incluyendo 3 pasadas de inspección visual y captura de 360 frames',
          'Post-procesado completo con HalfFloat EffectComposer 4× MSAA, GTAOPass y UnrealBloomPass',
          'Estelas Kelvin en V, olas de proa y aceleración de cascadas integradas en el shader de agua',
          'Determinismo validado con SHA-256 exacto en t=0/12 (669c78547070) y doble búsqueda en t=3 (d1208d56d890)',
        ],
        metrics: {
          buildTime: '~33 min',
          htmlSize: '107.4 KB',
          mp4Size: '9.35 MB',
          architecture: 'HTML monolítico',
          supersampling: '1620² → 1080² (1.5×)',
          renderTech: '4× InstancedMesh + GTAO + Bloom + MSAA 4×',
          interactive: 'Solo órbita loop',
          determinism: 'SHA-256 bit-exacto',
        },
      },
    ],
    takeaways: [
      'GLM-5.4 eleva la ambición técnica: divide el proyecto en 13 módulos, implementa reflejos planares reales en el puerto, AO horneado por cara y captura en 2160², a costa de ~5.5× más tiempo activo (~3 h 15 min frente a ~33–35 min).',
      'En su segunda iteración, GLM-5.4 incorporó navegación completa por teclado/ratón/táctil y un panel de 10 puntos de interés (sin alterar ?render=1), y además descubrió y corrigió la semilla aleatoria de GTAOPass para lograr determinismo byte a byte entre sesiones.',
      'GLM-5.3 y GLM-5.3-Flash entregan resultados sorprendentemente completos en ~33–35 minutos, con determinismo SHA-256 verificado y shaders personalizados.',
    ],
  },
  {
    id: 'pelican-bicycle',
    code: 'EXP-02',
    title: 'Pelícano en bicicleta — SVG y animación',
    shortTitle: 'Pelícano en bicicleta',
    category: 'svg-animation',
    categoryLabel: 'SVG / Animación',
    viewerKind: 'svg-compare',
    dateLabel: 'Nov–Dic 2026',
    harness: 'ZCode · SVG / SMIL / Python / FFmpeg',
    summary:
      'El clásico benchmark visual de razonamiento espacial y dibujo vectorial: generar un pelícano montando en bicicleta en SVG estático y animado. Aquí se comparan lado a lado las entregas de GLM-5.3, GLM-5.3-Flash y GLM-5.4.',
    evaluationFocus: [
      'Anatomía y coherencia mecánica (contacto de patas con pedales, alineación de cuadro, manillar y ruedas)',
      'Calidad de composición, paleta y limpieza del trazado SVG',
      'Fluidez de la animación (SMIL nativo frente a cinemática inversa precomputada y render MP4)',
    ],
    promptStatus: 'verified',
    promptText: 'create an animated svg of a pelican riding a bicycle',
    promptNote:
      'Prompt literal verificado en las sesiones de ZCode de GLM-5.3 y GLM-5.3-Flash (y variante v2 en GLM-5.4).',
    metricColumns: [
      { key: 'staticSize', label: 'SVG estático', mono: true },
      { key: 'animatedSize', label: 'SVG animado', mono: true },
      { key: 'videoExport', label: 'Exportación video' },
      { key: 'technique', label: 'Técnica de animación' },
      { key: 'variants', label: 'Entregables', mono: true },
    ],
    submissions: [
      {
        modelId: 'glm-5-4',
        label: 'GLM-5.4',
        subtitle: 'Versión v2 depurada en SVG estático (9.6 KB) y SMIL animado (26.1 KB)',
        repoPath: 'ZAI/GLM-5.4',
        deliverableSize: '9.6 KB estático · 26.1 KB animado',
        architecture: 'SVG vectorial puro + animación SMIL',
        svgVariants: [
          {
            id: 'v2-animated',
            label: 'SVG animado (v2)',
            kind: 'animated-svg',
            src: 'artifacts/pelican-bicycle/glm-5-4/pelican-bicycle-v2-animated.svg',
            sourceCodePath: 'artifacts/pelican-bicycle/glm-5-4/pelican-bicycle-v2-animated.svg',
            sizeLabel: '26.1 KB',
            note: 'Animación SMIL nativa directamente en el navegador sin dependencias.',
          },
          {
            id: 'v2-static',
            label: 'SVG estático (v2)',
            kind: 'static-svg',
            src: 'artifacts/pelican-bicycle/glm-5-4/pelican-bicycle-v2.svg',
            sourceCodePath: 'artifacts/pelican-bicycle/glm-5-4/pelican-bicycle-v2.svg',
            sizeLabel: '9.6 KB',
            note: 'Ilustración vectorial limpia v2.',
          },
        ],
        highlights: [
          'Trazado compacto y limpio en v2 estático (9.6 KB)',
          'Animación SMIL autocontenida sin necesidad de pipeline externo de video',
          'Sin exportación MP4/GIF en esta entrega (vectorial nativo)',
        ],
        metrics: {
          staticSize: '9.6 KB',
          animatedSize: '26.1 KB',
          videoExport: 'No (SVG puro)',
          technique: 'SVG + SMIL nativo',
          variants: '2 archivos',
        },
      },
      {
        modelId: 'glm-5-3',
        label: 'GLM-5.3',
        subtitle: 'Dos ilustraciones distintas + script Python con cinemática inversa (IK) + MP4/GIF',
        repoPath: 'ZAI/GLM-5.3',
        deliverableSize: '5.9–60.1 KB SVG · 2 MP4 + GIF',
        architecture: 'SVG + generador Python (IK 2 segmentos)',
        svgVariants: [
          {
            id: 'animated-ik',
            label: 'SVG animado (IK)',
            kind: 'animated-svg',
            src: 'artifacts/pelican-bicycle/glm-5-3/pelican-bicycle-animated.svg',
            sourceCodePath: 'artifacts/pelican-bicycle/glm-5-3/pelican-bicycle-animated.svg',
            sizeLabel: '19.4 KB',
            note: 'Generado con make_pelican_animation.py usando cinemática inversa de 2 segmentos para las piernas.',
          },
          {
            id: 'riding-svg',
            label: 'SVG detallado (v2)',
            kind: 'animated-svg',
            src: 'artifacts/pelican-bicycle/glm-5-3/pelican-riding-bicycle.svg',
            sourceCodePath: 'artifacts/pelican-bicycle/glm-5-3/pelican-riding-bicycle.svg',
            sizeLabel: '60.1 KB',
            note: 'Segunda ilustración mucho más detallada (60.1 KB).',
          },
          {
            id: 'static-base',
            label: 'SVG estático base',
            kind: 'static-svg',
            src: 'artifacts/pelican-bicycle/glm-5-3/pelican-bicycle.svg',
            sourceCodePath: 'artifacts/pelican-bicycle/glm-5-3/pelican-bicycle.svg',
            sizeLabel: '5.9 KB',
          },
          {
            id: 'riding-mp4',
            label: 'Video detallado (MP4)',
            kind: 'video',
            src: 'artifacts/pelican-bicycle/glm-5-3/pelican-riding-bicycle.mp4',
            sizeLabel: '2.8 MB',
          },
          {
            id: 'ik-mp4',
            label: 'Video IK (MP4)',
            kind: 'video',
            src: 'artifacts/pelican-bicycle/glm-5-3/pelican-bicycle-animated.mp4',
            sizeLabel: '543 KB',
          },
        ],
        highlights: [
          'Incluye make_pelican_animation.py (23.2 KB) con cinemática inversa de 2 segmentos para acoplar patas y pedales',
          'Entregó dos propuestas visuales: una versión limpia animada por IK y una escena compleja de 60.1 KB',
          'Exportó renders en MP4, GIF y PNG además de los SVG fuente',
        ],
        metrics: {
          staticSize: '5.9 KB',
          animatedSize: '19.4 KB / 60.1 KB',
          videoExport: 'Sí (2 MP4 + GIF)',
          technique: 'Python IK 2-seg + SMIL',
          variants: '7 archivos',
        },
      },
      {
        modelId: 'glm-5-3-flash',
        label: 'GLM-5.3-Flash',
        subtitle: 'Ilustración costera animada en SVG (15.8 KB) + render MP4 (884 KB)',
        repoPath: 'ZAI/GLM-5.3-Flash',
        deliverableSize: '15.8 KB SVG · 884 KB MP4',
        architecture: 'SVG animado + conversión a MP4',
        svgVariants: [
          {
            id: 'flash-svg',
            label: 'SVG animado costero',
            kind: 'animated-svg',
            src: 'artifacts/pelican-bicycle/glm-5-3-flash/pelican-bicycle.svg',
            sourceCodePath: 'artifacts/pelican-bicycle/glm-5-3-flash/pelican-bicycle.svg',
            sizeLabel: '15.8 KB',
            note: 'Escena costera con animación integrada en un único archivo SVG.',
          },
          {
            id: 'flash-mp4',
            label: 'Render MP4',
            kind: 'video',
            src: 'artifacts/pelican-bicycle/glm-5-3-flash/pelican-bicycle.mp4',
            sizeLabel: '884 KB',
          },
        ],
        highlights: [
          'Escena costera unificada y ligera en 15.8 KB de SVG',
          'Incluye exportación limpia a video MP4 de 884 KB',
        ],
        metrics: {
          staticSize: '—',
          animatedSize: '15.8 KB',
          videoExport: 'Sí (MP4 884 KB)',
          technique: 'SVG animado + MP4',
          variants: '2 archivos',
        },
      },
    ],
    takeaways: [
      'GLM-5.3 adoptó un enfoque de ingeniería notable: escribió un generador Python con cinemática inversa para que las patas del pelícano sigan exactamente la órbita de los pedales.',
      'GLM-5.4 priorizó un SVG v2 compacto y limpio tanto en versión estática como animada.',
      'GLM-5.3-Flash resolvió ilustración costera + exportación MP4 en un paquete muy liviano.',
    ],
  },
  {
    id: 'aurora-generative',
    code: 'EXP-03',
    title: 'Aurora — Laboratorio de arte generativo',
    shortTitle: 'Aurora (Arte generativo)',
    category: 'generative-art',
    categoryLabel: 'Arte generativo',
    viewerKind: 'live-sandbox',
    dateLabel: '2026',
    harness: 'ZCode · HTML5 Canvas 2D · Chromium headless',
    summary:
      'Prueba individual de Inkling-2-mini creando una pieza interactiva de arte generativo en un único archivo HTML autocontenido (18 KB), sin librerías externas, con campo de flujo determinista y exportación PNG.',
    evaluationFocus: [
      'Capacidad de empaquetar matemática, canvas HiDPI y UI limpia en un solo archivo sin dependencias',
      'Reproducibilidad real mediante PRNG con semilla (mulberry32) y controles reactivos en tiempo real',
      'Calidad visual, fluidez a 60 fps y comportamiento responsive',
    ],
    promptStatus: 'pending',
    promptText:
      'Pendiente de pegar el prompt original exacto.\n\nObjetivo reconstruido a partir del README.md:\nCrear una pieza interactiva de arte generativo en un único archivo HTML autocontenido sin dependencias externas, basada en un campo de flujo de partículas con semilla reproducible, presets cromáticos, controles en vivo y exportación a PNG.',
    promptNote:
      'No se encontró archivo de prompt en Inkling-2-mini/. Edita este texto en site/src/data/benchmarks.ts cuando quieras añadir el prompt literal.',
    metricColumns: [
      { key: 'bundleSize', label: 'Tamaño total', mono: true },
      { key: 'dependencies', label: 'Dependencias', mono: true },
      { key: 'prng', label: 'Determinismo', mono: true },
      { key: 'presets', label: 'Presets' },
      { key: 'features', label: 'Controles' },
    ],
    submissions: [
      {
        modelId: 'inkling-2-mini',
        label: 'Inkling-2-mini',
        subtitle: 'HTML autocontenido de 18 KB con campo de flujo de partículas y 4 presets',
        repoPath: 'Inkling-2-mini',
        deliverableSize: '18.0 KB HTML (archivo único)',
        architecture: 'Vanilla HTML + CSS + Canvas 2D',
        liveHtmlSrc: 'artifacts/aurora-generative/inkling-2-mini/index.html',
        notesArtifactPath: 'artifacts/aurora-generative/inkling-2-mini/README.md',
        highlights: [
          'PRNG reproducible mulberry32 con semilla visible y botón de nueva semilla',
          '4 presets cromáticos (Aurora, Nebulosa, Bosque, Brasa) + rotación cromática animada',
          '5 sliders en tiempo real (partículas, velocidad, curvatura, desvanecimiento, inclinación), pausa y exportación PNG',
          'Escalado HiDPI automático con devicePixelRatio y verificación de sintaxis + render en Chromium headless',
        ],
        metrics: {
          bundleSize: '18.0 KB',
          dependencies: '0 externas',
          prng: 'mulberry32 (semilla)',
          presets: 'Aurora · Nebulosa · Bosque · Brasa',
          features: '5 sliders · Pausa · Export PNG · FPS',
        },
      },
    ],
    takeaways: [
      'A pesar de ser un modelo compacto, Inkling-2-mini entregó una aplicación interactiva sorprendentemente pulida en solo 18 KB.',
      'El sandbox en vivo permite interactuar directamente con los presets, sliders y exportación PNG sin salir del laboratorio.',
    ],
  },
  {
    id: 'codelens-live',
    code: 'EXP-04',
    title: 'CodeLens Live — App full-stack de análisis de código',
    shortTitle: 'CodeLens Live (Full-Stack)',
    category: 'fullstack-engineering',
    categoryLabel: 'Ingeniería Full-Stack',
    viewerKind: 'engineering',
    dateLabel: '2026',
    harness: 'ZCode · Node.js 26 · node --test',
    summary:
      'Aplicación web full-stack en Node.js sin dependencias externas (carpeta HungerGDemo) que implementa un ciclo real de analizar → corregir → verificar sobre proyectos JavaScript, con grafo de dependencias, diffs antes/después y runner de pruebas en carpeta temporal.',
    evaluationFocus: [
      'Ingeniería full-stack sin dependencias externas (servidor HTTP nativo + motor estático compartido + UI)',
      'Correcciones automáticas seguras y acotadas con verificación real mediante node --test',
      'Diseño de producto, claridad visual y cobertura de pruebas propias',
    ],
    promptStatus: 'pending',
    promptText:
      'Pendiente de pegar el prompt original exacto.\n\nObjetivo reconstruido a partir de HungerGDemo/README.md:\nConstruir una aplicación web interactiva en Node.js sin dependencias externas que demuestre un flujo completo de análisis estático, visualización de dependencias, aplicación de correcciones automáticas con diffs y ejecución real de pruebas unitarias sobre un proyecto de ejemplo.',
    promptNote:
      'HungerGDemo no incluye metadata del modelo que lo generó ni archivo de prompt. Puedes asignar el nombre real del modelo en site/src/data/models.ts.',
    metricColumns: [
      { key: 'dependencies', label: 'Dependencias npm', mono: true },
      { key: 'rules', label: 'Reglas estáticas', mono: true },
      { key: 'demoTransition', label: 'Flujo demo', mono: true },
      { key: 'ownTests', label: 'Suite propia', mono: true },
      { key: 'totalSize', label: 'Código fuente', mono: true },
    ],
    submissions: [
      {
        modelId: 'hungergdemo',
        label: 'HungerGDemo (Modelo por etiquetar)',
        subtitle: 'CodeLens Live · Node.js nativo + analizador compartido + 5/5 tests propios verificados',
        repoPath: 'HungerGDemo',
        deliverableSize: '12 archivos · ~100 KB fuente (0 deps)',
        architecture: 'server.mjs + shared/analyzer.mjs + public/ + tests/',
        notesArtifactPath: 'artifacts/codelens-live/hungergdemo/README.md',
        screenshots: [
          {
            id: 'overview',
            label: 'Estado inicial (45/100)',
            caption:
              'Diagnóstico inicial del proyecto storefront: 7 hallazgos reales (descuento sin validación, redondeo monetario, console.log, var, == y TODO) y salud en 45/100.',
            src: 'media/hungergdemo/overview.png',
          },
          {
            id: 'graph',
            label: 'Mapa de dependencias',
            caption:
              'Grafo interactivo de importaciones entre módulos con ranking de conectividad (cart.js, discounts.js, math.js, summary.js, catalog.js).',
            src: 'media/hungergdemo/graph.png',
          },
          {
            id: 'verified',
            label: 'Verificado (100/100 · 6/6 tests)',
            caption:
              'Tras pulsar «Ejecutar demo», aplica correcciones acotadas y ejecuta node --test en carpeta temporal: 6 pruebas superadas, 0 fallidas en 79 ms, salud 100/100.',
            src: 'media/hungergdemo/verified.png',
          },
        ],
        codeFiles: [
          {
            label: 'shared/analyzer.mjs',
            repoPath: 'HungerGDemo/shared/analyzer.mjs',
            artifactPath: 'artifacts/codelens-live/hungergdemo/analyzer.mjs',
            language: 'javascript',
            description: 'Motor de análisis estático con 8 reglas explicables, generador de grafo y parches deterministas.',
          },
          {
            label: 'server.mjs',
            repoPath: 'HungerGDemo/server.mjs',
            artifactPath: 'artifacts/codelens-live/hungergdemo/server.mjs',
            language: 'javascript',
            description: 'Servidor HTTP local (127.0.0.1) sin dependencias y runner aislado de node --test en directorio temporal.',
          },
          {
            label: 'tests/analyzer.test.mjs',
            repoPath: 'HungerGDemo/tests/analyzer.test.mjs',
            artifactPath: 'artifacts/codelens-live/hungergdemo/analyzer.test.mjs',
            language: 'javascript',
            description: 'Pruebas unitarias verificadas localmente (5/5 pass en 271 ms con npm test).',
          },
        ],
        highlights: [
          'Cero dependencias de npm: funciona en cualquier Node.js ≥ 20 con npm start',
          '8 reglas estáticas transparentes (discount-guard, money-rounding, console-log, prefer-let, strict-equality, remove-debugger, empty-catch, todo-comment)',
          'Suite propia verificada en ejecución real: 5/5 pruebas pasando en 271 ms',
          'La demo guiada eleva el proyecto storefront de salud 45/100 (7 hallazgos, 4 tests fallando) a 100/100 (0 hallazgos, 6/6 tests pasando)',
        ],
        metrics: {
          dependencies: '0 externas',
          rules: '8 reglas',
          demoTransition: '45 → 100/100 (6/6)',
          ownTests: '5/5 pass (271 ms)',
          totalSize: '~100 KB',
        },
      },
    ],
    takeaways: [
      'Demuestra madurez en arquitectura full-stack: motor compartido entre cliente y servidor, aislamiento temporal del runner de tests y diseño visual cohesivo.',
      'Al requerir Node.js para ejecutar node --test, aquí se exhibe con capturas reales del flujo completo (antes/grafo/después) e inspector directo del código fuente.',
    ],
  },
];

export const BENCHMARKS_BY_ID: Record<string, Benchmark> = Object.fromEntries(
  BENCHMARKS.map((b) => [b.id, b])
);
