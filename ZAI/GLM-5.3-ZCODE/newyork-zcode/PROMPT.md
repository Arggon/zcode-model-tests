Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of New York City on a floating island at blue hour. The first frame looks in from New York Harbor. The Statue of Liberty leads the eye toward Lower Manhattan, the Brooklyn Bridge cuts across the East River, and the lit Empire State Building anchors Midtown farther back. Build enough depth between these silhouettes that all four read clearly as the camera moves.

Island and composition
Shape Manhattan into a long, tapered peninsula with a recognizable southern tip. Run the Hudson along its western shore and the East River along its eastern shore. Let them meet in a broad wedge of harbor in the foreground. Put a compact Brooklyn waterfront on the far side of the East River and Liberty Island out in the harbor. Compress distances while preserving those relationships.
Cut the island into layered voxel strata of grey schist, weathered brown soil, and pale fractured stone. Add stepped ledges, slivers of roots below Central Park, dark pier pilings below the streets, and a jagged underside. Let the harbor spill over the front in broad ribbons, with thinner falls along the sides and mist beneath the lip. Keep the channels wide enough for moving boats and their wakes.
Let the density change from the tight streets and piers of Lower Manhattan to Midtown's taller street grid, then open into Central Park. Scatter water towers, fire escapes, rooftop vents and lit windows across the surrounding mid-rise blocks. Leave gaps and lower roofs around the landmark silhouettes.

Landmarks
Empire State Building and Chrysler Building. Model the Empire State Building with a limestone shaft, vertical window bands, stepped Art Deco shoulders, a lit crown, and a slim mast. Give the Chrysler Building enough separation to show its silver crown, stacked triangular windows, and narrow spire.
One World Trade Center. Use a square base, tapered triangular glass faces, and a slender antenna. Give it room above the clustered Financial District towers so its silhouette stays legible.
Brooklyn Bridge. Build two stone towers with paired, open Gothic arches, a roadway and raised promenade, looping suspension cables, vertical hangers, and diagonal stays. Show the deck and cables against the open water. On the Brooklyn bank, put brick warehouses, a cobbled DUMBO street, and a waterfront park at the bridge approach.
Statue of Liberty. Render the oxidized copper figure in stepped voxels with a seven-ray crown, sculpted robe, tablet, and a raised torch. Set it on a stone pedestal within Fort Wood's star-shaped walls. Angle the figure and camera so the face, torch arm, and tablet are readable at island scale.
Times Square and Central Park. Carve out Broadway's diagonal through the grid with the red steps, colored billboard panels, a pedestrian plaza, and yellow taxis at its edges. Give Central Park an elongated footprint, layered fall foliage, curving paths, a lake, and the pale arch of Bow Bridge.

Street and harbor life
Move yellow cabs and city buses along the avenues, stop and release traffic at signals, and animate tiny pedestrians on the Brooklyn Bridge promenade, in Times Square, and along park paths. Add rooftop steam, gently changing billboard graphics, and enough movement on side streets to feel like a lived-in city.
Run an orange Staten Island Ferry past Liberty Island and a smaller water taxi below the Brooklyn Bridge. Give each a bow wave, a V-shaped wake, and warm cabin lights reflected on the water. Move gulls above the piers and animate chop, waterfall spray, and mist. Hide route resets behind piers, buildings, or the edge of the primary view.

Camera and lighting
Set the scene just after sunset. Use a deep blue sky with a band of peach at the horizon, cool stone and water, warm apartment windows, and amber bridge lights. Let colored reflections break up across the harbor. Use soft shadows, ambient occlusion, ACES tone mapping, restrained bloom, and clean antialiasing. Preserve detail in the dark cliff faces and the bridge's stonework.
Make a seamless 12-second loop at 30 fps with visible movement from frame one. Use a slow raised orbit that sweeps across roughly 40 degrees total and returns with a subtle push-in and pullback. Keep the Statue of Liberty, tallest spires, East River span, and rock underside comfortably inside the square frame throughout. Match camera position and velocity across the seam and keep traffic, ferries, and effects moving continuously through it.

Interactive live navigation and Points of Interest (live mode only)
When opened normally (without ?render=1), make the diorama freely explorable without breaking the seamless harbor loop:
- Keyboard navigation: smooth damped orbital camera around a clamped focus target over the island. Support W/A/S/D and Arrow keys to pan over the city (speed scaled proportionally to camera distance), Q/E to orbit yaw, R/F to adjust pitch, T/G to raise/lower target altitude, + / - (and mouse wheel) to zoom in and out smoothly within safe bounds, and Shift to boost movement speed.
- Mouse and touch controls: left-drag to orbit, right-drag to pan, wheel to zoom toward the cursor, double-click to focus, and pinch/two-finger drag on touch devices.
- Points of Interest (POI) panel: include a refined, collapsible side panel (bottom sheet on narrow viewports) with buttons that smoothly fly the camera (~1.6–2.0 s, shortest-arc yaw and logarithmic zoom easing) to key landmarks across the city: Overview (Harbor), Statue of Liberty, Harbor Waterfalls, Lower Manhattan / One WTC, Brooklyn Bridge, DUMBO Waterfront, Empire State Building, Chrysler Building, Times Square, and Central Park (Bow Bridge). Show a brief info card for the active POI, numeric shortcuts 1–0, Esc to return to Overview, Space to pause/resume the auto-orbit smoothly from the current pose, H to toggle a compact keyboard-shortcuts overlay, and a subtle compass indicator.
- When the panel is open on wide viewports, offset the camera frustum (e.g. camera.setViewOffset) so the city stays visually centered in the unobstructed area.
- Strictly isolate all UI, panels, and input listeners from ?render=1 mode so headless video rendering produces a completely clean, overlay-free, bit-exact frame.

