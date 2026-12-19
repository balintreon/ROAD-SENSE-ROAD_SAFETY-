#!/usr/bin/env node
'use strict';
/**
 * DEVELOPMENT-ONLY hardware simulator.
 *
 * Sends data shaped exactly like the ESP32 firmware's, but:
 *  - every payload carries source: "simulated"
 *  - the deviceId starts with "SIM-"
 *  - the server rejects it unless ALLOW_SIMULATION=true
 * The dashboard shows simulated data only when you switch the data-source
 * selector to "Simulated", with a visible banner. It is never mixed into
 * hardware statistics.
 *
 * Usage:
 *   API_URL=http://localhost:5000 DEVICE_KEY=<one of DEVICE_API_KEYS> npm run simulate
 *   Options: --scenario=mixed|pothole|speed_breaker|tap|stationary  --rate=10  --interval=1000
 */
require('dotenv').config();

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const API_URL = (process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, '');
const DEVICE_KEY = process.env.DEVICE_KEY || (process.env.DEVICE_API_KEYS || '').split(',')[0];
const DEVICE_ID = args.device || 'SIM-ESP32-01';
const SAMPLE_HZ = Number(args.rate || 50);
const SEND_MS = Number(args.interval || 1000);
const SCENARIO = args.scenario || 'mixed';
const EVENT_EVERY_MS = Number(args.eventEvery || 6000);

if (!DEVICE_KEY) { console.error('Set DEVICE_KEY or DEVICE_API_KEYS'); process.exit(1); }

const boot = Date.now();
const uptime = () => Date.now() - boot;
const noise = (s) => (Math.random() - 0.5) * 2 * s;
let eventCounter = 0;
let buffer = [];
let pendingEvent = null;

// Resting orientation: Z up ≈ 1 g
function base() { return { x: noise(0.02), y: noise(0.02), z: 1 + noise(0.02) }; }

/** Magnitude-deviation profile (g) over time t (ms from trigger) for each scenario. */
function profile(kind, t) {
  switch (kind) {
    case 'pothole': // dip toward free fall, then sharp spike, short
      if (t >= 0 && t < 60) return -0.55 * Math.sin((Math.PI * t) / 60);
      if (t >= 60 && t < 160) return 1.15 * Math.sin((Math.PI * (t - 60)) / 100);
      if (t >= 160 && t < 220) return -0.15 * Math.sin((Math.PI * (t - 160)) / 60);
      return 0;
    case 'speed_breaker': // smooth rise then fall, long
      if (t >= 0 && t < 350) return 0.55 * Math.sin((Math.PI * t) / 350);
      if (t >= 350 && t < 650) return -0.4 * Math.sin((Math.PI * (t - 350)) / 300);
      return 0;
    case 'tap':
      if (t >= 0 && t < 40) return 0.18 * Math.sin((Math.PI * t) / 40);
      return 0;
    default:
      return 0;
  }
}

function sampleAt(kind, t) {
  const b = base();
  const d = kind ? profile(kind, t) : 0;
  return { x: b.x, y: b.y, z: b.z + d, v: kind ? Math.abs(d) > 0.08 : Math.random() < 0.002 };
}

async function post(path, body) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Device-Key': DEVICE_KEY },
    body: JSON.stringify({ ...body, source: 'simulated' }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} → ${res.status} ${text}`);
  return JSON.parse(text);
}

function pickScenario() {
  if (SCENARIO !== 'mixed') return SCENARIO;
  const r = Math.random();
  return r < 0.35 ? 'pothole' : r < 0.65 ? 'speed_breaker' : 'tap';
}

// Routine readings at SAMPLE_HZ, downsampled to 10 Hz for upload (like the firmware)
let activeEvent = null;
setInterval(() => {
  const now = uptime();
  let s;
  if (activeEvent) {
    const t = now - activeEvent.triggerAt;
    s = sampleAt(activeEvent.kind, t);
    activeEvent.samples.push({ t, ...s });
    if (t > 800) { pendingEvent = activeEvent; activeEvent = null; }
  } else s = sampleAt(null, 0);
  if (buffer.length === 0 || now - buffer[buffer.length - 1].uptimeMs >= 100) {
    buffer.push({ uptimeMs: now, accelX: +s.x.toFixed(4), accelY: +s.y.toFixed(4), accelZ: +s.z.toFixed(4), vibration: s.v });
  }
}, 1000 / SAMPLE_HZ);

// Upload loop
setInterval(async () => {
  const readings = buffer.splice(0, buffer.length);
  if (!readings.length) return;
  try {
    await post('/api/sensors/readings', {
      deviceId: DEVICE_ID, deviceName: 'Simulator', firmwareVersion: 'sim-1.0', deviceUptimeMs: uptime(),
      wifi: { rssi: -55, ssid: 'SIMULATED' }, sensors: { mpu6050: true, sw420: true }, queueDepth: 0, freeHeap: 200000,
      readings,
    });
    process.stdout.write('.');
  } catch (e) { console.error('\nreadings:', e.message); }
}, SEND_MS);

// Event generator
if (SCENARIO !== 'stationary') {
  setInterval(() => {
    if (activeEvent) return;
    const kind = pickScenario();
    const triggerAt = uptime();
    // 300 ms of pre-trigger samples
    const pre = [];
    for (let t = -300; t < 0; t += 1000 / SAMPLE_HZ) pre.push({ t, ...sampleAt(null, 0), v: false });
    activeEvent = { kind, triggerAt, samples: pre };
  }, EVENT_EVERY_MS);

  setInterval(async () => {
    if (!pendingEvent) return;
    const ev = pendingEvent; pendingEvent = null;
    eventCounter++;
    const eventId = `${DEVICE_ID}-${boot.toString(36)}-${eventCounter}`;
    try {
      const r = await post('/api/events', {
        eventId, deviceId: DEVICE_ID, trigger: 'sw420', deviceUptimeMs: uptime(), triggerUptimeMs: ev.triggerAt,
        samples: ev.samples.map((s) => ({ t: Math.round(s.t), x: +s.x.toFixed(4), y: +s.y.toFixed(4), z: +s.z.toFixed(4), v: s.v })),
      });
      console.log(`\n[sim:${ev.kind}] ${eventId} → ${r.event.classification} (${r.event.severity})`);
    } catch (e) { console.error('\nevent:', e.message); }
  }, 250);
}

console.log(`Simulating ${DEVICE_ID} → ${API_URL} (scenario=${SCENARIO}). Data is labelled "simulated". Ctrl+C to stop.`);
