'use strict';
const DetectionEvent = require('../models/DetectionEvent');
const CalibrationSample = require('../models/CalibrationSample');
const { normaliseEventPayload } = require('../services/ingestService');
const { classifyEvent } = require('../services/classifier');
const { getThresholds, getSettingsDoc } = require('../services/settingsService');
const { touchDevice } = require('../services/deviceService');
const { sendPotholeAlert } = require('../services/emailService');
const { emit } = require('../sockets');
const { HttpError } = require('../utils/errors');
const { isDbConnected } = require('../config/db');
const logger = require('../utils/logger');

const SUMMARY_FIELDS =
  'eventId deviceId classification severity trigger duration peakAccelX peakAccelY peakAccelZ peakMagnitude timestamp reviewStatus source calibrationLabel email features.peakDeviationG features.vibrationSamples';

function summarise(e) {
  const o = e.toObject ? e.toObject() : e;
  const { sensorReadings: _s, thresholdsUsed: _t, ...rest } = o;
  return rest;
}

/** POST /api/events  (device-authenticated). Idempotent on eventId. */
async function postEvent(req, res) {
  const p = normaliseEventPayload(req.body);
  if (p.errors.length) throw new HttpError(400, 'Invalid event payload', p.errors.slice(0, 20));
  if (!isDbConnected()) throw new HttpError(503, 'Database unavailable');
  const source = req.dataSource;

  const existing = await DetectionEvent.findOne({ eventId: p.eventId }).select(SUMMARY_FIELDS).lean();
  if (existing) {
    // Retry of an already-stored event (e.g. the ESP32 never got our response). Acknowledge, don't duplicate.
    await touchDevice({ deviceId: p.deviceId, source, kind: 'event' });
    return res.status(200).json({ ok: true, duplicate: true, event: existing });
  }

  const thresholds = await getThresholds();
  const result = classifyEvent(p.samples, thresholds);

  const settings = await getSettingsDoc();
  const cal = settings.calibration;
  const calibrationLabel =
    cal?.activeLabel && cal.activeLabel !== 'stationary' && (!cal.deviceId || cal.deviceId === p.deviceId)
      ? cal.activeLabel
      : null;

  let event;
  try {
    event = await DetectionEvent.create({
      eventId: p.eventId,
      deviceId: p.deviceId,
      classification: result.classification,
      severity: result.severity,
      trigger: p.trigger,
      sensorReadings: result.samples,
      duration: result.duration,
      peakAccelX: result.features.peakAccelX,
      peakAccelY: result.features.peakAccelY,
      peakAccelZ: result.features.peakAccelZ,
      peakMagnitude: result.features.peakMagnitude,
      features: result.features,
      reasons: result.reasons,
      thresholdsUsed: thresholds,
      timestamp: p.timestamp,
      timeSource: p.timeSource,
      source,
      calibrationLabel,
      reviewStatus: result.classification === 'normal_vibration' ? 'reviewed' : 'pending',
    });
  } catch (err) {
    if (err.code === 11000) {
      const dup = await DetectionEvent.findOne({ eventId: p.eventId }).select(SUMMARY_FIELDS).lean();
      return res.status(200).json({ ok: true, duplicate: true, event: dup });
    }
    throw err;
  }

  if (calibrationLabel) {
    await CalibrationSample.create({
      label: calibrationLabel, deviceId: p.deviceId, kind: 'event', eventId: p.eventId, features: result.features, source,
    });
  }

  await touchDevice({ deviceId: p.deviceId, source, kind: 'event' });
  logger.info(`Event ${p.eventId} from ${p.deviceId}: ${result.classification} (${result.severity})${calibrationLabel ? ` [calibration:${calibrationLabel}]` : ''}`);
  emit('event:new', summarise(event));
  res.status(201).json({ ok: true, duplicate: false, event: summarise(event) });

  // Email after responding so the ESP32 isn't kept waiting on EmailJS.
  if (result.classification === 'potential_pothole') {
    const outcome = await sendPotholeAlert(event);
    await DetectionEvent.updateOne({ _id: event._id }, { $set: { email: { ...outcome, at: new Date() } } }).catch(() => {});
    emit('event:updated', { eventId: event.eventId, email: outcome });
  }
}

function buildFilter(q) {
  const filter = { source: q.source === 'simulated' ? 'simulated' : 'hardware' };
  if (q.includeCalibration !== 'true') filter.calibrationLabel = null;
  if (q.classification) filter.classification = { $in: String(q.classification).split(',') };
  if (q.severity) filter.severity = { $in: String(q.severity).split(',') };
  if (q.reviewStatus) filter.reviewStatus = { $in: String(q.reviewStatus).split(',') };
  if (q.deviceId) filter.deviceId = String(q.deviceId);
  if (q.search) {
    const s = String(q.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 64);
    filter.$or = [{ eventId: { $regex: s, $options: 'i' } }, { deviceId: { $regex: s, $options: 'i' } }];
  }
  if (q.from || q.to) {
    filter.timestamp = {};
    if (q.from && !isNaN(new Date(q.from))) filter.timestamp.$gte = new Date(q.from);
    if (q.to && !isNaN(new Date(q.to))) filter.timestamp.$lte = new Date(q.to);
  }
  return filter;
}

const SORTS = {
  timestamp: { timestamp: 1 }, '-timestamp': { timestamp: -1 },
  magnitude: { peakMagnitude: 1 }, '-magnitude': { peakMagnitude: -1 },
  duration: { duration: 1 }, '-duration': { duration: -1 },
  severity: { severity: 1 }, '-severity': { severity: -1 },
};

/** GET /api/events */
async function listEvents(req, res) {
  const filter = buildFilter(req.query);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const sort = SORTS[req.query.sort] || SORTS['-timestamp'];
  const [items, total] = await Promise.all([
    DetectionEvent.find(filter).select(SUMMARY_FIELDS).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    DetectionEvent.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.max(Math.ceil(total / limit), 1) });
}

/** GET /api/events/:eventId */
async function getEvent(req, res) {
  const event = await DetectionEvent.findOne({ eventId: req.params.eventId }).lean();
  if (!event) throw new HttpError(404, 'Event not found');
  res.json({ event });
}

/** PATCH /api/events/:eventId/review */
async function reviewEvent(req, res) {
  const { reviewStatus, reviewNote } = req.body;
  const event = await DetectionEvent.findOneAndUpdate(
    { eventId: req.params.eventId },
    { $set: { reviewStatus, reviewNote, reviewedBy: req.user.username, reviewedAt: new Date() } },
    { new: true }
  ).select(SUMMARY_FIELDS + ' reviewNote reviewedBy reviewedAt').lean();
  if (!event) throw new HttpError(404, 'Event not found');
  emit('event:updated', { eventId: event.eventId, reviewStatus: event.reviewStatus });
  res.json({ event });
}

module.exports = { postEvent, listEvents, getEvent, reviewEvent, buildFilter };
