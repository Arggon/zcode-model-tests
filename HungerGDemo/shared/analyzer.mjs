const SEVERITY_WEIGHTS = { critical: 18, warning: 7, info: 2 };
const SEVERITY_ORDER = { critical: 0, warning: 1, info: 2 };

function lineAt(content, index) {
  return content.slice(0, index).split('\n').length;
}

function makeFinding(file, options) {
  return {
    id: `${file.path}:${options.rule}:${options.line}`,
    path: file.path,
    line: options.line,
    column: options.column ?? 1,
    severity: options.severity,
    category: options.category,
    title: options.title,
    message: options.message,
    suggestion: options.suggestion,
    count: options.count ?? 1,
    autoFix: Boolean(options.fix),
    fix: options.fix ?? null,
    rule: options.rule,
  };
}

function analyzeFile(file) {
  const content = file.content;
  const findings = [];

  const discountFunction = content.match(/export\s+function\s+applyDiscount\s*\([^)]*\)\s*\{/);
  if (discountFunction && !/Number\.isFinite\s*\(/.test(content)) {
    const index = discountFunction.index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'discount-guard',
      line: lineAt(content, index),
      severity: 'critical',
      category: 'Correctitud',
      title: 'Descuento sin validación',
      message: 'Un porcentaje negativo, textual o mayor que 100 puede producir totales inválidos.',
      suggestion: 'Valida que el porcentaje sea un número finito entre 0 y 100 antes de calcular el descuento.',
      fix: { type: 'discount-guard' },
    }));
  }

  const moneyPattern = /subtotal\s*\(\s*items\s*\)\s*\*\s*\(\s*1\s*-\s*percent\s*\/\s*100\s*\)/;
  const moneyMatch = content.match(moneyPattern);
  if (moneyMatch && !/toFixed\s*\(/.test(content)) {
    const index = moneyMatch.index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'money-rounding',
      line: lineAt(content, index),
      severity: 'warning',
      category: 'Precisión',
      title: 'Resultado monetario sin redondear',
      message: 'Los cálculos con decimales pueden devolver valores como 161.82000000000002.',
      suggestion: 'Redondea el resultado final a dos decimales antes de devolverlo.',
      fix: { type: 'round-money' },
    }));
  }

  const consoleMatches = [...content.matchAll(/console\.log\s*\(/g)];
  if (consoleMatches.length) {
    const index = consoleMatches[0].index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'console-log',
      line: lineAt(content, index),
      severity: 'warning',
      category: 'Mantenibilidad',
      title: 'Depuración en código de producción',
      message: `Se encontraron ${consoleMatches.length} llamadas a console.log en este archivo.`,
      suggestion: 'Elimina los registros de depuración o sustituye un logger adecuado.',
      count: consoleMatches.length,
      fix: { type: 'remove-console' },
    }));
  }

  const varMatches = [...content.matchAll(/\bvar\s+/g)];
  if (varMatches.length) {
    const index = varMatches[0].index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'prefer-let',
      line: lineAt(content, index),
      severity: 'warning',
      category: 'Estilo',
      title: 'Uso de var',
      message: `Hay ${varMatches.length} declaraciones var con alcance de función.`,
      suggestion: 'Usa const cuando la variable no se reasigna y let cuando sí lo hace.',
      count: varMatches.length,
      fix: { type: 'var-to-let' },
    }));
  }

  const looseMatches = [...content.matchAll(/(?<![=!])==(?!=)/g)];
  if (looseMatches.length) {
    const index = looseMatches[0].index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'strict-equality',
      line: lineAt(content, index),
      severity: 'warning',
      category: 'Correctitud',
      title: 'Comparación con coerción implícita',
      message: `Se encontraron ${looseMatches.length} comparaciones usando ==.`,
      suggestion: 'Usa === para comparar valor y tipo de forma explícita.',
      count: looseMatches.length,
      fix: { type: 'strict-equality' },
    }));
  }

  const debuggerMatches = [...content.matchAll(/\bdebugger\s*;?/g)];
  if (debuggerMatches.length) {
    const index = debuggerMatches[0].index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'remove-debugger',
      line: lineAt(content, index),
      severity: 'warning',
      category: 'Mantenibilidad',
      title: 'Sentencia debugger',
      message: 'La sentencia debugger puede detener la ejecución cuando hay herramientas de desarrollo abiertas.',
      suggestion: 'Elimina la sentencia antes de desplegar el código.',
      count: debuggerMatches.length,
      fix: { type: 'remove-debugger' },
    }));
  }

  const emptyCatch = content.match(/catch\s*\([^)]*\)\s*\{\s*\}/);
  if (emptyCatch) {
    const index = emptyCatch.index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'empty-catch',
      line: lineAt(content, index),
      severity: 'critical',
      category: 'Fiabilidad',
      title: 'Error silenciado',
      message: 'Un bloque catch vacío oculta fallos y dificulta el diagnóstico.',
      suggestion: 'Registra el error, propágalo o define una recuperación explícita.',
    }));
  }

  const todoMatches = [...content.matchAll(/\/\/[^\n]*(?:TODO|FIXME)\b/g)];
  if (todoMatches.length) {
    const index = todoMatches[0].index ?? 0;
    findings.push(makeFinding(file, {
      rule: 'todo-comment',
      line: lineAt(content, index),
      severity: 'info',
      category: 'Trabajo pendiente',
      title: 'Pendiente en el código',
      message: `Hay ${todoMatches.length} comentarios TODO o FIXME.`,
      suggestion: 'Convierte el pendiente en una tarea o elimina el comentario si ya no aplica.',
      count: todoMatches.length,
      fix: { type: 'remove-todo' },
    }));
  }

  return findings;
}

