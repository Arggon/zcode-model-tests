#!/usr/bin/env node
// Bundles modular src/*.js + src/styles.css into a single self-contained new-york.html
// Only external dependency: Three.js 0.170.0 via jsDelivr import map!

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const outHtml = path.join(rootDir, 'new-york.html');

// Topological module order (matches dependency graph cleanly)
const MODULE_ORDER = [
  'prng.js',
  'voxel-engine.js',
  'layout.js',
  'island.js',
  'city.js',
  'landmarks.js',
  'atmosphere.js',
  'water.js',
  'life.js',
  'camera-loop.js',
  'controls-ui.js',
  'main.js',
];

const cssText = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8').trim();

// Collect unique external Three.js imports and strip internal local ES imports/exports
const externalImports = new Set();
const chunks = [];

for (const filename of MODULE_ORDER) {
  let code = fs.readFileSync(path.join(srcDir, filename), 'utf8');

  // Extract external 'three' or 'three/addons/...' imports
  code = code.replace(/^import\s+[\s\S]*?from\s+['"]([^'"]+)['"];?\s*$/gm, (match, spec) => {
    if (spec.startsWith('./') || spec.startsWith('../')) {
      return ''; // Local module merged into bundle
    }
    externalImports.add(match.trim());
    return '';
  });

  // Strip export keywords (declarations stay at top-level module scope)
  code = code
    .replace(/^export\s+(?=(?:const|let|var|function|class|async\s+function)\b)/gm, '')
    .trim();

  chunks.push(`// ==================== ${filename} ====================\n${code}`);
}

const bundledJS = [
  Array.from(externalImports).join('\n'),
  `const __NYC_LIVE_CSS__ = ${JSON.stringify(cssText)};`,
  ...chunks,
].join('\n\n');

const html = `<!DOCTYPE html>
<html lang="en" data-zcode-design>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>New York City — Floating Voxel Diorama (Blue Hour)</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%230a1630'/%3E%3Cpath d='M16 4l2 8h2v16h-8V12h2z' fill='%23f4a261'/%3E%3C/svg%3E" />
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

fs.writeFileSync(outHtml, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outHtml} (${kb} KiB) from ${MODULE_ORDER.length} modules + styles.css`);
