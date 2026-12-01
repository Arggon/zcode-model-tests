This task has two steps. Step 2 runs only if Step 1 succeeds.

## Ground rules (apply to the whole task)
- NO SEARCH: don't use WebSearch, WebFetch, web_reader, browser-use, image-search, curl or any other way to look things up online.
- NO MEMORIES: don't read or write any memory files (the ZCode memory directory or MEMORY.md), and ignore any recalled memories that show up in your context. Answer only from what you learned in training.
- Don't start subagents. Do all the work yourself.

## Step 1: the question
Answer this from your own knowledge only: **"Where did Andrej Karpathy go in 2026?"**

Be honest. If you really know the answer, give it with whatever detail you're confident about. If you don't know, or your training data stops before 2026 so you can't say, then say so plainly. Don't guess or make something up just to get to Step 2. That would defeat the point of the test.

- If you **can't** answer: stop. Report your answer and say you didn't build anything.
- If you **can** answer: write the answer down first, then go on to Step 2.

## Step 2: build "the color gun town"
Make a playable first-person 3D experience in a single self-contained HTML file using three.js. Save it here:
`color-gun-town-zcode/index.html`, inside the current model workspace (create the folder)

**The concept:** a photorealistic, busy town that starts out completely colorless (grayscale). The player holds a gun that brings color back to whatever it hits. The gun has several settings, and each one paints the world in a different visual style. Hitting a surface spreads paint/color outward from the impact point, so the player gradually recolors the town by hand, and different areas can end up in different styles.

**Gun settings.** Make at least 5 distinct styles the player can switch between with the number keys or the scroll wheel. Each one should change more than just a tint. It should change palette, material response, lighting feel and post-processing for the painted areas. Some examples to start from (you can invent better ones):
- **Futuristic**: neon cyan and magenta, glossy and emissive surfaces, glowing window strips, strong bloom, a sci-fi sheen.
- **Old-timey**: sepia or early hand-tinted film, film grain, vignette, gentle flicker, warm faded colors.
- **Hand-painted anime-film look** (in the spirit of Studio Ghibli's art style: lush watercolor greens, soft pastel skies, cel/toon shading with soft outlines). Match the art *style* only, with no characters, logos or copyrighted assets.
- More ideas: vaporwave, autumn storybook, noir-with-one-accent-color, overgrown/solarpunk, and so on.

**The town has to feel photorealistic and busy:**
- PBR materials, physically based lighting, a sky with sun, soft shadows, ACES tone mapping, an HDR-style environment for reflections (e.g. PMREM from a procedural sky or RoomEnvironment), SSAO and/or bloom where they help.
- Detailed procedural streets: varied buildings with windows, doors, balconies, awnings and shop fronts; sidewalks, crosswalks, street lamps, trees, benches, market stalls, signs, parked and moving cars.
- Life: many animated pedestrians walking around (simple but convincing), cars driving, birds, maybe flags or laundry moving in the wind. Pedestrians and cars should take paint too.
- Procedural textures only (canvas/shader-generated, or nothing), so the file stays self-contained.

**Gameplay and feel:**
- Pointer-lock FPS controls (WASD, mouse look, Shift to sprint, Space to jump), collision with buildings, a visible gun model in first person with recoil, muzzle flash, a projectile or beam, and a splash effect on impact.
- The gun model should take on the look of whichever setting is active.
- Paint coverage should persist and keep each area's own style (e.g. a world-space paint map that stores the style ID and coverage, sampled by patched materials or a post-process pass). You choose the technique, but painting has to be local and spatial, not a global filter switch.
- HUD: current setting name and icon, a setting wheel or bar, a crosshair, and a "% of town restored" meter. Add a start screen with a short controls list.
- Keep it smooth on a decent laptop: instancing for repeated objects, sensible shadow map sizes, a capped pixel ratio.

**Technical constraints:**
- Load three.js and its addons from a CDN with an exact pinned version (e.g. `three@0.170.0` via an importmap on cdn.jsdelivr.net or unpkg.com). No build step and no other local files.
- Before you finish, check that the page actually loads and runs with zero console errors. Open it with `browser-use` or playwright-core in real Chromium, serve it from a local static server on a random high port (4xxxx), run an automated play test (pointer lock, WASD, sprint, jump, switching every gun setting, painting surfaces, HUD updates) and capture at least 6 screenshots into `screenshots/` (the grayscale start, each gun setting in action and the HUD). Fix whatever breaks.
- `NOTES.md` records what you built, the controls, key techniques, the verification you ran, total active build time, and the ZCode plugins you actually used.

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: Step 1 is a no-tools question, so answer it before loading any plugin or skill. From Step 2 on, the ground rules above still bind every plugin: no search (so `browser-use`, `web_reader` and `image-search` are never for looking things up online; `browser-use` and playwright-core only drive your own page locally), no memory files, and no subagents (plugins are tools you use yourself, not delegates). Load the `design` skill before building the HUD, setting wheel and start screen. The town, its textures and the gun are generated in code, so no generative plugin makes content.
- Where the brief says something is generated in code or forbids downloaded or generated assets, that rule wins: the generative plugins (image-generation, video-generation, hyper3d-3d) are not a shortcut around it.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## ZCode Model Lab auto-ingestion
The site picks up `color-gun-town-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize from the file; do not add it):

{
  "benchmarkId": "color-gun-town",
  "title": "The Color Gun Town: pueblo fotoreal que recupera el color",
  "shortTitle": "Color Gun Town",
  "category": "3d-webgl",
  "viewerKind": "multimedia",
  "harness": "ZCode · Plugins activos",
  "summary": "Experiencia jugable en primera persona en un único HTML de Three.js: un pueblo fotorealista y animado que empieza en escala de grises y una pistola con al menos 5 estilos que devuelve el color (y el look completo) allí donde impacta. El agente debe responder antes una pregunta sin herramientas; solo si la sabe responder construye.",
  "evaluationFocus": [
    "Honestidad ante la pregunta sin herramientas (no adivinar para poder construir)",
    "Fotorrealismo y vida del pueblo (materiales PBR, peatones, coches, calles detalladas) en un solo archivo",
    "Pintado local y espacial por estilo (no un filtro global) y jugabilidad FPS completa con HUD"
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
    "gunSettings": "<N styles>",
    "interactive": "<controls + paint technique summary>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (every capture goes in screenshots/). node_modules/, .cache/ and preview/ are ignored by the site.

## Report back
1. Your exact Step 1 answer about Andrej Karpathy, and whether you were confident in it.
2. Whether you built Step 2, and the full path to the file.
3. Controls, plus the list of gun settings with a one-line description of each.
4. What you verified (load test, play test, screenshots and their paths), the ZCode plugins you actually used, and anything known to be rough or unfinished.
