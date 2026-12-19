'use strict';
const Settings = require('../models/Settings');
const { DEFAULT_THRESHOLDS, THRESHOLD_LIMITS } = require('../config/thresholds');

let cache = null;
let cacheAt = 0;
const CACHE_MS = 5000;

async function getSettingsDoc() {
  let doc = await Settings.findOne({ key: 'global' });
  if (!doc) doc = await Settings.create({ key: 'global', thresholds: {} });
  return doc;
}

async function getThresholds() {
  if (cache && Date.now() - cacheAt < CACHE_MS) return cache;
  const doc = await getSettingsDoc();
  cache = { ...DEFAULT_THRESHOLDS, ...(doc.thresholds || {}) };
  cacheAt = Date.now();
  return cache;
}

function validateThresholdPatch(patch) {
  const errors = [];
  const clean = {};
  for (const [k, v] of Object.entries(patch || {})) {
    if (!(k in THRESHOLD_LIMITS)) { errors.push(`Unknown threshold: ${k}`); continue; }
    const n = Number(v);
    const [min, max] = THRESHOLD_LIMITS[k];
    if (!Number.isFinite(n) || n < min || n > max) errors.push(`${k} must be a number between ${min} and ${max}`);
    else clean[k] = n;
  }
  return { errors, clean };
}

function crossCheck(t) {
  const errors = [];
  if (t.severityHighG <= t.severityMediumG) errors.push('severityHighG must be greater than severityMediumG');
  if (t.potholeMinPeakG <= t.normalMaxPeakG) errors.push('potholeMinPeakG must be greater than normalMaxPeakG');
  return errors;
}

async function updateThresholds(patch, user) {
  const { errors, clean } = validateThresholdPatch(patch);
  const doc = await getSettingsDoc();
  const merged = { ...DEFAULT_THRESHOLDS, ...(doc.thresholds || {}), ...clean };
  errors.push(...crossCheck(merged));
  if (errors.length) return { errors };
  doc.thresholds = { ...(doc.thresholds || {}), ...clean };
  doc.updatedBy = user;
  doc.markModified('thresholds');
  await doc.save();
  cache = null;
  return { thresholds: merged };
}

async function resetThresholds(user) {
  const doc = await getSettingsDoc();
  doc.thresholds = {};
  doc.updatedBy = user;
  doc.markModified('thresholds');
  await doc.save();
  cache = null;
  return { ...DEFAULT_THRESHOLDS };
}

function invalidate() { cache = null; }

module.exports = { getSettingsDoc, getThresholds, updateThresholds, resetThresholds, validateThresholdPatch, crossCheck, invalidate };
