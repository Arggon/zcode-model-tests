import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from '../server.mjs';
import { fixFiles } from '../shared/analyzer.mjs';

async function withServer(run) {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    return await run(base);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

test('sirve el proyecto de ejemplo y ejecuta pruebas reales', async () => {
  await withServer(async (base) => {
    const sampleResponse = await fetch(`${base}/api/sample`);
    assert.equal(sampleResponse.status, 200);
    const sample = await sampleResponse.json();
    assert.equal(sample.name, 'Storefront demo');
    assert.ok(sample.files.length >= 6);

    const initialResponse = await fetch(`${base}/api/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: sample.files }),
    });
    const initial = await initialResponse.json();
    assert.equal(initialResponse.status, 200);
    assert.ok(initial.failed >= 2, 'el proyecto inicial debe fallar algunas pruebas');
    assert.ok(initial.passed >= 2, 'el proyecto inicial debe conservar algunas pruebas correctas');

    const fixed = fixFiles(sample.files);
    const fixedResponse = await fetch(`${base}/api/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: fixed.files }),
    });
    const finalResult = await fixedResponse.json();
    assert.equal(finalResult.exitCode, 0);
    assert.equal(finalResult.failed, 0);
    assert.equal(finalResult.passed, 6);
    assert.equal(finalResult.timedOut, false);
  });
});
