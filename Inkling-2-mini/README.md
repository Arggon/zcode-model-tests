# Aurora — Laboratorio generativo

Pieza de arte generativo en tiempo real, en un solo archivo HTML autocontenido.
Navega partículas por un campo de flujo pseudo-aleatorio con semilla reproducible.
Todo se calcula localmente; nada se envía a la red.

## Demo

Abre `index.html` en cualquier navegador moderno (Chrome, Firefox, Edge, Safari).
No requiere instalación, servidor ni dependencias.

## Qué demuestra

Este proyecto sirve de demo de las cualidades de ingeniería del autor:

- **Rigor**: RNG reproducible (mulberry32), semilla visible y persistente,
  simulación inicial al cargar y bucle de renderizado con `requestAnimationFrame`.
- **Diseño**: interfaz premium (glassmorphism, paleta gradiente, estadísticas en vivo).
- **Ingeniería**: presets configurables, export PNG, ajuste de tamaño del lienzo
  con `devicePixelRatio`, responsive con media query.
- **Calidad**: verificación en headless (Chromium) — sintaxis validada y captura comprobada.

## Cómo se usa

| Acción | Detalle |
| --- | --- |
| Presets | Aurora · Nebulosa · Bosque · Brasa |
| Partículas / Velocidad / Curvatura / Desvanecimiento / Inclinación | Sliders en vivo |
| Rotación cromática | Toggle para rotar la paleta con el tiempo |
| Nueva semilla | Reejecución aleatoria del campo |
| Pausar / Reanudar | Congela el bucle |
| Exportar PNG | Captura el lienzo actual (fondo incluido) |
| Estadísticas | FPS, número de partículas y semilla actual |

## Notas técnicas

- Campo de flujo: superposición de seno/coseno con escala configurable (sin librerías).
- Trails: compositing `lighter` + tinte de desvanecimiento al final de cada frame.
- Escalado HiDPI: canvas en `devicePixelRatio` × CSS size.
- Verificación: sintaxis del JS validada con `node` y renderizado comprobado en
  Chromium headless.
