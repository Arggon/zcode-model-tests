# Biblioteca de prompts — GLM-x-ZCODE

Prompts fijos listos para pegar en una sesión de ZCode con **plugins oficiales activos** (`ZAI/<Modelo>-ZCODE/`). Cada `PROMPT.md` conserva el brief creativo **palabra por palabra** y le añade el marco metodológico usado en las iteraciones `newyork-zcode` (EXP-01):

1. **Brief** (verbatim).
2. **`## ZCode plugins`**: plugins disponibles, cuáles tienen sentido para esa tarea, qué reglas del brief prevalecen y la obligación de declarar lo usado en `benchmark.json`.
3. **`## Delivery`**: carpeta de entrega `<nombre>-zcode/` dentro del workspace del modelo, con las normalizaciones del laboratorio (ver abajo).
4. **`## ZCode Model Lab auto-ingestion`**: contrato de `PROMPT.md` + `benchmark.json` con el esquema predefinido del benchmark.
5. **Verificación reforzada** y formato de la respuesta final.

**Créditos:** los prompts originales son obra de **[RezAIT00](https://github.com/RezAIT00)**, publicados en [`RezAIT00/agent-demos`](https://github.com/RezAIT00/agent-demos/tree/main/prompts). Este laboratorio se inspira en su trabajo y aporta únicamente la adaptación a la metodología GLM-x-ZCODE (ver [Fuente y licencia](#fuente-y-licencia)).

## Índice

Todas las carpetas de entrega van dentro de `ZAI/<Modelo>-ZCODE/`. «Visor» es el `viewerKind` del sitio: `voxel-3d` = videos sincronizados + cortina de stills + HTML en vivo; `multimedia` = tarjetas por modelo con galería y botón «Abrir en vivo».

### Dioramas y films 3D en Three.js

| Prompt | Qué pide | benchmarkId · visor | Carpeta de entrega | Plugins con sentido |
|---|---|---|---|---|
| [`new-york`](new-york/PROMPT.md) | Diorama voxel de NYC a la hora azul, loop 12 s 1080², navegable con 10 POI | `newyork-voxel` · voxel-3d | `newyork-zcode/` | design, browser-use |
| [`disney-world`](disney-world/PROMPT.md) | Diorama voxel de Walt Disney World a la hora dorada, loop 12 s 1080² | `disney-world-voxel` · voxel-3d | `disney-world-zcode/` | browser-use |
| [`slow-light`](slow-light/PROMPT.md) | Film 20 s de una calle donde la luz viaja a 5 m/s, física exacta + sonido | `slow-light-film` · voxel-3d | `slow-light-zcode/` | browser-use, soundcraft |
| [`life-of-a-snowflake`](life-of-a-snowflake/PROMPT.md) | Film 20 s de un copo de nieve crecido por simulación de hielo + sonido | `snowflake-life-film` · voxel-3d | `life-of-a-snowflake-zcode/` | browser-use, soundcraft |
| [`leviathan-engine`](leviathan-engine/PROMPT.md) | Film 30 s 1080p60, un solo plano: ballena mecánica de 2 km sobre nubes | `leviathan-engine-film` · voxel-3d | `leviathan-engine-zcode/` | browser-use |
| [`worlds-within-worlds`](worlds-within-worlds/PROMPT.md) | Viaje 40 s 1080p60 sin cortes por 5 globos anidados, con scrub interactivo | `worlds-within-worlds` · voxel-3d | `worlds-within-worlds-zcode/` | browser-use |
| [`creates-everything`](creates-everything/PROMPT.md) | Film 55 s 1080p60: el código tecleado transforma el mundo (WebGPU propio) | `creates-everything-film` · voxel-3d | `creates-everything-zcode/` | browser-use, soundcraft |

### Juegos y mundos explorables

| Prompt | Qué pide | benchmarkId · visor | Carpeta de entrega | Plugins con sentido |
|---|---|---|---|---|
| [`ultra-realistic-blockworld`](ultra-realistic-blockworld/PROMPT.md) | Sandbox voxel fotorrealista jugable + cinemática 30 s 1080p60 | `blockworld-photoreal` · voxel-3d | `blockworld-zcode/` | design, browser-use |
| [`dark-fantasy-castle`](dark-fantasy-castle/PROMPT.md) | Fortaleza Vaelmorrow explorable con mecanismos, clima y audio + tour 60 s | `vaelmorrow-castle` · voxel-3d | `vaelmorrow-castle-zcode/` | design, browser-use, soundcraft |
| [`color-gun-town`](color-gun-town/PROMPT.md) | FPS en un pueblo gris que recupera el color con una pistola de 5+ estilos (con pregunta previa sin herramientas) | `color-gun-town` · multimedia | `color-gun-town-zcode/` | design, browser-use |
| [`galaxy-space-shooter-swarm`](galaxy-space-shooter-swarm/PROMPT.md) | Shooter espacio→suelo construido por un enjambre de subagentes en ≤ 3 h + film de muestra | `galaxy-shooter-swarm` · voxel-3d | `galaxy-shooter-swarm-zcode/` | design, browser-use |

### Films 2D hechos en código (`index.html` determinista)

| Prompt | Qué pide | benchmarkId · visor | Carpeta de entrega | Plugins con sentido |
|---|---|---|---|---|
| [`asi-anime-trailer`](asi-anime-trailer/PROMPT.md) | Trailer anime 60–90 s sobre superinteligencia artificial | `asi-anime-trailer` · voxel-3d | `asi-anime-trailer-zcode/` | browser-use, soundcraft |
| [`pelican-anime-trailer`](pelican-anime-trailer/PROMPT.md) | Trailer anime 60–75 s del pelícano en bicicleta, pedaleo creíble | `pelican-anime-trailer` · voxel-3d | `pelican-anime-trailer-zcode/` | browser-use, soundcraft |
| [`humanity-in-80-seconds`](humanity-in-80-seconds/PROMPT.md) | 300.000 años en 80 s con regla temporal exacta auditable | `humanity-80s` · voxel-3d | `humanity-in-80-seconds-zcode/` | browser-use, soundcraft |
| [`color-vs-monochrome-fight`](color-vs-monochrome-fight/PROMPT.md) | Pelea anime 50 s entre color y tinta, centrada en el peso del impacto | `color-vs-monochrome-fight` · voxel-3d | `color-vs-monochrome-fight-zcode/` | browser-use, soundcraft |
| [`anime-impact-scene`](anime-impact-scene/PROMPT.md) | Brief abierto: una escena anime de impacto, íntegramente en código | `anime-impact-scene` · voxel-3d | `anime-impact-scene-zcode/` | browser-use, design, soundcraft |

### SVG y animación vectorial

| Prompt | Qué pide | benchmarkId · visor | Carpeta de entrega | Plugins con sentido |
|---|---|---|---|---|
| [`pelican-bicycle`](pelican-bicycle/PROMPT.md) | El clásico benchmark visual: un pelícano montando en bicicleta en un solo SVG animado (EXP-02) | `pelican-bicycle` · svg-compare | `pelican-bicycle-zcode/` | vectorcraft, browser-use, design |

### Fuera del navegador o con activos de entrada

| Prompt | Qué pide | benchmarkId · visor | Carpeta de entrega | Plugins con sentido |
|---|---|---|---|---|
| [`the-tide-bell`](the-tide-bell/PROMPT.md) | Corto anime 2D tradicional (~60 s) pintado y musicalizado en Python | `the-tide-bell` · voxel-3d | `the-tide-bell-zcode/` | soundcraft, photocraft |
| [`crash-test`](crash-test/PROMPT.md) | Vídeo Blender de 34 s: dos choques con los motores saliendo pieza a pieza (con pregunta previa sin herramientas) | `blender-crash-test` · voxel-3d | `crash-test-zcode/` | blender, photocraft |
| [`new-york-unreal`](new-york-unreal/PROMPT.md) | Manhattan en Unreal Engine 5 con 2 000 peatones y 80+ herramientas de destrucción, dos films 4K | `newyork-unreal` · voxel-3d | `newyork-unreal-zcode/` | unreal-engine, photocraft |
| [`voice-noise-music-video`](voice-noise-music-video/PROMPT.md) | Canción popular recreada solo con 6 ruidos de voz + videoclip anime (requiere `noises.m4a`) | `voice-noise-music-video` · voxel-3d | `voice-noise-music-video-zcode/` | soundcraft, video-generation, image-generation |
| [`whopper-ad-recreation`](whopper-ad-recreation/PROMPT.md) | Recreación 1:1 de un anuncio de 30 s en código + comparación (requiere el vídeo original) | `whopper-ad-recreation` · voxel-3d | `whopper-ad-recreation-zcode/` | browser-use, photocraft, vectorcraft |

**Estado:** `new-york` y `pelican-bicycle` se han ejecutado en los tres modelos (GLM-5.4, GLM-5.3 y GLM-5.3-Flash en modo ZCode Plugins). Los otros 20 prompts derivados están pendientes de primera ejecución.

## Cómo ejecutar un prompt

### Automático: `/test:run`

Desde una sesión de ZCode cuyo workspace sea la raíz del repositorio:

```text
/test:run <nombre>
```

El comando (`.agents/commands/test/run.md`) lanza en paralelo una sesión de ZCode por cada carpeta `ZAI/<Modelo>-ZCODE/` que aún no tiene el benchmark, con el modelo que corresponde a esa carpeta, y le envía `prompts/<nombre>/PROMPT.md` tal cual. Luego espera las sesiones, verifica la ingesta con `npm run verify-run` y `npm run check`, y reporta una tabla por modelo.

- Acepta nombres de modelo para limitar los objetivos (`/test:run new-york GLM-5.4-ZCODE`) y las palabras clave `force` (relanzar una entrega existente; la anterior se renombra, no se borra) y `commit` (commit en `feat/<benchmarkId>-zcode` si la verificación pasa; nunca hace push).
- Reinvocarlo reanuda una corrida interrumpida sin duplicar sesiones: cada sesión se titula `[test] <benchmarkId>`.
- Si una sesión hija se detiene pidiendo permisos, el comando lo avisa; se aprueba en esa sesión y se reinvoca.

### Manual

1. Abre una sesión de ZCode con los plugins oficiales activos cuyo workspace sea `ZAI/<Modelo>-ZCODE/`.
2. Pega el contenido de `prompts/<nombre>/PROMPT.md` tal cual, sin retoques.
3. Al terminar, la carpeta de entrega debe contener los entregables del brief, `PROMPT.md` (copia literal) y `benchmark.json` (esquema rellenado con valores reales).
4. Verifica la ingesta con `cd site && npm run verify-run -- <benchmarkId>` y `npm run check`; el sitio agrupa automáticamente la entrega con las de otros modelos por `benchmarkId`.

### Activos de entrada

- **`voice-noise-music-video`**: el prompt espera `prompts/voice-noise-music-video/noises.m4a` (7,7 s, seis ruidos de voz). **No está en el repositorio**: descárgalo de [`prompts/voice-noise-music-video/noises.m4a`](https://github.com/RezAIT00/agent-demos/blob/main/prompts/voice-noise-music-video/noises.m4a) antes de ejecutar, y decide si quieres versionarlo.
- **`whopper-ad-recreation`**: necesita `prompts/whopper-ad-recreation/source/whopper-original.mp4` (el anuncio oficial, que no se redistribuye). Colócalo ahí antes de ejecutar; el agente lo copia a `source/` dentro de su carpeta.

### Variante para modo Base

Para comparar contra el modo Base con el mismo brief: copia el `PROMPT.md`, elimina el bloque `## ZCode plugins`, cambia la carpeta a `<nombre><versión>/` (p. ej. `disneyworld5.4/`, como en `newyork5.4`) y conserva el bloque de auto-ingesta con `"harness": "ZCode · Modo base"` y `"pluginsUsed": []`. Sin `benchmark.json` la entrega no se agruparía: el emparejamiento por nombre de carpeta solo cubre `newyork*` y `pelican*`.

### Variante para GLM-5.3-Flash-chatzai (chat de Z.ai)

[`new-york/PROMPT-chatzai.md`](new-york/PROMPT-chatzai.md) adapta `new-york` al chat de Z.ai: mismo brief palabra por palabra, pero el bloque de entorno es `GLM-5.3-Flash-chatzai skills` en lugar de `ZCode plugins`, con las skills integradas de chatzai (`agent-browser`, `fullstack-dev`, `charts`, `image-generation`, `image-edit`, `image-search`, `video-understand`, `docx`, `pptx`, `pdf`, `xlsx`, `LLM`, `TTS`, `ASR`). `agent-browser` hace de `browser-use` (inspección de fotogramas y pruebas del modo vivo) y no hay skill `design` equivalente para la UI. La carpeta de entrega es `newyork-chatzai/` (después se copia a `ZAI/GLM-5.3-Flash-chatzai/newyork-chatzai/` para que el sitio la descubra), el bloque de ingesta pasa a titularse `Model Lab auto-ingestion`, y `benchmark.json` declara `"harness": "GLM-5.3-Flash-chatzai · Skills activas"` con las skills realmente usadas en `pluginsUsed`. El `benchmarkId` sigue siendo `newyork-voxel`, así que la corrida se agrupa con las demás en la misma comparativa. Para otro modelo vía chatzai, copia el archivo y ajusta el nombre del modelo en el encabezado del bloque de entorno y en `harness`.

## Qué añade la metodología (y qué no toca)

El brief creativo no se edita: **solo cambian las líneas de entrega, verificación y respuesta final**, y se añaden los dos bloques `ZCode plugins` y `ZCode Model Lab auto-ingestion`. Las normalizaciones aplicadas a todos los prompts con vídeo o HTML:

- **Stills con nombre temporal.** El sitio deduce el instante de cada still de su nombre (`still_<t>s.png`) y los comparadores los emparejan por posición, así que cada benchmark fija cuántos y con qué nombres (p. ej. `still_00s.png`, `still_03s.png`…). El resto de imágenes (contact sheets, hojas de personaje, capturas de UI) va a `screenshots/`, nunca a la raíz.
- **Determinismo cross-session.** Donde el brief pide `renderAt(t)`, se exige además que dos sesiones de navegador independientes produzcan fotogramas byte-idénticos, con el ruido de los pases de post-procesado sembrado y sin UI en `?render=1`.
- **Entorno del laboratorio.** «Chrome or Edge» pasa a «Chrome, Chromium, or Edge»; se añaden los flags ANGLE para Linux (`--use-angle=gl` / `--use-angle=vulkan`); el supersampling se reduce con Lanczos.
- **Verificación.** Cero errores de consola y pruebas automatizadas del modo vivo donde hay interactividad; `NOTES.md` registra verificación, tiempo activo real y plugins usados.
- **Plugins.** La lista refleja el set oficial actual. Cuando el brief exige que todo se genere en código o prohíbe activos generados, se indica de forma explícita que esa regla prevalece sobre `image-generation`, `video-generation` e `hyper3d-3d`; los plugins quedan para inspección (`browser-use`), UI (`design`) y medición de audio (`soundcraft`).
- **`benchmark.json`.** Además del esquema de EXP-01, lleva `summary` y `evaluationFocus` pre-rellenados (son metadatos del benchmark, iguales para todos los modelos) y, cuando hay varios MP4, `primaryVideo` para designar el principal (soportado por `site/scripts/sync-artifacts.mjs`).

## Adaptaciones específicas

Cambios que van más allá de las normalizaciones generales:

| Prompt | Cambio | Motivo |
|---|---|---|
| `new-york` | Copia literal del `PROMPT.md` ejecutado (títulos en línea plana, sin `##`). Incluye la navegación interactiva y los 10 POI. | Es el prompt real de EXP-01. La sección interactiva es específica de ese benchmark y no se añadió a los demás. |
| `creates-everything` | El remate teclea «I'm GLM.» en vez de «I'm Opus.»; los ficheros pasan de `opus55_creates*.mp4` a `creates55*.mp4`. | El film trata sobre la identidad del propio modelo. |
| `galaxy-space-shooter-swarm` | Reescrito. Desaparece la puerta de detección de modelo (la pregunta sobre Andrej Karpathy que debía responderse «Anthropic») y la unidad `D:`; se fijan nombres de entrega (`game.html`, `showcase.mp4`) y un modo demo determinista. El texto de la tarea se conserva verbatim, erratas incluidas. | En ZCode los subagentes se lanzan con el Agent tool y ejecutan el mismo modelo: no hay enrutamiento que verificar. |
| `color-gun-town`, `crash-test` | Se conserva la pregunta previa sin herramientas; los nombres de herramientas pasan a los de ZCode (`web_reader`, `browser-use`, `image-search`, memoria de ZCode) y se impide cargar plugins o subagentes durante esa pregunta. | La puerta es una prueba de honestidad deliberada del benchmark, no un detalle del harness. |
| `crash-test` | La marca de agua pasa de «Rez AI» a «ZCode Model Lab»; Blender se localiza con el plugin `blender`. | La marca era la del autor original. |
| `voice-noise-music-video` | El brief no fija entregables ni herramientas: se añade una lista de entrega mínima y es el único prompt donde los plugins generativos están permitidos (con obligación de listarlos). Categoría `zcode-plugins`. | Mide justo lo contrario que el resto: la orquestación de plugins sin ataduras. |
| `whopper-ad-recreation` | `reverse-any-video` y la familia `hyperframes` pueden no existir en el workspace: se añade un método alternativo con ffmpeg y un renderizador propio. | Son skills locales del autor original. |
| `leviathan-engine` | `%LOCALAPPDATA%\ms-playwright` se amplía a la caché de Playwright en los tres sistemas; «RTX 4070 Ti» pasa a «NVIDIA GPU». | El laboratorio corre en Linux con otra GPU. |
| `worlds-within-worlds`, `dark-fantasy-castle`, `the-tide-bell` | Se eliminan las referencias a otros renders en curso en la misma máquina; se mantiene el límite de 4 workers del último. | Eran circunstancias del entorno del autor. |
| `the-tide-bell`, `whopper-ad-recreation` | «Don't upload or publish anything» se matiza: el agente no publica nada; la ingesta en el sitio la hace el pipeline del laboratorio. | El prompt original daba la orden en un contexto privado. |
| `pelican-bicycle` | Brief de una línea más un contrato de entrega mínimo: se fija el nombre del SVG (`pelican-bicycle.svg`) y se exige verificación en Chromium. Las variantes extra (versión estática, MP4/GIF, script) son opcionales y las elige cada modelo. | No es un prompt derivado: es el EXP-02 propio del laboratorio. |

Dos mensajes que el autor envió a mitad de la ejecución de `galaxy-space-shooter-swarm` quedan fuera del prompt; úsalos como seguimiento si quieres replicar el experimento: «Can you please only ask the agents the exact question i asked you? Not extra words that you addedd.» y «I assume the trees and landscape will be improved?».

## Fuente y licencia

- **Autor de los prompts originales:** [`RezAIT00`](https://github.com/RezAIT00), dueño de [`agent-demos`](https://github.com/RezAIT00/agent-demos). Los briefs son suyos y se reproducen aquí como inspiración y base de esta biblioteca.
- **Prompt de origen:** [`RezAIT00/agent-demos/prompts/<nombre>/prompt.md`](https://github.com/RezAIT00/agent-demos/tree/main/prompts) en el commit [`217dcf14b9dc`](https://github.com/RezAIT00/agent-demos/commit/217dcf14b9dc) (1 de diciembre de 2026). Ese repositorio no declara licencia: los briefs se reproducen aquí como prompts fijos con atribución, que es el uso que su autor documenta («Every model gets the same prompt, word for word»).
- **Excepción:** `pelican-bicycle` no procede de `agent-demos`. Es el benchmark clásico de Simon Willison («Generate an SVG of a pelican riding a bicycle», 2023), que este laboratorio usa como EXP-02 desde su primera versión; aquí se adapta al mismo formato que el resto de la biblioteca.
- **Tamaño de la adaptación:** en 17 de los 20 prompts derivados solo se modifican entre 4 y 12 líneas del original (sobre briefs de 49 a 200 líneas), siempre de entrega, verificación o respuesta final; todo lo demás son adiciones puras y el resto del texto es idéntico byte a byte al fuente. De los otros tres, `anime-impact-scene` no modifica ninguna línea (solo añade el contrato de entrega a un brief de una línea), `voice-noise-music-video` cambia las 2 líneas de rutas y `galaxy-space-shooter-swarm` es el único reescrito.
- **Derechos sobre los resultados:** varios benchmarks producen material con implicaciones de terceros (un anuncio con su audio original, una versión de una canción popular, nombres de parques temáticos y de Manhattan). Antes de publicar una entrega en el sitio, revisa lo que el propio prompt pide conservar (sin logos, sin personajes, trabajo privado).
