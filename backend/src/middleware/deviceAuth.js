'use strict';
/**
 * Authenticates ESP32 requests with a pre-shared device key sent in the
 * `X-Device-Key` header (over HTTPS in production). Keys live in the
 * DEVICE_API_KEYS environment variable, never in source control.
 */
const crypto = require('crypto');
const { env } = require('../config/env');
const { HttpError } = require('../utils/errors');

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function requireDevice(req, _res, next) {
  const key = req.get('X-Device-Key');
  if (!key || !env.deviceApiKeys.some((k) => safeEqual(k, key))) {
    return next(new HttpError(401, 'Invalid or missing device key'));
  }
  // Simulated data is accepted only when explicitly enabled, and always labelled.
  const source = req.body?.source === 'simulated' ? 'simulated' : 'hardware';
  if (source === 'simulated') {
    if (!env.allowSimulation) return next(new HttpError(403, 'Simulation mode is disabled on this server'));
    if (!String(req.body?.deviceId || '').startsWith('SIM-'))
      return next(new HttpError(400, 'Simulated devices must use a deviceId starting with "SIM-"'));
  } else if (String(req.body?.deviceId || '').startsWith('SIM-')) {
    return next(new HttpError(400, 'deviceId prefix "SIM-" is reserved for simulated data'));
  }
  req.dataSource = source;
  return next();
}

module.exports = { requireDevice, safeEqual };
