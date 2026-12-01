# New York City — Blue Hour Voxel Diorama (NOTES)

## Resumen de construcción
- **Archivo entregable único**: `new-york.html` (165.8 KiB, única dependencia externa `three@0.170.0` vía `importmap` en jsDelivr).
- **Arquitectura modular**: 10 módulos en `src/` (`01-core.mjs` … `10-main.mjs` + `styles.css`) ensamblados por `tools/build.mjs` en el HTML autocontenido.
- **Tiempo activo real de construcción**: **37 min** (`1796149519` → `1796151737`).
- **Plugins ZCode utilizados**: `design` (guía de sistema visual Blue Hour Editorial Glass, iconos 100% SVG sin emojis, variables CSS en `:root`, jerarquía responsiva escritorio/móvil).

## Técnicas clave
1. **Motor Voxel compacto con culling y AO horneado (`02-voxel.mjs`)**:
   - Grid 3D en `Uint16Array` (479,426 vóxeles colocados) mallado en 3 capas de material (`matte`: 173,804 tris, `glass`: 16,824 tris, `emissive` HDR: 6,520 tris).
   - Culling de caras internas y Ambient Occlusion por vértice (0–3 vecinos oclusores con volteo de diagonal para eliminar anisotropía) sin ruido estocástico.
   - PRNG determinista `mulberry32` + hash espacial `hash3` (cero uso de `Math.random()`).
2. **Geografía e isla flotante estratificada (`03-island.mjs`, `04-city.mjs`)**:
   - Península afilada de Manhattan con Battery Park al sur, Hudson (oeste), East River (este), frente costero compacto de Brooklyn/DUMBO y Liberty Island en la cuña delantera del puerto.
   - Estratos de esquisto gris, suelo marrón desgastado y piedra pálida fracturada, cornisas escalonadas, raíces colgantes bajo Central Park, pilotes oscuros bajo muelles/calles y base rocosa dentada.
   - Densidad graduada de Financial District → valle bajo en SoHo/Midtown South → Midtown alto → Central Park; ventanas iluminadas cálidas/frías, tanques de agua, escaleras de incendio y unidades HVAC.
3. **Hitos arquitectónicos (`05-landmarks.mjs`)**:
   - **Empire State Building**: podio, fuste calizo con bandas verticales, hombros Art Déco, corona cálida encendida y mástil con baliza.
   - **Chrysler Building**: separado al este con gárgolas plateadas, corona en arcos escalonados con ventanas triangulares luminosas y aguja fina.
   - **One World Trade Center**: base cuadrada, fuste de 8 caras triangulares biseladas en vidrio azulado y antena esbelta.
   - **Puente de Brooklyn**: dos torres góticas de piedra con pares de arcos ojivales abiertos, tablero vial, paseo peatonal elevado de madera, cables catenarios, péndolas verticales, tirantes diagonales y luces ámbar.
   - **Estatua de la Libertad y Fuerte Wood**: figura en micro-vóxeles (`scale 0.48`) con corona conectada de 7 rayos, rostro, túnica drapeada en 3 tonos de cobre oxidado, tablilla y antorcha encendida sobre pedestal y muralla estrellada.
   - **Times Square y Central Park**: diagonal de Broadway, escaleras rojas TKTS, pantallas LED animadas por shader determinista, taxis amarillos; Central Park alargado con follaje otoñal, senderos curvos, lago y arco pálido de Bow Bridge.
4. **Agua, cielo, cascadas y post-procesado (`06-water-sky.mjs`, `10-main.mjs`)**:
   - Cúpula de cielo hora azul con cenit índigo profundo y banda melocotón en el horizonte.
   - Shader de agua con campo de olas multi-octava periódico (12 s), Fresnel crepuscular y reflejos cálidos rotos de Lower Manhattan, One WTC, Puente de Brooklyn, Estatua de la Libertad y barcos.
   - Cascadas frontales anchas (perfiladas exactamente al contorno curvo de la isla) y laterales finas con spray y niebla suave de sprites radiales.
   - Iluminación hora azul con sombras suaves `PCFSoftShadowMap` (2048²) + luz de relleno inferior para preservar detalle en acantilados y mampostería + `EffectComposer` con `WebGLRenderTarget` MSAA 4×, `UnrealBloomPass` contenido (`threshold 0.96, strength 0.34`) y `ACESFilmicToneMapping`.
