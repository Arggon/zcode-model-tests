import { analyzeProject, fixFiles } from '/shared/analyzer.mjs';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const number = new Intl.NumberFormat('es-ES');

const severity = {
  critical: { label: 'Crítico', icon: 'i-alert' },
  warning: { label: 'Aviso', icon: 'i-alert' },
  info: { label: 'Info', icon: 'i-spark' },
};

const state = {
  files: [],
  projectName: '',
  analysis: null,
  selectedPath: null,
  selectedFindingId: null,
  activeTab: 'issues',
  severityFilter: 'all',
  changes: [],
  testResult: null,
  busy: false,
  demoRunning: false,
  modalChanges: [],
};

let toastTimer;

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function basename(path) {
  return path.split('/').at(-1);
}

function showToast(message, type = '') {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = `toast is-visible ${type}`.trim();
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3800);
}

function setBusy(value) {
  state.busy = value;
  document.body.classList.toggle('is-busy', value);
  $('#run-demo').disabled = value;
  $('#run-demo span').textContent = state.demoRunning ? 'Ejecutando…' : 'Ejecutar demo';
  renderControls();
}

function renderControls() {
  const autoFixCount = state.analysis?.findings.filter((finding) => finding.autoFix).length ?? 0;
  $('#fix-all').disabled = state.busy || autoFixCount === 0;
  $('#run-tests').disabled = state.busy || state.files.length === 0;
  $('#run-tests-large').disabled = state.busy || state.files.length === 0;
}

function applyProject(files, name) {
  state.files = files;
  state.projectName = name;
  state.analysis = analyzeProject(files);
  state.selectedPath = files.find((file) => file.path.endsWith('discounts.js'))?.path ?? files[0]?.path ?? null;
  state.selectedFindingId = state.analysis.findings[0]?.id ?? null;
  state.changes = [];
  state.testResult = null;
  state.severityFilter = 'all';
  $('#severity-filter').value = 'all';
  setTab('issues');
  renderAll();
}

function renderAll() {
  renderProject();
  renderStats();
  renderFiles();
  renderWorkflow();
  renderIssues();
  renderTests();
  renderControls();
  if (state.activeTab === 'graph') renderGraph();
}

function renderProject() {
  const summary = state.analysis?.summary;
  $('#project-name').textContent = state.projectName || 'Sin proyecto';
  $('#project-meta').textContent = summary
    ? `${summary.totalFiles} archivos · ${number.format(summary.totalLines)} líneas`
    : 'Preparando el entorno';
}

function renderStats() {
  const summary = state.analysis?.summary ?? { totalFiles: 0, totalLines: 0, dependencyCount: 0 };
  const findingCount = state.analysis?.findings.length ?? 0;
  $('#stat-files').textContent = summary.totalFiles;
  $('#stat-findings').textContent = findingCount;
  $('#stat-dependencies').textContent = summary.dependencyCount;
  $('#stat-lines').textContent = number.format(summary.totalLines);
  $('#file-count').textContent = summary.totalFiles;
  $('#tab-findings').textContent = findingCount;

  const health = state.analysis?.health ?? 0;
  $('#health-score').textContent = state.analysis ? health : '—';
  $('#health-ring').style.setProperty('--score', health);
  $('#health-ring').classList.toggle('is-low', health < 50);
  $('#health-ring').classList.toggle('is-mid', health >= 50 && health < 90);
  $('#health-label').textContent = state.analysis?.grade.label ?? 'Analizando…';
  $('#health-caption').textContent = state.analysis?.grade.caption ?? 'Evaluando archivos y dependencias';
}

function renderFiles() {
  const tree = $('#file-tree');
  tree.innerHTML = state.files.length
    ? state.files.map((file) => {
      const depth = Math.max(0, file.path.split('/').length - 2);
      const kind = file.path.includes('tests/') ? 'is-test' : basename(file.path) === 'package.json' ? 'is-config' : '';
      return `<button class="file-item ${state.selectedPath === file.path ? 'is-active' : ''} ${kind}" data-path="${escapeHtml(file.path)}" title="${escapeHtml(file.path)}" style="padding-left:${9 + depth * 8}px">
        <svg><use href="#i-file"/></svg><span>${escapeHtml(basename(file.path))}</span>
      </button>`;
    }).join('')
    : '<div class="empty-state"><p>No hay archivos cargados.</p></div>';
}

