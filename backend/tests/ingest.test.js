'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normaliseReadingsPayload, normaliseEventPayload } = require('../src/services/ingestService');
const { resolveTimestamp } = require('../src/utils/time');

test('accepts the flat single-reading format from the spec and recomputes magnitude', () => {
  const r = normaliseReadingsPayload({
    deviceId: 'ROAD-SENSE-ESP32-01', accelX: 0.792, accelY: 0.125, accelZ: 0.712, magnitude: 99, vibration: true,
    timestamp: new Date().toISOString(),
  });
  assert.deepEqual(r.errors, []);
  assert.equal(r.readings.length, 1);
  assert.equal(r.readings[0].magnitude, 1.0723); // not the bogus 99 supplied
  assert.equal(r.readings[0].timeSource, 'device_ntp');
});

test('accepts the firmware batch envelope and derives time from uptime', () => {
  const now = 1_700_000_000_000;
  const r = normaliseReadingsPayload({
    deviceId: 'ROAD-SENSE-ESP32-01', deviceUptimeMs: 10_000,
    readings: [{ uptimeMs: 9_000, accelX: 0, accelY: 0, accelZ: 1, vibration: 0 }, { uptimeMs: 9_900, accelX: 0, accelY: 0, accelZ: 1, vibration: 1 }],
  }, now);
  assert.deepEqual(r.errors, []);
  assert.equal(r.readings[0].timestamp.getTime(), now - 1000);
  assert.equal(r.readings[1].vibration, true);
  assert.equal(r.readings[0].timeSource, 'uptime_offset');
});

test('rejects bad device ids, missing fields and out-of-range values', () => {
  assert.ok(normaliseReadingsPayload({ deviceId: 'x', accelX: 0, accelY: 0, accelZ: 1, vibration: true }).errors.length);
  assert.ok(normaliseReadingsPayload({ deviceId: 'DEV-1', accelX: 'a', accelY: 0, accelZ: 1, vibration: true }).errors.length);
  assert.ok(normaliseReadingsPayload({ deviceId: 'DEV-1', accelX: 40, accelY: 0, accelZ: 1, vibration: true }).errors.length);
  assert.ok(normaliseReadingsPayload({ deviceId: 'DEV-1', accelX: 0, accelY: 0, accelZ: 1 }).errors.length);
});

test('empty readings array is accepted as a heartbeat', () => {
  const r = normaliseReadingsPayload({ deviceId: 'DEV-1', readings: [], sensors: { mpu6050: false, sw420: true } });
  assert.deepEqual(r.errors, []);
  assert.equal(r.readings.length, 0);
  assert.equal(r.telemetry.sensors.mpu6050, false);
});

test('threshold patch validation rejects unknown keys and out-of-range values', () => {
  const { validateThresholdPatch, crossCheck } = require('../src/services/settingsService');
  const { DEFAULT_THRESHOLDS } = require('../src/config/thresholds');
  assert.ok(validateThresholdPatch({ bogus: 1 }).errors.length);
  assert.ok(validateThresholdPatch({ normalMaxPeakG: 99 }).errors.length);
  assert.deepEqual(validateThresholdPatch({ normalMaxPeakG: 0.4 }).clean, { normalMaxPeakG: 0.4 });
  assert.ok(crossCheck({ ...DEFAULT_THRESHOLDS, severityHighG: 0.5, severityMediumG: 0.8 }).length);
});

test('event payload validation', () => {
  const ok = normaliseEventPayload({
    eventId: 'DEV-1-abc-1', deviceId: 'DEV-1', trigger: 'sw420', deviceUptimeMs: 5000, triggerUptimeMs: 4000,
    samples: [{ t: -10, x: 0, y: 0, z: 1, v: 0 }, { t: 0, x: 0, y: 0, z: 1.5, v: 1 }, { t: 10, x: 0, y: 0, z: 1, v: 0 }],
  });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.samples.length, 3);
  assert.ok(normaliseEventPayload({ eventId: 'x', deviceId: 'DEV-1', samples: [] }).errors.length);
  assert.ok(normaliseEventPayload({ eventId: 'DEV-1-abc-1', deviceId: 'DEV-1', samples: [{ t: 0 }, {}, {}] }).errors.length);
});

test('implausible device timestamps fall back safely', () => {
  const now = Date.now();
  const r = resolveTimestamp({ timestamp: '1970-01-01T00:00:10Z' }, undefined, now);
  assert.equal(r.timeSource, 'server_receive');
  assert.equal(r.date.getTime(), now);
});
