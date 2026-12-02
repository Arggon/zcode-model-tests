import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Verifica que las entregas -ZCODE de un benchmark estén completas y que el sitio las ingiera.
// Uso: npm run verify-run -- <benchmarkId> [carpetaDeModelo ...]

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_DIR, '..');
const GENERATED_JSON = path.join(SITE_DIR, 'src', 'data', 'generated-catalog.json');

// Mismas listas y detección que sync-artifacts.mjs.
const IGNORED_TOP_DIRS = new Set(['site', 'prompts', 'node_modules', '.git', '.github', 'dist', 'build']);
const IGNORED_SUB_DIRS = new Set(['node_modules', '.cache', '.git', '.zcode', 'preview', 'dist', '__pycache__']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);
const ARTIFACT_EXTS = new Set([
  ...VIDEO_EXTS,
  '.html',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.mp3',
  '.wav',
  '.ogg',
  '.flac',
  '.m4a',
  '.pdf',
  '.glb',
  '.gltf',
  '.gif',
]);
const ANIMATED_SVG_RE = /<animate|@keyframes|animateTransform|animateMotion/i;
// Columnas que el sitio completa solo (autoMetrics de sync-artifacts.mjs): no hace falta
// que vengan en benchmark.json → metrics.
const AUTO_METRIC_KEYS = new Set(['mode', 'htmlSize', 'mp4Size', 'buildTime', 'architecture', 'plugins']);
const REQUIRED_TEXT_KEYS = ['subtitle', 'buildTime', 'architecture', 'prompt', 'viewerKind', 'category'];
// Valores que el modelo dejó sin rellenar (el esquema del prompt trae celdas como "<1 line: …>").
const PLACEHOLDER_RE = /^<.*>$|\bPLACEHOLDER\b|\bTODO\b|\bTBD\b/i;

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function die(message) {
  console.error(`Error: ${message}`);
  process.exit(2);
}

// Igual que inferBenchmarkIdFromFolder de sync-artifacts.mjs: sirve cuando benchmark.json
// no se puede leer o no trae benchmarkId.
function inferBenchmarkIdFromFolder(folderName, modelFolder) {
  const lower = folderName.toLowerCase();
  if (lower.startsWith('newyork') || lower.startsWith('new-york')) return 'newyork-voxel';
  if (lower.startsWith('pelican')) return 'pelican-bicycle';
  const modelToken = slugify(modelFolder.replace(/-zcode$/i, ''));
  return slugify(folderName).replace(new RegExp(`[-_]?${modelToken}$`, 'i'), '').replace(/[-_]?zcode$/i, '') || slugify(folderName);
}

