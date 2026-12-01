import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_DIR, '..');
const OUT_ROOT = path.join(SITE_DIR, 'public', 'artifacts');
const GENERATED_JSON = path.join(SITE_DIR, 'src', 'data', 'generated-catalog.json');

// `prompts/` es la biblioteca de prompts fijos (sin entregas): no es un proveedor de modelos.
const IGNORED_TOP_DIRS = new Set(['site', 'prompts', 'node_modules', '.git', '.github', 'dist', 'build']);
const IGNORED_SUB_DIRS = new Set(['node_modules', '.cache', '.git', '.zcode', 'preview', 'dist', '__pycache__']);

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a']);
const EXTRA_EXTS = new Set(['.pdf', '.glb', '.gltf', '.gif']);

const checkOnly = process.argv.includes('--check');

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

function humanizeSlug(slug) {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function parseTimeSeconds(filename, fallbackIdx) {
  const m = filename.match(/(?:^|[_-])t?(\d+(?:\.\d+)?)s(?:\.|[_-]|$)/i);
  if (m) return Number(m[1]);
  return fallbackIdx;
}

function isAnimatedSvg(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return /<animate|@keyframes|animateTransform|animateMotion/i.test(content);
  } catch {
    return false;
  }
}

function safeReadJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.warn(`Aviso: no se pudo leer JSON en ${filePath}: ${err.message}`);
    return null;
  }
}

function safeReadText(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8').trim();
  } catch {
    return '';
  }
}

function inferBenchmarkIdFromFolder(folderName, modelFolder) {
  const lower = folderName.toLowerCase();
  if (lower.startsWith('newyork') || lower.startsWith('new-york')) return 'newyork-voxel';
  if (lower.startsWith('pelican')) return 'pelican-bicycle';

  // Elimina sufijos del nombre del modelo si se repiten en el nombre de la subcarpeta
  const modelToken = slugify(modelFolder.replace(/-zcode$/i, ''));
  let cleaned = slugify(folderName);
  cleaned = cleaned
    .replace(new RegExp(`[-_]?${modelToken}$`, 'i'), '')
    .replace(/[-_]?zcode$/i, '');
  return cleaned || slugify(folderName);
}

const syncedFiles = new Set();
let totalArtifacts = 0;

function registerArtifact(srcAbs, dstRel) {
  totalArtifacts += 1;
  syncedFiles.add(dstRel);
  if (checkOnly) return `artifacts/${dstRel}`;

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
  return `artifacts/${dstRel}`;
}

function removeStaleArtifacts(dirAbs, relPrefix = '') {
  if (!fs.existsSync(dirAbs)) return;
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const entryAbs = path.join(dirAbs, entry.name);
    const entryRel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      removeStaleArtifacts(entryAbs, entryRel);
      if (fs.readdirSync(entryAbs).length === 0) {
        fs.rmdirSync(entryAbs);
      }
    } else if (!syncedFiles.has(entryRel)) {
      fs.unlinkSync(entryAbs);
    }
  }
}

