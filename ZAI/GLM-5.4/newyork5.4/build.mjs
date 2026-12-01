// Inlines src/*.js into the single self-contained new-york.html
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, 'src');
const files = readdirSync(srcDir).filter(f => /^\d\d_.*\.js$/.test(f)).sort();
const js = files.map(f => `// ==== src/${f} ${'='.repeat(Math.max(0, 60 - f.length))}\n` + readFileSync(join(srcDir, f), 'utf8').trimEnd()).join('\n\n');
const THREE_VERSION = '0.170.0';
const html = `<!DOCTYPE html>
<html lang="es" data-zcode-design>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nueva York — diorama voxel a la hora azul</title>
<style>
  html, body { margin: 0; height: 100%; background: #070b18; overflow: hidden; }
  canvas { display: block; width: 100vw; height: 100vh; }
</style>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/"
  }
}
</script>
</head>
<body>
<script type="module">
${js}
</script>
</body>
</html>
`;
const out = join(here, 'new-york.html');
writeFileSync(out, html);
console.log(`built ${out}  (${files.length} parts, ${(statSync(out).size / 1024).toFixed(1)} KB)`);
