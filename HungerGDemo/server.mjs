import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const SHARED_DIR = path.join(ROOT, 'shared');
const SAMPLE_DIR = path.join(ROOT, 'samples', 'storefront');
const MAX_BODY_BYTES = 2_000_000;
const MAX_TEST_OUTPUT_BYTES = 2_000_000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

async function collectFiles(directory, base = directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(absolute, base));
    } else if (entry.isFile()) {
      const relative = path.relative(base, absolute).split(path.sep).join('/');
      const content = await fs.readFile(absolute, 'utf8');
      files.push({ path: relative, content });
    }
  }

  return files.sort((a, b) => a.path.localeCompare(b.path));
}

async function readBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('La petición supera el límite de 2 MB.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

function isWithin(base, target) {
  const relative = path.relative(base, target);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

async function serveFile(response, base, requestPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    response.writeHead(400).end('Ruta inválida');
    return;
  }

  const relative = decoded.replace(/^\/+/, '');
  const target = path.resolve(base, relative);
  if (!isWithin(base, target)) {
    response.writeHead(403).end('Acceso denegado');
    return;
  }

  try {
    const stat = await fs.stat(target);
    const filePath = stat.isDirectory() ? path.join(target, 'index.html') : target;
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath)] ?? 'application/octet-stream',
      'Content-Length': content.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(content);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado');
  }
}

function validateFiles(files) {
  if (!Array.isArray(files) || files.length === 0 || files.length > 100) {
    throw new Error('Envía entre 1 y 100 archivos.');
  }

  const seen = new Set();
  return files.map((file) => {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') {
      throw new Error('Cada archivo necesita path y content.');
    }

    const normalized = file.path.replaceAll('\\', '/').replace(/^\.\//, '');
    const segments = normalized.split('/');
    if (
      !normalized ||
      normalized.includes('\0') ||
      normalized.startsWith('/') ||
      segments.includes('..') ||
      seen.has(normalized)
    ) {
      throw new Error(`Ruta de archivo inválida: ${file.path}`);
    }
    if (!/\.(?:[cm]?js|json)$/i.test(normalized)) {
      throw new Error(`Tipo de archivo no admitido para pruebas: ${normalized}`);
    }
    if (Buffer.byteLength(file.content, 'utf8') > 500_000) {
      throw new Error(`El archivo ${normalized} supera el límite de 500 KB.`);
    }

    seen.add(normalized);
    return { path: normalized, content: file.content };
  });
}

async function listTestFiles(directory, base = directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listTestFiles(absolute, base));
    } else if (entry.isFile() && /\.(?:test|spec)\.[cm]?js$/i.test(entry.name)) {
      files.push(path.relative(base, absolute).split(path.sep).join('/'));
    }
  }
  return files;
}

function stripAnsi(value) {
  return value.replace(/\u001b\[[0-9;]*m/g, '');
}

function parseTap(output) {
  const tests = [];
  const lines = stripAnsi(output).split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^(ok|not ok)\s+\d+\s+-\s+(.+)$/);
    if (!match) continue;
    tests.push({
      name: match[2].replace(/\s+#\s+.*$/, '').trim(),
      passed: match[1] === 'ok',
    });
  }
  return tests;
}

async function runNodeTests(files) {
  const validated = validateFiles(files);
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'codelens-live-'));

  try {
    for (const file of validated) {
      const target = path.join(workspace, file.path);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, file.content, 'utf8');
    }

    if (!validated.some((file) => file.path === 'package.json')) {
      await fs.writeFile(path.join(workspace, 'package.json'), JSON.stringify({ private: true, type: 'module' }), 'utf8');
    }

    const testFiles = await listTestFiles(workspace);
    if (!testFiles.length) {
      return {
        exitCode: 1,
        timedOut: false,
        tests: [],
        passed: 0,
        failed: 0,
        skipped: 0,
        total: 0,
        durationMs: 0,
        output: 'No se encontraron archivos de prueba (*.test.js o *.spec.js).',
      };
    }

    const startedAt = performance.now();
    const execution = await new Promise((resolve) => {
      const child = spawn(process.execPath, ['--test', '--test-reporter=tap'], {
        cwd: workspace,
        env: { PATH: process.env.PATH ?? '', HOME: workspace },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      let settled = false;
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, 15_000);

      function collect(chunk, stream) {
        const text = chunk.toString('utf8');
        if (Buffer.byteLength(stream + text, 'utf8') > MAX_TEST_OUTPUT_BYTES) {
          child.kill('SIGKILL');
          return;
        }
        if (stream === 'stdout') stdout += text;
        else stderr += text;
      }

      child.stdout.on('data', (chunk) => collect(chunk, 'stdout'));
      child.stderr.on('data', (chunk) => collect(chunk, 'stderr'));
      child.on('error', (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ code: 1, stdout, stderr: `${stderr}\n${error.message}`, timedOut });
      });
      child.on('close', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ code: code ?? 1, stdout, stderr, timedOut });
      });
    });

    const output = stripAnsi(`${execution.stdout}${execution.stderr ? `\n${execution.stderr}` : ''}`).trim();
    const tests = parseTap(output);
    const passed = tests.filter((test) => test.passed).length;
    const failed = tests.length - passed;

    return {
      exitCode: execution.code,
      timedOut: execution.timedOut,
      tests,
      passed,
      failed,
      skipped: 0,
      total: tests.length,
      durationMs: Math.round(performance.now() - startedAt),
      output,
    };
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
}

export function createServer() {
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');

      if (request.method === 'GET' && url.pathname === '/api/health') {
        sendJson(response, 200, { ok: true, service: 'CodeLens Live' });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/sample') {
        const files = await collectFiles(SAMPLE_DIR);
        sendJson(response, 200, {
          name: 'Storefront demo',
          description: 'Un carrito de compra con descuentos, catálogo y pruebas.',
          files,
        });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/test') {
        const body = await readBody(request);
        const result = await runNodeTests(body.files);
        sendJson(response, 200, result);
        return;
      }

      if (request.method === 'GET' && url.pathname.startsWith('/shared/')) {
        await serveFile(response, SHARED_DIR, url.pathname.slice('/shared'.length));
        return;
      }

      if (request.method === 'GET' || request.method === 'HEAD') {
        const publicPath = url.pathname === '/' ? '/index.html' : url.pathname;
        await serveFile(response, PUBLIC_DIR, publicPath);
        return;
      }

      sendJson(response, 405, { error: 'Método no permitido.' });
    } catch (error) {
      const statusCode = error.statusCode ?? (error instanceof SyntaxError ? 400 : 500);
      sendJson(response, statusCode, { error: error.message || 'Error interno del servidor.' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  const server = createServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`CodeLens Live disponible en http://127.0.0.1:${port}`);
  });
}