export function analyzeFiles(files) {
  return files
    .flatMap(analyzeFile)
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.path.localeCompare(b.path) || a.line - b.line);
}

export function buildDependencyGraph(files) {
  const paths = new Set(files.map((file) => file.path));
  const edges = [];
  const edgeKeys = new Set();

  function resolveImport(fromPath, specifier) {
    const base = posixJoin(posixDirname(fromPath), specifier);
    const candidates = [base, `${base}.js`, `${base}.mjs`, `${base}.cjs`, posixJoin(base, 'index.js')];
    return candidates.find((candidate) => paths.has(candidate)) ?? null;
  }

  for (const file of files) {
    const importPattern = /import\s+(?:[^'";]+?\s+from\s+)?['"](\.[^'"]+)['"]/g;
    for (const match of file.content.matchAll(importPattern)) {
      const target = resolveImport(file.path, match[1]);
      if (!target) continue;
      const key = `${file.path}->${target}`;
      if (edgeKeys.has(key)) continue;
      edgeKeys.add(key);
      edges.push({ from: file.path, to: target });
    }
  }

  const incoming = new Map(edges.map((edge) => [edge.to, (edges.filter((item) => item.to === edge.to).length)]));
  const nodes = files.map((file) => ({
    id: file.path,
    label: posixBasename(file.path),
    group: file.path.split('/')[0] || 'root',
    imports: edges.filter((edge) => edge.from === file.path).length,
    importedBy: incoming.get(file.path) ?? 0,
  }));

  return { nodes, edges };
}

function posixDirname(path) {
  const normalized = path.replaceAll('\\', '/');
  const index = normalized.lastIndexOf('/');
  return index === -1 ? '.' : normalized.slice(0, index);
}

function posixBasename(path) {
  const normalized = path.replaceAll('\\', '/');
  return normalized.slice(normalized.lastIndexOf('/') + 1);
}

function posixJoin(...parts) {
  return parts
    .join('/')
    .replaceAll('\\', '/')
    .split('/')
    .filter((part) => part && part !== '.')
    .join('/');
}

function calculateHealth(findings) {
  const penalty = findings.reduce((total, finding) => total + SEVERITY_WEIGHTS[finding.severity], 0);
  return Math.max(0, 100 - penalty);
}

function gradeFor(health) {
  if (health >= 90) return { label: 'Excelente', caption: 'Listo para seguir construyendo' };
  if (health >= 75) return { label: 'Bueno', caption: 'Hay oportunidades de mejora' };
  if (health >= 50) return { label: 'Atención', caption: 'Conviene corregir los hallazgos' };
  return { label: 'Crítico', caption: 'Requiere atención prioritaria' };
}

export function analyzeProject(files) {
  const findings = analyzeFiles(files);
  const graph = buildDependencyGraph(files);
  const health = calculateHealth(findings);
  const totalLines = files.reduce((total, file) => total + file.content.split('\n').length, 0);

  return {
    findings,
    graph,
    health,
    grade: gradeFor(health),
    summary: {
      totalFiles: files.length,
      totalLines,
      critical: findings.filter((finding) => finding.severity === 'critical').length,
      warning: findings.filter((finding) => finding.severity === 'warning').length,
      info: findings.filter((finding) => finding.severity === 'info').length,
      dependencyCount: graph.edges.length,
    },
  };
}

export function fixFiles(files, findingIds = null) {
  const working = files.map((file) => ({ ...file }));
  const initial = analyzeProject(working);
  const allowedIds = findingIds ? new Set(findingIds) : null;
  const selected = initial.findings
    .filter((finding) => finding.autoFix && (!allowedIds || allowedIds.has(finding.id)))
    .sort((a, b) => b.line - a.line || SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  const changes = [];

  for (const finding of selected) {
    const file = working.find((candidate) => candidate.path === finding.path);
    if (!file) continue;
    const before = file.content;
    let after = before;

    switch (finding.fix.type) {
      case 'discount-guard':
        after = after.replace(/(applyDiscount\s*\(\s*items\s*,\s*percent)(\s*\))/, '$1 = 0$2');
        after = after.replace(
          /(export\s+function\s+applyDiscount\s*\([^)]*\)\s*\{)/,
          '$1\n  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {\n    throw new RangeError("percent must be a number between 0 and 100");\n  }',
        );
        break;
      case 'round-money':
        after = after.replace(
          /subtotal\s*\(\s*items\s*\)\s*\*\s*\(\s*1\s*-\s*percent\s*\/\s*100\s*\)/,
          (match) => `Number((${match}).toFixed(2))`,
        );
        break;
      case 'remove-console':
        after = after.replace(/^[ \t]*console\.log\([^\n]*\);[ \t]*(?:\r?\n|$)/gm, '');
        break;
      case 'var-to-let':
        after = after.replace(/\bvar\s+/g, 'let ');
        break;
      case 'strict-equality':
        after = after.replace(/(?<![=!])==(?!=)/g, '===');
        break;
      case 'remove-debugger':
        after = after.replace(/^[ \t]*debugger\s*;?[ \t]*(?:\r?\n|$)/gm, '');
        break;
      case 'remove-todo':
        after = after.replace(/^[ \t]*\/\/[^\n]*(?:TODO|FIXME)[^\n]*(?:\r?\n|$)/gm, '');
        break;
      default:
        break;
    }

    if (after !== before) {
      file.content = after;
      changes.push({
        id: finding.id,
        title: finding.title,
        path: finding.path,
        severity: finding.severity,
        before,
        after,
      });
    }
  }

  return { files: working, changes, analysis: analyzeProject(working) };
}
