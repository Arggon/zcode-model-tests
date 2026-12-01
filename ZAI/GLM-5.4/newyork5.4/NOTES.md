# New York — voxel diorama at blue hour (three.js, 12 s seamless loop)

`new-york.html` is the single self-contained scene. `new-york.mp4` is rendered from that
same file (1080×1080, 30 fps, 360 frames, exactly 12.0 s). Everything — geometry, textures,
lighting, lettering, animation — is generated in code; the only external dependency is
three.js **0.170.0** (core + `examples/jsm` addons) from jsDelivr via an import map.

```
newyork5.4/
├── new-york.html      the deliverable scene (self-contained; three.js pinned via import map)
├── new-york.mp4       1080×1080 • 30 fps • 360 frames • 12.0 s • H.264 High • yuv420p • CRF 16 • silent • +faststart
├── stills/            4 PNG frames extracted from the finished video
├── NOTES.md           this file
├── src/               scene source, concatenated by the build (12 numbered parts)
├── build.mjs          inlines src/*.js → new-york.html
├── render.mjs         headless-Chromium frame capture → ffmpeg (the render command)
├── tools/fetch-three.mjs   caches the pinned three.js module graph for the render harness
├── package.json       dev dependency: playwright-core
└── .cache/three/      cached three@0.170.0 modules (render harness only; the page itself uses the CDN)
```

## Opening it

- **Live loop:** open `new-york.html` in any modern browser (needs internet for the three.js CDN).
  It plays the 12 s loop continuously via `requestAnimationFrame`.
- **Render mode:** `new-york.html?render=1&w=2160&h=2160` exposes `window.renderAt(t)` (t in seconds).
  It poses the entire scene and renders exactly one frame from `t` alone — no wall clock, no
  dependence on previously rendered frames. `renderAt(12)` is byte-identical to `renderAt(0)`
  (verified, see below). `window.grabFrame(t, url)` additionally reads the pixels back and POSTs
  them to the harness (render-only helper, not used in live mode).

## What was built

**Island.** Manhattan as a long tapered peninsula (54×260 units) with a round southern tip, the
Hudson along the west shore and the East River along the east, meeting in a wide harbor wedge in
front. Brooklyn's waterfront sits across the river, Liberty Island out in the harbor. The slab is cut
into voxel strata — brown soil, pale fractured stone, grey schist with soil seams — with wavy
boundaries, a stepped/jagged underside produced by quantizing a chamfer-distance field into
terraces, a wet dark band at the waterline, dark pilings under shoreline streets, root strands
hanging under parks, and "stepped ledges" from the terrace quantization.

**City.** A parametric street grid (avenues 6 units apart, streets 8 apart, 6 in the Financial
District) filled by a district-aware generator: tight FiDi tower blocks → Tribeca lofts →
Lower East Side walk-ups → Gramercy → Garment District → Midtown towers → Upper East/West Side
pre-war → Harlem brownstones, each with its own height range, facade styles, lit-window fraction
and setback rules. Every facade voxel picks a window tile whose lit subset is chosen per floor,
so windows read as individually lit. Roofs get water tanks, HVAC boxes, stair bulkheads, stacks
(some venting steam) and antennae with red beacons; brick blocks get fire escapes. Broadway is
carved as a diagonal through the grid. Brooklyn has DUMBO brick warehouses, a cobbled street, a
waterfront park with the carousel pavilion, piers, and brownstone rows behind.

**Landmarks** (half-voxel resolution): Empire State (limestone shaft with vertical window bands,
stepped Art Deco shoulders, lit crown, slim mast with beacon), Chrysler (brick shaft with light
bands, stacked silver crown tiers with dark triangular windows, needle spire), One WTC (square
base morphing through an octagon to a rotated square, glass faces, slender lit antenna) with the
two memorial pools beside it, Woolworth (copper crown and turrets), Municipal Building (giant
open arch), Met Life clock tower, 30 Rock, St Patrick's twin spires, Grand Central, City Hall,
Castle Clinton, the Staten Island Ferry terminal, the TKTS red steps, and the Statue of Liberty:
an eleven-pointed Fort Wood star, granite pedestal and a sculpted figure with drapery folds,
seven-ray crown, raised torch arm with a lit flame, and tablet, flood-lit with baked uplight.

