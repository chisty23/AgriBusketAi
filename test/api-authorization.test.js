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



test('registration rejects unsupported schedule and delivery areas before creating accounts', async t => {
  const server = app.listen(0);
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/profile`;
  const base = {
    email: 'customer@example.com',
    password: 'ValidPassword123',
    full_name: 'Test Customer',
    phone: '01700000000',
    delivery_address: 'House 1, Dhaka',
    delivery_schedule: 'Weekly',
    delivery_area: 'Mirpur 10'
  };

  const badSchedule = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...base, delivery_schedule: 'Every day' })
  });
  assert.equal(badSchedule.status, 400);
  assert.match((await badSchedule.json()).message, /Delivery schedule/);

  const badArea = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...base, delivery_area: 'Somewhere else' })
  });
  assert.equal(badArea.status, 400);
  assert.match((await badArea.json()).message, /delivery area/i);

  const badPlan = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...base, subscription_plan: 'Unlimited free box' })
  });
  assert.equal(badPlan.status, 400);
  assert.match((await badPlan.json()).message, /subscription box/i);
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
