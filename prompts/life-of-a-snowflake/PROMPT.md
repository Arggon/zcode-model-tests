Create a single self-contained HTML file using three.js that renders the complete life of one snowflake, from a speck of dust to landing on a dark wool mitten. Its shape is a diary of the air it fell through, and the growth must follow real ice physics.

THE PHYSICS (keep to this)
Ice grows as a hexagonal prism. The shape it grows into depends on temperature and humidity (the Nakaya diagram):
- thin plates near −2 °C
- needles and hollow columns near −5 °C
- plates again from about −10 °C to −22 °C, branching into stellar dendrites near −15 °C when the air is very humid
- columns again below about −22 °C
As the crystal falls through layers of the cloud, each layer changes how it grows. Plates sprout arms, the arms sprout side branches when humidity spikes, and the tips grow into sectored plates when it drops. All six arms grow identically because they live through the same history; that is why a snowflake is symmetric.
Use a real growth model: a 3D or 2.5D diffusion-limited growth simulation on a hexagonal lattice (in the spirit of the Gravner–Griffeath model), driven by a scripted temperature and humidity timeline. Run it at fixed timesteps from t=0 and cache it, rather than animating a hand-drawn shape.

THE FILM (20 s, 30 fps, motion from the first frame)
0–3 s: inside a cold cloud, a microscopic dust grain glints in the light. Water vapour condenses, freezes, and a tiny hexagonal prism appears.
3–15 s: one continuous macro shot following the tumbling crystal as it falls through the cloud. The background mist shifts colour and density with each layer, and the crystal grows in visible stages: plate, then six arms, side branches, sectored tips, and a ridged, faceted centre. Tiny air bubbles are trapped inside.
15–18 s: it falls out of the cloud base into gentle snowfall over a quiet pine valley at dusk.
18–20 s: it lands on a dark wool mitten beside dozens of other flakes, every one different. The camera rests in macro on our flake, its six arms catching the light.

LOOK
Glassy ice with refraction, faceted reflections, sparkling edges and subtle thin-film interference where it is thinnest. Cold blue light with a warm rim light, deep macro depth of field with soft bokeh, filmic tone mapping. The wool fibres are crisp and fuzzy.

SOUND
Give the film a complete sound design: ambience, sound effects synced to the on-screen events, and a music score where it helps. Derive cue times from the same timing code the film uses, so every hit lands on the exact frame it belongs to.
Delicate and crystalline:
- The cloud: soft wind inside it.
- The growth: tiny glassy, shimmering tones as the crystal grows. Give each growth stage a new chime or texture, with the arms sprouting as bright little arpeggios.
- The landing: muffled snowfall over a calm valley at dusk, then a tiny soft tick when the flake lands on the mitten.
- The score: gentle and sparse, piano or celesta-like.

---

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: `browser-use` or playwright-core with real Chromium to inspect render frames and to confirm the live page plays the film with zero console errors; `soundcraft` may help you mix, bounce or measure the soundtrack, but every sound still comes from your own code.
- Where the brief says something is generated in code or forbids downloaded or generated assets, that rule wins: the generative plugins (image-generation, video-generation, hyper3d-3d) are not a shortcut around it.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## Delivery

Work only inside `life-of-a-snowflake-zcode/` (create it) inside the current model workspace, apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. `snowflake.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the film live. With With `?render=1` it mounts zero UI/listeners and exposes `window.renderAt(t)` with time in seconds, rendering exactly one frame independent of the wall clock, `Math.random()` noise seeds or previously rendered frames, so re-rendering a frame gives the identical image and two independent browser sessions produce byte-identical frames. Anything simulated (physics, particles, flocks, fluids) is stepped with a fixed timestep from t=0 and cached or replayed.
2. `snowflake.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 20.0 s (600 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome, Chromium, or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11` on Windows or `--use-angle=gl` / `--use-angle=vulkan` on Linux, always with `--enable-gpu --ignore-gpu-blocklist`, or run headed.
   - Capture at a higher resolution (e.g. 2×) and downscale with Lanczos for crisp edges. Verify with ffprobe.
3. `stills/` contains exactly four PNG frames extracted from the finished video, named `still_01s.png`, `still_09s.png`, `still_16s.png` and `still_19s.png`.
4. `NOTES.md` records what you built, key techniques, the exact render command, verification results, total active build time, the ZCode plugins you actually used, and a Sound section with the cue sheet (time → sound) and the exact audio commands.
5. `audio/` and `snowflake-sound.mp4`: the soundtrack, muxed onto the film.
   - Generate everything yourself, free and locally: procedural synthesis in code (a Node or Python script, or an OfflineAudioContext), and/or local audio-generation tools if you have them. Don't use paid services, voices or cloned voices, downloaded samples or copyrighted music.
   - Make the audio render reproducible (seeded) and keep its source in an `audio/` folder. Export a 48 kHz stereo WAV, `audio/snowflake.wav`, exactly as long as the video.
   - Mix for X: integrated loudness about −16 LUFS, true peak at or below −1 dBTP, no clipping, and short fades at the start and end.
   - Add the audio without re-encoding the picture: `ffmpeg -i snowflake.mp4 -i audio/snowflake.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart snowflake-sound.mp4`. Keep the silent `snowflake.mp4` as well.

## ZCode Model Lab auto-ingestion
The site picks up `life-of-a-snowflake-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize and mp4Size from the files; do not add them):

{
  "benchmarkId": "snowflake-life-film",
  "title": "La Vida de un Copo de Nieve (simulación de hielo)",
  "shortTitle": "Vida de un Copo de Nieve",
  "category": "3d-webgl",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "summary": "Film de 20 s en Three.js sobre la vida completa de un copo de nieve, crecido por una simulación real de crecimiento difusivo limitado en red hexagonal (modelo de Gravner–Griffeath) guiada por una línea temporal de temperatura y humedad, con sonido sintetizado.",
  "evaluationFocus": [
    "La forma final registra las etapas de crecimiento (placas, brazos, ramificaciones, puntas sectorizadas) con los seis brazos idénticos",
    "El crecimiento procede de la simulación, no de morfar una forma dibujada",
    "Aspecto de hielo real en macro y sincronía de la banda sonora con las etapas de crecimiento"
  ],
  "primaryVideo": "life-of-a-snowflake-sound.mp4",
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
    "renderTech": "<physics / mesher / post-FX>",
    "audio": "<integrated LUFS · true peak dBTP · 48 kHz stereo>",
    "determinism": "<e.g. SHA-256 cross-session>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (frames go in stills/). node_modules/, .cache/ and preview/ are ignored by the site.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly. Does the final shape plainly record the growth stages it went through, with all six arms identical? Is growth produced by the simulation rather than by morphing a hand-drawn shape? Does the ice look like real ice in macro? Any flat lighting, z-fighting, holes, aliasing, flicker, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end). Open the page normally as well and confirm it plays the film live with zero console errors, and verify that seeking to a time twice gives the exact same image (and matches across two fresh page loads).

Check the sound too. You can't listen, so measure: loudness and peak (ffmpeg ebur128), matching duration, and an AAC stream present (ffprobe). Render a spectrogram and a waveform image (ffmpeg showspectrumpic and showwavespic), look at them, and compare them with your cue sheet. Every big event should line up with its frame, with no unintended gaps, clicks or clipping.

Final reply: absolute paths to `snowflake.html`, `snowflake.mp4` and `snowflake-sound.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size, and the audio stream), the loudness and true-peak numbers, a short cue-sheet summary, a 3-5 line summary, and the total build time. Say plainly that a human should listen before posting.
