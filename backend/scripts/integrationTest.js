#!/usr/bin/env node
'use strict';
/**
 * End-to-end test against a RUNNING Road Sense backend connected to MongoDB.
 * It uses SIMULATED data only (deviceId "SIM-ITEST-…", source "simulated"),
 * so your hardware statistics are never polluted. The server must therefore
 * have ALLOW_SIMULATION=true while you run this (e.g. on your laptop).
 *
 *   API_URL=http://localhost:5000 DEVICE_KEY=... ADMIN_IDENTIFIER=admin ADMIN_PASSWORD=... npm run test:integration
 */
require('dotenv').config();
const { io } = require('socket.io-client');

const API = (process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, '');
const KEY = process.env.DEVICE_KEY || (process.env.DEVICE_API_KEYS || '').split(',')[0];
const ID = process.env.ADMIN_IDENTIFIER || process.env.ADMIN_USERNAME;
const PW = process.env.ADMIN_PASSWORD;
const DEVICE = `SIM-ITEST-${Date.now().toString(36)}`;

let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log(`  ✔ ${name}`); }
  catch (e) { failed++; console.log(`  ✖ ${name}\n      ${e.message}`); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
async function call(path, { method = 'GET', body, token, device } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (device) headers['X-Device-Key'] = KEY;
  const r = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json };
}
function eventWindow(kind) {
  const s = [];
  for (let t = -300; t <= 700; t += 10) {
    let d = 0;
    if (t >= 0 && kind === 'pothole') d = t < 60 ? -0.55 * Math.sin((Math.PI * t) / 60) : t < 160 ? 1.15 * Math.sin((Math.PI * (t - 60)) / 100) : 0;
    if (t >= 0 && kind === 'speed_breaker') d = t < 350 ? 0.55 * Math.sin((Math.PI * t) / 350) : t < 650 ? -0.4 * Math.sin((Math.PI * (t - 350)) / 300) : 0;
    if (t >= 0 && kind === 'tap') d = t < 40 ? 0.18 * Math.sin((Math.PI * t) / 40) : 0;
    s.push({ t, x: 0.01, y: -0.01, z: 1 + d, v: Math.abs(d) > 0.08 });
  }
  return s;
}

