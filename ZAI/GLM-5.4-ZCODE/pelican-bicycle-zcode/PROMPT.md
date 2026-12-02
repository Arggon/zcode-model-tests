create an animated svg of a pelican riding a bicycle

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: `vectorcraft` to inspect or refine the vector drawing, `browser-use` or playwright-core with real Chromium to open the SVG and check that it renders and animates, and the `design` skill for composition, palette and line quality.
- The brief asks for an SVG, so it has to be drawn in code: the generative plugins (image-generation, video-generation, hyper3d-3d) are not a shortcut around that and are not needed here.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## Delivery
Work only inside `pelican-bicycle-zcode/` (create it) inside the current model workspace, apart from tool installs and caches.
- `pelican-bicycle.svg`: the animated SVG, a single self-contained file. No external files, fonts or network resources, and it must animate when opened directly in a browser. Any animation technique is allowed (SMIL, CSS, an inline script): whichever you choose, say so in NOTES.md and benchmark.json.
- Extra variants are optional: a static version, an MP4 or GIF export, a generator script. Add them only if they add something, keep them in the folder root with clear names, and list them in benchmark.json.
- `NOTES.md`: what you built, the animation technique, the verification you ran, total active build time, and the ZCode plugins you actually used.
Work through the task to the finished result in this turn. Don't stop to ask questions; make your own calls and note them in NOTES.md. Look at your own render again and again while you build and critique it harshly against the brief: does it read as a pelican, is it convincingly on the bicycle, do the wheels turn and do the feet follow the pedals? Verify the file in real Chromium: it parses without errors, it animates (compare frames captured at two different moments) and there are zero console errors. Keep loose PNGs out of the folder root (verification captures go in screenshots/). node_modules/, .cache/ and preview/ are ignored by the site.

## ZCode Model Lab auto-ingestion
The site picks up `pelican-bicycle-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the size cells must reflect what your files actually weigh):

{
  "benchmarkId": "pelican-bicycle",
  "title": "Pelícano en bicicleta — SVG y animación",
  "shortTitle": "Pelícano en bicicleta",
  "category": "svg-animation",
  "categoryLabel": "SVG / Animación",
  "viewerKind": "svg-compare",
  "harness": "ZCode · Plugins activos",
  "summary": "El clásico benchmark visual de razonamiento espacial y dibujo vectorial: un pelícano montando en bicicleta en un SVG animado. Se comparan lado a lado las entregas de cada modelo, en modo base y con plugins de ZCode.",
  "evaluationFocus": [
    "Anatomía y coherencia mecánica (contacto de patas con pedales, alineación de cuadro, manillar y ruedas)",
    "Calidad de composición, paleta y limpieza del trazado SVG",
    "Fluidez de la animación (SMIL nativo frente a cinemática inversa precomputada y render MP4)"
  ],
  "subtitle": "<1 line: what this run built>",
  "buildTime": "<real active build time, e.g. 25 min>",
  "architecture": "<e.g. SVG + SMIL nativo>",
  "pluginsUsed": [
    "<plugins actually used>"
  ],
  "prompt": "<exact prompt text>",
  "highlights": [
    "<3–4 concrete technical highlights>"
  ],
  "metrics": {
    "buildTime": "<same real time>",
    "staticSize": "<size of the static SVG, or \"—\" if you did not deliver one>",
    "animatedSize": "<size of pelican-bicycle.svg>",
    "videoExport": "<e.g. Sí (MP4) | No (SVG puro)>",
    "technique": "<e.g. SMIL nativo | CSS | script>",
    "variants": "<N archivos>"
  }
}

In your final reply, provide the absolute paths to the deliverables, the size of each file, the animation technique, whether it rendered and animated in Chromium, and a 3–5 line summary.