function renderWorkflow() {
  const steps = $$('.workflow-step');
  const findings = state.analysis?.findings.length ?? 0;
  const testsPassed = state.testResult && state.testResult.failed === 0 && state.testResult.total > 0;
  steps.forEach((step) => {
    step.classList.remove('is-active', 'is-complete');
  });
  steps[0].classList.add(state.files.length ? 'is-complete' : 'is-active');
  if (findings === 0 && state.files.length) steps[1].classList.add('is-complete');
  if (testsPassed) steps[2].classList.add('is-complete');

  if (!testsPassed) {
    if (state.activeTab === 'tests' || findings === 0) steps[2].classList.add('is-active');
    else if (state.changes.length) steps[1].classList.add('is-active');
    else steps[0].classList.add('is-active');
  }
}

function renderIssues() {
  const findings = state.analysis?.findings ?? [];
  const filtered = findings.filter((finding) => state.severityFilter === 'all' || finding.severity === state.severityFilter);
  const list = $('#findings-list');

  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">
      <span class="empty-icon" style="color:var(--green);border-color:rgba(113,221,160,.2);background:rgba(113,221,160,.06)"><svg><use href="#i-check"/></svg></span>
      <h3>${findings.length ? 'No hay hallazgos con este filtro' : 'Todo limpio'}</h3>
      <p>${findings.length ? 'Prueba con otro nivel de severidad.' : 'No se detectaron problemas con las reglas actuales. Ejecuta las pruebas para completar la verificación.'}</p>
    </div>`;
  } else {
    list.innerHTML = filtered.map((finding) => {
      const meta = severity[finding.severity];
      return `<button class="finding-item ${state.selectedFindingId === finding.id ? 'is-active' : ''}" data-finding-id="${escapeHtml(finding.id)}">
        <span class="finding-top">
          <span class="severity-icon ${finding.severity}"><svg><use href="#${meta.icon}"/></svg></span>
          <span class="finding-title">${escapeHtml(finding.title)}${finding.count > 1 ? ` <small>×${finding.count}</small>` : ''}</span>
          <span class="severity-label ${finding.severity}">${meta.label}</span>
        </span>
        <span class="finding-path">${escapeHtml(finding.path)}:${finding.line}</span>
      </button>`;
    }).join('');
  }

  renderFindingDetail();
}

function renderFindingDetail() {
  const findings = state.analysis?.findings ?? [];
  let finding = findings.find((item) => item.id === state.selectedFindingId);
  if (!finding && findings.length) {
    finding = findings[0];
    state.selectedFindingId = finding.id;
  }

  if (!finding) {
    $('#finding-detail').innerHTML = `<div class="detail-heading">
      <span class="severity-icon" style="color:var(--green);background:rgba(113,221,160,.09)"><svg><use href="#i-check"/></svg></span>
      <div><h3>Sin hallazgos pendientes</h3><p>El análisis actual no contiene problemas. Ahora toca demostrar que el comportamiento sigue siendo correcto.</p></div>
    </div>
    <div class="detail-actions"><button class="button button-primary" data-go-tests><svg><use href="#i-test"/></svg> Ir a las pruebas</button></div>`;
    renderCode(state.selectedPath, null);
    return;
  }

  const meta = severity[finding.severity];
  $('#finding-detail').innerHTML = `<div class="detail-heading">
    <span class="severity-icon ${finding.severity}"><svg><use href="#${meta.icon}"/></svg></span>
    <div><h3>${escapeHtml(finding.title)}</h3><p>${escapeHtml(finding.message)}</p></div>
  </div>
  <div class="detail-meta">
    <span class="meta-pill">${escapeHtml(finding.category)}</span>
    <span class="meta-pill">${escapeHtml(finding.path)}:${finding.line}</span>
    <span class="meta-pill">${finding.count > 1 ? `${finding.count} coincidencias` : '1 coincidencia'}</span>
    ${finding.autoFix ? '<span class="meta-pill" style="color:var(--cyan)">Corrección automática</span>' : ''}
  </div>
  <div class="suggestion"><strong>Recomendación:</strong> ${escapeHtml(finding.suggestion)}</div>
  ${finding.autoFix ? `<div class="detail-actions"><button class="button button-secondary" data-fix-id="${escapeHtml(finding.id)}"><svg><use href="#i-spark"/></svg> Aplicar esta corrección</button></div>` : ''}`;

  state.selectedPath = finding.path;
  renderCode(finding.path, finding.line);
}

function renderCode(path, highlightedLine) {
  const file = state.files.find((item) => item.path === path);
  $('#code-path').textContent = path ?? 'Sin archivo';
  $('#code-language').textContent = /\.(ts|tsx)$/.test(path ?? '') ? 'TypeScript' : 'JavaScript';
  if (!file) {
    $('#code-view').innerHTML = '<div class="code-line"><span>—</span><span>Selecciona un archivo para ver su contenido.</span></div>';
    return;
  }
  $('#code-view').innerHTML = file.content.split('\n').map((line, index) => `<div class="code-line ${index + 1 === highlightedLine ? 'is-highlight' : ''}"><span>${index + 1}</span><span>${escapeHtml(line) || ' '}</span></div>`).join('');
}

function setTab(tab) {
  state.activeTab = tab;
  $$('.tab').forEach((button) => {
    const active = button.dataset.tab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
  $('#view-issues').classList.toggle('is-hidden', tab !== 'issues');
  $('#view-graph').classList.toggle('is-hidden', tab !== 'graph');
  $('#view-tests').classList.toggle('is-hidden', tab !== 'tests');
  if (tab === 'graph') renderGraph();
  renderWorkflow();
}

function renderGraph() {
  if (!state.analysis) return;
  const { nodes, edges } = state.analysis.graph;
  const container = $('#dependency-graph');
  const width = 760;
  const height = 390;
  const centerX = width / 2;
  const centerY = height / 2;
  const positions = new Map();

  nodes.forEach((node, index) => {
    const angle = nodes.length === 1 ? 0 : -Math.PI / 2 + (index * Math.PI * 2) / nodes.length;
    const radiusX = nodes.length <= 2 ? 160 : 255;
    const radiusY = nodes.length <= 2 ? 80 : 138;
    const nodeWidth = Math.min(154, Math.max(104, node.label.length * 6.4 + 30));
    positions.set(node.id, {
      x: centerX + Math.cos(angle) * radiusX,
      y: centerY + Math.sin(angle) * radiusY,
      width: nodeWidth,
      height: 46,
    });
  });

  const edgeMarkup = edges.map((edge) => {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (!from || !to) return '';
    return `<path class="graph-edge" d="M ${from.x} ${from.y} L ${to.x} ${to.y}"/>`;
  }).join('');

  const nodeMarkup = nodes.map((node) => {
    const position = positions.get(node.id);
    const color = node.group === 'tests' ? '#f5c66b' : node.group === 'root' ? '#a99af7' : '#74e2d1';
    return `<g class="graph-node" data-path="${escapeHtml(node.id)}" transform="translate(${position.x - position.width / 2} ${position.y - position.height / 2})">
      <title>${escapeHtml(node.id)} · ${node.imports} imports · ${node.importedBy} referencias</title>
      <rect width="${position.width}" height="${position.height}" rx="10" style="stroke:${color}66"/>
      <circle cx="13" cy="15" r="3" fill="${color}"/>
      <text x="23" y="18">${escapeHtml(node.label)}</text>
      <text class="node-count" x="13" y="34">${node.imports} imports · ${node.importedBy} referencias</text>
    </g>`;
  }).join('');

  container.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafo de dependencias del proyecto">
    <defs><marker id="arrowhead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#536477"/></marker></defs>
    ${edgeMarkup}${nodeMarkup}
  </svg>`;

  const ranking = [...nodes].sort((a, b) => (b.imports + b.importedBy) - (a.imports + a.importedBy)).slice(0, 5);
  $('#module-ranking').innerHTML = ranking.map((node, index) => `<div class="rank-item"><span class="rank-number">0${index + 1}</span><span class="rank-name">${escapeHtml(node.label)}</span><span class="rank-value">${node.imports + node.importedBy}</span></div>`).join('');
}

