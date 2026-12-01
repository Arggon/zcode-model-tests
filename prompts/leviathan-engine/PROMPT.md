New task: build the 3D film described below. Use whatever tools you need (files, shell, npm, ffmpeg). Your output folder is `leviathan-engine-zcode/` (create it) inside the current model workspace.

# LEVIATHAN ENGINE — 3D showcase brief

Build a cinematic, real-time 3D film in code: a city-sized mechanical whale swimming through the sky at golden hour, above an endless sea of clouds. Make it the most detailed, jaw-dropping thing you can make in a browser. The quality bar is a AAA game cinematic or a film VFX shot, not a tech demo.

## Hard rules

- **Everything is code.** Use no downloaded models, textures, HDRIs, images, fonts-as-images or audio files. Generate every mesh, material, texture, environment map and effect procedurally, with geometry code, canvas, GLSL or noise functions.
- **One self-contained `index.html`**, using three.js loaded through an import map at an exact pinned version (for example `three@0.160.0` from cdn.jsdelivr.net or unpkg.com), along with its `examples/jsm` addons. You may write any other code you need inline.
- **Deterministic time.** The entire scene must be a pure function of time `t` in seconds. Seed every random value with a PRNG. Never use `Math.random()`, `performance.now()` or `Date` in the animation. Expose `window.__renderFrame(t)` that draws exactly the frame at time `t` and returns a promise that resolves once it is on the canvas. A given frame must be byte-identical across two independent browser sessions, whatever order frames were rendered in.
- **Two modes.** Opening `index.html` normally plays the 30 s film in real time on a loop, and pressing `O` toggles a free orbit camera. Opening `index.html?capture` gives a fixed 1920x1080 canvas, no UI, and no autoplay, so it is driven only by `__renderFrame`.

## The subject

The **Leviathan** is a whale roughly 2 km long, made from thousands of interlocking brass, copper and blackened-steel parts: gears, pistons, riveted hull plates, ribs, pipework, and stained-glass portholes that glow from inside.

- Its body is a segmented spine that undulates in a smooth travelling sine wave, so it swims rather than slides. Articulated plate fins and tail flukes follow the motion with secondary lag.
- Gears must mesh for real. Build each one from a proper tooth profile (`THREE.Shape` plus `ExtrudeGeometry` with bevels), and set its angular speed from the tooth-count ratio of its neighbours, so meshing teeth never pass through each other. Use `InstancedMesh` so you can afford thousands of them.
- Materials use `MeshPhysicalMaterial` or custom shaders. Brass and copper get procedural roughness variation, verdigris and patina pooled in crevices, scratches, rivet rows, edge wear and a faint oil sheen. Stained glass uses transmission and coloured emissive light.
- **The world:**
  - A physically based sky with a low sun.
  - A volumetric cloud sea below the whale: raymarched fBm noise with silver linings, forward scattering toward the sun, and soft self-shadowing. It must look volumetric, never like flat planes.
  - A towering storm wall on one side of the frame.
  - The whale's shadow cast across the clouds.
- **The life:**
  - Roughly 2,000 small brass birds flocking with boids around the whale.
  - Dust motes drifting in light shafts.
  - Rain streaks near the storm.
  - Roughly 5,000 lantern drones in the finale.

## Shot list (30.0 s, one continuous camera move, no cuts until the title)

| Time | Shot |
|---|---|
| 0–4 s | **Extreme macro.** Fade from black onto a single brass gear tooth filling the frame, with engraved micro-pattern, an oil sheen, and dust motes glittering in a shaft of light. Very shallow depth of field, with a rack focus onto the next gear meshing in. |
| 4–9 s | **The pull-back.** The camera accelerates backward through the gear train, past hundreds of meshing gears, pumping pistons and a ticking escapement, then out through a glowing porthole in the hull skin. |
| 9–15 s | **The reveal.** The camera keeps flying back until the whole Leviathan is in frame, swimming over the cloud sea at golden hour. God rays stream between its ribs, its shadow sweeps the clouds, and the bird flock wheels past the lens. The scale should feel huge. |
| 15–21 s | **The storm.** The whale swims toward the storm wall. Procedural branching lightning (recursive midpoint-displacement bolts) strikes its dorsal antenna. Electric-blue arcs crawl along the hull, panel seams light up like veins, each flash lights the clouds from inside, and rain streaks across the lens. |
| 21–26 s | **The unfolding.** The rib-cage hull plates hinge open in a staggered wave, each plate rotating on its own hinge. Inside is a miniature glowing city with thousands of warm windows and spires, and at its centre a spinning brass orrery heart. About 5,000 lantern drones rise out of the opening in warm, blooming light. |
| 26–30 s | **The eye.** The camera arcs around to the whale's face. Its giant eye is built from concentric rotating brass rings and a mechanical aperture iris. The iris dilates, then focuses directly on the camera, with a lens flare off the glass. Then a hard cut to black and a minimal title, `LEVIATHAN ENGINE`, set in clean type rendered in code. |

