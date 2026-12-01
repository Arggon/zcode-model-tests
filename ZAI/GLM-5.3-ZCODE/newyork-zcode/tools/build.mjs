import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC  = path.join(ROOT, 'src');

const THREE_VER = '0.170.0';
const MODULES = [
  '01-core.mjs',
  '02-voxel.mjs',
  '03-island.mjs',
  '04-city.mjs',
  '05-landmarks.mjs',
  '06-water-sky.mjs',
  '07-life.mjs',
  '08-camera-poi.mjs',
  '09-ui.mjs',
];

const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');
const mainSrc = fs.readFileSync(path.join(SRC, '10-main.mjs'), 'utf8');
const injected = MODULES
  .map(f => `\n// === ${f} ===\n` + fs.readFileSync(path.join(SRC, f), 'utf8'))
  .join('\n');

const bundleJs = mainSrc.replace('// --INJECT_MODULES--', injected);

const html = `<!DOCTYPE html>
<html lang="en" data-zcode-design>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:,">
<title>New York City — Blue Hour Voxel Diorama</title>
<style>
${css}
</style>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@${THREE_VER}/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@${THREE_VER}/examples/jsm/"
  }
}
</script>
</head>
<body>
<script type="module">
${bundleJs}
</script>
</body>
</html>
`;

const outPath = path.join(ROOT, 'new-york.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB)`);
