# Pelícano en bicicleta — SVG animado con SMIL nativo

## Qué construí

Un único archivo autocontenido, `pelican-bicycle.svg` (36,1 KB), que anima a un pelícano
blanco pedaleando por un paseo marítimo al atardecer. Sin recursos externos, sin fuentes,
sin red. Se abre directamente en el navegador y anima; también anima dentro de un `<img>`.

Lo que se mueve, todo en el mismo archivo:

- **Ruedas** (20 radios, reflector y válvula giran a 1,364 s por vuelta), **plato y piñón** dentados.
- **Cadena**: recorrido cerrado de rectas tangentes exteriores entre plato y piñón; los
  eslabones avanzan con `stroke-dashoffset` a 138,4 u por pedalada (2π·22).
- **Patas**: muslo y espinilla siguen los pedales con cinemática inversa de dos segmentos.
- **Pies con membrana** anclados a la plataforma; el tobillo se articula ±5°.
- **Escena** con paralaje por profundidad: nubes, gaviotas, olas, destellos del sol, un
  velero, un cabo con faro, arena, el muro del paseo y la línea discontinua del asfalto
  (esta última a la velocidad exacta del suelo a su profundidad).
- **Vida secundaria**: cabeceo del cuello, balanceo del torso, ondulación de la bolsita
  (morph de `d` con la misma estructura de segmentos), cresta al viento, cola, parpadeo
  cada 3,7 s, líneas de velocidad y un pez que salta del mar cada 8 s.

Variantes en la raíz de la carpeta:

| Archivo | Qué es |
|---|---|
| `pelican-bicycle.svg` | Entrega principal, animada |
| `pelican-bicycle-static.svg` | Fotograma fijo en t = 0; píxel a píxel idéntico al t = 0 del animado |
| `generate-pelican.mjs` | Generador que produce ambos SVG |

No entregué MP4 ni GIF: no aportan nada a un benchmark de SVG y el sitio ya compara los
SVG lado a lado.

## Técnica de animación

**SMIL nativo**: 56 animaciones (38 `animateTransform`, 17 `animate`, 1 `animateMotion`).
No hay script de animación. Elegí SMIL y no CSS porque `animateTransform type="rotate"`
gira alrededor de un punto en unidades de usuario (sin pelearse con `transform-origin`),
porque las listas `values` con cientos de keyframes son compactas, y porque funciona igual
abierto directamente, en `<object>` o en `<img>`, que es como probablemente lo incruste el
sitio. Cada animación repite con su propio periodo y todas arrancan en la pose neutra, así
que t = 0 coincide con la variante estática.

El único `<script>` es una cortesía de accesibilidad: con `prefers-reduced-motion: reduce`
detiene el SMIL cuando el SVG es el documento principal. Hay que diferirlo un tick tras
`load`, porque Chromium ignora `pauseAnimations()` hasta que termina ese evento (lo
comprobé: sin el aplazamiento no hacía nada).

## Arquitectura: `generate-pelican.mjs`

El SVG no está dibujado a mano coordenada a coordenada: sale de un script de ~590 líneas
que calcula la geometría y emite el marcado. Esto es lo que hace posible la mecánica:

1. **Bicicleta por construcción.** Eje pedalier (416, 462), bielas de 46 u, tija a 74°,
   bijuta a 73°, horquilla curvada hasta el buje. Plato de radio de paso 22 y piñón de 15
   dan la relación 22/15: por cada pedalada (2,0 s) la rueda da 1,467 vueltas y el suelo se
   desplaza 2π·86/1,364 = 396 u/s. La cadena se obtiene de las tangentes exteriores entre
   ambos círculos (ángulo `acos((r1 − r2)/d)`), y el paso del guion se ajusta a
   `longitud / round(longitud / 6,3)` para que el recorrido cierre sin costura.

2. **Cinemática inversa de las patas.** Cadera fija en (366, 250) sobre el sillín, muslo y
   espinilla de 126 u, tobillo a (−4, −11) del eje del pedal. Para 144 posiciones de biela
   (cada 2,5°) se resuelve la rodilla hacia delante y se emiten los ángulos como
   `values` de dos `animateTransform` anidados (el de la espinilla es aditivo sobre una
   traslación al punto de la rodilla). Con 48 muestras el error de interpolación llegaba a
   1,27 u; con 144 baja a 0,24 u, y como el tobillo del pie cubre el extremo de la
   espinilla, la junta no se ve.

3. **Pies y pedales en un grupo contra-rotado.** Hijo de la biela, con un segundo
   `animateTransform` aditivo de −360°: orbita el pedalier pero la plataforma queda siempre
   nivelada, y el pie dentro de ese grupo contacta con el pedal por construcción.

4. **Escena periódica.** Cada capa que se desplaza (nubes, olas, muro, asfalto) es un tile
   en `<defs>` repetido con `<use>` y una traslación de 0 → −periodo, así el bucle es
   exacto. Las copias se calculan como `ceil(960 / periodo) + 1`.

