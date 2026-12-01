# Brief: one-to-one recreation of the Burger King "Whopper Whopper (Extended)" ad, built entirely in code

Rebuild this ad **one to one**: same shots, same timing to the frame, same layout, same type, same colours, same motion and same transitions. **Every visual element must be built in code.** Then lay the **original audio** over it in perfect sync. Deliver the recreation on its own and a side-by-side comparison against the original.

Work in this folder: `whopper-ad-recreation-zcode/` (create it inside the current model workspace). Tools are fine. This is private work for the user, so don't upload or publish anything yourself (no social posts, no external services): writing the deliverables into the folder is the only hand-off. Record the wall-clock start time first (e.g. run `date`) so you can report the total build time at the end.

## The source

`source/whopper-original.mp4` inside the folder (the lab owner copies it there from `prompts/whopper-ad-recreation/source/whopper-original.mp4` in the repository; it is not committed). Treat it as read-only. It is Burger King's official upload "Whopper Whopper (Extended)", downloaded at 1080p.

| | |
|---|---|
| Video | H.264 High, 1920×1080, 24000/1001 fps (23.976), 722 frames, yuv420p, 30.113 s |
| Audio | AAC-LC, 44.1 kHz, stereo, 128 kb/s, 30.163 s |
| Container | 30.163 s |

ffmpeg and ffprobe with libx264 are on the PATH, as are Node and a Chromium-based browser (Chrome, Chromium or Edge).

## What "built in code" means

- **Every pixel comes from code you write:** three.js / WebGL for the 3D food, flames, liquids and lighting, plus GLSL shaders, canvas 2D, SVG and HTML/CSS. Compose and render with HyperFrames, or with your own deterministic frame-by-frame renderer where that works better.
- **Not allowed in the recreation:**
  - frames or clips from the original, whether pasted, cropped, projected, composited, or used as textures or backgrounds
  - AI-generated images or video
  - stock photos, downloaded textures, 3D models or HDRIs
- **Allowed:**
  - tracing from the original's frames to get shapes, positions, colours, camera framing, and the outlines of logos and lettering exactly right. Traced vector paths become code.
  - measuring anything you like from the frames
  - Google Fonts or locally installed fonts as substitutes for Burger King's custom typeface, or glyphs traced into vector paths. Name every substitution.
- **Photographic shots:** rebuild them procedurally in 3D, with physically based materials, at the same framing, lens, lighting and colour grade. These are the broiler, the flames, the patty searing, the cheese melting, the lettuce, the falling pickles, the ketchup squeeze, the bacon, the hero burgers and the trays. Aim for real appetite appeal:
  - a glossy bun with sesame seeds
  - char marks on the patty, with sizzling fat and steam
  - translucent onion and tomato
  - cheese that melts and drapes
  - crisp lettuce
  - believable sauce flow
  - real-looking fire
  Match each motion to the frame: ingredient drops, the squeeze and the camera dollies.
- **The live-action person** (the man eating): rebuild him as a stylised 3D character or a careful illustrated rebuild that matches the pose, framing, wardrobe colours and motion. Say in the report that this is an approximation.

## Approach

1. **Take the ad apart with a repeatable method.** If a `reverse-any-video` skill is available in this workspace, load it first and follow it (it rebuilds a video file as an editable HyperFrames project, checked against the original frame by frame), together with the skills it points you to (`hyperframes`, `hyperframes-core`, `hyperframes-animation` and its Three.js adapter, `hyperframes-keyframes`, `hyperframes-cli`); where this brief and such a skill differ, this brief wins on deliverables and on the code-only rule, and the skill wins on method. If it is not available, do the equivalent by hand with ffmpeg (frame extraction, scene detection, measurements) and your own deterministic frame-by-frame renderer.
2. **Take the ad apart before building anything.**
   - Extract every frame, or at least every frame around each cut, and find the cuts with scene detection. Confirm them by eye.
   - Write a shot list with exact frame ranges, such as `0–37`, and timecodes.
   - For each shot, record everything on screen:
     - the burgers, ingredients and props
     - backgrounds and surfaces, including the retro stripe colours as hex values
     - all copy, word for word, including legal and disclaimer lines, with its font (or the closest available match), weight, size, tracking, colour and position in pixels
     - logos
     - camera moves, and how each element animates in and out: start and end frames, easing and overshoot
     - transitions such as whips, glitches and stripe wipes
3. **Take the audio apart.**
   - Extract the original audio losslessly with stream copy to `audio/original.m4a`, and also decode it to `audio/original.wav` for analysis.
   - Map the onsets, beats and accents, and transcribe the sung jingle with word timings.
   - Note which cuts and animation hits land on which audio events. Those anchors drive the timing of the rebuild.
4. **Rebuild every visual element in code**, following the rules above.
5. **Match it frame by frame and iterate.**
   - Render at exactly 1920×1080 and 24000/1001 fps, with 722 frames.
   - Every cut must land on the same frame index as the original.
   - Compare against the original at the same timestamps. Use side-by-side frames at every cut and every 0.5 s, plus per-frame SSIM from ffmpeg's `ssim` filter, to find the worst shots.
   - Fix the worst shots and re-check. Do at least two full improvement passes after the first complete render, and keep going while there are clear mismatches in timing, layout, type, colour or food realism that you can fix.

