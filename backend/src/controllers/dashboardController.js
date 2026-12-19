'use strict';
const SensorReading = require('../models/SensorReading');
const DetectionEvent = require('../models/DetectionEvent');
const Device = require('../models/Device');
const { toPublic } = require('../services/deviceService');

const sourceOf = (q) => (q.source === 'simulated' ? 'simulated' : 'hardware');
const RANGES = { '24h': 24 * 3600e3, '7d': 7 * 86400e3, '30d': 30 * 86400e3, all: null };

/** GET /api/dashboard/stats */
async function getStats(req, res) {
  const source = sourceOf(req.query);
  const evFilter = { source, calibrationLabel: null };
  const since24h = new Date(Date.now() - 24 * 3600e3);

  const [totalReadings, vibrationReadings, byClass, recentEvents, latestReading, devices, hourly, pendingReview] = await Promise.all([
    SensorReading.countDocuments({ source }),
    SensorReading.countDocuments({ source, vibration: true }),
    DetectionEvent.aggregate([{ $match: evFilter }, { $group: { _id: '$classification', count: { $sum: 1 } } }]),
    DetectionEvent.find(evFilter)
      .select('eventId deviceId classification severity peakMagnitude duration timestamp reviewStatus source')
      .sort({ timestamp: -1 }).limit(8).lean(),
    SensorReading.findOne({ source }).sort({ timestamp: -1 }).lean(),
    Device.find({ source }).lean(),
    DetectionEvent.aggregate([
      { $match: { ...evFilter, timestamp: { $gte: since24h } } },
      { $group: { _id: { $dateTrunc: { date: '$timestamp', unit: 'hour' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    DetectionEvent.countDocuments({ ...evFilter, reviewStatus: 'pending' }),
  ]);

  const counts = { potential_pothole: 0, speed_breaker: 0, normal_vibration: 0, uncertain: 0 };
  byClass.forEach((c) => { counts[c._id] = c.count; });
  const totalEvents = Object.values(counts).reduce((a, b) => a + b, 0);
  const pubDevices = devices.map(toPublic);

  res.json({
    source,
    totals: { readings: totalReadings, vibrationReadings, events: totalEvents, pendingReview, ...counts },
    devices: pubDevices,
    devicesOnline: pubDevices.filter((d) => d.connectionStatus === 'online').length,
    latestReading: latestReading || null,
    lastDataReceivedAt: pubDevices.reduce((m, d) => (d.lastSeen && (!m || d.lastSeen > m) ? d.lastSeen : m), null),
    recentEvents,
    eventsPerHour: hourly.map((h) => ({ hour: h._id, count: h.count })),
    empty: totalReadings === 0 && totalEvents === 0,
  });
}

/** GET /api/analytics?range=24h|7d|30d|all */
async function getAnalytics(req, res) {
  const source = sourceOf(req.query);
  const rangeKey = RANGES[req.query.range] !== undefined ? req.query.range : '7d';
  const match = { source, calibrationLabel: null };
  if (RANGES[rangeKey]) match.timestamp = { $gte: new Date(Date.now() - RANGES[rangeKey]) };
  const unit = rangeKey === '24h' ? 'hour' : 'day';

  const [timeline, distribution, byClassStats, scatter, severity] = await Promise.all([
    DetectionEvent.aggregate([
      { $match: match },
      { $group: { _id: { b: { $dateTrunc: { date: '$timestamp', unit } }, c: '$classification' }, n: { $sum: 1 } } },
      { $sort: { '_id.b': 1 } },
    ]),
    DetectionEvent.aggregate([{ $match: match }, { $group: { _id: '$classification', count: { $sum: 1 } } }]),
    DetectionEvent.aggregate([
      { $match: match },
      { $group: {
        _id: '$classification',
        avgPeakDeviation: { $avg: '$features.peakDeviationG' },
        maxPeakDeviation: { $max: '$features.peakDeviationG' },
        avgDuration: { $avg: '$duration' },
        avgMagnitude: { $avg: '$peakMagnitude' },
        count: { $sum: 1 },
      } },
    ]),
    DetectionEvent.find(match)
      .select('eventId classification duration features.peakDeviationG peakMagnitude timestamp')
      .sort({ timestamp: -1 }).limit(500).lean(),
    DetectionEvent.aggregate([{ $match: match }, { $group: { _id: '$severity', count: { $sum: 1 } } }]),
  ]);

  const buckets = new Map();
  timeline.forEach(({ _id, n }) => {
    const k = new Date(_id.b).toISOString();
    if (!buckets.has(k)) buckets.set(k, { bucket: k, potential_pothole: 0, speed_breaker: 0, normal_vibration: 0, uncertain: 0 });
    buckets.get(k)[_id.c] = n;
  });

  res.json({
    source,
    range: rangeKey,
    unit,
    timeline: [...buckets.values()],
    distribution: distribution.map((d) => ({ classification: d._id, count: d.count })),
    classStats: byClassStats.map((s) => ({ classification: s._id, ...s, _id: undefined })),
    severity: severity.map((s) => ({ severity: s._id, count: s.count })),
    scatter: scatter.map((e) => ({
      eventId: e.eventId, classification: e.classification, duration: e.duration,
      peakDeviation: e.features?.peakDeviationG ?? null, peakMagnitude: e.peakMagnitude, timestamp: e.timestamp,
    })),
    total: distribution.reduce((a, d) => a + d.count, 0),
  });
}

module.exports = { getStats, getAnalytics };
