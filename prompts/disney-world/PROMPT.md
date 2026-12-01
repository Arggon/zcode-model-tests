Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of WALT DISNEY WORLD (Orlando, Florida) on a floating island in the sky. Super high detail, cinematic quality, saturated colors.

ISLAND
Irregular oval floating island (not a perfect circle), wavy organic coastline.
Thick cliff sides with layered Florida rock strata (cream limestone, orange sandy clay, tan sand, dark peat bands), mossy outcrops, hanging roots and grey Spanish moss, palm fronds and pink bougainvillea dripping off the rim.
Jagged underside tapering into stalactite-like rock spikes.
The turquoise Seven Seas Lagoon sits in front of the castle with a small palm-covered island in its middle, joined by a channel to Bay Lake. The water pours off two edges of the island as wide waterfalls with mist at the bottom. Add 3–4 smaller waterfalls off the rim.
6 small floating islets around it, each with a tiny prop: a carousel with a striped canopy and bobbing horses, a spinning teacup ride, a balloon-vendor cart with a big bunch of colorful balloons, a pink flamingo pond, a white lighthouse on a sandbar, a striped lifeguard tower on a little palm beach. One islet has its own mini waterfall.

LANDMARKS (instantly recognizable, the main focus; no generic houses or hotel blocks)
Cinderella Castle (the hero, at the center): white and cream stone walls, a cluster of slender turrets with deep-blue conical roofs and gold finials, one tall central spire, gold trim, a moat and an arched gateway. It stands at the end of Main Street, U.S.A.
Main Street, U.S.A.: a straight street of colorful Victorian storefronts with ornate trim and gas lamps, leading from a red-brick train station to the castle hub.
Spaceship Earth: a huge silver geodesic sphere built from triangular facets, raised on its legs, beside the World Showcase lagoon ringed by tiny pavilions (a red pagoda, a stepped stone pyramid, a Moorish arch, a little half-timbered village).
Tree of Life: a giant baobab-like trunk with carved animal shapes in the bark and a vast dome of green leaves, surrounded by a savanna with giraffes, elephants and acacia trees.
Space Mountain: a white, ribbed conical dome ringed by thin pointed spires.
Big Thunder Mountain: red-orange desert rock spires with a runaway mine train racing in and out of the rocks.
Hollywood Tower Hotel: a tall weathered tan-and-rose Pueblo Deco tower with a lightning-scarred facade and a drop-ride elevator that falls and rises.
Contemporary Resort: a tall A-frame hotel with the monorail running straight through its open atrium.
Monorail: sleek white monorail trains with colored stripes gliding on a raised beam that loops around the island and through the Contemporary.

PARKS & LIFE
Everything else is lush Florida greenery and theme-park gardens: tall palms, live oaks draped in Spanish moss, cypress at the water's edge, clipped topiary, bright flower beds in reds, yellows and purples, winding paths and plazas.
Hundreds of tiny guests (many holding colorful balloons, some pushing strollers), a small parade of bright floats rolling down Main Street, a red steam train circling the castle park on its railroad, a white paddle-wheel riverboat with a smoking stack on the river, ferryboats and small motorboats with wakes on the lagoon, Skyliner gondola cabins in bright colors gliding on cables between parks, egrets and pelicans flying.
3 hot-air balloons in red, white and blue drifting around the island; small white voxel clouds.

LIGHTING & RENDER
Golden hour just before sunset: warm low sun with long soft shadows, sky grading from peach and pink at the horizon to deep blue above, bright saturated colors, the castle and Main Street lamps beginning to glow, and fireworks bursting above the castle in a repeating sequence. Subtle bloom, ACES tone mapping, ambient occlusion, high-quality antialiasing.

CAMERA & ANIMATION
12-second loop at 30 fps, with motion from the very first frame.
Smooth slow orbit around the island (about 50°) with a very light zoom-in. No close-ups, the whole island always in frame, Cinderella Castle facing the camera for most of the orbit.
Everything animated: monorail looping, steam train, parade floats, mine train, drop-tower elevator, carousel and teacups spinning, gondolas, ferries and riverboat, guests and balloons, birds, waterfalls, fireworks, hot-air balloons, islets gently bobbing.

