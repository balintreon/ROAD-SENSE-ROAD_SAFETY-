'use strict';
const { getThresholds, updateThresholds, resetThresholds } = require('../services/settingsService');
const { DEFAULT_THRESHOLDS, THRESHOLD_LIMITS } = require('../config/thresholds');
const { HttpError } = require('../utils/errors');

async function get(_req, res) {
  res.json({ thresholds: await getThresholds(), defaults: DEFAULT_THRESHOLDS, limits: THRESHOLD_LIMITS });
}

async function update(req, res) {
  const result = await updateThresholds(req.body?.thresholds, req.user.username);
  if (result.errors) throw new HttpError(400, 'Invalid thresholds', result.errors);
  res.json({ thresholds: result.thresholds });
}

async function reset(req, res) {
  res.json({ thresholds: await resetThresholds(req.user.username) });
}

module.exports = { get, update, reset };