ZCode plugins
This workspace has ZCode's official plugins enabled (design, browser-use, vectorcraft, photocraft, image-generation, video-generation, hyper3d-3d / meshy-3d, blender, godot, soundcraft, pdfcraft, deckcraft).
- Use whichever ones genuinely raise quality or verification for this task: load the `design` skill before building the POI panel and any UI; use `browser-use` or playwright-core with real Chromium to inspect render frames and to test the interactive keyboard and POI controls; use the others only when they fit the brief.
- Before invoking any credit-consuming generation plugin (image-generation, video-generation, hyper3d-3d), check whether the task actually needs it and keep usage disciplined.
- Record every plugin you actually used in benchmark.json (pluginsUsed).

Delivery
Work only inside `newyork-zcode/` (create it) inside the current model workspace, apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

new-york.html is the single self-contained file. The only external dependency allowed is three.js (core plus examples/jsm addons) from an exact pinned version on jsDelivr or unpkg via an import map. Generate all models, textures, lighting, UI styling, and lettering in code. Opened normally, the page plays the loop live with the interactive navigation and POI panel enabled. With ?render=1, mount zero UI/listeners and expose window.renderAt(t) with time in seconds. It must pose the whole scene and render exactly one frame independent of the wall clock, Math.random() noise seeds (seed any post-processing pass noise such as GTAO/SSAO deterministically), or previously rendered frames. renderAt(12) must produce the exact same image as renderAt(0), and two independent browser sessions must produce byte-identical frames.
new-york.mp4 is rendered from that same file at 1080×1080, 30 fps, and exactly 12.0 seconds (360 frames). Encode H.264 High, yuv420p, CRF 18 or lower, and -movflags +faststart. The video is silent and contains no added titles, overlays, or UI.
Capture frames at t = frame / 30 for frame indices 0 through 359. Drive the machine's Chrome, Chromium, or Edge with locally installed playwright-core or puppeteer-core, call renderAt for each frame, and pipe the frames into ffmpeg.
Verify the WebGL renderer uses the real GPU with WEBGL_debug_renderer_info. If headless Chromium falls back to SwiftShader, try GPU ANGLE flags (e.g. --use-angle=gl or --use-angle=vulkan on Linux, --use-angle=d3d11 on Windows) with --enable-gpu --ignore-gpu-blocklist, or run headed.
Capture at a higher resolution and downscale with Lanczos for crisp edges. Verify the output with ffprobe.
stills/ contains exactly four PNG frames extracted from the finished video, named still_00s.png, still_03s.png, still_06s.png and still_09s.png.
NOTES.md records what you built, key techniques (including interactive controls and POI list), the exact render command, verification results, and total active build time.

ZCode Model Lab auto-ingestion
The site picks up `newyork-zcode/` automatically and matches this run to the existing benchmark by the `benchmarkId` below, not by folder name. Also write these two files:
- PROMPT.md: this exact prompt, verbatim.
- benchmark.json: this schema filled with real values (the site computes htmlSize and mp4Size from the files; do not add them):

{
  "benchmarkId": "newyork-voxel",
  "title": "Diorama 3D Voxel de Nueva York (Hora Azul)",
  "shortTitle": "Nueva York 3D Voxel",
  "category": "3d-webgl",
  "viewerKind": "voxel-3d",
  "harness": "ZCode · Plugins activos",
  "subtitle": "<1 line: what this run built>",
  "buildTime": "<real active build time, e.g. 2 h 10 min>",
  "architecture": "<e.g. Modular (14 módulos src/ → build.mjs)>",
  "pluginsUsed": ["<plugins actually used>"],
  "prompt": "<exact prompt text>",
  "highlights": ["<3–4 concrete technical highlights>"],
  "metrics": {
    "buildTime": "<same real time>",
    "supersampling": "<e.g. 2160² → 1080² (2×)>",
    "renderTech": "<mesher / water / post-FX>",
    "interactive": "<keyboard + POI panel summary>",
    "determinism": "<e.g. SHA-256 cross-session>",
    "consoleErrors": "0"
  }
}

Keep loose PNGs out of the folder root (frames go in stills/). node_modules/, .cache/ and preview/ are ignored by the site.

Inspect renders during the build and also run an automated test in live mode (keyboard pan/zoom, POI buttons, panel toggle, pause/resume, and mobile layout) to verify zero console errors and clean framing. Check that the Brooklyn Bridge arches and cables read against the water, Liberty's torch stays clear of the skyline, and the Midtown crowns remain distinct through the orbit. Fix visible z-fighting, clipping, aliasing, and motion discontinuities. Verify that seeking to a time twice gives the exact same image (and matches across two fresh page loads) and that the endpoint matches the opening frame. Watch the encoded loop across its seam and review frames from the start, every three seconds, and the end.

In your final reply, provide the absolute paths to new-york.html and new-york.mp4, the ffprobe resolution, fps, frame count, duration and file size, and a 3–5 line summary.
