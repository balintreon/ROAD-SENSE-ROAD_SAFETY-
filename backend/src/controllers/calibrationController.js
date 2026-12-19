'use strict';
/**
 * Calibration / testing mode.
 *
 * 1. Admin starts a session with a label (stationary, gentle_tap,
 *    strong_impact, speed_breaker, pothole).
 * 2. While active, every event captured by the device is stored with that
 *    label (excluded from dashboard stats and email alerts).
 *    For 'stationary', routine readings during the session are summarised
 *    into a noise sample when the session stops.
 * 3. The summary shows measured feature ranges per label, and the evaluation
 *    re-runs the CURRENT thresholds over all labelled samples to report how
 *    many agree with their label. That is the only accuracy figure the
 *    system reports, and it is measured, not assumed.
 */
const CalibrationSample = require('../models/CalibrationSample');
const DetectionEvent = require('../models/DetectionEvent');
const SensorReading = require('../models/SensorReading');
const { CALIBRATION_LABELS } = require('../models/CalibrationSample');
const { getSettingsDoc, getThresholds, invalidate } = require('../services/settingsService');
const { classifyEvent } = require('../services/classifier');
const { emit } = require('../sockets');
const { HttpError } = require('../utils/errors');

// What the classifier SHOULD output for each label (null = informational only)
const EXPECTED = {
  gentle_tap: 'normal_vibration',
  speed_breaker: 'speed_breaker',
  pothole: 'potential_pothole',
  strong_impact: null,
  stationary: null,
};

async function getState(_req, res) {
  const doc = await getSettingsDoc();
  const counts = await CalibrationSample.aggregate([{ $group: { _id: '$label', n: { $sum: 1 } } }]);
  res.json({
    active: doc.calibration?.activeLabel ? doc.calibration : null,
    labels: CALIBRATION_LABELS,
    expected: EXPECTED,
    counts: Object.fromEntries(CALIBRATION_LABELS.map((l) => [l, counts.find((c) => c._id === l)?.n || 0])),
  });
}

async function start(req, res) {
  const doc = await getSettingsDoc();
  if (doc.calibration?.activeLabel) throw new HttpError(409, `A "${doc.calibration.activeLabel}" session is already running. Stop it first.`);
  doc.calibration = { activeLabel: req.body.label, deviceId: req.body.deviceId || null, startedAt: new Date(), startedBy: req.user.username };
  await doc.save();
  invalidate();
  emit('calibration:state', { active: doc.calibration });
  res.json({ active: doc.calibration });
}

async function stop(_req, res) {
  const doc = await getSettingsDoc();
  const cal = doc.calibration;
  if (!cal?.activeLabel) throw new HttpError(409, 'No calibration session is running');
  let stationarySample = null;

  if (cal.activeLabel === 'stationary') {
    const filter = { timestamp: { $gte: cal.startedAt, $lte: new Date() } };
    if (cal.deviceId) filter.deviceId = cal.deviceId;
    const readings = await SensorReading.find(filter).select('magnitude vibration source deviceId').lean();
    if (readings.length >= 5) {
      const mags = readings.map((r) => r.magnitude);
      const mean = mags.reduce((a, b) => a + b, 0) / mags.length;
      const std = Math.sqrt(mags.reduce((a, b) => a + (b - mean) ** 2, 0) / mags.length);
      const maxDev = Math.max(...mags.map((m) => Math.abs(m - mean)));
      stationarySample = await CalibrationSample.create({
        label: 'stationary', kind: 'stationary_window', deviceId: cal.deviceId || readings[0].deviceId,
        windowStart: cal.startedAt, windowEnd: new Date(), readingCount: readings.length, source: readings[0].source,
        features: {
          meanMagnitudeG: +mean.toFixed(4), stdMagnitudeG: +std.toFixed(4), maxDeviationG: +maxDev.toFixed(4),
          vibrationReadings: readings.filter((r) => r.vibration).length,
        },
      });
    }
  }
  doc.calibration = { activeLabel: null, deviceId: null, startedAt: null, startedBy: null };
  await doc.save();
  invalidate();
  emit('calibration:state', { active: null });
  res.json({ active: null, stationarySample, note: cal.activeLabel === 'stationary' && !stationarySample ? 'Fewer than 5 readings were received during the session; nothing stored.' : undefined });
}

async function listSamples(req, res) {
  const filter = req.query.label ? { label: req.query.label } : {};
  const samples = await CalibrationSample.find(filter).sort({ createdAt: -1 }).limit(300).lean();
  res.json({ samples });
}

async function deleteSample(req, res) {
  const s = await CalibrationSample.findByIdAndDelete(req.params.id);
  if (!s) throw new HttpError(404, 'Sample not found');
  if (s.eventId) await DetectionEvent.deleteOne({ eventId: s.eventId, calibrationLabel: { $ne: null } });
  res.status(204).end();
}

function stats(values) {
  const v = values.filter(Number.isFinite);
  if (!v.length) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return { n: v.length, min: +Math.min(...v).toFixed(3), max: +Math.max(...v).toFixed(3), mean: +mean.toFixed(3) };
}

async function summary(_req, res) {
  const samples = await CalibrationSample.find({}).lean();
  const out = {};
  for (const label of CALIBRATION_LABELS) {
    const s = samples.filter((x) => x.label === label);
    if (label === 'stationary') {
      out[label] = {
        count: s.length,
        maxDeviationG: stats(s.map((x) => x.features?.maxDeviationG)),
        stdMagnitudeG: stats(s.map((x) => x.features?.stdMagnitudeG)),
      };
    } else {
      out[label] = {
        count: s.length,
        peakDeviationG: stats(s.map((x) => x.features?.peakDeviationG)),
        activeDurationMs: stats(s.map((x) => x.features?.activeDurationMs)),
        peakDipG: stats(s.map((x) => x.features?.peakDipG)),
        dipBeforeRiseRatio: s.length ? +(s.filter((x) => x.features?.dipBeforeRise).length / s.length).toFixed(2) : null,
      };
    }
  }
  res.json({ summary: out });
}

/** Re-classify every labelled event sample with the current thresholds. */
async function evaluate(_req, res) {
  const thresholds = await getThresholds();
  const samples = await CalibrationSample.find({ kind: 'event' }).lean();
  const events = await DetectionEvent.find({ eventId: { $in: samples.map((s) => s.eventId) } }).select('eventId sensorReadings').lean();
  const byId = new Map(events.map((e) => [e.eventId, e]));
  const rows = [];
  for (const s of samples) {
    const ev = byId.get(s.eventId);
    if (!ev || !ev.sensorReadings?.length) continue;
    const r = classifyEvent(ev.sensorReadings, thresholds);
    rows.push({ label: s.label, expected: EXPECTED[s.label], predicted: r.classification });
  }
  const matrix = {};
  rows.forEach(({ label, predicted }) => {
    matrix[label] = matrix[label] || { potential_pothole: 0, speed_breaker: 0, normal_vibration: 0, uncertain: 0 };
    matrix[label][predicted]++;
  });
  const scored = rows.filter((r) => r.expected);
  const correct = scored.filter((r) => r.expected === r.predicted).length;
  res.json({
    evaluatedSamples: rows.length,
    scoredSamples: scored.length,
    agreement: scored.length ? +(correct / scored.length).toFixed(3) : null,
    matrix,
    note: scored.length < 30
      ? 'Fewer than 30 scored samples – treat the agreement figure as indicative only.'
      : 'Agreement is measured only on your labelled prototype samples, not on real roads.',
  });
}

module.exports = { getState, start, stop, listSamples, deleteSample, summary, evaluate, EXPECTED };
