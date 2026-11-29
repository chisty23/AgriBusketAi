const test = require('node:test');
const assert = require('node:assert/strict');

process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'agribasket-test';
const app = require('../server');

test('protected API routes reject unauthenticated requests', async t => {
  const server = app.listen(0);
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const requests = [
    ['GET', '/api/orders'],
    ['GET', '/api/procurement/receipts'],
    ['POST', '/api/procurement/receipt'],
    ['PUT', '/api/deliveries/unknown'],
    ['POST', '/api/ai/business-assistant']
  ];

  for (const [method, path] of requests) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'POST' || method === 'PUT' ? '{}' : undefined
    });
    assert.equal(response.status, 401, `${method} ${path} should require authentication`);
    assert.equal((await response.json()).success, false);
  }
});


test('Render liveness endpoint responds without requiring Firebase', async t => {
  const server = app.listen(0);
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once('listening', resolve));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/healthz`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).service, 'agribasket-api');
});

test('login endpoint throttles repeated attempts from one client', async t => {
  const server = app.listen(0);
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/login`;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(response.status, 400);
  }
  const limited = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
});
