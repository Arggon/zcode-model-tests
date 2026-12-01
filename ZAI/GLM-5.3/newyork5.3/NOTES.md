# New York City — Blue Hour Voxel Diorama (`newyork5.3`)

## What Was Built

- **`new-york.html`**: A single self-contained Three.js (`three@0.170.0` via pinned jsDelivr import map) WebGL2 voxel diorama of New York City on a floating island at blue hour. All geometry, canvas textures, shaders, lighting, and animation are generated procedurally in code.
  - **Floating Island & Geography**: Tapered Manhattan peninsula with Battery Park at its southern tip, flanked by the Hudson River (west) and East River (east) meeting in a broad harbor foreground wedge, Liberty Island in the southwest harbor, and Brooklyn/DUMBO across the East River. Layered cutaway voxel strata (grey Manhattan schist, weathered brown soil, pale fractured quartz seams), stepped ledges, gnarled hanging roots beneath Central Park, dark timber pier pilings below waterfront streets, a jagged tapering underside with floating rock shards, four broad front harbor waterfall ribbons, thinner side falls, and billowing mist clouds.
  - **Landmarks**:
    - **Statue of Liberty**: Oxidized copper voxel sculpture with sculpted robe folds, readable face, seven-ray crown, tablet, and raised glowing torch on a classical pedestal inside Fort Wood's 11-point star fortress walls.
    - **One World Trade Center**: Square finned podium base, tapered antiprism triangular glass shaft, illuminated communication ring, and slender beacon spire rising cleanly above Financial District towers.
    - **Brooklyn Bridge & DUMBO**: Angled ~28° across the East River so both stone towers' paired open Gothic arches read cleanly against the water; roadway deck, raised central wooden promenade, four amber-lit catenary suspension cables, vertical hangers, radiating diagonal stays, brick DUMBO warehouses, cobbled street, and Brooklyn Bridge Park.
    - **Empire State Building & Chrysler Building**: Widely separated Midtown anchors — Empire State with limestone piers, vertical dark-glass window channels, stepped Art Deco shoulders, lit crown, and mast; Chrysler with silver terraced sunburst crown, stacked triangular lit windows, corner gargoyles, and narrow spire.
    - **Times Square & Central Park**: Broadway diagonal cutting through the grid with glowing red TKTS steps, animated procedural LED billboard panels, pedestrian plaza, and yellow cabs; elongated Central Park with layered autumn foliage, curving paths, Lake, and the pale limestone arch of Bow Bridge.
  - **Living City & Harbor**: Stop-and-go yellow cabs and city buses obeying periodic avenue/cross-street traffic signals; continuous bridge traffic; tiny animated pedestrians on the Brooklyn Bridge promenade, Times Square, Bow Bridge, and park paths; animated rooftop steam vents; wheeling seagulls; an orange Staten Island Ferry sweeping past Liberty Island and a yellow-and-white water taxi passing under the Brooklyn Bridge — both with bow waves, expanding V-shaped wakes, warm cabin lights reflected on the water, and route resets hidden inside terminals/behind piers.
- **`new-york.mp4`**: 1080×1080, 30 fps, 12.0s (360 frames), H.264 High (`yuv420p`, CRF 16, `-movflags +faststart`, silent).
- **`stills/`**: 4 PNG frames extracted directly from `new-york.mp4` (`still_00s.png`, `still_03s.png`, `still_06s.png`, `still_09s.png`).
- **`render.mjs`**: Local Playwright-Core + Node HTTP server (`127.0.0.1:4xxxx`) capture harness supporting `--inspect` (determinism & seam hash verification) and `--video` (supersampled GPU capture piped to `ffmpeg`).

## Key Techniques

1. **Instanced Voxel Architecture with Tactile Edge Shading**: Static voxels are batched into four `InstancedMesh` material buckets (`matte` with subtle procedural bevel/edge-AO canvas texture, reflective `glass`, brushed `metal`, and non-tonemapped `emissive`) for tens of thousands of crisp voxels in only a few draw calls.
2. **Blue-Hour Atmosphere & Post-Processing**: Custom continuous GLSL sky dome shader (deep twilight cobalt zenith, pinpoint stars, rotated-octave FBM twilight clouds, and a peach-coral horizon band), low warm sunset key light with 2048×2048 `PCFSoftShadowMap`, cool twilight fill + underside cliff bounce light, ACES Filmic tone mapping, WebGL2 4× MSAA render target, and restrained `UnrealBloomPass`.
3. **Custom Water & Waterfall Shaders**: Periodic animated harbor chop shader breaking up colored twilight reflections (amber bridge lights, Lower Manhattan windows, One WTC blue sheen, Times Square neon, and dynamic ferry/taxi cabin reflections) paired with curved dual-layer cascading waterfall ribbon shaders carved into recessed front spillway channels.
4. **Deterministic C∞ Seamless 12-Second Loop**: With `?render=1`, `window.renderAt(t)` poses the entire scene purely from `((t % 12) + 12) % 12` (zero wall-clock or accumulated state). Camera orbit (`±20° = 40°` sinusoidal sweep + subtle push-in/pullback) matches position and velocity identically across `t=0` and `t=12`; vessels use a dual-conveyor 24s curve with hidden resets; traffic advances an exact integer slot per cycle; shader harmonics use integer multiples of `2π / 12`. Verified bit-identical on repeated `renderAt(3)` calls and between `renderAt(0)` and `renderAt(12)`.
5. **Supersampled GPU Capture**: Rendered at `1620×1620` (1.5×) on the hardware GPU (`ANGLE / NVIDIA GeForce RTX 3090 Vulkan 1.4`) and Lanczos-downscaled to `1080×1080` in `ffmpeg` for clean sub-pixel edges on suspension cables and spires.

## Exact Render Command

```bash
node /home/arggondev/Projects/modelTests/ZAI/GLM-5.3/newyork5.3/render.mjs --video --size=1620
```

Internally, `render.mjs` serves `new-york.html?render=1` on a random local port (`41000–48999`), drives `/usr/sbin/chromium` via `playwright-core` with `--enable-gpu --ignore-gpu-blocklist --use-gl=angle --use-angle=vulkan --enable-features=Vulkan --no-sandbox`, calls `window.renderAt(frame / 30)` for `frame = 0..359` at `1620×1620`, and pipes PNG frames directly into:

```bash
ffmpeg -y -f image2pipe -vcodec png -r 30 -i - \
  -vf scale=1080:1080:flags=lanczos \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow \
  -movflags +faststart -an new-york.mp4
```

Stills were extracted from `new-york.mp4` at frames 0, 90, 180, and 270:

```bash
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,0)" -vframes 1 stills/still_00s.png
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,90)" -vframes 1 stills/still_03s.png
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,180)" -vframes 1 stills/still_06s.png
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,270)" -vframes 1 stills/still_09s.png
```

## Build Time

- **Total build time**: 35m 31s (including environment/GPU verification, 4 iterative build-and-inspection passes, full 360-frame supersampled GPU render, `ffprobe` verification, and still extraction).
