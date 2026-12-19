'use strict';
/**
 * Centralised, validated environment configuration.
 * Secrets are read ONLY from environment variables (never hardcoded).
 */
require('dotenv').config();

function num(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`Environment variable ${name} must be a number`);
  return n;
}

function bool(name, fallback = false) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).toLowerCase());
}

const nodeEnv = process.env.NODE_ENV || 'development';

const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: num('PORT', 5000),

  mongoUri: process.env.MONGODB_URI || '',

  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',

  // Comma separated list of allowed frontend origins
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  // Device authentication: comma separated list of accepted device keys.
  deviceApiKeys: (process.env.DEVICE_API_KEYS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  deviceOfflineTimeoutMs: num('DEVICE_OFFLINE_TIMEOUT_MS', 15000),
  deviceStatusCheckIntervalMs: num('DEVICE_STATUS_CHECK_INTERVAL_MS', 3000),

  // Optional automatic expiry of routine readings (0 = keep forever)
  readingTtlDays: num('READING_TTL_DAYS', 30),

  // Development-only simulation. Must be explicitly enabled.
  allowSimulation: bool('ALLOW_SIMULATION', false),

  // EmailJS (server-side REST API). All optional; email is skipped when missing.
  emailjs: {
    serviceId: process.env.EMAILJS_SERVICE_ID || '',
    templateId: process.env.EMAILJS_TEMPLATE_ID || '',
    publicKey: process.env.EMAILJS_PUBLIC_KEY || '',
    privateKey: process.env.EMAILJS_PRIVATE_KEY || '',
    toEmail: process.env.ALERT_EMAIL_TO || '',
  },
  emailMinSeverity: process.env.EMAIL_MIN_SEVERITY || 'medium', // low | medium | high
  emailCooldownSeconds: num('EMAIL_COOLDOWN_SECONDS', 60),

  trustProxy: bool('TRUST_PROXY', nodeEnv === 'production'),
};

function assertRuntimeConfig() {
  const problems = [];
  if (!env.mongoUri) problems.push('MONGODB_URI is not set');
  if (!env.jwtSecret || env.jwtSecret.length < 32)
    problems.push('JWT_SECRET must be set and at least 32 characters long');
  if (env.deviceApiKeys.length === 0)
    problems.push('DEVICE_API_KEYS must contain at least one device key');
  if (env.isProduction && env.allowSimulation)
    console.warn('[config] WARNING: ALLOW_SIMULATION=true in production. Simulated data stays labelled, but consider disabling it.');
  return problems;
}

module.exports = { env, assertRuntimeConfig };