## Image and post-processing

- ACES Filmic tone mapping in sRGB output.
- An `EffectComposer` chain with:
  - Unreal Bloom on the emissives and lightning.
  - Physically motivated depth of field, strongest in the macro shots.
  - Volumetric light shafts or god rays.
  - Subtle film grain, vignette and very light chromatic aberration.
  - SMAA or FXAA.
- The camera follows a smooth spline (Catmull-Rom with eased timing and gentle handheld noise), with no jitter or popping. Detail must hold up at every scale, from the macro tooth to the 2 km whale. Use level of detail or instancing so no shot looks low-poly.

## The video

Write `render.mjs`, which uses Playwright to open `index.html?capture`, steps `__renderFrame(i / 60)` for every frame, and pipes each frame into ffmpeg.

- **Environment:**
  - Node is on the PATH.
  - Install `playwright` locally in your folder. A Chromium headless shell is already cached in Playwright's cache (`%LOCALAPPDATA%\ms-playwright` on Windows, `~/.cache/ms-playwright` on Linux and macOS); if it is missing, install only the Chromium browser.
  - ffmpeg is on the PATH, with `libx264` and `h264_nvenc`.
  - The machine has an NVIDIA GPU. Launch Chromium with GPU flags such as `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or `--use-angle=gl --enable-gpu --ignore-gpu-blocklist` / `--use-angle=vulkan --enable-gpu --ignore-gpu-blocklist` on Linux, then log the WebGL renderer string and confirm it is the NVIDIA GPU, not SwiftShader.
- **Output:** `leviathan-engine.mp4`, 1920x1080, 60 fps, exactly 30.0 s (1,800 frames), H.264 High, `yuv420p`, about CRF 16, `-movflags +faststart`, no audio. This spec is ready for posting on X.
- **Stills:** `stills/` holds exactly five PNG frames extracted from the finished MP4, named `still_00s.png` (the opening macro), `still_03s.png`, `still_12s.png`, `still_18s.png` and `still_24s.png`; also save `screenshots/poster.png` (the eye hero shot).
- **Notes:** `NOTES.md` records what you built, key techniques, the exact render command, the GPU string, the verification results, total active build time, and the ZCode plugins you actually used.

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: `browser-use` or playwright-core with real Chromium to capture and inspect frames, to look at stills full-size, and to confirm `index.html?capture` runs with zero console errors; load the `design` skill only if you add any on-screen UI.
- Where the brief says something is generated in code or forbids downloaded or generated assets, that rule wins: the generative plugins (image-generation, video-generation, hyper3d-3d) are not a shortcut around it.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## Verify before you finish

1. Run `ffprobe` and confirm the resolution, frame rate, frame count, duration and codec.
2. Open the stills with your image-reading tool and look at them critically. Fix black frames, blown-out highlights, flat-looking clouds, z-fighting, gears passing through each other, low-poly silhouettes, empty compositions and camera jitter, then re-render. Iterate until it is genuinely stunning.
3. Report:
   - the absolute paths to `index.html`, `render.mjs`, the MP4 and the stills
   - the `ffprobe` summary and file size
   - the total render time and the GPU string
   - one line on what each shot shows
   - any compromises you made

## ZCode Model Lab auto-ingestion
The site picks up `leviathan-engine-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize and mp4Size from the files; do not add them):

{
  "benchmarkId": "leviathan-engine-film",
  "title": "Leviathan Engine: ballena mecánica de 2 km (Three.js)",
  "shortTitle": "Leviathan Engine",
  "category": "3d-webgl",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "summary": "Film 3D en tiempo real de 30 s (1920×1080 @ 60 fps, un solo movimiento de cámara) de una ballena mecánica de 2 km sobre un mar de nubes volumétricas, con engranajes que engranan de verdad, tormenta con rayos y una ciudad interior que se despliega.",
  "evaluationFocus": [
    "Detalle y escala sostenidos del diente de engranaje macro a la ballena de 2 km sin que nada parezca low-poly",
    "Engranajes con perfil de diente real y velocidades ligadas a la relación de dientes (sin interpenetración)",
    "Nubes volumétricas, tormenta, iluminación y post-procesado con calidad de cinemática AAA; determinismo cross-session"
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
    "supersampling": "<e.g. 3840×2160 → 1920×1080 (2×)>",
    "renderTech": "<gears / clouds / post-FX>",
    "determinism": "<e.g. SHA-256 cross-session>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (film frames go in stills/, every other image such as contact sheets, character sheets, posters or UI captures goes in screenshots/). node_modules/, .cache/ and preview/ are ignored by the site.

Work only inside your own output folder, and do not start any other agents.
