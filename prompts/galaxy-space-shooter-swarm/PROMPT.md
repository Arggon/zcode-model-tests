# Prompt: a seamless space-to-ground galaxy game, built by a swarm of subagents

This prompt goes to one ZCode session, the **orchestrator**. The orchestrator prompts and controls a swarm of other agents; it is not asked to write the game itself. Every subagent runs the same model as the orchestrator, so there is no model to identify: spawn agents with ZCode's Agent tool.

## The task

```
I want you to basically create a swarm to complete a specific game in mind.

I want an ultra HDR, efficent game. The game idea is basically a space shooter. We should be able to travel in a super detailed spaceship (it should be extremely futuristic) it should be able to go on different world, travel different solar systems, basically travel the galaxy, the point of the game is to become more and more advanced, but I need you to be very detailed in the world generation. The wolrds need to have different biomes, all procedurally generated, we need to be able to go from basically in space all the way to the ground. I need you to make sure this part is surreal and mind blowing.

You are the prompter, you are the ochestrator. You control all the swarms of agents. Delegate this task efficently. You only have a max of 3 hours to complete this game AT MOST.

Make sure when everything is done to generate a mp4 of the gameplay, we need to make a showcase for X
```

## How the swarm runs

- You are the orchestrator: you write the briefs, the shared contract and the schedule, and you review the work by reading screenshots and contact sheets. The subagents write the code.
- Spawn agents with ZCode's Agent tool, at most 12 at a time, each owning one slice of the code against the shared contract you write first. Give every agent its brief, its boundaries and the contract, and never let two agents edit the same file.
- The clock is 3 hours of wall-clock time from this prompt to your final reply, AT MOST. Plan the schedule backwards from it and cut scope rather than overrun.
- Integration is yours: you run the build, the tests and the capture, and you fix integration breaks yourself or hand them to the agent that owns the file.

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: load the `design` skill for the HUD and menus; use `browser-use` or playwright-core with real Chromium for the scripted play test, for the gameplay capture and to read screenshots yourself when you review the swarm's work. The game ships as one self-contained page that needs no network, so anything a generative plugin produces has to be embedded and listed in NOTES.md.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## Delivery
Work only inside `galaxy-shooter-swarm-zcode/` (create it) inside the current model workspace, apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).
- `game.html`: the whole game as one self-contained page with three.js bundled in or pinned through an import map, playable offline.
- `showcase.mp4`: a 60-second 1920×1080, 60 fps film captured from the real game. Encode H.264 High, yuv420p, CRF 18 or lower, and `-movflags +faststart`; the game's own HUD may show, but add no titles or overlays in post.
   - Add a scripted demo mode: with `?render=1`, mount zero input listeners and expose `window.renderAt(t)` with time in seconds that poses the ship, worlds, effects and HUD for time t and renders exactly one frame independent of the wall clock, `Math.random()` noise seeds or previously rendered frames, so two independent browser sessions produce byte-identical frames.
   - Capture frames at `t = frame / 60` for frame indices 0 through 3599 with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome, Chromium, or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Verify the WebGL renderer uses the real GPU with `WEBGL_debug_renderer_info`. If headless Chromium falls back to SwiftShader, try GPU ANGLE flags (`--use-angle=gl` or `--use-angle=vulkan` on Linux, `--use-angle=d3d11` on Windows) with `--enable-gpu --ignore-gpu-blocklist`, or run headed.
   - Capture at a higher resolution and downscale with Lanczos for crisp edges. Verify the output with ffprobe.
- `stills/` contains exactly four PNG frames from the film, named `still_00s.png`, `still_15s.png`, `still_30s.png` and `still_45s.png`. `screenshots/` holds 2 gameplay screenshots with the HUD.
- `WORKFLOW.md` and `workflow/`: how the swarm was run: the contract, every brief you sent, the steering log and each agent's report.
- `NOTES.md` records what was built, the controls, the rendering techniques, measured performance, the exact render command, the verification results, total wall-clock time, and the ZCode plugins you actually used.
Run an automated play test in the real browser (launch, fly, warp, atmospheric entry, landing, combat) and verify zero console errors.

## ZCode Model Lab auto-ingestion
The site picks up `galaxy-shooter-swarm-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize and mp4Size from the files; do not add them):

{
  "benchmarkId": "galaxy-shooter-swarm",
  "title": "Space shooter galáctico construido por un enjambre de agentes",
  "shortTitle": "Galaxy Shooter (Swarm)",
  "category": "3d-webgl",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "summary": "Juego shooter espacial HDR y eficiente en un único HTML autocontenido, construido en 3 horas como máximo por un enjambre de subagentes que una sesión orquestadora dirige sin escribir el juego ella misma: nave futurista, sistemas solares y planetas con biomas procedurales, y un vuelo continuo desde el espacio hasta el suelo.",
  "evaluationFocus": [
    "Orquestación: contrato compartido, briefs por agente, integración y revisión por capturas dentro del límite de 3 horas",
    "Generación de mundos detallada (biomas procedurales) y transición espacio-superficie continua y espectacular",
    "Rendimiento HDR en navegador, jugabilidad real y film de muestra determinista capturado del juego"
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
    "agents": "<N subagents · roles>",
    "renderTech": "<world gen / ship / post-FX>",
    "interactive": "<controls + progression summary>",
    "determinism": "<e.g. SHA-256 cross-session>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (film frames go in stills/, every other image such as contact sheets, character sheets, posters or UI captures goes in screenshots/). node_modules/, .cache/ and preview/ are ignored by the site.

In your final reply, provide the absolute paths to `game.html` and `showcase.mp4`, the ffprobe resolution, fps, frame count, duration and file size, the number of agents you ran, the wall-clock time, and a 3–5 line summary.
