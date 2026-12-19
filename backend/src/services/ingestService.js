'use strict';
/**
 * Pure helpers that normalise and validate ESP32 payloads. Kept free of
 * database calls so they can be unit-tested.
 */
const { resolveTimestamp } = require('../utils/time');

const MAX_READINGS_PER_REQUEST = 200;
const MAX_EVENT_SAMPLES = 800;
const ACCEL_LIMIT_G = 16; // MPU6050 max range is ±16 g

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const toBool = (v) => v === true || v === 1 || v === '1' || v === 'true' || v === 'HIGH';
const r4 = (n) => Math.round(n * 10000) / 10000;

function checkAccel(obj, prefix, errors) {
  for (const k of ['accelX', 'accelY', 'accelZ']) {
    if (!isNum(obj[k])) errors.push(`${prefix}${k} must be a number`);
    else if (Math.abs(obj[k]) > ACCEL_LIMIT_G) errors.push(`${prefix}${k} out of range (±${ACCEL_LIMIT_G} g)`);
  }
}

/**
 * Accepts either the flat single-reading format from the spec:
 *   { deviceId, accelX, accelY, accelZ, magnitude, vibration, timestamp }
 * or the batched envelope the firmware sends:
 *   { deviceId, deviceUptimeMs, wifi, sensors, firmwareVersion, readings: [{ uptimeMs, accelX, ... }] }
 */
function normaliseReadingsPayload(body, receivedAt = Date.now()) {
  const errors = [];
  if (!body || typeof body !== 'object') return { errors: ['Body must be a JSON object'] };
  const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
  if (!/^[A-Za-z0-9_.:-]{3,64}$/.test(deviceId)) errors.push('deviceId must be 3-64 chars of letters, digits, _ . : -');

  // An empty `readings` array is a heartbeat (e.g. MPU6050 down): telemetry only, nothing stored.
  const list = Array.isArray(body.readings) ? body.readings : [body];
  if (list.length > MAX_READINGS_PER_REQUEST) errors.push(`At most ${MAX_READINGS_PER_REQUEST} readings per request`);
  const deviceUptimeMs = isNum(body.deviceUptimeMs) ? body.deviceUptimeMs : undefined;

  const readings = [];
  list.slice(0, MAX_READINGS_PER_REQUEST).forEach((r, i) => {
    const prefix = Array.isArray(body.readings) ? `readings[${i}].` : '';
    const before = errors.length;
    if (!r || typeof r !== 'object') { errors.push(`${prefix}must be an object`); return; }
    checkAccel(r, prefix, errors);
    if (r.vibration === undefined) errors.push(`${prefix}vibration is required`);
    if (errors.length > before) return;
    const magnitude = Math.sqrt(r.accelX ** 2 + r.accelY ** 2 + r.accelZ ** 2); // always recomputed server-side
    const { date, timeSource } = resolveTimestamp({ timestamp: r.timestamp, uptimeMs: r.uptimeMs }, deviceUptimeMs, receivedAt);
    readings.push({
      deviceId,
      accelX: r4(r.accelX),
      accelY: r4(r.accelY),
      accelZ: r4(r.accelZ),
      magnitude: r4(magnitude),
      vibration: toBool(r.vibration),
      timestamp: date,
      timeSource,
      deviceUptimeMs: isNum(r.uptimeMs) ? r.uptimeMs : undefined,
    });
  });

  const telemetry = {
    name: typeof body.deviceName === 'string' ? body.deviceName.slice(0, 64) : undefined,
    firmwareVersion: typeof body.firmwareVersion === 'string' ? body.firmwareVersion.slice(0, 32) : undefined,
    deviceUptimeMs,
    freeHeap: isNum(body.freeHeap) ? body.freeHeap : undefined,
    queueDepth: isNum(body.queueDepth) ? body.queueDepth : undefined,
    droppedEvents: isNum(body.droppedEvents) ? body.droppedEvents : undefined,
    timeSynced: typeof body.timeSynced === 'boolean' ? body.timeSynced : undefined,
    wifi: body.wifi && typeof body.wifi === 'object' ? body.wifi : undefined,
    sensors: body.sensors && typeof body.sensors === 'object' ? body.sensors : undefined,
  };
  return { errors, deviceId, readings, telemetry };
}

/**
 * Event window payload:
 * { eventId, deviceId, trigger, deviceUptimeMs, triggerUptimeMs, timestamp?,
 *   samples: [{ t, x, y, z, v }] }   // t = ms relative to trigger
 */
function normaliseEventPayload(body, receivedAt = Date.now()) {
  const errors = [];
  if (!body || typeof body !== 'object') return { errors: ['Body must be a JSON object'] };
  const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
  if (!/^[A-Za-z0-9_.:-]{3,64}$/.test(deviceId)) errors.push('deviceId is invalid');
  const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
  if (!/^[A-Za-z0-9_.:-]{6,96}$/.test(eventId)) errors.push('eventId must be 6-96 chars of letters, digits, _ . : -');
  const trigger = ['sw420', 'accel', 'both'].includes(body.trigger) ? body.trigger : 'sw420';
  if (!Array.isArray(body.samples)) errors.push('samples must be an array');
  else if (body.samples.length < 3) errors.push('samples must contain at least 3 entries');
  else if (body.samples.length > MAX_EVENT_SAMPLES) errors.push(`samples may contain at most ${MAX_EVENT_SAMPLES} entries`);

  const samples = [];
  if (Array.isArray(body.samples) && errors.length === 0) {
    body.samples.forEach((s, i) => {
      if (!s || !isNum(s.t) || !isNum(s.x) || !isNum(s.y) || !isNum(s.z)) { errors.push(`samples[${i}] needs numeric t, x, y, z`); return; }
      if ([s.x, s.y, s.z].some((v) => Math.abs(v) > ACCEL_LIMIT_G)) { errors.push(`samples[${i}] acceleration out of range`); return; }
      samples.push({ t: s.t, x: r4(s.x), y: r4(s.y), z: r4(s.z), v: toBool(s.v) });
    });
  }
  const deviceUptimeMs = isNum(body.deviceUptimeMs) ? body.deviceUptimeMs : undefined;
  const { date, timeSource } = resolveTimestamp(
    { timestamp: body.timestamp, uptimeMs: isNum(body.triggerUptimeMs) ? body.triggerUptimeMs : undefined },
    deviceUptimeMs,
    receivedAt
  );
  return { errors, deviceId, eventId, trigger, samples, timestamp: date, timeSource, deviceUptimeMs };
}

module.exports = { normaliseReadingsPayload, normaliseEventPayload, MAX_READINGS_PER_REQUEST, MAX_EVENT_SAMPLES };