// El prompt canónico es el único PROMPT.md de la biblioteca que declara este benchmarkId.
function findCanonicalPrompt(id) {
  const promptsDir = path.join(REPO_ROOT, 'prompts');
  const matches = [];
  for (const entry of fs.readdirSync(promptsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(promptsDir, entry.name, 'PROMPT.md');
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    if (text.includes(`"benchmarkId": "${id}"`)) matches.push({ slug: entry.name, text });
  }
  if (matches.length > 1) {
    die(`varios prompts de la biblioteca declaran "${id}": ${matches.map((m) => m.slug).join(', ')}`);
  }
  return matches[0] ?? null;
}

// Columnas del benchmark curado en benchmarks.ts (vacío si el benchmark es nuevo).
function curatedMetricColumns(id) {
  const src = fs.readFileSync(path.join(SITE_DIR, 'src', 'data', 'benchmarks.ts'), 'utf8');
  const start = src.indexOf(`'${id}': {`);
  if (start === -1) return [];
  const end = src.indexOf('submissions: [', start);
  const block = src.slice(start, end === -1 ? undefined : end);
  return Array.from(block.matchAll(/key:\s*'([^']+)'/g), (m) => m[1]);
}

// Entregas: toda carpeta <Proveedor>/<Modelo>-ZCODE/<prueba>/ cuyo benchmarkId sea este.
function findRuns(id, filters) {
  const runs = [];
  const providers = fs
    .readdirSync(REPO_ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !IGNORED_TOP_DIRS.has(e.name));
  for (const providerEntry of providers) {
    const providerAbs = path.join(REPO_ROOT, providerEntry.name);
    const models = fs
      .readdirSync(providerAbs, { withFileTypes: true })
      .filter((e) => e.isDirectory() && /-zcode$/i.test(e.name) && !IGNORED_SUB_DIRS.has(e.name));
    for (const modelEntry of models) {
      const repoModel = `${providerEntry.name}/${modelEntry.name}`;
      if (filters.length > 0 && !filters.includes(modelEntry.name) && !filters.includes(repoModel)) continue;
      const modelAbs = path.join(providerAbs, modelEntry.name);
      for (const testEntry of fs.readdirSync(modelAbs, { withFileTypes: true })) {
        if (!testEntry.isDirectory() || testEntry.name.startsWith('.') || IGNORED_SUB_DIRS.has(testEntry.name)) continue;
        const testAbs = path.join(modelAbs, testEntry.name);
        const manifestPath = path.join(testAbs, 'benchmark.json');
        const missingManifest = !fs.existsSync(manifestPath);
        let manifest = null;
        let parseError = null;
        if (!missingManifest) {
          try {
            manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
          } catch (err) {
            parseError = err.message;
          }
        }
        const runId = manifest?.benchmarkId ? slugify(manifest.benchmarkId) : inferBenchmarkIdFromFolder(testEntry.name, modelEntry.name);
        if (runId !== id) continue;
        runs.push({
          provider: providerEntry.name,
          model: modelEntry.name,
          test: testEntry.name,
          repoPath: `${repoModel}/${testEntry.name}`,
          testAbs,
          manifest,
          missingManifest,
          parseError,
        });
      }
    }
  }
  return runs;
}

function validateRun(run, canonical, curatedKeys) {
  const errors = [];
  const warnings = [];
  const { manifest, testAbs } = run;

  if (run.missingManifest) {
    errors.push('falta benchmark.json');
  } else if (run.parseError) {
    errors.push(`benchmark.json no es JSON válido: ${run.parseError}`);
  } else {
    for (const key of REQUIRED_TEXT_KEYS) {
      const value = manifest[key];
      if (typeof value !== 'string' || value.trim() === '') errors.push(`falta "${key}" en benchmark.json`);
      else if (key !== 'prompt' && PLACEHOLDER_RE.test(value)) errors.push(`"${key}" sigue siendo un placeholder: ${value}`);
    }
    if (!Array.isArray(manifest.pluginsUsed)) errors.push('"pluginsUsed" debe ser un array');
    if (!Array.isArray(manifest.highlights) || manifest.highlights.length === 0) errors.push('"highlights" está vacío');
    if (!manifest.metrics || typeof manifest.metrics !== 'object') {
      errors.push('falta "metrics"');
    } else {
      for (const [key, value] of Object.entries(manifest.metrics)) {
        if (typeof value === 'string' && PLACEHOLDER_RE.test(value)) errors.push(`metrics.${key} sigue siendo un placeholder: ${value}`);
      }
      for (const key of curatedKeys) {
        if (!AUTO_METRIC_KEYS.has(key) && !(key in manifest.metrics)) {
          warnings.push(`metrics sin "${key}" (columna del benchmark)`);
        }
      }
    }
  }

  // PROMPT.md literal
  const promptFile = path.join(testAbs, 'PROMPT.md');
  if (!fs.existsSync(promptFile)) {
    errors.push('falta PROMPT.md');
  } else if (!canonical) {
    warnings.push('no hay prompt canónico en prompts/: no se pudo comparar PROMPT.md');
  } else {
    const norm = (s) => s.replace(/\r\n/g, '\n').trim();
    if (norm(fs.readFileSync(promptFile, 'utf8')) !== norm(canonical.text)) {
      errors.push(`PROMPT.md no es una copia literal de prompts/${canonical.slug}/PROMPT.md`);
    }
  }

  // Notas
  if (!['NOTES.md', 'NOTES.MD', 'README.md'].some((n) => fs.existsSync(path.join(testAbs, n)))) {
    errors.push('falta NOTES.md');
  }

  // Artefactos en la raíz de la carpeta
  const rootFiles = fs
    .readdirSync(testAbs, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name);
  const artifacts = rootFiles.filter((n) => ARTIFACT_EXTS.has(path.extname(n).toLowerCase()));
  if (artifacts.length === 0) errors.push('sin artefactos reconocidos en la carpeta');

  const svgs = [];
  for (const name of artifacts) {
    if (path.extname(name).toLowerCase() !== '.svg') continue;
    const abs = path.join(testAbs, name);
    const animated = ANIMATED_SVG_RE.test(fs.readFileSync(abs, 'utf8'));
    svgs.push({ name, size: fs.statSync(abs).size, animated });
  }
  const animated = svgs.filter((s) => s.animated);
  const staticSvgs = svgs.filter((s) => !s.animated);
  const videos = artifacts.filter((n) => VIDEO_EXTS.has(path.extname(n).toLowerCase()));

  if (manifest?.viewerKind === 'svg-compare') {
    if (svgs.length === 0) errors.push('visor svg-compare sin ningún SVG');
    else if (animated.length === 0) errors.push('ningún SVG es animado (el sitio lo mostraría como estático)');
  }

  // Tamaños declarados contra los archivos, cuando no hay ambigüedad
  const metrics = manifest?.metrics ?? {};
  const checkSize = (key, file) => {
    const declared = metrics[key];
    if (typeof declared !== 'string' || declared.includes('—') || !file) return;
    const expected = formatBytes(file.size);
    if (declared.trim() !== expected) warnings.push(`metrics.${key} = "${declared}" pero ${file.name} pesa ${expected}`);
  };
  if (animated.length === 1) checkSize('animatedSize', animated[0]);
  if (staticSvgs.length === 1) checkSize('staticSize', staticSvgs[0]);

  return { errors, warnings, artifacts, svgs, animated, staticSvgs, videos };
}

// ─── Main ────────────────────────────────────────────────────────────────────

const [benchmarkArg, ...filters] = process.argv.slice(2);
if (!benchmarkArg) die('falta el benchmarkId. Uso: npm run verify-run -- <benchmarkId> [carpetaDeModelo ...]');
const benchmarkId = slugify(benchmarkArg);

const canonical = findCanonicalPrompt(benchmarkId);
const curatedKeys = curatedMetricColumns(benchmarkId);
const runs = findRuns(benchmarkId, filters);
if (runs.length === 0) {
  die(`no hay ninguna entrega -ZCODE para "${benchmarkId}"${filters.length > 0 ? ` en ${filters.join(', ')}` : ''}`);
}

const results = runs.map((run) => ({ run, ...validateRun(run, canonical, curatedKeys) }));

// Sincronizar (igual que npm run build): escribe generated-catalog.json y copia artefactos.
execFileSync(process.execPath, [path.join(SITE_DIR, 'scripts', 'sync-artifacts.mjs')], { cwd: SITE_DIR, stdio: 'inherit' });

const catalog = JSON.parse(fs.readFileSync(GENERATED_JSON, 'utf8'));
const bucket = catalog.benchmarks.find((b) => b.meta.id === benchmarkId);
for (const r of results) {
  const ingested = bucket?.submissions.some((s) => s.modelId === slugify(r.run.model));
  if (!ingested) r.errors.push('el catálogo generado no incluye la entrega');
}
const missing = filters.filter(
  (f) => !results.some((r) => r.run.model === f || `${r.run.provider}/${r.run.model}` === f),
);

console.log(`\nverify-run ${benchmarkId}\n`);
let errorCount = 0;
for (const r of results) {
  const parts = [];
  for (const s of r.svgs) parts.push(`${s.name} (${formatBytes(s.size)}${s.animated ? ', animado' : ', estático'})`);
  for (const v of r.videos) parts.push(`${v} (${formatBytes(fs.statSync(path.join(r.run.testAbs, v)).size)})`);
  const others = r.artifacts.filter((a) => !r.svgs.some((s) => s.name === a) && !r.videos.includes(a));
  if (others.length > 0) parts.push(`otros: ${others.join(', ')}`);

  console.log(r.run.repoPath);
  console.log(`  buildTime  : ${r.run.manifest?.buildTime ?? '—'}`);
  console.log(`  plugins    : ${Array.isArray(r.run.manifest?.pluginsUsed) ? r.run.manifest.pluginsUsed.join(', ') || '(ninguno)' : '—'}`);
  console.log(`  artefactos : ${parts.join(' · ') || '(ninguno)'}`);
  for (const w of r.warnings) console.log(`  aviso      : ${w}`);
  for (const e of r.errors) console.log(`  ERROR      : ${e}`);
  errorCount += r.errors.length;
  console.log(`  ${r.errors.length === 0 ? 'OK' : 'FALLA'}\n`);
}
for (const f of missing) {
  console.log(`${f}\n  ERROR      : no hay entrega para este modelo\n  FALLA\n`);
  errorCount += 1;
}

const total = bucket?.submissions.length ?? 0;
console.log(`Catálogo: ${benchmarkId} → ${total} entregas (${results.length} verificadas aquí).`);
console.log(errorCount === 0 ? 'Resultado: OK' : `Resultado: FALLA (${errorCount} error${errorCount === 1 ? '' : 'es'})`);
process.exit(errorCount === 0 ? 0 : 1);
