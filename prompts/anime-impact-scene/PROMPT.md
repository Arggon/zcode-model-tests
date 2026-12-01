I want you to make an anime scene. It needs to be extremely mind blowing and extremely detailed. Basically focus heavily, and I mean heavily on the impact scene. It needs to look like a production scene. Colors need a change on impact. It needs to feel heavy. It needs to be done entirely in code.

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: the brief's one hard rule is "entirely in code": use `browser-use` or playwright-core with real Chromium to inspect the frames you render (contact sheets, consecutive-frame strips around the impact, stills at full size and at phone size), load the `design` skill for any on-screen type or UI, and use `soundcraft` only to measure audio you synthesize.
- Where the brief says something is generated in code or forbids downloaded or generated assets, that rule wins: the generative plugins (image-generation, video-generation, hyper3d-3d) are not a shortcut around it.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## Delivery
Work only inside `anime-impact-scene-zcode/` (create it) inside the current model workspace, apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).
The brief above is deliberately open: you choose the technique, the stack, the length and whether there is sound. Whatever you choose, deliver it so the lab can ingest it:
- `scene.mp4`: the finished scene, rendered frame by frame from your own code and encoded with ffmpeg (H.264 High, yuv420p, `-movflags +faststart`; AAC if it has sound). Never screen-record in real time.
- If the scene runs in a browser, also deliver it as one self-contained `index.html` at the root of the folder: opened normally it plays the scene live, and with `?render=1` it mounts zero UI/listeners and exposes `window.renderAt(t)` with time in seconds, rendering exactly one frame independent of the wall clock, `Math.random()` noise seeds or previously rendered frames, so re-rendering a frame gives the identical image and two independent browser sessions produce byte-identical frames.
- `stills/`: exactly four PNG frames from the finished video, named `still_00s.png` (the first frame) and `still_<t>s.png` with the frame's time in seconds for the moment before the impact, the impact itself and its aftermath.
- `NOTES.md`: what you built, key techniques, the exact render command, the verification you ran, total active build time, and the ZCode plugins you actually used.
Work through the task to the finished result in this turn. Don't stop to ask questions; make your own calls and note them in NOTES.md. Look at your own renders again and again while you build and critique them harshly against the brief: is the impact heavy, do the colours change on impact, does it look like a production scene? Verify the output with ffprobe and a full decode (`ffmpeg -v error`); if the scene runs in a browser, confirm it does so with zero console errors.

## ZCode Model Lab auto-ingestion
The site picks up `anime-impact-scene-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize and mp4Size from the files; do not add them):

{
  "benchmarkId": "anime-impact-scene",
  "title": "Escena anime de impacto (brief abierto)",
  "shortTitle": "Escena anime de impacto",
  "category": "multimedia",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "summary": "Brief deliberadamente abierto: una escena anime con un impacto de calidad productiva, extremadamente detallada, que cambia de color en el impacto y se siente pesada, hecha íntegramente en código. Técnica, duración y stack son libres, lo que permite comparar el criterio de cada modelo.",
  "evaluationFocus": [
    "Peso y contundencia del impacto (anticipación, hit-stop, destrucción) y cambio de color en el momento del impacto",
    "Nivel de detalle y acabado de producción de la escena",
    "Criterio propio ante un brief abierto: técnica elegida, duración, verificación y disciplina de código puro"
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
    "format": "<resolution · fps · duration>",
    "renderTech": "<technique / renderer>",
    "audio": "<integrated LUFS · true peak dBTP, or \"sin audio\">",
    "determinism": "<e.g. SHA-256 cross-session>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (film frames go in stills/, every other image such as contact sheets, character sheets, posters or UI captures goes in screenshots/). node_modules/, .cache/ and preview/ are ignored by the site.

In your final reply, provide the absolute paths to the deliverables, the ffprobe resolution, fps, frame count, duration and file size, and a 3–5 line summary.