La variante estática se genera con el mismo código poniendo `ANIM = false`: no se emite
ningún `<animate*>` y cada transformación base toma el valor de t = 0 (incluida la
contra-rotación del pedal lejano, que de otro modo heredaba los 180° de su biela).

## Decisiones que tomé por mi cuenta

- **Postura inclinada hacia adelante** y cuello grueso en S: la primera versión, erguida,
  parecía un ganso con pico de pelícano.
- **Rodilla doblada hacia delante** (como un ciclista humano) y no la articulación
  retroversa de las aves: se lee mucho mejor como «pedaleo».
- **Bicicleta pequeña respecto al ave**, con bielas largas: es lo que da la comedia del
  benchmark, a cambio de que la rodilla suba hasta la altura del tubo horizontal arriba de
  la pedalada (es la cinemática real con esas proporciones, no un error).
- **Paleta** de atardecer costero: neutros cálidos, un solo acento (el cuadro rojo
  bermellón) y la familia naranja del pico como color propio del sujeto. Trazo de tinta
  cálida (`#2F2A27`) de 3 u con extremos y uniones redondeados en todas las formas.
- **Sin cesta, bufanda ni otros accesorios**: el pez que salta en el mar es el único gesto
  narrativo; no quería sobrecargar la silueta.

## Verificación en Chromium real

`node scripts/verify.mjs` lanza el Chromium del sistema (`Chrome/158.0.8127.88`) en
headless, habla con él por Chrome DevTools Protocol sin dependencias (WebSocket nativo de
Node) y deja el informe en `screenshots/verify-report.json`. Resultado de la última
ejecución: **12/12 comprobaciones, OK**.

| Comprobación | Resultado |
|---|---|
| Documento SVG válido, sin `parsererror` | 399 elementos, 0 errores de parseo |
| Sin recursos externos | 0 referencias, 0 `<image>`/`<foreignObject>`; 1 petición de red (el propio archivo) |
| SMIL activo al cargar | 38 `animateTransform`, 17 `animate`, 1 `animateMotion` |
| Anima con el reloj libre | t = 0,20 s → 0,95 s: **105 769 px cambiaron de 2 304 000 (4,6 %)** a 2× |
| Contacto espinilla → tobillo | máx **0,242 u** en 121 instantes, en ambas patas |
| Bielas | radio 46 u con error 1e-13; oposición 180° con error 6e-6 u |
| Pedales nivelados | inclinación máx **0,0000°** en todo el ciclo |
| Rueda y cadena en 2 pedaladas | 2,941 vueltas (esperado 2,933); 138,4 u/pedalada (esperado 138,2) |
| Suela sobre la plataforma | entre +0,13 y +0,82 u por encima, nunca dentro del pedal |
| Dentro de `<img>` | 126 889 px cambiaron en 600 ms (5,5 %) |
| `prefers-reduced-motion` | animaciones detenidas, 0 px cambiaron en 400 ms |
| Variante estática | 0 px de movimiento; **0 px de diferencia** frente al fotograma t = 0 |
| Consola | 0 errores y 0 avisos en los cuatro contextos |

Fotogramas congelados en `screenshots/frame_t*.png` (t = 0 … 1,75 s),
`live_a.png` / `live_b.png` / `live_diff.png` (las dos capturas con reloj libre y su
diferencia), y `static_frame.png`.

Además abrí `pelican-bicycle-static.svg` en **VectorCraft** (motor vectorial independiente
de Chromium): importó los 417 objetos con bounds correctos y su render es visualmente
idéntico al de Chromium, incluidos degradados, `clip-path`, tiles `<use>` y la cadena
discontinua.

Errores reales que el verificador destapó durante la construcción y que corregí: el pedal
lejano no se emitía; el pedal y pie lejanos quedaban boca abajo (la contra-rotación no
anulaba la base de 180°); el muslo era invisible porque `rotate(a cx cy)` no traslada el
origen; la flexión del pie desplazaba el tobillo 1,23 u; y el script de movimiento
reducido no llegaba a ejecutarse.

## Tiempo total de construcción activa

58 min, desde las 21:42 hasta cerrar la entrega (sin tiempos muertos), incluidos
generador, iteración visual y verificador.

## Plugins de ZCode usados

- **design** (skill `design`): referencias de color, anti-slop y disciplina de animación
  aplicadas a la paleta de un solo acento y al `prefers-reduced-motion`.
- **vectorcraft**: render independiente del SVG estático como comprobación de portabilidad.

No usé image-generation, video-generation ni hyper3d-3d: el brief exige dibujar en código.
La verificación en navegador la hice con Chromium real por CDP directamente, sin pasar por
browser-use ni playwright-core.

## Cómo regenerar y verificar

```bash
node generate-pelican.mjs   # reescribe pelican-bicycle.svg y pelican-bicycle-static.svg
node scripts/verify.mjs     # Chromium headless por CDP; informe en screenshots/verify-report.json
```

El generador solo depende de Node (ESM, sin paquetes). El verificador usa
`/usr/sbin/chromium` (o `$CHROMIUM`) y decodifica los PNG él mismo para medir diferencias.
