# Pelícano en bicicleta — SVG animado (`pelican-bicycle-zcode`)

## Qué se construyó
Un pelícano blanco pedaleando una bicicleta de cuadro rojo por una carretera de campaña, en un **único SVG autocontenido** (`pelican-bicycle.svg`, 21.3 KB, 960×600, sin dependencias externas ni recursos de red) que anima al abrirlo directamente en el navegador. Variantes entregadas en la raíz de la carpeta:

| Archivo | Tamaño | Descripción |
|---|---|---|
| `pelican-bicycle.svg` | 21.3 KB | **Entregable principal**: SVG animado, 100 % SMIL |
| `pelican-bicycle-static.svg` | 14.5 KB | El mismo dibujo sin animación (pose del primer keyframe) |
| `pelican-bicycle.mp4` | 590 KB | Export 960×600 · 30 fps · 6 s (3 ciclos exactos), H.264 High yuv420p |
| `generate-svg.mjs` | 19 KB | Generador Node: geometría + IK + emisión de ambos SVG |

La escena: cielo con gradiente y sol pulsante, 3 nubes en deriva, 2 pájaros lejanos aleteando, dos capas de colinas en parallax, carretera con rayas y matas que desfilan a la velocidad exacta de la rueda, sombra proyectada, polvo tras la rueda trasera y líneas de velocidad. El pelícano: cuerpo con balanceo sutil, ala plegada que "respira", ala-brazo apoyado en el puño del manillar, cuello y cabeza con vaivén, mandíbula superior con gancho y bolsa gular colgante, y **dos patas resueltas por cinemática inversa** que siguen los pedales.

## Técnica de animación: SMIL nativo + IK precomputada
- **Ciclo maestro de 2 s**: ruedas (`animateTransform rotate` 0→360 con radios y válvula), bielas y la pierna completa comparten período y fase (arranque a −20° para evitar la colinealidad biela–vaina del cuadro).
- **Patas por cinemática inversa**: el generador muestrea 24 posiciones del pedalier por revolución; para cada una resuelve la rodilla de un sistema de dos segmentos (muslo 96 px, canilla 96 px) con flexión hacia delante, y emite 25 keyframes como `<animate attributeName="d" values="…">` sobre dos paths por pierna (muslo grueso + canilla fina). El tobillo apunta siempre al eje del pedal, y el pie palmeado vive en el grupo del pedal contrarrotante, así el contacto pie–pedal es exacto en cada frame. La pierna lejana va 180° fuera de fase, en tono más oscuro y detrás de todo el conjunto.
- **Transmisión coherente**: el tile del asfalto mide exactamente un cuarto de la circunferencia de la rueda (138.23 px) y desfila en 0.5 s, de modo que la carretera se mueve a la misma velocidad lineal que los neumáticos. La cadena anima `stroke-dashoffset` en los dos tramos (0.4 s, sentido opuesto por tramo) y los pedales contrarrotan para mantenerse horizontales.
- **Loop global exacto de 360 s**: las duraciones de todas las animaciones (0.4, 0.5, 0.6, 1, 1.2, 2, 4, 9, 15, 36, 60, 72 y 90 s) dividen 360, por lo que `t=0` y `t=360` son idénticos píxel a píxel; el sujeto (bici + pelícano + carretera) repite además cada 2 s.
- La variante estática se produce con el mismo generador (`anim=false`), que omite cada elemento `<animate*>`.

## Verificación (Chromium real vía playwright-core)
Script: `preview/render.mjs` (Chromium del sistema `/usr/sbin/chromium`, viewport 960×600, deviceScaleFactor 2).

Resultado de `node preview/render.mjs verify`:
```json
{ "box": { "w": 1520.5, "h": 603, "title": true },
  "animated": true, "clockOK": true, "loopSeamless": true, "errors": [] }
```
- **Parsea sin errores** y expone título/accesibilidad (`<title>`/`<desc>`/`aria-labelledby`).
- **Anima en vivo**: dos capturas separadas por 1.1 s de tiempo real difieren (`screenshots/live-a.png` vs `live-b.png`); el reloj SMIL avanza (`getCurrentTime() > 1`).
- **Loop sin costuras**: seeks deterministas con `svg.pauseAnimations()` + `svg.setCurrentTime(t)`; `t=0` y `t=360` producen PNG **byte-idénticos** (`screenshots/loop-0s.png` ≡ `loop-360s.png`).
- **Cero errores de consola** y de página en toda la sesión.
- Revisión visual iterativa: 3 rondas de filmstrip de 6 stills, corrigiendo pico (bolsa gular sólida + mandíbula con gancho), sillín tapado por la panza, costuras entre tiles de colinas y desfase inicial de bielas.

### Render del MP4
`node preview/render.mjs video` captura 180 frames (t = i/30, i = 0…179, cada frame desde un seek SMIL exacto, sin depender del wall clock) a 1920×1200 y codifica:

```bash
ffmpeg -framerate 30 -i preview/frames/f%04d.png -vf scale=960:600:flags=lanczos \
  -c:v libx264 -profile:v high -crf 18 -pix_fmt yuv420p -movflags +faststart -an pelican-bicycle.mp4
```

`ffprobe`: h264 High, 960×600, yuv420p, 30/1 fps, **180 frames**, 6.000000 s. Stills oficiales extraídos del video terminado: `screenshots/still_00s|02s|04s|05s.png`.

## Plugins ZCode utilizados
- **playwright-core + Chromium del sistema** (a través de Bash, como sugiere el brief para verificación): render de control, filmstrip, pruebas de animación/loop y captura de los 180 frames del MP4.
- No se consumieron plugins de generación por créditos (image/video/3D): el brief pide dibujo en código y no hacían falta.

## Tiempo activo de construcción
~**60 min** (cronometrado de sesión: 21:47 → 22:47, includes 3 rondas de crítica visual y re-render).

## Decisiones propias
- Se eligió SMIL (no CSS ni script) porque funciona al abrir el archivo directamente y permite seeks exactos del reloj (`setCurrentTime`) para el render determinista del MP4.
- La pierna usa un solo articulación visible con flexión adelante: lectura más clara de "pedaleo" que el tobillo invertido real de las aves.
- El pelícano balancea el cuerpo ±3 px a 1 s y el grupo cabeza/cuello rota ±1.8°: vida sin romper el contacto del ala con el puño (solape de plumas lo absorbe).
