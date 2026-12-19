'use strict';
/**
 * Road Sense sensor-based event classifier (no computer vision, no camera).
 *
 * Input: an event window captured by the ESP32 around a trigger — samples
 * before, during and after the SW-420 / acceleration trigger:
 *   [{ t: msRelativeToTrigger, x, y, z, m?, v }]   (x/y/z in g, v = SW-420 HIGH)
 *
 * The algorithm works on the acceleration MAGNITUDE so it does not depend on
 * how the MPU6050 is mounted. Rationale for the rules:
 *  - Ordinary vibration: small deviation from the resting baseline.
 *  - Pothole: the wheel drops (magnitude dips toward free fall) and then hits
 *    the far edge (sharp, short spike). Short active duration.
 *  - Speed breaker: the vehicle is pushed up first (magnitude rises), then
 *    settles down. Longer and smoother; peak is usually moderate.
 *  - Anything that fits none of these cleanly is "uncertain" (never forced
 *    into the pothole class).
 *
 * All thresholds are configurable. No confidence score is produced, because
 * no statistically meaningful confidence model is implemented; instead the
 * classifier returns the measured features and human-readable reasons.
 */

const SATURATION_G = 1.98; // ±2g range on MPU6050 (raw/16384)

function median(values) {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const round = (n, d = 3) => (Number.isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : n);

function normaliseSamples(samples) {
  return samples
    .filter((s) => s && [s.t, s.x, s.y, s.z].every(Number.isFinite))
    .map((s) => ({
      t: s.t,
      x: s.x,
      y: s.y,
      z: s.z,
      m: Number.isFinite(s.m) ? s.m : Math.sqrt(s.x * s.x + s.y * s.y + s.z * s.z),
      v: Boolean(s.v),
    }))
    .sort((a, b) => a.t - b.t);
}

function extractFeatures(rawSamples, thresholds) {
  const samples = normaliseSamples(rawSamples);
  if (samples.length < 3) throw new Error('At least 3 valid samples are required to classify an event');

  const pre = samples.filter((s) => s.t < 0);
  // Baseline = median magnitude before the trigger (resting ≈ 1 g); fallback to whole window.
  let baseline = median((pre.length >= 3 ? pre : samples).map((s) => s.m));
  if (!Number.isFinite(baseline)) baseline = 1;

  let peakPos = -Infinity, tPeakPos = 0, peakNeg = Infinity, tPeakNeg = 0;
  let firstActive = null, lastActive = null;
  let vibrationSamples = 0, energy = 0, saturated = false;
  const peakAxis = { x: 0, y: 0, z: 0 };
  let peakSample = samples[0];

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const dev = s.m - baseline;
    if (dev > peakPos) { peakPos = dev; tPeakPos = s.t; }
    if (dev < peakNeg) { peakNeg = dev; tPeakNeg = s.t; }
    if (Math.abs(dev) > Math.abs(peakSample.m - baseline)) peakSample = s;
    if (Math.abs(dev) >= thresholds.activeDeviationG) {
      if (firstActive === null) firstActive = s.t;
      lastActive = s.t;
    }
    if (s.v) vibrationSamples++;
    for (const a of ['x', 'y', 'z']) {
      if (Math.abs(s[a]) > Math.abs(peakAxis[a])) peakAxis[a] = s[a];
      if (Math.abs(s[a]) >= SATURATION_G) saturated = true;
    }
    if (i > 0) energy += dev * dev * ((s.t - samples[i - 1].t) / 1000);
  }

  const dip = Math.max(0, -peakNeg);
  const peakAbs = Math.max(peakPos, dip);
  const activeDurationMs = firstActive === null ? 0 : lastActive - firstActive;

  return {
    sampleCount: samples.length,
    windowMs: samples[samples.length - 1].t - samples[0].t,
    baselineG: round(baseline),
    peakRiseG: round(Math.max(0, peakPos)),
    peakDipG: round(dip),
    peakDeviationG: round(peakAbs),
    tPeakRiseMs: tPeakPos,
    tPeakDipMs: tPeakNeg,
    dipBeforeRise: dip > 0 && tPeakNeg < tPeakPos,
    riseBeforeDip: peakPos > 0 && tPeakPos < tPeakNeg,
    activeDurationMs,
    vibrationSamples,
    energyG2s: round(energy, 5),
    saturated,
    peakAccelX: round(peakAxis.x),
    peakAccelY: round(peakAxis.y),
    peakAccelZ: round(peakAxis.z),
    peakMagnitude: round(peakSample.m),
    samples,
  };
}

function severityFor(peakDeviationG, th) {
  if (peakDeviationG >= th.severityHighG) return 'high';
  if (peakDeviationG >= th.severityMediumG) return 'medium';
  return 'low';
}

/**
 * @returns {{classification, severity, duration, reasons, features, samples}}
 */
function classifyEvent(rawSamples, thresholds) {
  const th = thresholds;
  const f = extractFeatures(rawSamples, th);
  const { samples, ...features } = f;
  const reasons = [];
  let classification;

  if (f.peakDeviationG < th.normalMaxPeakG) {
    classification = 'normal_vibration';
    reasons.push(`Peak deviation ${f.peakDeviationG} g is below the normal-vibration limit (${th.normalMaxPeakG} g).`);
  } else if (
    f.activeDurationMs >= th.speedBreakerMinDurationMs &&
    f.peakDeviationG <= th.speedBreakerMaxPeakG &&
    f.riseBeforeDip
  ) {
    classification = 'speed_breaker';
    reasons.push(
      `Long active duration ${f.activeDurationMs} ms (≥ ${th.speedBreakerMinDurationMs} ms).`,
      `Moderate peak ${f.peakDeviationG} g (≤ ${th.speedBreakerMaxPeakG} g).`,
      'Magnitude rose before it dipped (up-then-down profile).'
    );
  } else if (
    f.peakDeviationG >= th.potholeMinPeakG &&
    f.activeDurationMs <= th.potholeMaxDurationMs &&
    ((f.dipBeforeRise && f.peakDipG >= th.potholeMinDipG) || f.peakRiseG >= th.potholeStrongPeakG)
  ) {
    classification = 'potential_pothole';
    reasons.push(
      `Sharp peak ${f.peakDeviationG} g (≥ ${th.potholeMinPeakG} g).`,
      `Short active duration ${f.activeDurationMs} ms (≤ ${th.potholeMaxDurationMs} ms).`
    );
    if (f.dipBeforeRise && f.peakDipG >= th.potholeMinDipG)
      reasons.push(`Drop of ${f.peakDipG} g toward free fall before the impact spike.`);
    else reasons.push(`Very strong impact spike ${f.peakRiseG} g (≥ ${th.potholeStrongPeakG} g).`);
  } else {
    classification = 'uncertain';
    reasons.push(
      `Peak ${f.peakDeviationG} g and duration ${f.activeDurationMs} ms do not match the pothole or speed-breaker profile cleanly.`
    );
  }

  if (f.saturated) reasons.push('Note: at least one axis reached the ±2 g sensor limit, so the true peak may be higher.');
  if (f.vibrationSamples === 0) reasons.push('SW-420 did not report vibration inside this window (acceleration trigger only).');

  const severity = classification === 'normal_vibration' ? 'none' : severityFor(f.peakDeviationG, th);
  return { classification, severity, duration: f.activeDurationMs, reasons, features, samples };
}

module.exports = { classifyEvent, extractFeatures, median };
