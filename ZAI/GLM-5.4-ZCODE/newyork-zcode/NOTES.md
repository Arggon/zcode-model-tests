# New York City — Floating Voxel Diorama (Blue Hour)

## What Was Built
A single self-contained Three.js (`0.170.0` via pinned jsDelivr import map) HTML application (`new-york.html`, bundled from 12 ES modules + `styles.css` via `scripts/build.mjs`) rendering an ultra-detailed blue-hour voxel diorama of New York City on a floating island, paired with a supersampled 12.0-second seamless 1080×1080 30 fps H.264 High video (`new-york.mp4`) and 4 extracted PNG stills (`stills/still_00s.png`, `still_03s.png`, `still_06s.png`, `still_09s.png`).

## Architecture & Key Techniques
- **Modular Voxel Engine (`src/voxel-engine.js`, `src/prng.js`)**: Zero `Math.random()` usage (Mulberry32 / splitmix32 + deterministic 2D/3D FBM noise). Greedy meshing across 4 PBR/HDR material buckets (`matte`, `glass`, `emissive`, `copper`) with classic 4-neighbor per-vertex baked voxel Ambient Occlusion and diagonal quad flipping to prevent AO anisotropy artifacts.
- **Floating Island & Geological Strata (`src/layout.js`, `src/island.js`)**: Tapered Manhattan peninsula (Battery Park → Financial District → SoHo/Village dip → Midtown → Central Park), Hudson River, East River, foreground Harbor wedge, Liberty Island, and Brooklyn/DUMBO waterfront. Layered cliff strata of dark Manhattan schist, weathered brown soil, pale fractured limestone/granite veins, stepped ledges, gnarled dangling roots beneath Central Park, dark wooden pier pilings below waterfront streets/piers, and a jagged tapering stalactite underside.
- **Graduated Urban Fabric (`src/city.js`)**: Sightline-aware building density preserving open visual corridors around every landmark silhouette, wooden rooftop water towers on stilts, iron fire escapes, rooftop vents/bulkheads, clustered warm amber/peach apartment windows, and DUMBO red-brick warehouses with cobbled streets and waterfront park.
- **High-Resolution Sub-Voxel Hero Landmarks (`src/landmarks.js`)**:
  - **Statue of Liberty** (`0.34` sub-voxel scale): 11-pointed Fort Wood star bastion, stepped granite pedestal with colonnade uplights, oxidized verdigris copper robe pleats, 7-ray crown, angled tablet, and raised golden torch angled cleanly toward the harbor camera.
  - **One World Trade Center** (`0.50` scale): Square finned podium base morphing smoothly into 8 alternating upward/downward tapered triangular glass faces, illuminated parapet ring, and slender communications antenna.
  - **Empire State Building** (`0.50` scale): Fluted Indiana limestone shaft with vertical window bands, 3 stepped Art Deco shoulders, illuminated gold/amber tiered crown, and slender mooring mast.
  - **Chrysler Building** (`0.50` scale): Pale brick shaft with dark vertical racing stripes, projecting corner silver eagle gargoyles, gleaming stainless-steel terraced arched crown with stacked glowing triangular sunburst windows, and needle spire.
  - **Brooklyn Bridge** (`0.45` scale + instanced micro-beam cables): Twin granite towers with wide paired open pointed Gothic arches, cambered dual roadway deck, elevated central timber promenade lined with warm amber lights, 4 sweeping parabolic main cables, dense vertical hangers, and fanning Roebling diagonal stay cables.
  - **Times Square & Broadway**: Diagonal bowtie plaza, glowing red TKTS stepped bleachers, and 5 dynamic Canvas2D animated LED billboards ("NYC" equalizer + scrolling ticker, "BROADWAY TONIGHT / ON STAGE" chase marquee, cyan waves, amber Midtown pulses, and color grid).
  - **Central Park & Bow Bridge**: Elongated autumn foliage oasis (crimson, burnt orange, gold, ochre, pine), winding gravel paths, sunken reflective lake, and pale limestone arched Bow Bridge (`0.36` scale) with vintage globe lamps.
- **Blue-Hour Atmosphere & Custom GLSL Water/Waterfalls (`src/atmosphere.js`, `src/water.js`)**:
  - Continuous C∞ twilight sky dome (deep midnight indigo overhead, luminous peach/coral sunset horizon band, twinkling deterministic stars, deep navy void below).
  - Warm peach low directional key light with 4096×4096 `PCFSoftShadowMap`, cool twilight hemisphere light, harbor rim fill, and dedicated cool-slate underside fill preserving cliff strata and stonework detail.
  - Exact basin-clipped GLSL harbor water with periodic 2D organic chop, Fresnel sky reflection, shimmering broken-up reflections from Brooklyn Bridge lamps, Liberty's torch, skyline, DUMBO, and moving boat cabin lights, plus 6 arching waterfall ribbons, falling voxel spray droplets, and drifting layered mist beneath the lip.
  - Post-processing pipeline: `HalfFloatType` `EffectComposer` + `RenderPass` + restrained `UnrealBloomPass` + ACES Filmic `OutputPass` with explicit ping-pong buffer clearing and deterministic transparent `renderOrder` for bit-exact frame reproduction.
