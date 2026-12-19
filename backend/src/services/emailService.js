'use strict';
/**
 * EmailJS notifications, sent from the BACKEND via EmailJS's REST API so the
 * private key never reaches the browser or the firmware.
 *
 * Requirement in your EmailJS account: Account → Security →
 * "Allow EmailJS API for non-browser applications" must be enabled, and the
 * private key (access token) is put in EMAILJS_PRIVATE_KEY.
 *
 * Only qualifying potential-pothole events trigger an email (not every
 * vibration). A per-device cooldown prevents bursts.
 */
const { env } = require('../config/env');
const logger = require('../utils/logger');

const SEVERITY_RANK = { none: 0, low: 1, medium: 2, high: 3 };
const lastSentByDevice = new Map();

function isConfigured() {
  const e = env.emailjs;
  return Boolean(e.serviceId && e.templateId && e.publicKey && e.privateKey);
}

function shouldNotify(event) {
  if (event.calibrationLabel) return { ok: false, reason: 'Calibration sample – no alert' };
  if (event.source !== 'hardware') return { ok: false, reason: 'Simulated data – no alert' };
  if (event.classification !== 'potential_pothole') return { ok: false, reason: 'Not a potential pothole' };
  const min = SEVERITY_RANK[env.emailMinSeverity] ?? 2;
  if ((SEVERITY_RANK[event.severity] ?? 0) < min)
    return { ok: false, reason: `Severity ${event.severity} below alert minimum ${env.emailMinSeverity}` };
  const last = lastSentByDevice.get(event.deviceId) || 0;
  if (Date.now() - last < env.emailCooldownSeconds * 1000)
    return { ok: false, reason: `Cooldown active (${env.emailCooldownSeconds}s per device)` };
  if (!isConfigured()) return { ok: false, reason: 'EmailJS not configured' };
  return { ok: true };
}

function buildTemplateParams(event) {
  const ts = new Date(event.timestamp);
  return {
    to_email: env.emailjs.toEmail || undefined,
    event_id: event.eventId,
    classification: 'Potential pothole',
    severity: event.severity,
    accel_x: event.peakAccelX?.toFixed(3),
    accel_y: event.peakAccelY?.toFixed(3),
    accel_z: event.peakAccelZ?.toFixed(3),
    magnitude: event.peakMagnitude?.toFixed(3),
    detected_date: ts.toLocaleDateString('en-IN', { timeZone: process.env.ALERT_TIMEZONE || 'Asia/Kolkata' }),
    detected_time: ts.toLocaleTimeString('en-IN', { timeZone: process.env.ALERT_TIMEZONE || 'Asia/Kolkata' }),
    detected_at_iso: ts.toISOString(),
    device_id: event.deviceId,
    location: 'Unavailable (no GPS module fitted)',
  };
}

async function sendPotholeAlert(event) {
  const decision = shouldNotify(event);
  if (!decision.ok) return { status: 'skipped', detail: decision.reason };
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: env.emailjs.serviceId,
        template_id: env.emailjs.templateId,
        user_id: env.emailjs.publicKey,
        accessToken: env.emailjs.privateKey,
        template_params: buildTemplateParams(event),
      }),
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    if (!res.ok) {
      logger.warn(`EmailJS failed (${res.status}): ${text}`);
      return { status: 'failed', detail: `EmailJS ${res.status}: ${text.slice(0, 200)}` };
    }
    lastSentByDevice.set(event.deviceId, Date.now());
    logger.info(`EmailJS alert sent for ${event.eventId}`);
    return { status: 'sent', detail: 'Delivered to EmailJS' };
  } catch (err) {
    logger.warn('EmailJS error:', err.message);
    return { status: 'failed', detail: err.message };
  }
}

module.exports = { sendPotholeAlert, shouldNotify, buildTemplateParams, isConfigured };
