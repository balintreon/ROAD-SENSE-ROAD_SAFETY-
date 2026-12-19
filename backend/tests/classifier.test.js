'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyEvent, extractFeatures } = require('../src/services/classifier');
const { DEFAULT_THRESHOLDS: TH } = require('../src/config/thresholds');

/** Build an event window: 300 ms before trigger, then a magnitude-deviation profile, at 100 Hz. */
function windowFrom(profile, { pre = 300, post = 700, noise = 0.01 } = {}) {
  const out = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * noise;
  for (let t = -pre; t <= post; t += 10) {
    const d = t >= 0 ? profile(t) : 0;
    out.push({ t, x: rnd(), y: rnd(), z: 1 + d + rnd(), v: Math.abs(d) > 0.08 });
  }
  return out;
}

const pothole = (t) =>
  t < 60 ? -0.55 * Math.sin((Math.PI * t) / 60) : t < 160 ? 1.15 * Math.sin((Math.PI * (t - 60)) / 100) : 0;
const speedBreaker = (t) =>
  t < 350 ? 0.55 * Math.sin((Math.PI * t) / 350) : t < 650 ? -0.4 * Math.sin((Math.PI * (t - 350)) / 300) : 0;
const tap = (t) => (t < 40 ? 0.18 * Math.sin((Math.PI * t) / 40) : 0);
const bigSpikeNoDip = (t) => (t < 80 ? 1.5 * Math.sin((Math.PI * t) / 80) : 0);
const ambiguous = (t) => (t < 500 ? 0.7 * Math.sin((Math.PI * t) / 500) * (t < 250 ? -1 : 1) : 0);

test('pothole-like profile (dip then sharp spike) → potential_pothole', () => {
  const r = classifyEvent(windowFrom(pothole), TH);
  assert.equal(r.classification, 'potential_pothole');
  assert.ok(['medium', 'high'].includes(r.severity));
  assert.ok(r.features.dipBeforeRise);
});

test('speed-breaker-like profile (long rise then fall) → speed_breaker', () => {
  const r = classifyEvent(windowFrom(speedBreaker), TH);
  assert.equal(r.classification, 'speed_breaker');
  assert.ok(r.duration >= TH.speedBreakerMinDurationMs);
});

test('gentle tap → normal_vibration with severity none', () => {
  const r = classifyEvent(windowFrom(tap), TH);
  assert.equal(r.classification, 'normal_vibration');
  assert.equal(r.severity, 'none');
});

test('every SW-420 trigger is NOT a pothole: stationary window with vibration flag stays normal', () => {
  const w = windowFrom(() => 0).map((s) => ({ ...s, v: true }));
  assert.equal(classifyEvent(w, TH).classification, 'normal_vibration');
});

test('very strong short spike without dip → potential_pothole (strong-peak rule)', () => {
  const r = classifyEvent(windowFrom(bigSpikeNoDip), TH);
  assert.equal(r.classification, 'potential_pothole');
  assert.equal(r.severity, 'high');
});

test('long dip-first event of moderate size → uncertain (never forced into pothole)', () => {
  assert.equal(classifyEvent(windowFrom(ambiguous), TH).classification, 'uncertain');
});

test('thresholds are honoured: raising normalMaxPeakG turns the pothole into normal', () => {
  const r = classifyEvent(windowFrom(pothole), { ...TH, normalMaxPeakG: 2.5, potholeMinPeakG: 3 });
  assert.equal(r.classification, 'normal_vibration');
});

test('saturation at ±2 g is flagged', () => {
  const w = windowFrom(pothole);
  w[45].z = 2.0;
  const f = extractFeatures(w, TH);
  assert.equal(f.saturated, true);
});

test('magnitude is computed when not supplied and baseline ≈ 1 g at rest', () => {
  const f = extractFeatures(windowFrom(tap), TH);
  assert.ok(Math.abs(f.baselineG - 1) < 0.05);
});

test('rejects windows with fewer than 3 valid samples', () => {
  assert.throws(() => classifyEvent([{ t: 0, x: 0, y: 0, z: 1 }], TH));
});
