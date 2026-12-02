# ZCode Model Lab (`Arggon/zcode-model-tests`)

Laboratorio público de pruebas y comparativas entre modelos ejecutados con **ZCode** en dos entornos: **Base (sin plugins)** y **`-ZCODE` (con plugins oficiales activos)**.

- **Sitio web en vivo (GitHub Pages):** https://arggon.github.io/zcode-model-tests/
- **Repositorio:** https://github.com/Arggon/zcode-model-tests

---

## Estructura y auto-descubrimiento

```text
ZAI/
├── GLM-5.4/                  # Modo Base (sin plugins de ZCode)
├── GLM-5.4-ZCODE/            # Modo ZCode Plugins (plugins oficiales activos)
├── GLM-5.3/                  # Modo Base
├── GLM-5.3-ZCODE/            # Modo ZCode Plugins
├── GLM-5.3-Flash/            # Modo Base
└── GLM-5.3-Flash-ZCODE/      # Modo ZCode Plugins
prompts/                      # Biblioteca de prompts fijos listos para el modo ZCode Plugins
```

El script `site/scripts/sync-artifacts.mjs` escanea automáticamente las carpetas `<Proveedor>/<Modelo>/<prueba>/` (ignora `site/` y `prompts/`) en cada `dev` / `build` / GitHub Actions y genera `site/src/data/generated-catalog.json`:

- **Sin tocar código del sitio**: basta con crear una carpeta de prueba dentro de `ZAI/<Modelo>/` o `ZAI/<Modelo>-ZCODE/` (idealmente incluyendo un `benchmark.json` y/o `PROMPT.md` + `NOTES.md`) y hacer `git push` a `main`.
- **Emparejamiento automático**: varias carpetas con el mismo `benchmarkId` en `benchmark.json` se agrupan automáticamente dentro de la misma prueba comparativa (incluyendo duelos **Base vs. ZCode Plugins**).
- **Formatos auto-detectados**: `.mp4`/`.webm`, `.html` interactivos, `stills/*.png`, `screenshots/*.png`, `.svg` (estáticos y animados), audio (`.mp3`/`.wav`/`.flac`), `.pdf`, `.glb`, `PROMPT.md` y `NOTES.md`.
- **Contrato opcional `benchmark.json`**: además de los campos de metadatos y métricas, `primaryVideo` designa el vídeo principal cuando una entrega trae varios MP4.

---

## Biblioteca de prompts

[`prompts/`](prompts/README.md) contiene 21 prompts fijos, creados por [RezAIT00](https://github.com/RezAIT00) en [`agent-demos`](https://github.com/RezAIT00/agent-demos) y adaptados aquí (ver [Créditos e inspiración](#créditos-e-inspiración)), ya formateados para el modo **ZCode Plugins**: brief creativo intacto + bloque `ZCode plugins` + carpeta de entrega `<nombre>-zcode/` + contrato de auto-ingesta (`PROMPT.md` y `benchmark.json`). A ellos se suma `pelican-bicycle`, el EXP-02 del laboratorio, en el mismo formato.

Para correr cualquiera de ellos en todos los modelos, desde una sesión de ZCode con la raíz del repositorio como workspace:

```text
/test:run <nombre>
```

El comando lanza una sesión de ZCode por cada carpeta `ZAI/<Modelo>-ZCODE/` que aún no tiene el benchmark, con el modelo que corresponde a esa carpeta; el resultado se deposita en `ZAI/<Modelo>-ZCODE/<nombre>-zcode/` y el sitio lo descubre sin tocar código. También se pueden pegar a mano en una sesión. El índice, los activos de entrada necesarios y el detalle de cada adaptación están en [`prompts/README.md`](prompts/README.md).

---

## Créditos e inspiración

Los prompts de [`prompts/`](prompts/README.md) son obra de **[RezAIT00](https://github.com/RezAIT00)**, publicados en [`RezAIT00/agent-demos`](https://github.com/RezAIT00/agent-demos): prompts fijos que todo modelo recibe palabra por palabra, para comparar los resultados lado a lado. Ese trabajo es la inspiración de esta biblioteca y del benchmark **EXP-01**, cuyo brief procede del mismo repositorio.

Los briefs creativos se reproducen sin cambios y siguen siendo de su autoría; este laboratorio aporta únicamente la adaptación al modo **ZCode Plugins** y la comparativa **Base vs. ZCode Plugins**. El detalle de cada adaptación está en [`prompts/README.md`](prompts/README.md).

---

## Desarrollo local del sitio web

```bash
cd site
npm install
npm run dev
```

Validación completa (auto-descubrimiento + comprobación de tipos TypeScript + build de producción):

```bash
cd site
npm run check
```
