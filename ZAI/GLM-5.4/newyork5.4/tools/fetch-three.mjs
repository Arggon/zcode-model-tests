// ============================================================================
// tools/fetch-three.mjs — downloads the exact pinned three.js module graph the
// page's import map points at (same jsDelivr URLs, byte-identical) into
// .cache/three/, so render.mjs can serve it locally when the CDN is flaky.
//   node tools/fetch-three.mjs            (version pinned below)
// ============================================================================
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const VERSION = '0.170.0';
const BASE = `https://cdn.jsdelivr.net/npm/three@${VERSION}`;
const here = dirname(fileURLToPath(import.meta.url));
const outRoot = join(here, '..', '.cache', 'three');
const files = new Map();                                  // rel path → text
const ENTRY = ['build/three.module.js',
  'examples/jsm/postprocessing/EffectComposer.js', 'examples/jsm/postprocessing/RenderPass.js',
  'examples/jsm/postprocessing/GTAOPass.js', 'examples/jsm/postprocessing/UnrealBloomPass.js',
  'examples/jsm/postprocessing/OutputPass.js', 'examples/jsm/utils/BufferGeometryUtils.js'];
const queue = [...ENTRY];
while (queue.length) {
  const rel = queue.shift();
  if (files.has(rel)) continue;
  const res = await fetch(`${BASE}/${rel}`);
  if (!res.ok) throw new Error(`${rel}: HTTP ${res.status}`);
  const text = await res.text();
  files.set(rel, text);
  for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const resolved = new URL(m[1], `https://x/${rel}`).pathname.slice(1);
    if (!files.has(resolved)) queue.push(resolved);
  }
}
for (const [rel, text] of files) { const f = join(outRoot, 'files', rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); }
writeFileSync(join(outRoot, 'manifest.json'), JSON.stringify({ version: VERSION, base: BASE, files: files.size, fetched: new Date().toISOString() }, null, 2));
console.log(`cached three@${VERSION}: ${files.size} modules → ${outRoot}`);