function renderTests() {
  const container = $('#test-results');
  const result = state.testResult;
  if (!result) {
    container.innerHTML = `<div class="empty-state"><span class="empty-icon"><svg><use href="#i-test"/></svg></span><h3>Aún no hay resultados</h3><p>Ejecuta las pruebas para validar el estado actual del proyecto.</p></div>`;
    return;
  }

  const tests = result.tests.length
    ? result.tests.map((test) => `<div class="test-row ${test.passed ? 'passed' : 'failed'}"><svg><use href="#${test.passed ? 'i-check' : 'i-close'}"/></svg><span>${escapeHtml(test.name)}</span></div>`).join('')
    : `<div class="test-row failed"><svg><use href="#i-alert"/></svg><span>${escapeHtml(result.output || 'No se pudieron ejecutar las pruebas.')}</span></div>`;

  container.innerHTML = `<div class="test-summary">
    <div class="test-metric passed"><strong>${result.passed}</strong><span>Pruebas superadas</span></div>
    <div class="test-metric failed"><strong>${result.failed}</strong><span>Pruebas fallidas</span></div>
    <div class="test-metric time"><strong>${result.durationMs} ms</strong><span>Tiempo de ejecución</span></div>
  </div>
  <div class="test-list">${tests}</div>
  <pre class="test-output">${escapeHtml(result.output)}</pre>`;
}

