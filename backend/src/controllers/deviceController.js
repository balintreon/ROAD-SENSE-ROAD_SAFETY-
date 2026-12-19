'use strict';
const Device = require('../models/Device');
const { toPublic } = require('../services/deviceService');
const { HttpError } = require('../utils/errors');
const { env } = require('../config/env');

/** GET /api/device/status – connectivity derived from lastSeen, never assumed. */
async function getStatus(req, res) {
  const source = req.query.source === 'simulated' ? 'simulated' : 'hardware';
  const devices = (await Device.find({ source }).sort({ lastSeen: -1 }).lean()).map(toPublic);
  res.json({
    devices,
    primary: devices[0] || null,
    anyOnline: devices.some((d) => d.connectionStatus === 'online'),
    offlineTimeoutMs: env.deviceOfflineTimeoutMs,
    serverTime: new Date().toISOString(),
  });
}

/** GET /api/devices/:deviceId */
async function getDevice(req, res) {
  const device = await Device.findOne({ deviceId: req.params.deviceId }).lean();
  if (!device) throw new HttpError(404, 'Device not found');
  res.json({ device: toPublic(device) });
}

/** PATCH /api/devices/:deviceId  { name } */
async function renameDevice(req, res) {
  const device = await Device.findOneAndUpdate(
    { deviceId: req.params.deviceId },
    { $set: { name: req.body.name } },
    { new: true }
  ).lean();
  if (!device) throw new HttpError(404, 'Device not found');
  res.json({ device: toPublic(device) });
}

module.exports = { getStatus, getDevice, renameDevice };