5. **Vida urbana y portuaria periódica en 12 s (`07-life.mjs`)**:
   - Taxis amarillos y autobuses con avance y paradas sincronizadas en semáforos mediante función analítica periódica `signalizedProgress(u)`.
   - Peatones animados en el paseo del Puente de Brooklyn, Times Square, Central Park, Bow Bridge y DUMBO.
   - Staten Island Ferry naranja pasando frente a Liberty Island y Water Taxi pasando bajo el Puente de Brooklyn, ambos con ola de proa, estela en V animada y luces cálidas reflejadas en el agua.
   - Gaviotas aleteando sobre los muelles y vapor suave sobre los tejados.

## Controles interactivos y lista de POIs (solo modo vivo)
En modo normal (sin `?render=1`) se habilita navegación libre amortiguada y el panel colapsable de POIs (con `camera.setViewOffset` en pantallas `>= 820px` y bottom sheet en móvil):
- **Teclado**: `W/A/S/D` o Flechas (panear proporcional a la distancia), `Q/E` (orbitar yaw), `R/F` (ajustar pitch), `T/G` (altitud del objetivo), `+`/`-` (zoom), `Shift` (acelerar), `1`–`0` (volar a POI), `Esc` (volver a Overview), `Space` (pausar/reanudar auto-órbita sin salto), `H` (overlay de atajos).
- **Ratón / Táctil**: arrastrar izq. (orbitar), arrastrar der. (panear), rueda (zoom hacia el cursor), doble clic (enfocar punto), pellizco / dos dedos en táctil.
- **Brújula SVG**: sincronizada en tiempo real con el ángulo `yaw`.
- **10 POIs** (vuelo ~1.75 s con yaw por arco mínimo y zoom logarítmico):
  1. `1` Overview (Harbor)
  2. `2` Statue of Liberty
  3. `3` Harbor Waterfalls
  4. `4` Lower Manhattan / One WTC
  5. `5` Brooklyn Bridge
  6. `6` DUMBO Waterfront
  7. `7` Empire State Building
  8. `8` Chrysler Building
  9. `9` Times Square
  10. `0` Central Park (Bow Bridge)

En `?render=1` no se monta ningún elemento de UI ni listener ni `requestAnimationFrame`; se expone únicamente `window.renderAt(t)` 100% determinista.

## Comando exacto de renderizado
```bash
node tools/build.mjs
node tools/render-video.mjs
```
Internamente `tools/render-video.mjs` ejecuta Chromium (`/usr/sbin/chromium`) con GPU real Vulkan (`--enable-gpu --ignore-gpu-blocklist --use-gl=angle --use-angle=vulkan --enable-features=Vulkan --no-sandbox`) a **2160×2160** (2× supersampling), captura `t = frame / 30` para `frame = 0..359` y los canaliza por `image2pipe` a:
```bash
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i pipe:0 \
  -vf scale=1080:1080:flags=lanczos \
  -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p \
  -crf 16 -preset slow -r 30 -an -movflags +faststart new-york.mp4
```

## Resultados de verificación
- **GPU real (`WEBGL_debug_renderer_info`)**: `ANGLE (NVIDIA, Vulkan 1.4.357 (NVIDIA NVIDIA GeForce RTX 3090 (0x00002204)), NVIDIA)`.
- **Determinismo SHA-256 (`node tools/test-all.mjs`)**:
  - `renderAt(0) == renderAt(12)`: `a2d406971af8ed79 == a2d406971af8ed79` (byte-idéntico)
  - Mismo `t` buscado dos veces (`t = 0`, `t = 4.5`): byte-idéntico
  - Dos sesiones de navegador independientes (`t = 0`, `t = 4.5`): `17b3cda134eac513 == 17b3cda134eac513` (byte-idéntico)
  - Nodos UI en `?render=1`: `0`
- **Tests modo vivo (`node tools/test-all.mjs`)**:
  - Escritorio 1440×900: `viewOffset` activo al abrir panel y limpio al cerrarlo, 10 botones POI, vuelo por clic y atajos `1`–`0` / `Esc`, teclado `WASD`/`Q`/`+`, pausa/reanudación suave con `Space`, overlay `H`, y móvil `390×844` + tablet `768×1024` sin desbordamiento horizontal.
  - Errores de consola: **0** (en ambos modos).
- **Verificación `ffprobe` de `new-york.mp4`**:
  - Resolución: `1080×1080`
  - Codec / Perfil / PixFmt: `h264` / `High` / `yuv420p`
  - FPS: `30/1` (30 fps)
  - Frames: `360`
  - Duración: `12.000000 s`
  - Tamaño: `8,177,666` bytes (7.80 MiB)
- **Inspección visual de stills y costura**: revisados `stills/still_00s.png`, `still_03s.png`, `still_06s.png`, `still_09s.png` y `preview/seam_359.png` — continuidad sin saltos entre el frame 359 y el frame 0, antorcha despejada del skyline y coronas de Midtown distinguibles durante toda la órbita.
