# Pelícano en bicicleta — SVG animado (SMIL nativo)

## Qué se construyó

`pelican-bicycle.svg` (960×600, autocontenido, sin fuentes ni recursos externos ni
scripts): un pelícano pedalea una bicicleta por un camino de arena costero al amanecer.
Escena plana con: sol y halo, nubes con paralaje (2 capas en bucle continuo), mar con
olas oscilantes, velero que cruza, aves lejanas, marcas viales en 4 planos de paralaje,
líneas de velocidad y polvo tras la rueda, sombra en el suelo con pulso, cesta de mimbre
con pez, bufanda teal con *morph* de trayecto, y el pelícano (cuerpo, cuello, cabeza con
pico y bolsa gular, ala que agarra el puño, cola, dos patas con pies palmeados).

Variantes entregadas (raíz de la carpeta):

| Archivo | Peso | Qué es |
|---|---|---|
| `pelican-bicycle.svg` | 25,1 KB | entregable animado (SMIL) |
| `pelican-bicycle-static.svg` | 18,2 KB | pose fija (biela a 55°) para comparación |
| `pelican-bicycle.mp4` | 425 KB | H.264 960×600 30 fps, 4,4 s (2 ciclos de biela) |

Herramientas en `tools/` (no son entregables del benchmark): `generate_pelican_svg.py`
(generador paramétrico), `verify.mjs` (verificación Chromium), `render-video.mjs`
(export MP4 determinista).

## Técnica de animación: SMIL nativo

Elección deliberada: CSS no anima `transform` de grupos SVG anidados con la misma
precisión de interpolación por muestras y un `<script>` rompería la condición "se anima
al abrirlo directamente" en contextos sin JS. Todo el movimiento son `animateTransform` /
`animate` / *morph* de `d`, arrancando a `begin="0s"` implícito.

- **Ruedas**: rotación continua `0→360` en T = 1,1647 s (12 radios + válvula visible).
- **Biela**: rotación `0→360` en T = 2,2 s; cada pedal **contrarrota** `0→−360` en su
  grupo local para permanecer horizontal (truque clásico de biela SMIL).
- **Patas**: cinemática inversa de 2 eslabones (muslo 100 px, tibia 100 px, cadera fija
  en (412,300)) resuelta en Python con la ley de cosenos, 24 muestras por ciclo, volcada
  como listas `values` de `animateTransform` en una jerarquía
  cadera→muslo→rodilla→tibia→tobillo→pie. El objetivo IK es el eje de pedal real
  (pedalier (452,454), biela 32) desplazado (−7,−11), con articulación de tobillo
  ±5° (punta arriba al final de la palada). La pata lejana usa fase +180° y tono más
  oscuro. Los pies siguen los pedales de forma exacta por construcción.
- **Coherencia mecánica de transmisión**: plato 17 d / piñón 9 d → la rueda gira
  17/9 = 1,89× por vuelta de biela; la velocidad de suelo derivada (421 px/s) es la que
  usan las marcas viales (4 filas con factores de paralaje 0,62/0,8/1,0/1,14); la cadena
  (tangentes exteriores plato↔piñón calculadas) anima `stroke-dashoffset` al ritmo de la
  velocidad lineal del plato.
- **Vida secundaria**: balanceo del torso ±2,6 px a 2× por ciclo de biela (cada
  palada), cabeceo ±1,1°, bufanda con *morph* de `d` en 3 keyframes, sombra que respira,
  nubes/naves/aves en bucles envolventes.
- **Patrón SMIL robusto**: cada rotación animada vive en un `<g>` hijo **sin** transform
  estático (envuelto por el `<g translate>` de la articulación), porque
  `animateTransform` con `additive="replace"` (por defecto) reemplaza el `transform`
  completo del elemento. Este bug (cabeza/bielas/espinillas lanzadas fuera de lienzo)
  se detectó muestreando píxeles del render y se corrigió con esa envoltura.

## Verificación realizada (Chromium real)

`tools/verify.mjs` con playwright-core 1.65 + `/usr/sbin/chromium` (headless), cargando
el SVG **como documento directo** (`Content-Type: image/svg+xml`) vía http local:

- Parse OK (`document.querySelector('svg')`), 40 elementos de animación.
- Reloj SMIL avanzando: `svg.getCurrentTime() ≈ 0.71 s` tras 0,7 s de espera.
- **0 errores de consola** y 0 `pageerror` (la petición automática de `/favicon.ico` se
  responde 204 en el arnés: es ruido del navegador al abrir cualquier documento directo,
  no un defecto del SVG).
- Frames deterministas en t = 0,05 / 0,6 / 1,15 / 1,7 / 2,15 s (`pauseAnimations()` +
  `setCurrentTime()`): todos los pares consecutivos difieren byte a byte → anima.
- Recortes de la rueda delantera en dos instantes (`wheel-t0_05.png` /
  `wheel-t0_35.png`): los radios rotan visiblemente.
- Variante estática cargada como documento directo: parse OK y render correcto.
- `ffprobe` del MP4: 960×600, 30/1 fps, 132 frames, 4,400 s.

**Crítica visual iterativa**: 5 rondas de inspección del render (frames completos y
recortes de cabeza/transmisión) con un modelo de visión (MCP `analyze_image`) más
muestreo de píxeles con ffmpeg para confirmar colores exactos. Correcciones aplicadas
por esa crítica: bug de `animateTransform` sustituyendo translate; pata lejana detrás
del cuadro pero visible; pie más pequeño para que asome el pedal; sillín visible bajo el
cuerpo; cola solapada; parche de unión cuello-cabeza; dedos del ala envolviendo el puño;
bolsa gular más caída; sombra de contacto por rueda; nubes/aves equilibrando la derecha.
Veredicto final del QA visual: "SHIP IT" con 9/8/9/9 (lectura de pelícano / mecánica /
composición / acabado).

## Decisiones propias (según el encargo)

- SMIL nativo en lugar de CSS/script (razones arriba).
- Variante estática en la pose biela=55° y MP4 de exactamente 2 ciclos de biela
  (4,4 s): ruedas y fondo tienen períodos inconmensurables con la biela, así que el
  vídeo de muestra no es un bucle perfecto (los radios saltan ~10° en la costura);
  se deja como demostración, no como bucle.
- No se usaron plugins generativos de crédito (image/video/hyper3d): el encargo exige
  dibujo en código.

## Tiempo activo de construcción

≈ 35 min (generador + 5 rondas de crítica/corrección + verificación + MP4 + docs).

## Plugins de ZCode realmente usados

- **design** (skill): disciplina de paleta (vernácula del sujeto: costa, arena cálida,
  teal marino, bermellón de barca), trazado limpio, "reclamar solo lo verificado".
- **vectorcraft**: se intentó para inspección del dibujo, pero el editor interactivo no
  llegó a estar disponible en esta sesión (error "open_editor first"); la inspección se
  hizo con Chromium + playwright-core. No se cuenta como usado.
- Verificación con playwright-core + Chromium del sistema (no plugin). El análisis
  visual iterativo usó el MCP `analyze_image` (modelo de visión), no un plugin de ZCode.