async function loadSample({ manageBusy = true } = {}) {
  if (manageBusy) setBusy(true);
  try {
    const response = await fetch('/api/sample');
    if (!response.ok) throw new Error('No se pudo cargar el proyecto de ejemplo.');
    const sample = await response.json();
    applyProject(sample.files, sample.name);
  } catch (error) {
    showToast(error.message, 'is-error');
  } finally {
    if (manageBusy) setBusy(false);
  }
}

async function loadLocalFiles(fileList) {
  let files = [...fileList];
  if (!files.length) return;
  if (files.length > 50) {
    showToast('Carga un máximo de 50 archivos para esta demo.', 'is-error');
    return;
  }

  setBusy(true);
  try {
    const loaded = [];
    for (const file of files) {
      if (file.size > 500_000) throw new Error(`${file.name} supera el límite de 500 KB.`);
      const path = file.webkitRelativePath || file.name;
      loaded.push({ path, content: await file.text() });
    }
    applyProject(loaded, 'Proyecto local');
    showToast(`${loaded.length} archivo${loaded.length === 1 ? '' : 's'} analizado${loaded.length === 1 ? '' : 's'}.`, 'is-success');
  } catch (error) {
    showToast(error.message, 'is-error');
  } finally {
    setBusy(false);
    $('#project-input').value = '';
  }
}

async function applyFix(findingId) {
  if (state.busy) return;
  setBusy(true);
  try {
    const result = fixFiles(state.files, [findingId]);
    state.files = result.files;
    state.analysis = result.analysis;
    state.changes.push(...result.changes);
    state.testResult = null;
    state.selectedFindingId = result.analysis.findings[0]?.id ?? null;
    renderAll();
    showToast(result.changes.length ? 'Corrección aplicada. Ejecuta las pruebas para verificarla.' : 'Esta corrección ya no es necesaria.', result.changes.length ? 'is-success' : '');
  } finally {
    setBusy(false);
  }
}

async function applyAllFixes(showDiff = true) {
  if (state.busy && !state.demoRunning) return;
  const result = fixFiles(state.files);
  state.files = result.files;
  state.analysis = result.analysis;
  state.changes = result.changes;
  state.testResult = null;
  state.selectedFindingId = result.analysis.findings[0]?.id ?? null;
  renderAll();
  if (result.changes.length) {
    showToast(`${result.changes.length} correcciones aplicadas. Salud: ${result.analysis.health}/100.`, 'is-success');
    if (showDiff) openDiffModal(result.changes);
  } else {
    showToast('No quedan correcciones automáticas pendientes.');
  }
  return result;
}

async function runTests({ manageBusy = true } = {}) {
  if (!state.files.length || (state.busy && manageBusy)) return null;
  const unsupported = state.files.filter((file) => !/\.(?:[cm]?js|json)$/i.test(file.path));
  if (unsupported.length) {
    showToast('El runner local admite JavaScript y JSON. El análisis de TypeScript sigue disponible.', 'is-error');
    return null;
  }

  if (manageBusy) setBusy(true);
  $('#run-tests').classList.add('is-loading');
  $('#run-tests-large').classList.add('is-loading');
  try {
    const response = await fetch('/api/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: state.files }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudieron ejecutar las pruebas.');
    state.testResult = result;
    setTab('tests');
    renderTests();
    renderWorkflow();
    const passed = result.failed === 0 && result.total > 0;
    showToast(passed ? `${result.passed} pruebas superadas. Proyecto verificado.` : `${result.failed} pruebas fallaron. Revisa el resultado.`, passed ? 'is-success' : 'is-error');
    return result;
  } catch (error) {
    showToast(error.message, 'is-error');
    return null;
  } finally {
    $('#run-tests').classList.remove('is-loading');
    $('#run-tests-large').classList.remove('is-loading');
    if (manageBusy) setBusy(false);
  }
}