No characters, mascots, logos or written signage: the architecture alone makes it recognizable.

---

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: `browser-use` or playwright-core with real Chromium to inspect render frames and to confirm the live page plays the loop with zero console errors; load the `design` skill only if you add any on-screen UI.
- Where the brief says something is generated in code or forbids downloaded or generated assets, that rule wins: the generative plugins (image-generation, video-generation, hyper3d-3d) are not a shortcut around it.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## Delivery

Work only inside `disney-world-zcode/` (create it) inside the current model workspace, apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. `disney-world.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the loop live. With `?render=1` it mounts zero UI/listeners and exposes `window.renderAt(t)` with time in seconds, rendering exactly one frame independent of the wall clock, `Math.random()` noise seeds or previously rendered frames, so re-rendering a frame gives the identical image and two independent browser sessions produce byte-identical frames. `renderAt(12)` must produce the exact same image as `renderAt(0)` so the loop is seamless.
2. `disney-world.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 12.0 s (360 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome, Chromium, or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11` on Windows or `--use-angle=gl` / `--use-angle=vulkan` on Linux, always with `--enable-gpu --ignore-gpu-blocklist`, or run headed.
   - Capture at a higher resolution (e.g. 2×) and downscale with Lanczos for crisp edges. Verify with ffprobe.
3. `stills/` contains exactly four PNG frames extracted from the finished video, named `still_00s.png`, `still_03s.png`, `still_06s.png` and `still_09s.png`.
4. `NOTES.md` records what you built, key techniques, the exact render command, verification results, total active build time, and the ZCode plugins you actually used.

## ZCode Model Lab auto-ingestion
The site picks up `disney-world-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize and mp4Size from the files; do not add them):

{
  "benchmarkId": "disney-world-voxel",
  "title": "Diorama 3D Voxel de Walt Disney World (Hora Dorada)",
  "shortTitle": "Disney World 3D Voxel",
  "category": "3d-webgl",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "summary": "Diorama voxel de Walt Disney World sobre una isla flotante a la hora dorada, en un único HTML de Three.js: castillo de Cenicienta, Spaceship Earth, Tree of Life, monorraíl y fuegos artificiales, con loop determinista de 12 segundos (1080×1080 @ 30 fps).",
  "evaluationFocus": [
    "Reconocibilidad instantánea de los hitos (castillo de Cenicienta, Spaceship Earth, Tree of Life, Space Mountain, Tower Hotel)",
    "Densidad de vida animada: monorraíl, tren de vapor, desfile, góndolas, ferris, invitados, globos y fuegos artificiales",
    "Determinismo (renderAt(0) ≡ renderAt(12) byte a byte, cross-session) y calidad de la iluminación a la hora dorada"
  ],
  "subtitle": "<1 line: what this run built>",
  "buildTime": "<real active build time, e.g. 2 h 10 min>",
  "architecture": "<e.g. Modular (14 módulos src/ → build.mjs)>",
  "pluginsUsed": [
    "<plugins actually used>"
  ],
  "prompt": "<exact prompt text>",
  "highlights": [
    "<3–4 concrete technical highlights>"
  ],
  "metrics": {
    "buildTime": "<same real time>",
    "supersampling": "<e.g. 2160² → 1080² (2×)>",
    "renderTech": "<mesher / water / post-FX>",
    "determinism": "<e.g. SHA-256 cross-session>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (frames go in stills/). node_modules/, .cache/ and preview/ are ignored by the site.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Is every landmark instantly recognizable, above all the castle, Spaceship Earth and the Tree of Life? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end, plus the loop seam). Open the page normally as well and confirm it plays the loop live with zero console errors, and verify that seeking to a time twice gives the exact same image (and matches across two fresh page loads).

Final reply: absolute paths to `disney-world.html` and `disney-world.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
