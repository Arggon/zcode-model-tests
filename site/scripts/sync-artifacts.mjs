import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_DIR, '..');
const OUT_ROOT = path.join(SITE_DIR, 'public', 'artifacts');

const ARTIFACT_MAP = [
  // New York 3D Voxel — GLM-5.3
  ['ZAI/GLM-5.3/newyork5.3/new-york.mp4', 'newyork-voxel/glm-5-3/new-york.mp4'],
  ['ZAI/GLM-5.3/newyork5.3/new-york.html', 'newyork-voxel/glm-5-3/new-york.html'],
  ['ZAI/GLM-5.3/newyork5.3/stills/still_00s.png', 'newyork-voxel/glm-5-3/still_00s.png'],
  ['ZAI/GLM-5.3/newyork5.3/stills/still_03s.png', 'newyork-voxel/glm-5-3/still_03s.png'],
  ['ZAI/GLM-5.3/newyork5.3/stills/still_06s.png', 'newyork-voxel/glm-5-3/still_06s.png'],
  ['ZAI/GLM-5.3/newyork5.3/stills/still_09s.png', 'newyork-voxel/glm-5-3/still_09s.png'],
  ['ZAI/GLM-5.3/newyork5.3/NOTES.md', 'newyork-voxel/glm-5-3/NOTES.md'],

  // New York 3D Voxel — GLM-5.3-Flash
  ['ZAI/GLM-5.3-Flash/newyork5.3flash/new-york.mp4', 'newyork-voxel/glm-5-3-flash/new-york.mp4'],
  ['ZAI/GLM-5.3-Flash/newyork5.3flash/new-york.html', 'newyork-voxel/glm-5-3-flash/new-york.html'],
  ['ZAI/GLM-5.3-Flash/newyork5.3flash/stills/still_00s.png', 'newyork-voxel/glm-5-3-flash/still_00s.png'],
  ['ZAI/GLM-5.3-Flash/newyork5.3flash/stills/still_03s.png', 'newyork-voxel/glm-5-3-flash/still_03s.png'],
  ['ZAI/GLM-5.3-Flash/newyork5.3flash/stills/still_06s.png', 'newyork-voxel/glm-5-3-flash/still_06s.png'],
  ['ZAI/GLM-5.3-Flash/newyork5.3flash/stills/still_09s.png', 'newyork-voxel/glm-5-3-flash/still_09s.png'],
  ['ZAI/GLM-5.3-Flash/newyork5.3flash/NOTES.md', 'newyork-voxel/glm-5-3-flash/NOTES.md'],

  // New York 3D Voxel — GLM-5.4
  ['ZAI/GLM-5.4/newyork5.4/new-york.mp4', 'newyork-voxel/glm-5-4/new-york.mp4'],
  ['ZAI/GLM-5.4/newyork5.4/new-york.html', 'newyork-voxel/glm-5-4/new-york.html'],
  ['ZAI/GLM-5.4/newyork5.4/stills/new-york_t0s.png', 'newyork-voxel/glm-5-4/still_00s.png'],
  ['ZAI/GLM-5.4/newyork5.4/stills/new-york_t3s.png', 'newyork-voxel/glm-5-4/still_03s.png'],
  ['ZAI/GLM-5.4/newyork5.4/stills/new-york_t6s.png', 'newyork-voxel/glm-5-4/still_06s.png'],
  ['ZAI/GLM-5.4/newyork5.4/stills/new-york_t9s.png', 'newyork-voxel/glm-5-4/still_09s.png'],
  ['ZAI/GLM-5.4/newyork5.4/NOTES.md', 'newyork-voxel/glm-5-4/NOTES.md'],

  // Pelican on a Bicycle — GLM-5.3
  ['ZAI/GLM-5.3/pelican-bicycle.svg', 'pelican-bicycle/glm-5-3/pelican-bicycle.svg'],
  ['ZAI/GLM-5.3/pelican-bicycle-animated.svg', 'pelican-bicycle/glm-5-3/pelican-bicycle-animated.svg'],
  ['ZAI/GLM-5.3/pelican-bicycle-animated.mp4', 'pelican-bicycle/glm-5-3/pelican-bicycle-animated.mp4'],
  ['ZAI/GLM-5.3/pelican-bicycle.png', 'pelican-bicycle/glm-5-3/pelican-bicycle.png'],
  ['ZAI/GLM-5.3/pelican-riding-bicycle.svg', 'pelican-bicycle/glm-5-3/pelican-riding-bicycle.svg'],
  ['ZAI/GLM-5.3/pelican-riding-bicycle.mp4', 'pelican-bicycle/glm-5-3/pelican-riding-bicycle.mp4'],
  ['ZAI/GLM-5.3/make_pelican_animation.py', 'pelican-bicycle/glm-5-3/make_pelican_animation.py'],

  // Pelican on a Bicycle — GLM-5.3-Flash
  ['ZAI/GLM-5.3-Flash/pelican-bicycle.svg', 'pelican-bicycle/glm-5-3-flash/pelican-bicycle.svg'],
  ['ZAI/GLM-5.3-Flash/pelican-bicycle.mp4', 'pelican-bicycle/glm-5-3-flash/pelican-bicycle.mp4'],

  // Pelican on a Bicycle — GLM-5.4
  ['ZAI/GLM-5.4/pelican-bicycle-v2.svg', 'pelican-bicycle/glm-5-4/pelican-bicycle-v2.svg'],
  ['ZAI/GLM-5.4/pelican-bicycle-v2-animated.svg', 'pelican-bicycle/glm-5-4/pelican-bicycle-v2-animated.svg'],

  // Aurora Generative Lab — Inkling-2-mini
  ['Inkling-2-mini/index.html', 'aurora-generative/inkling-2-mini/index.html'],
  ['Inkling-2-mini/README.md', 'aurora-generative/inkling-2-mini/README.md'],

  // CodeLens Live — HungerGDemo (archivos de inspección de código)
  ['HungerGDemo/README.md', 'codelens-live/hungergdemo/README.md'],
  ['HungerGDemo/shared/analyzer.mjs', 'codelens-live/hungergdemo/analyzer.mjs'],
  ['HungerGDemo/server.mjs', 'codelens-live/hungergdemo/server.mjs'],
  ['HungerGDemo/tests/analyzer.test.mjs', 'codelens-live/hungergdemo/analyzer.test.mjs'],
];

const checkOnly = process.argv.includes('--check');
const missing = [];

for (const [srcRel, dstRel] of ARTIFACT_MAP) {
  const srcAbs = path.join(REPO_ROOT, srcRel);
  if (!fs.existsSync(srcAbs)) {
    missing.push(srcRel);
    continue;
  }

  if (checkOnly) continue;

  const dstAbs = path.join(OUT_ROOT, dstRel);
  fs.mkdirSync(path.dirname(dstAbs), { recursive: true });

  const srcStat = fs.statSync(srcAbs);
  const needsCopy =
    !fs.existsSync(dstAbs) ||
    fs.statSync(dstAbs).size !== srcStat.size ||
    fs.statSync(dstAbs).mtimeMs < srcStat.mtimeMs;

  if (needsCopy) {
    fs.copyFileSync(srcAbs, dstAbs);
  }
}

if (missing.length > 0) {
  console.error('Artefactos faltantes en el repositorio fuente:');
  for (const item of missing) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

console.log(
  checkOnly
    ? `OK: ${ARTIFACT_MAP.length} artefactos fuente verificados.`
    : `OK: ${ARTIFACT_MAP.length} artefactos sincronizados en site/public/artifacts/.`
);
