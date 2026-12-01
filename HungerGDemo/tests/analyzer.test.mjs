import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeProject, fixFiles } from '../shared/analyzer.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.join(root, '..', 'samples', 'storefront');

async function loadSample() {
  const files = [];
  async function visit(directory, base = directory) {
    for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await visit(absolute, base);
      else {
        files.push({
          path: path.relative(base, absolute).split(path.sep).join('/'),
          content: await fs.readFile(absolute, 'utf8'),
        });
      }
    }
  }
  await visit(sampleDir);
  return files;
}

test('detecta los problemas del proyecto de ejemplo', async () => {
  const files = await loadSample();
  const result = analyzeProject(files);
  const rules = result.findings.map((finding) => finding.rule);

  assert.ok(result.findings.some((finding) => finding.severity === 'critical'));
  assert.ok(rules.includes('discount-guard'));
  assert.ok(rules.includes('money-rounding'));
  assert.ok(rules.includes('console-log'));
  assert.ok(rules.includes('prefer-let'));
  assert.ok(rules.includes('strict-equality'));
  assert.ok(result.graph.edges.length >= 4);
  assert.ok(result.health < 100);
});

test('aplica correcciones y deja el proyecto sin hallazgos', async () => {
  const files = await loadSample();
  const result = fixFiles(files);

  assert.equal(result.changes.length, 7);
  assert.equal(result.analysis.findings.length, 0);
  assert.equal(result.analysis.health, 100);
  assert.match(result.files.find((file) => file.path === 'src/discounts.js').content, /Number\.isFinite\(percent\)/);
  assert.match(result.files.find((file) => file.path === 'src/discounts.js').content, /toFixed\(2\)/);
  assert.doesNotMatch(result.files.find((file) => file.path === 'src/discounts.js').content, /console\.log/);
});

test('construye un grafo de dependencias relativo', async () => {
  const files = [
    { path: 'src/a.js', content: "import { b } from './b.js';" },
    { path: 'src/b.js', content: 'export const b = true;' },
  ];
  const result = analyzeProject(files);
  assert.deepEqual(result.graph.edges, [{ from: 'src/a.js', to: 'src/b.js' }]);
});

test('detecta bloques catch vacíos', () => {
  const result = analyzeProject([{ path: 'src/api.js', content: 'try { work(); } catch (error) {}' }]);
  assert.ok(result.findings.some((finding) => finding.rule === 'empty-catch'));
});
