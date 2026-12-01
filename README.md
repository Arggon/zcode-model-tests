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
```

El script `site/scripts/sync-artifacts.mjs` escanea automáticamente las carpetas `<Proveedor>/<Modelo>/<prueba>/` en cada `dev` / `build` / GitHub Actions y genera `site/src/data/generated-catalog.json`:

- **Sin tocar código del sitio**: basta con crear una carpeta de prueba dentro de `ZAI/<Modelo>/` o `ZAI/<Modelo>-ZCODE/` (idealmente incluyendo un `benchmark.json` y/o `PROMPT.md` + `NOTES.md`) y hacer `git push` a `main`.
- **Emparejamiento automático**: varias carpetas con el mismo `benchmarkId` en `benchmark.json` se agrupan automáticamente dentro de la misma prueba comparativa (incluyendo duelos **Base vs. ZCode Plugins**).
- **Formatos auto-detectados**: `.mp4`/`.webm`, `.html` interactivos, `stills/*.png`, `screenshots/*.png`, `.svg` (estáticos y animados), audio (`.mp3`/`.wav`/`.flac`), `.pdf`, `.glb`, `PROMPT.md` y `NOTES.md`.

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
