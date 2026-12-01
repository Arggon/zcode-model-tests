# New York City — Blue Hour Voxel Diorama (`newyork-zcode`)

## What Was Built
A single self-contained HTML file (`new-york.html`, 173.2 KB, pinned to `three@0.170.0` via jsDelivr import map) compiled from 11 modular ES source files (`src/` → `build.mjs`), rendering an ultra-detailed **762,825-voxel** floating-island diorama of New York City at blue hour, alongside a seamless 12-second 1080×1080 30 fps H.264 High video (`new-york.mp4`) and 4 extracted stills (`stills/still_00s.png`, `still_03s.png`, `still_06s.png`, `still_09s.png`).

### Island, Architecture & Landmarks
- **Floating Island Geography**: Tapered Manhattan peninsula with Battery Park at the southern tip, wide Hudson River on the west and East River on the east meeting in a foreground New York Harbor wedge, Liberty Island in the front-left harbor, and compact Brooklyn/DUMBO waterfront on the eastern bank.
- **Geological Strata & Rim**: Layered grey Manhattan schist, weathered brown soil, pale fractured stone bands, stepped perimeter ledges, hanging root slivers under Central Park, wooden piers with dark pilings below the waterline, and a jagged underside sculpted down to `Y = -42`. Four broad foreground waterfall ribbons spill between exposed cliff sections, flanked by thinner side falls and rising voxelized mist puffs.
- **Statue of Liberty & Fort Wood**: 11-point star-shaped Fort Wood stone bastion, classical uplighted granite pedestal, and a high-precision 0.5-unit sub-voxel oxidized copper sculpture angled toward the harbor with seven-ray crown, sculpted robe drapery, tablet, and blooming golden torch.
- **One World Trade Center**: Square finned glass podium transitioning via exact square/rotated-square SDF intersection into 8 alternating triangular glass facets, parapet ring, and slender lit antenna above the Financial District.
- **Brooklyn Bridge & DUMBO**: Two granite towers with paired open pointed Gothic arches, roadway and raised central promenade with tiny pedestrians, 4 catenary suspension cables with amber necklace lights, vertical hangers, and Roebling diagonal stays; brick warehouses, cobbled DUMBO streets, rooftop water towers, and Brooklyn Bridge Park on the eastern bank.
- **Empire State Building & Chrysler Building**: Well-separated Midtown anchors — ESB with limestone shaft, vertical lit window bands, stepped Art Deco shoulders, warm gold/cream crown, and mooring mast; Chrysler with silver sunburst terraced arches, stacked triangular windows, and narrow needle spire.
- **Times Square & Central Park**: Broadway diagonal carving through Midtown with glowing red TKTS steps, pedestrian plaza, animated CanvasTexture LED billboards, and surrounding cabs; elongated Central Park with layered autumn foliage, curving lantern-lit paths, winding reflective lake, and the pale arch of Bow Bridge.
- **Urban Fabric**: Density progression from Financial District towers through a lower SoHo/Midtown-South mid-rise valley (preserving skyline depth) to Midtown and Upper West/East Side blocks, dotted with rooftop water towers, HVAC vents, steam plumes, and iron fire escapes.

### Living City, Water & Blue-Hour Rendering
- **Voxel Engine**: Deterministic `VoxelGrid` (zero `Math.random()`, seeded `hash2`/`hash3`/`fbm2`) with face culling, diagonal-flip baked per-vertex Ambient Occlusion, and 3 material buckets (matte stone/brick/foliage, reflective glass/metal, tone-unmapped emissives).
- **Water & Reflections**: Custom GLSL shader using 5 non-orthogonal rotated wave trains (integer multiples of `2π / 12s`) over deep blue-hour water, broken warm amber/cyan/peach reflections for Lower Manhattan, Brooklyn Bridge, Liberty torch, DUMBO, and dynamic cabin-light reflections tracking the moving ferry and water taxi.
- **Seamless 12 s Loop**: Yellow cabs and MTA buses moving along avenues/cross-streets with smooth periodic stop-and-go traffic signals, pedestrians on Brooklyn Bridge promenade/Times Square/Central Park, orange Staten Island Ferry past Liberty Island and yellow Water Taxi under Brooklyn Bridge (each on closed Catmull-Rom splines with bow wave and V-shaped wake shader), flapping gulls, rooftop steam, and animated Times Square screens.
- **Lighting & Post-FX**: Procedural deep-blue + peach horizon sky dome with PMREM environment map, low warm-peach directional sun (`PCFSoftShadowMap` 2048²), cool twilight fill, upward cliff-detail fill, practical landmark point lights, 4× MSAA render target, restrained `UnrealBloomPass` (`strength 0.26, radius 0.38, threshold 0.90`), and `ACESFilmicToneMapping`.

