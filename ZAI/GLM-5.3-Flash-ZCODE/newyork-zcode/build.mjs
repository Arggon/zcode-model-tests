// ============================================================
// Self-contained single-file bundler: src/*.js -> new-york.html
// Bundles all modular ES source files into a single inline module
// inside new-york.html with an exact pinned three.js import map.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const SRC_DIR = path.join(ROOT, 'src');
const OUT_FILE = path.join(ROOT, 'new-york.html');

// Ordered dependency list
const MODULE_ORDER = [
  'rng.js',
  'voxel.js',
  'layout.js',
  'landmarks.js',
  'city.js',
  'water.js',
  'life.js',
  'atmosphere.js',
  'camera.js',
  'ui.js',
  'main.js',
];

const threeImports = new Set();
const chunks = [];

for (const file of MODULE_ORDER) {
  let code = fs.readFileSync(path.join(SRC_DIR, file), 'utf8');

  // Collect external three.js imports (deduplicated at top of bundle)
  code = code.replace(/^import\s+[^;]+?from\s+['"](three[^'"]*)['"];?\s*$/gm, (match, spec) => {
    threeImports.add(match.trim());
    return '';
  });

  // Strip local relative imports (single-line and multi-line)
  code = code.replace(/^import\s+[\s\S]*?from\s+['"]\.\/[^'"]+['"];?\s*$/gm, '');

  // Strip `export ` keywords while preserving declarations
  code = code.replace(/^export\s+(?=(?:const|let|var|function|class)\b)/gm, '');

  chunks.push(`// ---------------- ${file} ----------------\n${code.trim()}`);
}

const bundledJS = [
  ...Array.from(threeImports),
  '',
  ...chunks,
].join('\n\n');

const html = `<!DOCTYPE html>
<html lang="en" data-zcode-design>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="icon" href="data:," />
<title>New York City — Blue Hour Voxel Diorama</title>
<style>
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #070d1c;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
  }
}
</script>
</head>
<body>
<script type="module">
${bundledJS}
</script>
</body>
</html>
`;

fs.writeFileSync(OUT_FILE, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${OUT_FILE} (${kb} KB, ${MODULE_ORDER.length} modules)`);