**Brooklyn Bridge** (its own local frame, rotated into place): two granite towers with paired open
Gothic arches (the tunnel walls are darkened so the openings read), blind arches on the narrow
faces, a roadway deck with a raised boardwalk promenade and railings, four looping main cables
strung with "necklace" lights, vertical hangers, diagonal stays, anchorages, and arcaded
approaches up to City Hall and into DUMBO. Lamp posts line the promenade.

**Times Square** — Broadway's diagonal opens into a pedestrian plaza with the red steps, a dozen
animated billboard panels (canvas-drawn ads with lettering that cycles every loop), umbrellas and
pedestrians, yellow taxis on 7th Ave and 42nd St at its edges. **Central Park** — elongated
footprint with the Lake, Bow Bridge (pale arch), the Reservoir, lawns, lit curving paths, the
Mall's paired elms and ~1 500 layered fall-foliage trees.

**Street and harbor life.** Cars, yellow cabs and buses on the avenues, cross streets and the
bridge shuttle, stopping at and releasing from traffic signals; pedestrians on the bridge
promenade, in Times Square, on park paths, in the parks; gulls over the piers; rooftop steam;
the orange Staten Island Ferry circling Liberty Island and a water taxi under the bridge, each
with a bow wave, V-shaped Kelvin wake and lit cabins; waterfall spray and mist.

**Water and sky.** Planar-reflection water (the mirrored scene is rendered to a target with an
oblique clip plane and sampled with ripple-distorted projective UVs) with loop-periodic chop, a
shore-distance mask for shallow water and foam; broad waterfall ribbons off the front lip and
thinner falls down the sides, dissolving into spray and mist; a sky dome with a deep blue
zenith, a peach afterglow band toward the sunset, thin stratus streaks, and a dusk gradient
below the horizon.

## Key techniques

- **One deterministic pose function.** `pose(t)` sets the camera and every time uniform from `t`
  alone. Every animated quantity is periodic with a period that divides 12 s: the camera uses
  `sin/cos(2πt/12)`, water waves are sums of sines whose temporal frequencies are integer
  multiples of 2π/12, particles take `fract(t/period + phase)`, billboards index
  `floor(t·cycles/12)`. Nothing integrates state between frames.
- **Camera.** Raised orbit, azimuth `−3° + 19°·sin(2πt/12)` (38° total sweep), distance
  `340 − 9·cos(2πt/12)` and height `90 − 3·cos(2πt/12)` (a subtle push-in/pull-back), 14° pitch,
  38° FOV. Because the yaw derivative is non-zero and identical on both sides of the seam, the
  motion is continuous through the loop with no pause.
- **Traffic as a 6 s-periodic pattern, not per-vehicle loops.** A car at 3 u/s covers ~40 units in
  12 s on 240-unit avenues, so no vehicle can return to its start. Instead, identical 3-car
  platoons enter each avenue/street every 6 s (the signal cycle) from a tunnel portal and leave
  into one at the far end, so the *flow* settles into a 6 s-periodic steady state. A fixed-step
  car-following + signal simulation (60 Hz) is run once per direction at load, and one platoon's
  trip is recorded as a 60 Hz profile; at render time each vehicle is placed from that table.
  The bridge shuttle is a closed loop with speed chosen so platoon spacing divides the loop.
- **Voxel mesher with baked light.** Dense `Uint32` grids; only exposed faces are emitted, one
  quad per voxel face, with 4-corner ambient occlusion (quad diagonal flipped for smooth AO),
  per-face brightness jitter, an atlas tile per cell, a glossy bucket (low roughness / metalness
  for glass and silver), a per-vertex baked emissive "glow" channel (floodlighting, lit crowns,
  the torch) injected into `MeshStandardMaterial` via `onBeforeCompile`, and a "darken faces that
  look into me" marker on empty cells for the bridge arch interiors.
