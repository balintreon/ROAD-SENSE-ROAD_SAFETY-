'use strict';
/**
 * HTTP + Socket.IO smoke tests that do NOT need MongoDB.
 * They verify security behaviour (auth, device keys, validation, simulation
 * gating) and that the API reports the database as unavailable (503) rather
 * than crashing. Database-backed behaviour is covered by
 * `npm run test:integration` against a real MongoDB Atlas instance.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-1234';
process.env.DEVICE_API_KEYS = 'device-key-abc';
process.env.ALLOW_SIMULATION = 'false';
process.env.READING_TTL_DAYS = '0';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const jwt = require('jsonwebtoken');
const { io: ioc } = require('socket.io-client');
const { createApp } = require('../src/app');
const { initSockets } = require('../src/sockets');

let server, base;
test.before(async () => {
  server = http.createServer(createApp());
  initSockets(server);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }));

const req = (path, opts = {}) =>
  fetch(base + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
const token = jwt.sign({ sub: 'x', username: 'tester', role: 'admin' }, process.env.JWT_SECRET);
const reading = { deviceId: 'ROAD-SENSE-ESP32-01', accelX: 0.1, accelY: 0, accelZ: 1, vibration: false };

test('health reports database disconnected with 503', async () => {
  const r = await req('/api/health');
  assert.equal(r.status, 503);
  const j = await r.json();
  assert.equal(j.database, 'disconnected');
  assert.equal(j.simulationEnabled, false);
});

test('dashboard routes require a JWT', async () => {
  for (const p of ['/api/dashboard/stats', '/api/events', '/api/sensors/latest', '/api/device/status']) {
    assert.equal((await req(p)).status, 401, p);
  }
  assert.equal((await req('/api/events', { headers: { Authorization: 'Bearer nonsense' } })).status, 401);
});

test('device ingestion rejects missing / wrong device key', async () => {
  const body = JSON.stringify(reading);
  assert.equal((await req('/api/sensors/readings', { method: 'POST', body })).status, 401);
  assert.equal((await req('/api/sensors/readings', { method: 'POST', body, headers: { 'X-Device-Key': 'wrong' } })).status, 401);
});

test('device ingestion validates payloads before touching the database', async () => {
  const r = await req('/api/sensors/readings', {
    method: 'POST', headers: { 'X-Device-Key': 'device-key-abc' },
    body: JSON.stringify({ ...reading, accelX: 'NaN' }),
  });
  assert.equal(r.status, 400);
  assert.ok((await r.json()).details.some((d) => d.includes('accelX')));
});

test('malformed JSON → 400', async () => {
  const r = await req('/api/sensors/readings', { method: 'POST', headers: { 'X-Device-Key': 'device-key-abc' }, body: '{bad' });
  assert.equal(r.status, 400);
});

test('simulated data is refused when ALLOW_SIMULATION is off, and SIM- prefix is reserved', async () => {
  const h = { 'X-Device-Key': 'device-key-abc' };
  let r = await req('/api/sensors/readings', { method: 'POST', headers: h, body: JSON.stringify({ ...reading, deviceId: 'SIM-1', source: 'simulated' }) });
  assert.equal(r.status, 403);
  r = await req('/api/sensors/readings', { method: 'POST', headers: h, body: JSON.stringify({ ...reading, deviceId: 'SIM-1' }) });
  assert.equal(r.status, 400);
});

test('valid reading with DB down → 503 (not a crash)', async () => {
  const r = await req('/api/sensors/readings', { method: 'POST', headers: { 'X-Device-Key': 'device-key-abc' }, body: JSON.stringify(reading) });
  assert.equal(r.status, 503);
});

test('login validates input', async () => {
  const r = await req('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier: 'a' }) });
  assert.equal(r.status, 400);
});

test('threshold updates require admin (and report DB unavailable rather than crashing)', async () => {
  const viewerTok = jwt.sign({ sub: 'y', username: 'v', role: 'viewer' }, process.env.JWT_SECRET);
  let r = await req('/api/settings/thresholds', { method: 'PUT', headers: { Authorization: `Bearer ${viewerTok}` }, body: JSON.stringify({ thresholds: {} }) });
  assert.equal(r.status, 403);
  r = await req('/api/settings/thresholds', { method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ thresholds: { normalMaxPeakG: 0.3 } }) });
  assert.equal(r.status, 503);
});

test('unknown routes → 404 JSON', async () => {
  const r = await req('/api/nope');
  assert.equal(r.status, 404);
});

test('Socket.IO rejects unauthenticated clients and accepts a valid JWT', async () => {
  const bad = ioc(base, { auth: {}, transports: ['websocket'], reconnection: false });
  const badErr = await new Promise((res) => bad.on('connect_error', (e) => res(e.message)));
  assert.equal(badErr, 'unauthorized');
  bad.close();

  const good = ioc(base, { auth: { token }, transports: ['websocket'], reconnection: false });
  const hello = await new Promise((res, rej) => { good.on('server:hello', res); good.on('connect_error', rej); });
  assert.ok(hello.serverTime);
  good.close();
});
