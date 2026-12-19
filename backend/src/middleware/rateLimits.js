'use strict';
const rateLimit = require('express-rate-limit');

const json = (message) => ({ error: message });

// Dashboard / admin API
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json('Too many requests, please slow down.'),
});

// Brute-force protection for login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: json('Too many login attempts. Try again in 15 minutes.'),
});

// ESP32 ingestion (generous; keyed by device key so devices behind one NAT don't collide)
const deviceLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `${req.get('X-Device-Key') || 'nokey'}:${req.body?.deviceId || req.ip}`,
  message: json('Device is sending too frequently.'),
});

module.exports = { apiLimiter, loginLimiter, deviceLimiter };