- **Procedural atlas.** One 2048² canvas (colour) + matching emissive canvas, 64 px tiles with
  replicated gutters so mip-maps never bleed across tiles: 9 facade styles × 32 lit variants,
  strata, pavement, roofs, granite, copper, etc.
- **Determinism by construction in the renderer.** Transparent effects (falls, mist, spray,
  steam, wakes) use alpha-to-coverage with the depth test rather than alpha blending: overlapping
  fragments in one instanced draw have no guaranteed order, and blending (even additive) rounds
  differently depending on that order. With 8× MSAA the results are soft *and* bit-exact.
- **Post chain.** `EffectComposer` on a half-float MSAA(8) target → `GTAOPass` (particles, wakes
  and falls excluded from its G-buffer) → `UnrealBloomPass` (strength 0.32, threshold 0.86,
  restrained) → `OutputPass` (ACES tone mapping, sRGB). PCF-soft shadow map rendered once
  (static sun). PMREM environment generated from the sky dome itself.
- **Capture.** Chromium (playwright-core) on the real GPU; each frame: `renderAt(t)` →
  `gl.readPixels` → POST to the harness → piped as raw RGBA into ffmpeg → Lanczos downscale.

## The render command

```
node tools/fetch-three.mjs            # once: cache the pinned three@0.170.0 modules (optional, see note)
node build.mjs                        # src/*.js → new-york.html
node render.mjs --crf 16 --preset slow
```

`render.mjs` serves `new-york.html` on a random 4xxxx port, launches `/usr/bin/chromium`
headless with `--use-angle=gl --ignore-gpu-blocklist --enable-gpu`, verifies
`WEBGL_debug_renderer_info` reports the hardware GPU (aborts on SwiftShader/llvmpipe), then
captures frames 0–359 at `t = frame / 30` at 2160×2160 and encodes:

```
ffmpeg -f rawvideo -pix_fmt rgba -s 2160x2160 -r 30 -i - \
  -vf "vflip,scale=1080:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -profile:v high -level 4.1 -preset slow -crf 16 -g 60 -bf 2 -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -an -movflags +faststart -frames:v 360 new-york.mp4
```

Other modes: `node render.mjs --preview --t 0,3,6,9` (inspection stills → `preview/`),
`node render.mjs --determinism` (seek-twice / endpoint check), `--start/--end` for partial ranges.

Note on the CDN cache: the page always loads three.js from jsDelivr. During development the CDN
occasionally stalled inside headless Chromium, so the harness answers those exact pinned URLs
from `.cache/three/` via `page.route` when the cache exists. The served bytes are identical to
the CDN's; the HTML is unchanged.

## Verification

- **GPU:** `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3090/PCIe/SSE2, OpenGL ES 3.2)` —
  default headless Chromium on this machine falls back to SwiftShader; `--use-angle=gl` gives the
  real GPU. (The machine has Chromium and Brave, not Chrome/Edge; Chromium was used.)
- **Determinism** (`node render.mjs --determinism`): t = 0, 3, 6, 9, 11.9667, 12 each rendered
  twice in opposite order → all six **byte-identical** (SHA-256 of the PNGs); `renderAt(0)` vs
  `renderAt(12)` **identical**.
- **Seam:** frame 359 → 0 is one ordinary frame step (camera velocity matched by construction,
  all periods divide 12 s); reviewed by stepping across the join in the encoded video.
- **ffprobe** of `new-york.mp4` (final file):
  `codec_name=h264  profile=High  level=41  1080×1080  pix_fmt=yuv420p  color_range=tv
  color_space/primaries/transfer=bt709  chroma_location=left  r_frame_rate=30/1
  duration=12.000000  nb_frames=360 (360 counted with -count_frames)  audio streams=0
  size=11,829,697 bytes (11.83 MB)  bit_rate≈7.9 Mbit/s  moov before mdat (+faststart)`.
- **Seam metric** on the encoded file: mean |Δ| between consecutive frames is 4.24 (358→359),
  4.40 (359→0) and 4.24 (0→1) — the join is an ordinary frame step (the small extra is the
  I-frame at the GOP boundary, not a motion jump).