## Interactive Live Navigation & Points of Interest (Live Mode Only)
Strictly excluded when `?render=1` is present (zero UI DOM, zero UI CSS, zero input listeners, zero `requestAnimationFrame`).
- **Keyboard**: `W/A/S/D` and Arrow keys to pan (speed scaled proportionally to camera distance), `Q/E` yaw orbit, `R/F` pitch, `T/G` target altitude, `+/-` smooth zoom, `Shift` speed boost (`2.4×`), `1–9, 0` POI shortcuts, `Esc` Overview, `Space` smooth pause/resume auto-orbit from current pose, `H` toggle shortcuts overlay.
- **Mouse & Touch**: Left-drag orbit, right-drag pan, wheel zoom toward cursor, double-click raycast focus, 1-finger touch orbit, 2-finger pinch zoom & drag pan.
- **POI Panel & Frustum Offset**: Architectural blue-hour glass HUD with custom inline SVG icons (zero emojis), live SVG compass indicator, active POI info card, collapsible right side panel on wide viewports (applying `camera.setViewOffset` to keep the island centered in the unobstructed area), and collapsible bottom sheet on viewports `≤ 760px`.
- **10 POIs** (1.75 s fly-to with shortest-arc yaw and logarithmic zoom easing):
  1. `Overview (Harbor)` (`1` / `Esc`)
  2. `Statue of Liberty` (`2`)
  3. `Harbor Waterfalls` (`3`)
  4. `Lower Manhattan / One WTC` (`4`)
  5. `Brooklyn Bridge` (`5`)
  6. `DUMBO Waterfront` (`6`)
  7. `Empire State Building` (`7`)
  8. `Chrysler Building` (`8`)
  9. `Times Square` (`9`)
  10. `Central Park (Bow Bridge)` (`0`)

## Exact Render & Extraction Commands
```bash
# Bundle single-file HTML from src/
node build.mjs

# Render 360 frames at 2160x2160 via Chromium Vulkan RTX 3090 -> Lanczos 1080x1080 H.264 High CRF 16
node preview/render-video.mjs
# (Internally pipes PNG frames into:
#  ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i pipe:0 \
#    -vf scale=1080:1080:flags=lanczos -c:v libx264 -profile:v high \
#    -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart -an new-york.mp4)

# Extract the 4 official stills from finished video
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,0)"   -vframes 1 stills/still_00s.png
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,90)"  -vframes 1 stills/still_03s.png
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,180)" -vframes 1 stills/still_06s.png
ffmpeg -y -i new-york.mp4 -vf "select=eq(n\,270)" -vframes 1 stills/still_09s.png
```

## Verification Results
- **WebGL GPU Renderer**: `ANGLE (NVIDIA, Vulkan 1.4.357 (NVIDIA NVIDIA GeForce RTX 3090 (0x00002204)), NVIDIA)` (real GPU, non-SwiftShader).
- **Determinism & Seam (`preview/verify.mjs`)**:
  - `?render=1` UI DOM count: `0`, console/page errors: `0`.
  - `SHA-256(renderAt(0))` === `SHA-256(renderAt(12))` === `1b5a769833ce4af49f1f1598f0b29b029024f9d0e91f17c728b37ccb8e94c545`.
  - Cross-session byte-identical match across two fresh Chromium launches at `t = 0`, `t = 4.5` (`e7472890e54c5a52d5afcf38a3e6c789b64f9b06e8c599ddc4d95ae22610bfe9`), `t = 9.0` (`32dbd6ae58407796158e65f441c03718e61562f2d128c919f431f0e5e7c1ac11`), and `t = 12.0`.
- **Live Interactive Suite (`preview/verify.mjs`)**: Auto-orbit motion, `Space` pause/resume, `WASD`/`Q`/`R`/`T`/`=` movement, POI click & numeric `1–0` + `Esc`, `camera.setViewOffset` on panel open/close, `H` overlay toggle, and mobile `390×844` bottom sheet all passed with **0 console errors**.
- **`ffprobe new-york.mp4`**: `1080×1080`, `h264 (High)`, `yuv420p`, `30/1 fps`, `360` frames, `12.000000 s`, `0` audio streams, `9,176,650` bytes (`8.75 MiB`), `6.12 Mbps`, `+faststart`.

## Total Active Build Time
**44 min** (`2026-12-01T18:25:34Z` → `2026-12-01T19:09:26Z`).