## Audio sync (required)

- Mux the **original** audio into the recreation with zero offset. Stream-copying the AAC is preferred; otherwise re-encode to AAC 48 kHz stereo at 192 kbps or more.
- Check sync:
  - The audio must start at frame 0.
  - The audio and video durations must have the same relationship as in the original; its audio runs about 49 ms past its last video frame. Report the figures.
  - Each cut and hit you mapped in step 3 must line up with its audio event at the same timestamp as in the original.
  - Scrub around the key hits to confirm there is no drift.

## Deliverables

All of these go in the folder above:

1. **`recreation.mp4`**: the rebuild on its own, with the original audio. Use H.264 High, yuv420p, 1920×1080, 24000/1001 fps, 722 frames, CRF about 16, `-movflags +faststart`. The duration must match the original.
2. **`comparison.mp4`**: the original and the recreation in sync, side by side.
   - Make a 1920×1080 canvas with two 960×540 panes, the **original on the left** and the **recreation on the right**, centred vertically.
   - Put a small "ORIGINAL" or "RECREATION" label above each pane.
   - Show a running timecode and frame number under them.
   - Use the original audio, once, in sync. Use the same codec settings as `recreation.mp4`.
3. **`screenshots/comparison-sheet.png`**: matching frame pairs, original next to recreation, at every cut and every 0.5 s, with the timecode on each pair.
4. **`project/`**: the editable source of the rebuild, so any shot can be adjusted and re-rendered. Include a short README with the render and mux commands.
5. **`REPORT.md`**:
   - the shot list with frame ranges
   - the audio anchor map, with the lyric timings
   - per-shot notes on what matches and what is approximated, with SSIM figures
   - how each photographic element was built in code
   - font substitutions
   - the sync checks you ran and their results
   - known gaps
   - a statement confirming that no original frames, generated images or video, or downloaded assets are in the recreation, and how you checked
   - the ZCode plugins you actually used
6. `stills/`: exactly four PNG frames from `recreation.mp4`, named `still_00s.png`, `still_10s.png`, `still_20s.png` and `still_29s.png`.

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: `browser-use` or playwright-core with real Chromium to render and inspect frames if you build the recreation as a web page; `photocraft` to assemble the comparison sheet from frame pairs; `vectorcraft` if you trace logos or lettering into vector paths. The code-only rule is strict: AI-generated images or video are not allowed in the recreation, so `image-generation` and `video-generation` are off the table.
- Where the brief says something is generated in code or forbids downloaded or generated assets, that rule wins: the generative plugins (image-generation, video-generation, hyper3d-3d) are not a shortcut around it.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## ZCode Model Lab auto-ingestion
The site picks up `whopper-ad-recreation-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes mp4Size from the files; do not add it):

{
  "benchmarkId": "whopper-ad-recreation",
  "title": "Recreación 1:1 del anuncio «Whopper Whopper (Extended)» en código",
  "shortTitle": "Whopper Ad Recreation",
  "category": "multimedia",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "summary": "Reconstruir fotograma a fotograma un anuncio real de 30 s con cada elemento visual hecho en código (three.js, GLSL, canvas, SVG, HTML/CSS), con los mismos cortes, tipografía, colores y movimiento, y poner encima el audio original en perfecta sincronía. Se entrega la recreación y una comparación lado a lado con el original.",
  "evaluationFocus": [
    "Fidelidad al original: cortes en el mismo índice de fotograma, tipografía, colores, layout y transiciones (SSIM por plano)",
    "Realismo de los planos fotográficos reconstruidos en 3D (comida, fuego, líquidos) y honestidad sobre las aproximaciones",
    "Sincronía de audio con offset cero y pureza del código (sin fotogramas del original ni imágenes generadas)"
  ],
  "primaryVideo": "recreation.mp4",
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
    "cuts": "<e.g. 26/26 cuts on the same frame>",
    "meanSsim": "<ffmpeg ssim (All) over 722 frames>",
    "audioSync": "<e.g. 0 samples lag at N anchors>",
    "determinism": "<e.g. SHA-256 cross-session, if rendered from a page>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (film frames go in stills/, every other image such as contact sheets, character sheets, posters or UI captures goes in screenshots/). node_modules/, .cache/ and preview/ are ignored by the site.

## Before you hand back

Run ffprobe on `recreation.mp4` and `comparison.mp4` and confirm the specs above. Step through both frame by frame around every cut. In your final message, give:
- the paths to all deliverables
- the ffprobe specs
- the mean SSIM
- a one-paragraph summary of how close the recreation is and where it falls short
- the total build time
- the ZCode plugins you actually used

If a tool or service you'd like to use needs a login you don't have, use a free local alternative instead. Don't ask for credentials. Other agents are rendering on this PC's GPU at the same time, so expect it to be shared.
