'use strict';
const SensorReading = require('../models/SensorReading');
const { normaliseReadingsPayload } = require('../services/ingestService');
const { touchDevice } = require('../services/deviceService');
const { emit } = require('../sockets');
const { HttpError } = require('../utils/errors');
const { isDbConnected } = require('../config/db');

const sourceOf = (req) => (req.query.source === 'simulated' ? 'simulated' : 'hardware');

/** POST /api/sensors/readings  (device-authenticated) */
async function postReadings(req, res) {
  const { errors, deviceId, readings, telemetry } = normaliseReadingsPayload(req.body);
  if (errors.length) throw new HttpError(400, 'Invalid sensor payload', errors.slice(0, 20));
  if (!isDbConnected()) throw new HttpError(503, 'Database unavailable');
  const source = req.dataSource;
  const docs = readings.map((r) => ({ ...r, source }));
  if (docs.length) await SensorReading.insertMany(docs, { ordered: false });
  await touchDevice({ deviceId, source, telemetry, kind: docs.length ? 'reading' : 'heartbeat' });
  if (docs.length) emit('reading:new', {
    deviceId,
    source,
    readings: docs.map(({ deviceId: _d, deviceUptimeMs: _u, ...r }) => r),
  });
  res.status(201).json({ ok: true, stored: docs.length, serverTime: new Date().toISOString() });
}

/** GET /api/sensors/latest */
async function getLatest(req, res) {
  const filter = { source: sourceOf(req) };
  if (req.query.deviceId) filter.deviceId = String(req.query.deviceId);
  const reading = await SensorReading.findOne(filter).sort({ timestamp: -1 }).lean();
  res.json({ reading: reading || null });
}

/** GET /api/sensors/history?deviceId&from&to&limit&vibrationOnly */
async function getHistory(req, res) {
  const filter = { source: sourceOf(req) };
  if (req.query.deviceId) filter.deviceId = String(req.query.deviceId);
  if (req.query.vibrationOnly === 'true') filter.vibration = true;
  const from = req.query.from ? new Date(req.query.from) : null;
  const to = req.query.to ? new Date(req.query.to) : null;
  if (from || to) {
    filter.timestamp = {};
    if (from && !isNaN(from)) filter.timestamp.$gte = from;
    if (to && !isNaN(to)) filter.timestamp.$lte = to;
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 300, 1), 5000);
  const rows = await SensorReading.find(filter).sort({ timestamp: -1 }).limit(limit).lean();
  res.json({ readings: rows.reverse(), count: rows.length });
}

module.exports = { postReadings, getLatest, getHistory };
