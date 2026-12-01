# ZCode Model Lab (`Arggon/zcode-model-tests`)

Laboratorio público de pruebas y comparativas entre modelos ejecutados con **ZCode**: prompts verificados, entregables reales, renders 3D sincronizados, comparador de stills con cortina, inspector vectorial SVG y escenas WebGL interactivas en vivo.

- **Sitio web en vivo (GitHub Pages):** https://arggon.github.io/zcode-model-tests/
- **Repositorio:** https://github.com/Arggon/zcode-model-tests

---

## Pruebas incluidas actualmente

| Código | Prueba | Categoría | Modelos evaluados | Carpeta fuente |
| --- | --- | --- | --- | --- |
| `EXP-01` | Diorama 3D Voxel de Nueva York (Hora Azul, 12 s) | 3D / WebGL | GLM-5.4 · GLM-5.3 · GLM-5.3-Flash | `ZAI/*/newyork*` |
| `EXP-02` | Pelícano en bicicleta (SVG estático, animado y MP4) | SVG / Animación | GLM-5.4 · GLM-5.3 · GLM-5.3-Flash | `ZAI/*/pelican-*` |

---

## Desarrollo local del sitio web

```bash
cd site
npm install
npm run dev
```

Validación completa (verificación de los 32 artefactos, comprobación de tipos TypeScript y build de producción):

```bash
cd site
npm run check
```

Los artefactos pesados (`.mp4`, `.png`, `.svg`, `.html`) **no se duplican en Git**: `site/scripts/sync-artifacts.mjs` los sincroniza automáticamente desde las carpetas fuente hacia `site/public/artifacts/` durante `dev` y `build` (tanto en local como en GitHub Actions).

---

## Cómo añadir una nueva prueba o modelo

1. **Guarda la entrega** en su carpeta de proveedor/modelo (por ejemplo `Proveedor/Modelo/mi-prueba/`), incluyendo `PROMPT.md` o `NOTES.md`.
2. **Registra sus artefactos** en `site/scripts/sync-artifacts.mjs` y añade la entrada en `site/src/data/benchmarks.ts` (y el perfil del modelo en `site/src/data/models.ts` si es nuevo).
3. **Verifica y publica**: ejecuta `cd site && npm run check` y haz `git push` a `main`. GitHub Actions desplegará automáticamente la nueva versión en GitHub Pages.
