# Voice-noise music video

My recording: `noises.m4a`, kept next to this prompt in the repository (`prompts/voice-noise-music-video/noises.m4a`, i.e. `../../prompts/voice-noise-music-video/noises.m4a` from the model workspace). Copy it into the output folder as `input/noises.m4a` and work from that copy.
Output folder: `voice-noise-music-video-zcode/` (create it inside the current model workspace; write only inside it).

The recording is me making a few basic noises with my voice, all in one file with a gap between each one. Split them apart yourself.

Using only these noises, recreate a popular song. You pick the song. Mimic the lyrics too, not just the background music: the noises should sing the vocal line as well as play the music. Don't worry, it's not copyright, it's for personal use only.

Then make a mind-blowing music video for it, 100% animated. At the start of the video, play the original noises I gave you, then make a 100% original animated music video. The animation needs to be INSANE. Like anime-style.

## ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, blender, godot, unity, unreal-engine, vectorcraft, photocraft, image-generation, image-search, video-generation, hyper3d-3d, soundcraft, pdfcraft, deckcraft, designcraft, wordcraft, gridcraft, cadcraft, excalidraw).
- Use whichever ones genuinely raise quality or verification for this task: `soundcraft` is the natural fit for slicing, pitching and arranging the six noises into the song and for bouncing and measuring it; `browser-use` or playwright-core with real Chromium to render and inspect frames if you animate in the browser; `design` for any on-screen type; `video-generation` and `image-generation` are allowed by this brief, but only where they genuinely raise the result, and every generated asset must be listed in NOTES.md.
- Every sound in the song still comes only from the recording: no synthesizer, no samples and no audio from the original song.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

## Delivery
The brief sets no rules on tools, format or length, so you choose them. Deliver:
- `music_video.mp4`: the finished video (H.264 High, yuv420p, `-movflags +faststart`, the song as AAC audio), rendered frame by frame from your own code or composited from the frames you generated, never screen-recorded in real time.
- `song.m4a` (or `song.wav`): the recreated song on its own.
- `input/noises.m4a`: the recording, unchanged.
- If the video is rendered from a web page, also deliver it as one self-contained `index.html` at the root of the folder: opened normally it plays the video live, and with `?render=1` it mounts zero UI/listeners and exposes `window.renderAt(t)` with time in seconds, rendering exactly one frame independent of the wall clock, `Math.random()` noise seeds or previously rendered frames, so re-rendering a frame gives the identical image and two independent browser sessions produce byte-identical frames.
- `stills/`: exactly four PNG frames from the finished video, named `still_00s.png` (the first frame) and `still_<t>s.png` with the frame's time in seconds for the raw-recording opening and two key moments of the animation.
- `NOTES.md`: the song you chose and why, how each sound was built from the six noises, how the animation was made, every asset a generative plugin produced, the exact render commands, the verification you ran, total active build time, and the ZCode plugins you actually used.
Work through the task to the finished result in this turn. Don't stop to ask questions; make your own calls and note them in NOTES.md. You can't listen, so measure the mix (loudness, true peak, no clipping) and render a spectrogram and a waveform image to compare with your cue sheet. Verify the output with ffprobe and a full decode (`ffmpeg -v error`); if the video comes from a web page, confirm it runs with zero console errors.

## ZCode Model Lab auto-ingestion
The site picks up `voice-noise-music-video-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize and mp4Size from the files; do not add them):

{
  "benchmarkId": "voice-noise-music-video",
  "title": "Videoclip musical con seis ruidos de voz",
  "shortTitle": "Voice-Noise Music Video",
  "category": "zcode-plugins",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "summary": "A partir de una grabación de 7,7 s con seis ruidos de voz, recrear una canción popular (melodía, acompañamiento y línea vocal cantada con esos ruidos) y crear un videoclip animado original estilo anime que abre con la grabación original. El brief no fija herramientas: mide cómo orquesta los plugins de ZCode.",
  "evaluationFocus": [
    "La canción se reconoce y cada sonido procede solo de la grabación (sin sintetizador, samples ni audio original)",
    "La línea vocal se canta con los ruidos (una sílaba por ruido con la vocal más cercana)",
    "Ambición y acabado del videoclip animado, y uso disciplinado y declarado de los plugins de ZCode"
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
    "song": "<title — artist>",
    "audio": "<integrated LUFS · true peak dBTP>",
    "renderTech": "<animation technique / renderer>",
    "determinism": "<e.g. SHA-256 cross-session, if rendered from a page>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (film frames go in stills/, every other image such as contact sheets, character sheets, posters or UI captures goes in screenshots/). node_modules/, .cache/ and preview/ are ignored by the site.

Finish with a short reply giving the file paths, duration, sizes, loudness, the song you chose, and your honest list of weak spots.