- **Seamless 12-Second Animated City & Harbor Life (`src/life.js`, `src/camera-loop.js`)**:
  - Pre-integrated periodic stop-and-go displacement tables for yellow NYC cabs and blue/white city buses obeying synchronized red/amber/green traffic signals at avenues, cross-streets, Broadway/Times Square, and across the Brooklyn Bridge deck.
  - Animated voxel pedestrians strolling along the Brooklyn Bridge promenade, Times Square plaza, Central Park paths & Bow Bridge, and DUMBO waterfront park.
  - Orange Staten Island Ferry cruising past Liberty Island and NYC Water Taxi gliding beneath Brooklyn Bridge, each with foaming bow waves, animated GLSL V-shaped wakes, and dynamic cabin-light water reflections (using twin periodic slots with hidden resets behind piers/harbor edge).
  - Articulated flapping seagulls wheeling above piers, rising rooftop steam plumes, and gently animating Times Square LED billboards.
  - Smooth C∞ 40° raised Harbor camera sweep with immediate motion from frame 0, subtle push-in/pullback, and exact position & velocity match at `t=0` and `t=12`.

## Interactive Controls & Points of Interest (Live Mode Only)
All UI, CSS, and event listeners are strictly isolated from `?render=1` (zero HUD elements mounted during headless rendering).
- **Keyboard**: `W/A/S/D` & Arrow keys (distance-scaled pan over island), `Q/E` (orbit yaw), `R/F` (pitch), `T/G` (target altitude), `+`/`-` (smooth zoom), `Shift` (2.4× boost), `1`–`9` & `0` (fly to POIs), `Esc` (Overview / close help), `Space` (smooth pause/resume orbit from current pose), `H` (toggle shortcuts overlay).
- **Mouse & Touch**: Left-drag orbit, right-drag/Shift-drag pan, wheel zoom toward cursor, double-click raycast focus, 1-finger orbit / 2-finger pinch & pan on touch.
- **UI & Frustum Offset**: Collapsible right-hand editorial glass panel on desktop (`camera.setViewOffset` centers the island cleanly in the unobstructed canvas area), collapsible bottom sheet on mobile (`<= 768px`), active POI info card, live rotating SVG compass rose, and SVG-only icons (zero emojis).
- **10 Points of Interest**:
  1. `1` Overview (Harbor)
  2. `2` Statue of Liberty
  3. `3` Harbor Waterfalls
  4. `4` Lower Manhattan / One WTC
  5. `5` Brooklyn Bridge
  6. `6` DUMBO Waterfront
  7. `7` Empire State Building
  8. `8` Chrysler Building
  9. `9` Times Square
  10. `0` Central Park (Bow Bridge)

## Render Command & Hardware Pipeline
```bash
node newyork-zcode/scripts/build.mjs
node newyork-zcode/scripts/render-video.mjs
```
Inside `scripts/render-video.mjs`, Chromium (`/usr/sbin/chromium`) runs with `--enable-gpu --ignore-gpu-blocklist --use-gl=angle --use-angle=gl --enable-webgl --no-sandbox` at `2160×2160` (`deviceScaleFactor: 1`), verified via `WEBGL_debug_renderer_info` as `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3090/PCIe/SSE2, OpenGL ES 3.2)`. Frames `0..359` (`t = frame / 30`) are piped directly into:
```bash
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i - \
  -vf scale=1080:1080:flags=lanczos \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow \
  -movflags +faststart -an new-york.mp4
```

## Verification Results
- **Determinism & Isolation (`scripts/verify.mjs`, 18/18 PASS)**:
  - `?render=1` mounts 0 HUD/CSS elements, 0 console/page errors, real RTX 3090 WebGL2 renderer.
  - `renderAt(0)` vs `renderAt(12)`: exact byte-identical SHA-256 (`50c738662655937a`).
  - Double seek to `t=4.5`: exact byte-identical SHA-256 (`2379e15ba77898d9`).
  - Two independent fresh Chromium sessions: byte-identical SHA-256 at both `t=0` (`50c738662655937a`) and `t=6` (`a7e440df5a9d3e4e`).
  - Live Desktop (`1440×900`) & Mobile (`390×844`) automated tests: verified WASD/QE/+/- navigation, Space pause/resume, H shortcuts overlay, POI click & numeric keys, Esc reset, `camera.setViewOffset` (`163px` open → `0px` closed), mobile bottom sheet open/auto-close, and **0 console errors**.
- **`ffprobe` Output (`new-york.mp4`)**:
  - Video stream: `h264 (High)`, `1080×1080`, `yuv420p`, `30/1` fps, `360` frames, `12.000000` s, 0 audio streams, `11,636,919` bytes (`11.10 MiB`), bitrate `7,757,946` bps.
- **Visual Inspection**: Reviewed `still_00s.png`, `still_03s.png`, `still_06s.png`, `still_09s.png`, `preview/seam_359.png`, close-ups of Statue of Liberty, Brooklyn Bridge, Empire State, Chrysler, Times Square, and Central Park (Bow Bridge), plus Desktop & Mobile UI captures.

## Build Time & Plugins Used
- **Total Active Build Time**: `44 min`
- **ZCode Plugins Used**: `design` (editorial UI craft for the POI panel, compass, info card, and mobile bottom sheet). Local `playwright-core` + system Chromium RTX 3090 used for visual inspection, automated testing, and video rendering.