(async () => {
  if (!KEY || !ID || !PW) { console.error('Set DEVICE_KEY, ADMIN_IDENTIFIER and ADMIN_PASSWORD'); process.exit(1); }
  console.log(`Road Sense integration test → ${API}\n`);
  let token, socket;
  const received = { reading: 0, event: 0, device: 0 };

  await check('health: database connected', async () => {
    const r = await call('/api/health');
    assert(r.status === 200 && r.json.database === 'connected', JSON.stringify(r.json));
    assert(r.json.simulationEnabled, 'Server must run with ALLOW_SIMULATION=true for this test');
  });
  await check('login with admin account', async () => {
    const r = await call('/api/auth/login', { method: 'POST', body: { identifier: ID, password: PW } });
    assert(r.status === 200 && r.json.token, `status ${r.status}: ${JSON.stringify(r.json)}`);
    token = r.json.token;
  });
  await check('wrong password rejected', async () => {
    const r = await call('/api/auth/login', { method: 'POST', body: { identifier: ID, password: PW + 'x' } });
    assert(r.status === 401, `status ${r.status}`);
  });
  await check('Socket.IO connects with JWT', async () => {
    socket = io(API, { auth: { token }, transports: ['websocket'] });
    socket.on('reading:new', (p) => { if (p.deviceId === DEVICE) received.reading++; });
    socket.on('event:new', (p) => { if (p.deviceId === DEVICE) received.event++; });
    socket.on('device:status', (p) => { if (p.deviceId === DEVICE) received.device++; });
    await new Promise((res, rej) => { socket.on('connect', res); socket.on('connect_error', rej); setTimeout(() => rej(new Error('timeout')), 8000); });
  });
  await check('device key required for ingestion', async () => {
    const r = await fetch(API + '/api/sensors/readings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert(r.status === 401, `status ${r.status}`);
  });
  await check('POST /api/sensors/readings stores a batch', async () => {
    const readings = Array.from({ length: 10 }, (_, i) => ({ uptimeMs: 1000 + i * 100, accelX: 0.01, accelY: 0, accelZ: 1 + i * 0.001, vibration: i === 5 }));
    const r = await call('/api/sensors/readings', { method: 'POST', device: true, body: { deviceId: DEVICE, source: 'simulated', deviceUptimeMs: 2000, readings, sensors: { mpu6050: true, sw420: true }, wifi: { rssi: -60 } } });
    assert(r.status === 201 && r.json.stored === 10, JSON.stringify(r.json));
  });
  await check('invalid reading rejected with 400', async () => {
    const r = await call('/api/sensors/readings', { method: 'POST', device: true, body: { deviceId: DEVICE, source: 'simulated', accelX: 'x' } });
    assert(r.status === 400, `status ${r.status}`);
  });
  await check('GET /api/sensors/latest returns the new reading', async () => {
    const r = await call(`/api/sensors/latest?source=simulated&deviceId=${DEVICE}`, { token });
    assert(r.json.reading && r.json.reading.deviceId === DEVICE, JSON.stringify(r.json));
    assert(Math.abs(r.json.reading.magnitude - Math.hypot(r.json.reading.accelX, r.json.reading.accelY, r.json.reading.accelZ)) < 0.001, 'magnitude mismatch');
  });
  await check('history query works', async () => {
    const r = await call(`/api/sensors/history?source=simulated&deviceId=${DEVICE}&limit=50`, { token });
    assert(r.json.count === 10, `count ${r.json.count}`);
  });

  const ids = {};
  for (const kind of ['pothole', 'speed_breaker', 'tap']) {
    await check(`event classified: ${kind}`, async () => {
      ids[kind] = `${DEVICE}-${kind}`;
      const r = await call('/api/events', { method: 'POST', device: true, body: { eventId: ids[kind], deviceId: DEVICE, source: 'simulated', trigger: 'sw420', deviceUptimeMs: 5000, triggerUptimeMs: 4000, samples: eventWindow(kind) } });
      assert(r.status === 201, `status ${r.status} ${JSON.stringify(r.json)}`);
      const expect = { pothole: 'potential_pothole', speed_breaker: 'speed_breaker', tap: 'normal_vibration' }[kind];
      assert(r.json.event.classification === expect, `got ${r.json.event.classification}`);
    });
  }
  await check('duplicate eventId is not stored twice', async () => {
    const r = await call('/api/events', { method: 'POST', device: true, body: { eventId: ids.pothole, deviceId: DEVICE, source: 'simulated', samples: eventWindow('pothole') } });
    assert(r.status === 200 && r.json.duplicate === true, JSON.stringify(r.json));
  });
  await check('event detail includes captured samples and reasons', async () => {
    const r = await call(`/api/events/${ids.pothole}`, { token });
    assert(r.json.event.sensorReadings.length > 50 && r.json.event.reasons.length, 'missing samples/reasons');
  });
  await check('email skipped for simulated data', async () => {
    await new Promise((r) => setTimeout(r, 500));
    const r = await call(`/api/events/${ids.pothole}`, { token });
    assert(r.json.event.email?.status === 'skipped', JSON.stringify(r.json.event.email));
  });
  await check('review status can be updated', async () => {
    const r = await call(`/api/events/${ids.pothole}/review`, { method: 'PATCH', token, body: { reviewStatus: 'confirmed', reviewNote: 'integration test' } });
    assert(r.status === 200 && r.json.event.reviewStatus === 'confirmed', JSON.stringify(r.json));
  });
  await check('events list: filter + search + pagination', async () => {
    const r = await call(`/api/events?source=simulated&search=${DEVICE}&classification=potential_pothole&limit=1&page=1`, { token });
    assert(r.json.total === 1 && r.json.items[0].eventId === ids.pothole, JSON.stringify(r.json));
  });
  await check('dashboard stats count simulated events separately', async () => {
    const sim = await call('/api/dashboard/stats?source=simulated', { token });
    assert(sim.json.totals.potential_pothole >= 1, JSON.stringify(sim.json.totals));
    const hw = await call('/api/dashboard/stats?source=hardware', { token });
    assert(!hw.json.recentEvents.some((e) => e.deviceId === DEVICE), 'simulated event leaked into hardware stats');
  });
  await check('analytics endpoint responds', async () => {
    const r = await call('/api/analytics?source=simulated&range=24h', { token });
    assert(r.status === 200 && r.json.total >= 3, JSON.stringify(r.json).slice(0, 200));
  });
  await check('device shows online, with reported telemetry', async () => {
    const r = await call('/api/device/status?source=simulated', { token });
    const d = r.json.devices.find((x) => x.deviceId === DEVICE);
    assert(d && d.connectionStatus === 'online' && d.wifi.rssi === -60, JSON.stringify(d));
  });
  await check('Socket.IO delivered reading, event and device updates', async () => {
    await new Promise((r) => setTimeout(r, 500));
    assert(received.reading >= 1 && received.event >= 3 && received.device >= 1, JSON.stringify(received));
  });
  await check('calibration session labels events and evaluation runs', async () => {
    let r = await call('/api/calibration/start', { method: 'POST', token, body: { label: 'pothole', deviceId: DEVICE } });
    assert(r.status === 200, JSON.stringify(r.json));
    r = await call('/api/events', { method: 'POST', device: true, body: { eventId: `${DEVICE}-cal1`, deviceId: DEVICE, source: 'simulated', samples: eventWindow('pothole') } });
    assert(r.json.event.calibrationLabel === 'pothole', 'event not labelled');
    r = await call('/api/calibration/stop', { method: 'POST', token });
    assert(r.status === 200, JSON.stringify(r.json));
    r = await call('/api/calibration/evaluate', { token });
    assert(r.json.evaluatedSamples >= 1, JSON.stringify(r.json));
  });
  console.log(`\n  Waiting ${'offline timeout'} to verify the device goes offline…`);
  await check('device goes offline after the timeout without data', async () => {
    const h = await call('/api/health');
    await new Promise((r) => setTimeout(r, h.json.offlineTimeoutMs + 4000));
    const r = await call('/api/device/status?source=simulated', { token });
    const d = r.json.devices.find((x) => x.deviceId === DEVICE);
    assert(d.connectionStatus === 'offline', d.connectionStatus);
  });

  socket?.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
