# New York City — Blue Hour Voxel Diorama (`newyork5.3flash`)

## What Was Built
A single self-contained Three.js (`three@0.174.0` via jsDelivr import map) HTML diorama rendering a floating voxel New York City island at blue hour, plus a deterministic 12.0-second seamless 1080×1080 @ 30 fps H.264 video loop and extracted stills:

- **`new-york.html`**: Standalone WebGL2 scene. Plays the 12-second loop live when opened normally; with `?render=1`, exposes stateless `window.renderAt(t)` where `renderAt(12)` matches `renderAt(0)` bit-for-bit.
- **`new-york.mp4`**: Silent 1080×1080, 30 fps, 360-frame (12.000s) H.264 High (`yuv420p`, CRF 17, `-movflags +faststart`) video supersampled from 1620×1620 with Lanczos downscaling.
- **`stills/`**: Four PNG stills extracted directly from `new-york.mp4` at 0s, 3s, 6s, and 9s (`still_00s.png`, `still_03s.png`, `still_06s.png`, `still_09s.png`).
- **`render.mjs`**: Local Playwright (`playwright-core`) + FFmpeg capture runner with embedded random high-port (`4xxxx`) HTTP server, GPU verification, determinism/seam SHA-256 verification, and PNG pipe encoding.

### Scene Highlights
- **Floating Island Geography & Strata**: Tapered Manhattan peninsula, Hudson & East Rivers meeting in a wide foreground New York Harbor wedge, Liberty Island in the foreground-left harbor, and a compact Brooklyn/DUMBO waterfront across the East River. Watertight stepped voxel bedrock transitions from weathered brown soil to pale fractured stone and dark grey Manhattan schist with stepped ledges, jagged underside spires, dangling roots below Central Park, and dark timber pier pilings beneath piers and waterfront streets.
- **Landmarks**:
  - **Empire State Building**: Limestone shaft, recessed vertical window bands, stepped Art Deco shoulders, warm illuminated crown, and slim mast with aviation beacon.
  - **Chrysler Building**: Separated east of ESB with pale brick shaft, eagle corner accents, terraced silver crown, stacked glowing triangular Art Deco windows, and narrow needle spire.
  - **One World Trade Center**: Square louvered podium, tapered alternating triangular glass faces, luminous roof parapet ring, and slender antenna rising clear of clustered FiDi towers.
  - **Brooklyn Bridge & DUMBO**: Two granite stone towers with paired, genuinely open Gothic pointed arches, roadway deck with amber streetlamps, raised wooden central promenade, four looping catenary cables, vertical suspender hangers, radiating diagonal stays, plus Brooklyn brick warehouses, cobbled DUMBO street, and waterfront park.
  - **Statue of Liberty**: High-detail stepped oxidized-copper figure with seven-ray spiked crown, sculpted robe, tablet, raised blazing torch, classical limestone pedestal, and Fort Wood's 11-pointed star fortress walls angled clearly toward the harbor.
  - **Times Square & Central Park**: Diagonal Broadway plaza with glowing red TKTS steps, animated procedural LED billboard panels, yellow cabs, and Central Park's elongated fall-foliage footprint with curving gravel paths, lake, and pale sandstone arch of Bow Bridge.
- **Urban & Harbor Life**: Stop-and-go yellow cabs and MTA buses synced to 6-second traffic signal cycles, animated pedestrians on the Brooklyn Bridge promenade, Times Square plaza, and Central Park paths, rooftop water towers, fire escapes, rising steam plumes, harbor gulls, orange Staten Island Ferry passing Liberty Island, smaller yellow water taxi cruising beneath the Brooklyn Bridge (both with bow waves, V-shaped wakes, and shimmering cabin reflections), plus broad front waterfall ribbons, thinner side falls, and billowing mist.

## Key Technical Choices
- **Batched Instanced Voxel Engine**: Static geometry is batched into 4 `THREE.InstancedMesh` buckets (`matte`, `glass`, `metal`, HDR `emissive`) with non-overlapping placement and explicit facade offsets to eliminate z-fighting while keeping draw calls minimal.
- **Linear Blue-Hour Shaders & Post-Processing**: Custom GLSL sky dome (deep twilight blue upper sky transitioning to a warm peach horizon band behind the skyline) and harbor water shader (multi-octave organic chop normals, broken amber/warm harbor reflections, Kelvin V-wakes, bow waves, and waterfall lip acceleration) rendered through a 4× MSAA `HalfFloatType` `EffectComposer` with `GTAOPass`, restrained `UnrealBloomPass` (threshold 0.92, strength 0.34), and `OutputPass` (ACES Filmic tone mapping).
- **Stateless Periodic Loop (`renderAt(t)`)**: All motions—including the 40° sinusoidal camera orbit with quadrature push-in/pullback, precomputed periodic stop-and-go traffic tables, closed Catmull-Rom boat splines, procedural canvas billboards, steam, waterfalls, mist, and gulls—are pure periodic functions of `u = ((t % 12) + 12) % 12 / 12`, ensuring bit-identical `renderAt(0) === renderAt(12)` and exact repeat-seek determinism.

## Verification & Visual Iteration
- **GPU Renderer Verified (`WEBGL_debug_renderer_info`)**: `ANGLE (NVIDIA, Vulkan 1.4.357 (NVIDIA NVIDIA GeForce RTX 3090 (0x00002204)), NVIDIA)`.
- **Determinism & Seam Checks**: Seeking `renderAt(3)` twice (before and after `renderAt(12)`) produced identical SHA-256 (`d1208d56d890`); `renderAt(0)` and `renderAt(12)` produced identical SHA-256 (`669c78547070`).
- **Visual Passes**: Iterated across 3 inspection passes (`t = 0, 3, 6, 9, 12s`) to correct linear water shading (eliminating milky washout and reflection striping), position the peach horizon band behind the skyline, sculpt a solid tapered bedrock underside fully inside the 1:1 frame, clear waterfall ribbons past rock ledges, and widen sightline separation between Liberty, 1WTC, ESB, Chrysler, and the open Brooklyn Bridge arches.
- **FFprobe Verification**: `1080×1080`, `30/1 fps`, `360` frames, `12.000000s`, `h264 (High)`, `yuv420p`, 1 stream (silent), `9,345,618` bytes (`9.0 MiB`).

## Exact Render Command
```bash
cd /home/arggondev/Projects/modelTests/ZAI/GLM-5.3-Flash/newyork5.3flash
node render.mjs --inspect --video
```
Still extraction from the encoded MP4:
```bash
ffmpeg -y -v error -i new-york.mp4 -vf "select='eq(n,0)'" -fps_mode passthrough -frames:v 1 stills/still_00s.png
ffmpeg -y -v error -i new-york.mp4 -vf "select='eq(n,90)'" -fps_mode passthrough -frames:v 1 stills/still_03s.png
ffmpeg -y -v error -i new-york.mp4 -vf "select='eq(n,180)'" -fps_mode passthrough -frames:v 1 stills/still_06s.png
ffmpeg -y -v error -i new-york.mp4 -vf "select='eq(n,270)'" -fps_mode passthrough -frames:v 1 stills/still_09s.png
```

## Total Build Time
~33 minutes (including environment verification, three visual design/polish iterations, GPU supersampled 360-frame capture & H.264 encode, and final seam/ffprobe verification).