- Inspected during the build: bridge arches/cables against the water from both orbit extremes,
  Liberty's torch clear of the skyline at every camera position, ESB and Chrysler crowns distinct
  through the orbit, Times Square billboards, Central Park/Bow Bridge, DUMBO, the FiDi waterfront.
  Fixed along the way: a transposed shore-mask texture (striped foam across the harbor), NaNs from
  `pow()` of a negative interpolated base in the wake shader, a traffic bug where exited vehicles
  blocked their lane, a car/bus instanced-index collision, and alpha-blending order noise.

## Build time

Total wall clock from creating the folder (30 Nov 21:38) to the finished video (1 Dec 10:12):
about **12 h 35 min**, of which about **9 h 20 min** was an idle pause between two working
sessions — **active build time ≈ 3 h 15 min**: scene authoring and iteration ≈ 2 h, render
harness plus debugging (CDN stall, NaN in a shader, traffic periodicity, bit-exactness) ≈ 45 min,
and the final render 8 min 27 s (506 s for 360 frames at ≈1.33 s per 2160² frame, RTX 3090).

## Navegación interactiva (añadida después del primer entrega)

`new-york.html` ahora es explorable en el modo en vivo (abierto sin parámetros). El modo `?render=1`
y `renderAt(t)` no cambian: no se crea ni el panel ni los listeners.

- **Cámara orbital alrededor de un punto de mira** (`src/96_nav.js`). `W A S D` o las flechas
  desplazan el punto de mira por la ciudad, `Q`/`E` orbitan, `R`/`F` suben o bajan el ángulo,
  `T`/`G` suben o bajan el punto de mira, `+`/`−` y la rueda hacen zoom (hacia el cursor), `Mayús`
  triplica la velocidad. La velocidad de desplazamiento es proporcional a la distancia, con
  aceleración y inercia suavizadas; el punto de mira está acotado a la isla y el zoom a 22–950.
  Ratón: arrastrar orbita, botón derecho desplaza, doble clic centra; en táctil, un dedo orbita y
  dos dedos hacen zoom y desplazan.
- **Panel de puntos de interés**: diez botones (Estatua de la Libertad, Cascadas del puerto,
  The Battery, Puente de Brooklyn, DUMBO, One WTC, Empire State, Chrysler, Times Square, Central
  Park) que vuelan la cámara en 1,8 s con interpolación en logaritmo del zoom y arco más corto;
  cada uno muestra una ficha con datos reales. Teclas `1`–`0`, `Esc` (vista general), `Espacio`
  (pausa el recorrido donde esté / reanuda con un fundido de 1,6 s), `H` (ayuda de teclas).
  Brújula que gira con el rumbo; botón para ocultar el panel; aviso inferior inicial.
- En pantallas anchas la vista se descentra (`camera.setViewOffset`) para que la ciudad quede en
  la zona libre a la izquierda del panel; en móvil el panel pasa a ser una hoja inferior.
- El modo en vivo renderiza a 1,5× como mínimo (supersolape) para bordes limpios y niebla suave.

**Hallazgo importante.** Al comparar dos sesiones de render independientes de la misma build los
fotogramas diferían ligeramente (≈1 LSB en el 8 % de los píxeles, concentrados en la ciudad).
Causa: `GTAOPass` construye un `SimplexNoise()` para el denoise de Poisson y three.js siembra su
tabla con `Math.random()`, así que la textura de ruido —y la oclusión— cambiaba en cada carga de
la página (no entre fotogramas de la misma sesión, por eso la prueba de determinismo pasaba). Se
corrigió sustituyendo `Math.random` por un generador sembrado solo durante la construcción del
pase; ahora dos sesiones distintas producen PNG idénticos byte a byte, y `new-york.mp4` se volvió
a renderizar desde esa build.

Prueba del modo en vivo: `node tools/nav-test.mjs` (simula teclas, rueda, arrastre, botones,
pausa/reanudación, panel oculto y vista móvil; guarda capturas en `preview/nav/`).