function listImmediateFiles(dirAbs) {
  if (!fs.existsSync(dirAbs)) return [];
  return fs
    .readdirSync(dirAbs, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
}

function discoverSubfolderSubmission(provider, modelFolder, modelInfo, testDirName) {
  const testAbs = path.join(REPO_ROOT, provider, modelFolder, testDirName);
  const repoRel = `${provider}/${modelFolder}/${testDirName}`;
  const files = listImmediateFiles(testAbs);

  const manifestPath = path.join(testAbs, 'benchmark.json');
  const manifest = fs.existsSync(manifestPath) ? safeReadJson(manifestPath) : null;

  const benchmarkId = manifest?.benchmarkId
    ? slugify(manifest.benchmarkId)
    : inferBenchmarkIdFromFolder(testDirName, modelFolder);

  const outBase = `${benchmarkId}/${modelInfo.id}`;

  const videos = [];
  const htmls = [];
  const svgs = [];
  const rootImages = [];
  const audios = [];
  const extras = [];
  let notesFile = null;
  let promptFile = null;

  for (const name of files) {
    const ext = path.extname(name).toLowerCase();
    const abs = path.join(testAbs, name);
    if (name.toUpperCase() === 'NOTES.MD') notesFile = abs;
    else if (name.toUpperCase() === 'README.MD' && !notesFile) notesFile = abs;
    else if (name.toUpperCase() === 'PROMPT.MD') promptFile = abs;
    else if (VIDEO_EXTS.has(ext)) videos.push({ name, abs, size: fs.statSync(abs).size });
    else if (ext === '.html') htmls.push({ name, abs, size: fs.statSync(abs).size });
    else if (ext === '.svg') svgs.push({ name, abs, size: fs.statSync(abs).size });
    else if (IMAGE_EXTS.has(ext)) rootImages.push({ name, abs, size: fs.statSync(abs).size });
    else if (AUDIO_EXTS.has(ext)) audios.push({ name, abs, size: fs.statSync(abs).size });
    else if (EXTRA_EXTS.has(ext)) extras.push({ name, abs, size: fs.statSync(abs).size });
  }

  // Stills en stills/
  const stillsDir = path.join(testAbs, 'stills');
  const stillNames = listImmediateFiles(stillsDir).filter((n) =>
    IMAGE_EXTS.has(path.extname(n).toLowerCase())
  );
  const stills = stillNames.map((name, idx) => {
    const timeSec = parseTimeSeconds(name, idx);
    const dstName = `still_${String(timeSec).padStart(2, '0')}s${path.extname(name).toLowerCase()}`;
    const src = registerArtifact(path.join(stillsDir, name), `${outBase}/${dstName}`);
    return {
      timeSec,
      label: `${timeSec.toFixed(1)} s`,
      src,
    };
  });

  // Screenshots / galería en screenshots/ o images/ + imágenes en raíz
  const screenshotCandidates = [];
  for (const sub of ['screenshots', 'images', 'captures', 'renders']) {
    const subDir = path.join(testAbs, sub);
    for (const name of listImmediateFiles(subDir)) {
      if (IMAGE_EXTS.has(path.extname(name).toLowerCase())) {
        screenshotCandidates.push({
          name,
          abs: path.join(subDir, name),
          dst: `${outBase}/${sub}_${name}`,
        });
      }
    }
  }
  for (const img of rootImages) {
    screenshotCandidates.push({ name: img.name, abs: img.abs, dst: `${outBase}/${img.name}` });
  }

  const screenshots = screenshotCandidates.map((item) => {
    const baseLabel = humanizeSlug(path.basename(item.name, path.extname(item.name)));
    return {
      id: slugify(item.name),
      label: baseLabel,
      caption: `${baseLabel} (${repoRel}/${item.name})`,
      src: registerArtifact(item.abs, item.dst),
    };
  });

  // Video principal + secundarios. benchmark.json puede designarlo con "primaryVideo"
  // (útil cuando hay varias variantes: _x, -sound, comparison…); si no, se usa la heurística.
  const primaryVideo = typeof manifest?.primaryVideo === 'string' ? manifest.primaryVideo : null;
  videos.sort((a, b) => {
    if (primaryVideo) {
      if (a.name === primaryVideo) return -1;
      if (b.name === primaryVideo) return 1;
    }
    if (a.name === 'new-york.mp4') return -1;
    if (b.name === 'new-york.mp4') return 1;
    return a.name.localeCompare(b.name);
  });
  const registeredVideos = videos.map((v) => ({
    name: v.name,
    sizeLabel: formatBytes(v.size),
    src: registerArtifact(v.abs, `${outBase}/${v.name}`),
  }));
  const videoSrc = registeredVideos[0]?.src;

  // HTML principal
  htmls.sort((a, b) => {
    if (a.name === 'index.html' || a.name === 'new-york.html') return -1;
    if (b.name === 'index.html' || b.name === 'new-york.html') return 1;
    return a.name.localeCompare(b.name);
  });
  const liveHtmlSrc = htmls[0]
    ? registerArtifact(htmls[0].abs, `${outBase}/${htmls[0].name}`)
    : undefined;

  // SVGs
  const svgVariants = svgs.map((s) => {
    const animated = isAnimatedSvg(s.abs);
    const src = registerArtifact(s.abs, `${outBase}/${s.name}`);
    return {
      id: slugify(s.name),
      label: `${humanizeSlug(path.basename(s.name, '.svg'))}${animated ? ' (animado)' : ''}`,
      kind: animated ? 'animated-svg' : 'static-svg',
      src,
      sourceCodePath: src,
      sizeLabel: formatBytes(s.size),
    };
  });

  // Audios y extras (PDF, GLB, GIF)
  const audioFiles = audios.map((a) => ({
    label: humanizeSlug(path.basename(a.name, path.extname(a.name))),
    name: a.name,
    sizeLabel: formatBytes(a.size),
    src: registerArtifact(a.abs, `${outBase}/${a.name}`),
  }));

  const extraArtifacts = extras.map((e) => ({
    label: e.name,
    ext: path.extname(e.name).toLowerCase().slice(1).toUpperCase(),
    sizeLabel: formatBytes(e.size),
    src: registerArtifact(e.abs, `${outBase}/${e.name}`),
  }));

  // Notas
  const notesArtifactPath = notesFile
    ? registerArtifact(notesFile, `${outBase}/${path.basename(notesFile)}`)
    : undefined;

  // Si no hay ningún artefacto reconocible ni manifest, ignorar carpeta vacía/auxiliar
  if (
    !manifest &&
    !videoSrc &&
    !liveHtmlSrc &&
    stills.length === 0 &&
    screenshots.length === 0 &&
    svgVariants.length === 0 &&
    audioFiles.length === 0 &&
    extraArtifacts.length === 0
  ) {
    return null;
  }

  // Archivos de código opcionales indicados por manifest
  const codeFiles = [];
  if (Array.isArray(manifest?.codeFiles)) {
    for (const cf of manifest.codeFiles) {
      const cfRel = typeof cf === 'string' ? cf : cf.path;
      if (!cfRel) continue;
      const cfAbs = path.join(testAbs, cfRel);
      if (!fs.existsSync(cfAbs) || !fs.statSync(cfAbs).isFile()) continue;
      const safeName = cfRel.replace(/[\\/]+/g, '__');
      const artifactPath = registerArtifact(cfAbs, `${outBase}/code_${safeName}`);
      codeFiles.push({
        label: (typeof cf === 'object' && cf.label) || cfRel,
        repoPath: `${repoRel}/${cfRel}`,
        artifactPath,
        language: (typeof cf === 'object' && cf.language) || path.extname(cfRel).slice(1) || 'text',
        description: (typeof cf === 'object' && cf.description) || `Archivo fuente ${cfRel}`,
      });
    }
  }

  // Inferir viewerKind si no viene en manifest
  let viewerKind = manifest?.viewerKind;
  if (!viewerKind || viewerKind === 'auto') {
    if (videoSrc && stills.length > 0) viewerKind = 'voxel-3d';
    else if (svgVariants.length > 0 && !videoSrc && !liveHtmlSrc && screenshots.length === 0) {
      viewerKind = 'svg-compare';
    } else if (liveHtmlSrc && !videoSrc && screenshots.length === 0 && audioFiles.length === 0) {
      viewerKind = 'live-sandbox';
    } else {
      viewerKind = 'multimedia';
    }
  }

  // Inferir categoría
  let category = manifest?.category;
  if (!category) {
    if (viewerKind === 'voxel-3d') category = '3d-webgl';
    else if (viewerKind === 'svg-compare') category = 'svg-animation';
    else if (viewerKind === 'live-sandbox') category = 'generative-art';
    else if (modelInfo.mode === 'zcode-plugins') category = 'zcode-plugins';
    else category = 'multimedia';
  }

  const promptTextFromFile = promptFile ? safeReadText(promptFile) : '';
  const promptText = manifest?.prompt || promptTextFromFile || '';

  // Métricas básicas automáticas si no las dio el manifest
  const deliverableParts = [];
  if (htmls[0]) deliverableParts.push(`${formatBytes(htmls[0].size)} HTML`);
  if (videos[0]) deliverableParts.push(`${formatBytes(videos[0].size)} MP4`);
  if (svgs.length > 0) deliverableParts.push(`${svgs.length} SVG`);
  if (screenshots.length > 0) deliverableParts.push(`${screenshots.length} img`);
  if (audioFiles.length > 0) deliverableParts.push(`${audioFiles.length} audio`);
  if (extraArtifacts.length > 0) deliverableParts.push(`${extraArtifacts.length} extra`);

  const autoMetrics = {
    mode: modelInfo.mode === 'zcode-plugins' ? 'ZCode Plugins' : 'Base (sin plugins)',
    ...(htmls[0] ? { htmlSize: formatBytes(htmls[0].size) } : {}),
    ...(videos[0] ? { mp4Size: formatBytes(videos[0].size) } : {}),
    ...(manifest?.buildTime ? { buildTime: manifest.buildTime } : {}),
    ...(manifest?.architecture ? { architecture: manifest.architecture } : {}),
    ...(Array.isArray(manifest?.pluginsUsed) && manifest.pluginsUsed.length > 0
      ? { plugins: manifest.pluginsUsed.join(', ') }
      : {}),
    ...(manifest?.metrics || {}),
  };

  return {
    benchmarkMeta: {
      id: benchmarkId,
      title: manifest?.title || humanizeSlug(benchmarkId),
      shortTitle: manifest?.shortTitle || manifest?.title || humanizeSlug(benchmarkId),
      category,
      categoryLabel: manifest?.categoryLabel,
      viewerKind,
      dateLabel: manifest?.dateLabel || new Date().toISOString().slice(0, 7),
      harness:
        manifest?.harness ||
        (modelInfo.mode === 'zcode-plugins'
          ? 'ZCode · Plugins completos activos'
          : 'ZCode · Modo base'),
      summary:
        manifest?.summary ||
        `Prueba auto-descubierta desde ${repoRel} con artefactos generados por ${modelInfo.name}.`,
      evaluationFocus: Array.isArray(manifest?.evaluationFocus) ? manifest.evaluationFocus : [],
      promptStatus: promptText ? 'verified' : 'pending',
      promptText:
        promptText ||
        `Pendiente de prompt exacto. Añade PROMPT.md o el campo "prompt" en ${repoRel}/benchmark.json para mostrarlo aquí automáticamente.`,
      promptNote: promptText
        ? `Prompt cargado automáticamente desde ${manifest?.prompt ? 'benchmark.json' : 'PROMPT.md'}.`
        : 'Entrega descubierta automáticamente al escanear el repositorio.',
      followUpPrompts: Array.isArray(manifest?.followUpPrompts) ? manifest.followUpPrompts : [],
      takeaways: Array.isArray(manifest?.takeaways) ? manifest.takeaways : [],
      metricColumns: Array.isArray(manifest?.metricColumns) ? manifest.metricColumns : null,
    },
    submission: {
      modelId: modelInfo.id,
      label: modelInfo.name,
      mode: modelInfo.mode,
      pluginsUsed: Array.isArray(manifest?.pluginsUsed) ? manifest.pluginsUsed : [],
      subtitle:
        manifest?.subtitle ||
        (deliverableParts.length > 0
          ? deliverableParts.join(' · ')
          : `Entrega auto-descubierta (${testDirName})`),
      repoPath: repoRel,
      buildTime: manifest?.buildTime,
      deliverableSize: manifest?.deliverableSize || deliverableParts.join(' · '),
      architecture: manifest?.architecture,
      videoSrc,
      extraVideos: registeredVideos.slice(1),
      liveHtmlSrc,
      stills: stills.length > 0 ? stills : undefined,
      screenshots: screenshots.length > 0 ? screenshots : undefined,
      svgVariants: svgVariants.length > 0 ? svgVariants : undefined,
      audioFiles: audioFiles.length > 0 ? audioFiles : undefined,
      extraArtifacts: extraArtifacts.length > 0 ? extraArtifacts : undefined,
      codeFiles: codeFiles.length > 0 ? codeFiles : undefined,
      notesArtifactPath,
      highlights: Array.isArray(manifest?.highlights)
        ? manifest.highlights
        : [
            `Entrega detectada automáticamente en ${repoRel}`,
            ...(Array.isArray(manifest?.pluginsUsed) && manifest.pluginsUsed.length > 0
              ? [`Plugins ZCode usados: ${manifest.pluginsUsed.join(', ')}`]
              : []),
          ],
      metrics: autoMetrics,
    },
  };
}

function discoverRootPelicanSubmission(provider, modelFolder, modelInfo) {
  const modelAbs = path.join(REPO_ROOT, provider, modelFolder);
  const files = listImmediateFiles(modelAbs).filter((n) => /^pelican/i.test(n) || n === 'make_pelican_animation.py');
  if (files.length === 0) return null;

  const outBase = `pelican-bicycle/${modelInfo.id}`;
  const svgVariants = [];

  // Ordenar: SVGs animados primero, luego estáticos, luego videos, luego raster
  const ordered = [...files].sort((a, b) => {
    const score = (name) => {
      const ext = path.extname(name).toLowerCase();
      if (ext === '.svg' && /anim/i.test(name)) return 0;
      if (ext === '.svg' && /riding/i.test(name)) return 1;
      if (ext === '.svg') return 2;
      if (ext === '.mp4' || ext === '.webm') return 3;
      if (ext === '.png') return 4;
      return 5;
    };
    return score(a) - score(b) || a.localeCompare(b);
  });

  for (const name of ordered) {
    const abs = path.join(modelAbs, name);
    const ext = path.extname(name).toLowerCase();
    const size = fs.statSync(abs).size;

    if (ext === '.gif') continue; // evitar duplicar GIF pesado cuando ya hay SVG+MP4
    const src = registerArtifact(abs, `${outBase}/${name}`);

    if (ext === '.svg') {
      const animated = isAnimatedSvg(abs);
      svgVariants.push({
        id: slugify(name),
        label: humanizeSlug(path.basename(name, '.svg')),
        kind: animated ? 'animated-svg' : 'static-svg',
        src,
        sourceCodePath: src,
        sizeLabel: formatBytes(size),
      });
    } else if (VIDEO_EXTS.has(ext)) {
      svgVariants.push({
        id: slugify(name),
        label: `${humanizeSlug(path.basename(name, ext))} (MP4)`,
        kind: 'video',
        src,
        sizeLabel: formatBytes(size),
      });
    }
  }

  if (svgVariants.length === 0) return null;

  const staticSvgs = svgVariants.filter((v) => v.kind === 'static-svg');
  const animSvgs = svgVariants.filter((v) => v.kind === 'animated-svg');
  const vids = svgVariants.filter((v) => v.kind === 'video');

  return {
    benchmarkMeta: {
      id: 'pelican-bicycle',
      title: 'Pelícano en bicicleta — SVG y animación',
      shortTitle: 'Pelícano en bicicleta',
      category: 'svg-animation',
      categoryLabel: 'SVG / Animación',
      viewerKind: 'svg-compare',
      dateLabel: 'Nov–Dic 2026',
      harness:
        modelInfo.mode === 'zcode-plugins'
          ? 'ZCode · Plugins completos activos'
          : 'ZCode · SVG / SMIL / Python / FFmpeg',
      summary: 'Benchmark visual de pelícano montando en bicicleta.',
      evaluationFocus: [],
      promptStatus: 'verified',
      promptText: 'create an animated svg of a pelican riding a bicycle',
      promptNote: 'Prompt literal verificado en sesiones de ZCode.',
      followUpPrompts: [],
      takeaways: [],
      metricColumns: null,
    },
    submission: {
      modelId: modelInfo.id,
      label: modelInfo.name,
      mode: modelInfo.mode,
      pluginsUsed: [],
      subtitle: `${svgVariants.length} variantes vectoriales/video descubiertas automáticamente`,
      repoPath: `${provider}/${modelFolder}`,
      deliverableSize: `${svgVariants.length} entregables`,
      svgVariants,
      highlights: [`Detectado automáticamente en ${provider}/${modelFolder}`],
      metrics: {
        mode: modelInfo.mode === 'zcode-plugins' ? 'ZCode Plugins' : 'Base (sin plugins)',
        staticSize: staticSvgs[0]?.sizeLabel || '—',
        animatedSize: animSvgs.map((v) => v.sizeLabel).join(' / ') || '—',
        videoExport: vids.length > 0 ? `Sí (${vids.length} MP4)` : 'No (SVG puro)',
        technique: modelInfo.mode === 'zcode-plugins' ? 'ZCode Plugins + SVG' : 'SVG + animación',
        variants: `${files.length} archivos`,
      },
    },
  };
}

// ─── Escaneo principal del repositorio ─────────────────────────────────────
const discoveredModels = [];
const discoveredByBenchmark = new Map();

const topEntries = fs
  .readdirSync(REPO_ROOT, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !IGNORED_TOP_DIRS.has(e.name))
  .sort((a, b) => a.name.localeCompare(b.name));

for (const providerEntry of topEntries) {
  const provider = providerEntry.name;
  const providerAbs = path.join(REPO_ROOT, provider);

  const modelEntries = fs
    .readdirSync(providerAbs, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !IGNORED_SUB_DIRS.has(e.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const modelEntry of modelEntries) {
    const modelFolder = modelEntry.name;
    const isZcode = /-zcode$/i.test(modelFolder);
    const modelId = slugify(modelFolder);
    const baseName = modelFolder.replace(/-zcode$/i, '');
    const modelInfo = {
      id: modelId,
      name: modelFolder,
      provider,
      family: baseName.split('-').slice(0, 2).join('-') || baseName,
      tier: isZcode ? 'ZCode Plugins' : 'Base',
      mode: isZcode ? 'zcode-plugins' : 'base',
      baseModelId: isZcode ? slugify(baseName) : undefined,
      repoFolder: `${provider}/${modelFolder}`,
    };
    discoveredModels.push(modelInfo);

    const modelAbs = path.join(providerAbs, modelFolder);

    // 1. Pruebas sueltas de pelícano en raíz del modelo
    const rootPelican = discoverRootPelicanSubmission(provider, modelFolder, modelInfo);
    if (rootPelican) {
      const id = rootPelican.benchmarkMeta.id;
      if (!discoveredByBenchmark.has(id)) {
        discoveredByBenchmark.set(id, { meta: rootPelican.benchmarkMeta, submissions: [] });
      }
      discoveredByBenchmark.get(id).submissions.push(rootPelican.submission);
    }

    // 2. Subcarpetas de prueba dentro del modelo
    const testDirs = fs
      .readdirSync(modelAbs, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !IGNORED_SUB_DIRS.has(e.name))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const testDir of testDirs) {
      const found = discoverSubfolderSubmission(provider, modelFolder, modelInfo, testDir.name);
      if (!found) continue;
      const id = found.benchmarkMeta.id;
      if (!discoveredByBenchmark.has(id)) {
        discoveredByBenchmark.set(id, { meta: found.benchmarkMeta, submissions: [] });
      }
      const bucket = discoveredByBenchmark.get(id);
      // Si la entrega nueva trae prompt verificado y el bucket no tenía, promoverlo
      if (found.benchmarkMeta.promptStatus === 'verified' && bucket.meta.promptStatus !== 'verified') {
        bucket.meta.promptStatus = 'verified';
        bucket.meta.promptText = found.benchmarkMeta.promptText;
        bucket.meta.promptNote = found.benchmarkMeta.promptNote;
      }
      bucket.submissions.push(found.submission);
    }
  }
}

if (!checkOnly) {
  removeStaleArtifacts(OUT_ROOT);
}

const catalog = {
  generatedAt: new Date().toISOString(),
  artifactCount: totalArtifacts,
  models: discoveredModels,
  benchmarks: Array.from(discoveredByBenchmark.values()),
};

if (!checkOnly) {
  fs.mkdirSync(path.dirname(GENERATED_JSON), { recursive: true });
  fs.writeFileSync(GENERATED_JSON, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
}

console.log(
  checkOnly
    ? `OK: ${totalArtifacts} artefactos verificados en ${discoveredModels.length} carpetas de modelos (${discoveredByBenchmark.size} benchmarks).`
    : `OK: ${totalArtifacts} artefactos sincronizados, ${discoveredModels.length} modelos y ${discoveredByBenchmark.size} benchmarks escritos en generated-catalog.json.`
);