async function executeDemo() {
  if (state.busy) return;
  state.demoRunning = true;
  setBusy(true);
  closeDiffModal();
  try {
    await loadSample({ manageBusy: false });
    const critical = state.analysis.findings.find((finding) => finding.severity === 'critical');
    if (critical) state.selectedFindingId = critical.id;
    renderIssues();
    showToast('01 · Proyecto analizado. Se detectaron problemas reales.');
    await sleep(1000);

    await applyAllFixes(false);
    showToast('02 · Correcciones aplicadas sobre el código.');
    await sleep(1100);

    setTab('tests');
    const result = await runTests({ manageBusy: false });
    await sleep(450);
    showToast(result?.failed === 0
      ? '03 · Demo completada: código corregido y 6 pruebas superadas.'
      : 'La demo terminó, pero las pruebas todavía requieren atención.', result?.failed === 0 ? 'is-success' : 'is-error');
  } finally {
    state.demoRunning = false;
    setBusy(false);
  }
}

function openDiffModal(changes) {
  state.modalChanges = changes;
  const select = $('#diff-select');
  select.innerHTML = changes.map((change, index) => `<option value="${index}">${escapeHtml(change.path)} · ${escapeHtml(change.title)}</option>`).join('');
  $('#diff-count').textContent = `${changes.length} cambio${changes.length === 1 ? '' : 's'}`;
  renderDiff(changes[0]);
  $('#diff-modal').classList.remove('is-hidden');
  document.body.style.overflow = 'hidden';
}

function closeDiffModal() {
  $('#diff-modal').classList.add('is-hidden');
  document.body.style.overflow = '';
}

function renderDiff(change) {
  if (!change) return;
  const rows = diffLines(change.before, change.after);
  $('#diff-content').innerHTML = `<div class="diff-path">${escapeHtml(change.path)}</div>${rows.map((row) => `<div class="diff-line ${row.type}"><span>${row.oldLine ?? ''}</span><span>${row.newLine ?? ''}</span><span>${escapeHtml(row.text || ' ')}</span></div>`).join('')}`;
}

function diffLines(before, after) {
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  const n = oldLines.length;
  const m = newLines.length;
  if (n * m > 250_000) {
    return [
      ...oldLines.map((text, index) => ({ type: 'remove', oldLine: index + 1, newLine: null, text })),
      ...newLines.map((text, index) => ({ type: 'add', oldLine: null, newLine: index + 1, text })),
    ];
  }

  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = oldLines[i] === newLines[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const rows = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && oldLines[i] === newLines[j]) {
      rows.push({ type: 'same', oldLine: ++i, newLine: ++j, text: oldLines[i - 1] });
    } else if (j >= m || (i < n && dp[i + 1][j] >= dp[i][j + 1])) {
      rows.push({ type: 'remove', oldLine: ++i, newLine: null, text: oldLines[i - 1] });
    } else {
      rows.push({ type: 'add', oldLine: null, newLine: ++j, text: newLines[j - 1] });
    }
  }
  return rows;
}

$('#run-demo').addEventListener('click', executeDemo);
$('#project-input').addEventListener('change', (event) => loadLocalFiles(event.target.files));
$('#fix-all').addEventListener('click', () => applyAllFixes(true));
$('#run-tests').addEventListener('click', () => runTests());
$('#run-tests-large').addEventListener('click', () => runTests());
$('#severity-filter').addEventListener('change', (event) => {
  state.severityFilter = event.target.value;
  renderIssues();
});

$$('.tab').forEach((button) => button.addEventListener('click', () => setTab(button.dataset.tab)));
$$('.workflow-step').forEach((button) => button.addEventListener('click', () => setTab(button.dataset.view)));

$('#file-tree').addEventListener('click', (event) => {
  const button = event.target.closest('[data-path]');
  if (!button) return;
  state.selectedPath = button.dataset.path;
  state.selectedFindingId = state.analysis.findings.find((finding) => finding.path === state.selectedPath)?.id ?? null;
  setTab('issues');
  renderFiles();
  renderIssues();
});

$('#findings-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-finding-id]');
  if (!button) return;
  state.selectedFindingId = button.dataset.findingId;
  renderIssues();
});

$('#finding-detail').addEventListener('click', (event) => {
  const fixButton = event.target.closest('[data-fix-id]');
  if (fixButton) applyFix(fixButton.dataset.fixId);
  if (event.target.closest('[data-go-tests]')) setTab('tests');
});

$('#dependency-graph').addEventListener('click', (event) => {
  const node = event.target.closest('[data-path]');
  if (!node) return;
  state.selectedPath = node.dataset.path;
  state.selectedFindingId = state.analysis.findings.find((finding) => finding.path === state.selectedPath)?.id ?? null;
  setTab('issues');
  renderFiles();
  renderIssues();
});

$('#diff-select').addEventListener('change', (event) => renderDiff(state.modalChanges[Number(event.target.value)]));
$$('[data-close-modal]').forEach((element) => element.addEventListener('click', closeDiffModal));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeDiffModal();
});

loadSample();
