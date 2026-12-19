'use strict';
const express = require('express');
const { body, param, query } = require('express-validator');
const { asyncHandler: h, HttpError } = require('../utils/errors');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { requireDevice } = require('../middleware/deviceAuth');
const { apiLimiter, loginLimiter, deviceLimiter } = require('../middleware/rateLimits');
const { isDbConnected } = require('../config/db');
const { env } = require('../config/env');
const emailService = require('../services/emailService');

const sensors = require('../controllers/sensorController');
const events = require('../controllers/eventController');
const dashboard = require('../controllers/dashboardController');
const device = require('../controllers/deviceController');
const auth = require('../controllers/authController');
const calibration = require('../controllers/calibrationController');
const settings = require('../controllers/settingsController');
const { REVIEW_STATUSES } = require('../models/DetectionEvent');
const { CALIBRATION_LABELS } = require('../models/CalibrationSample');

const router = express.Router();
// Return 503 immediately when MongoDB is unreachable (instead of hanging or crashing)
const requireDb = (_req, _res, next) =>
  isDbConnected() ? next() : next(new HttpError(503, 'Database unavailable. Check MONGODB_URI and Atlas network access.'));
const admin = [requireAuth, requireRole('admin'), requireDb];
const viewer = [requireAuth, requireRole('admin', 'viewer'), requireDb];
const sourceQ = query('source').optional().isIn(['hardware', 'simulated']);

// ---------- Health (public, used by Render health checks) ----------
router.get('/health', (_req, res) => {
  const db = isDbConnected();
  res.status(db ? 200 : 503).json({
    status: db ? 'ok' : 'degraded',
    database: db ? 'connected' : 'disconnected',
    uptimeSeconds: Math.round(process.uptime()),
    simulationEnabled: env.allowSimulation,
    emailConfigured: emailService.isConfigured(),
    offlineTimeoutMs: env.deviceOfflineTimeoutMs,
    serverTime: new Date().toISOString(),
  });
});

// ---------- ESP32 ingestion (device key) ----------
router.post('/sensors/readings', deviceLimiter, requireDevice, h(sensors.postReadings));
router.post('/events', deviceLimiter, requireDevice, h(events.postEvent));

// Lightweight connectivity check for firmware/bench testing (does not store data)
router.get('/device/ping', deviceLimiter, (req, res, next) => { req.body = { deviceId: 'ping' }; next(); }, requireDevice,
  (_req, res) => res.json({ ok: true, serverTime: new Date().toISOString() }));

// ---------- Auth ----------
router.post('/auth/login', loginLimiter,
  body('identifier').isString().trim().isLength({ min: 3, max: 120 }),
  body('password').isString().isLength({ min: 1, max: 200 }),
  validate, requireDb, h(auth.login));
router.get('/auth/me', apiLimiter, requireAuth, requireDb, h(auth.me));
router.post('/auth/logout', apiLimiter, requireAuth, auth.logout);

// ---------- Dashboard / data (JWT) ----------
router.use(['/sensors', '/events', '/dashboard', '/analytics', '/device', '/devices', '/calibration', '/settings'], apiLimiter);

router.get('/sensors/latest', viewer, sourceQ, validate, h(sensors.getLatest));
router.get('/sensors/history', viewer, sourceQ,
  query('limit').optional().isInt({ min: 1, max: 5000 }),
  query('from').optional().isISO8601(), query('to').optional().isISO8601(),
  validate, h(sensors.getHistory));

router.get('/events', viewer, sourceQ,
  query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }),
  query('from').optional().isISO8601(), query('to').optional().isISO8601(),
  validate, h(events.listEvents));
router.get('/events/:eventId', viewer, param('eventId').isLength({ min: 3, max: 96 }), validate, h(events.getEvent));
router.patch('/events/:eventId/review', admin,
  body('reviewStatus').isIn(REVIEW_STATUSES),
  body('reviewNote').optional().isString().isLength({ max: 500 }).trim(),
  validate, h(events.reviewEvent));

router.get('/dashboard/stats', viewer, sourceQ, validate, h(dashboard.getStats));
router.get('/analytics', viewer, sourceQ, query('range').optional().isIn(['24h', '7d', '30d', 'all']), validate, h(dashboard.getAnalytics));

router.get('/device/status', viewer, sourceQ, validate, h(device.getStatus));
router.get('/devices/:deviceId', viewer, h(device.getDevice));
router.patch('/devices/:deviceId', admin, body('name').isString().trim().isLength({ min: 1, max: 64 }), validate, h(device.renameDevice));

router.get('/calibration', viewer, h(calibration.getState));
router.post('/calibration/start', admin,
  body('label').isIn(CALIBRATION_LABELS), body('deviceId').optional({ values: 'falsy' }).isString().isLength({ max: 64 }),
  validate, h(calibration.start));
router.post('/calibration/stop', admin, h(calibration.stop));
router.get('/calibration/samples', viewer, query('label').optional().isIn(CALIBRATION_LABELS), validate, h(calibration.listSamples));
router.delete('/calibration/samples/:id', admin, param('id').isMongoId(), validate, h(calibration.deleteSample));
router.get('/calibration/summary', viewer, h(calibration.summary));
router.get('/calibration/evaluate', viewer, h(calibration.evaluate));

router.get('/settings/thresholds', viewer, h(settings.get));
router.put('/settings/thresholds', admin, body('thresholds').isObject(), validate, h(settings.update));
router.post('/settings/thresholds/reset', admin, h(settings.reset));

module.exports = router;
