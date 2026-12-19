'use strict';
/**
 * Device presence tracking. A device is ONLINE only while it keeps sending
 * data within DEVICE_OFFLINE_TIMEOUT_MS. Opening the dashboard never marks a
 * device online.
 */
const Device = require('../models/Device');
const { env } = require('../config/env');
const { emit } = require('../sockets');
const logger = require('../utils/logger');

function deriveStatus(device, now = Date.now()) {
  if (!device?.lastSeen) return 'never_connected';
  return now - new Date(device.lastSeen).getTime() <= env.deviceOfflineTimeoutMs ? 'online' : 'offline';
}

function toPublic(device) {
  if (!device) return null;
  const d = device.toObject ? device.toObject() : device;
  const connectionStatus = deriveStatus(d);
  let health = 'unknown';
  if (connectionStatus === 'online') {
    const sensorsOk = d.sensorStatus?.mpu6050 !== false && d.sensorStatus?.sw420 !== false;
    const weakWifi = typeof d.wifi?.rssi === 'number' && d.wifi.rssi < -80;
    const backlog = (d.queueDepth || 0) > 0;
    health = !sensorsOk ? 'degraded' : weakWifi || backlog ? 'warning' : 'healthy';
  } else if (connectionStatus === 'offline') health = 'offline';
  return { ...d, connectionStatus, health, offlineTimeoutMs: env.deviceOfflineTimeoutMs };
}

/** Record that a device communicated, with whatever telemetry it reported. */
async function touchDevice({ deviceId, source, telemetry = {}, kind }) {
  const now = new Date();
  const set = { lastSeen: now, connectionStatus: 'online', source };
  if (kind === 'reading') set.lastReadingAt = now;
  if (kind === 'event') set.lastEventAt = now;
  if (telemetry.name) set.name = telemetry.name;
  if (telemetry.firmwareVersion) set.firmwareVersion = telemetry.firmwareVersion;
  if (Number.isFinite(telemetry.deviceUptimeMs)) set.uptimeMs = telemetry.deviceUptimeMs;
  if (Number.isFinite(telemetry.freeHeap)) set.freeHeap = telemetry.freeHeap;
  if (Number.isFinite(telemetry.queueDepth)) set.queueDepth = telemetry.queueDepth;
  if (Number.isFinite(telemetry.droppedEvents)) set.droppedEvents = telemetry.droppedEvents;
  if (typeof telemetry.timeSynced === 'boolean') set.timeSynced = telemetry.timeSynced;
  if (telemetry.sensors) {
    if (typeof telemetry.sensors.mpu6050 === 'boolean') set['sensorStatus.mpu6050'] = telemetry.sensors.mpu6050;
    if (typeof telemetry.sensors.sw420 === 'boolean') set['sensorStatus.sw420'] = telemetry.sensors.sw420;
  }
  if (telemetry.wifi) {
    if (Number.isFinite(telemetry.wifi.rssi)) set['wifi.rssi'] = telemetry.wifi.rssi;
    if (telemetry.wifi.ip) set['wifi.ip'] = String(telemetry.wifi.ip).slice(0, 45);
    if (telemetry.wifi.ssid) set['wifi.ssid'] = String(telemetry.wifi.ssid).slice(0, 64);
  }

  const before = await Device.findOne({ deviceId }).lean();
  const device = await Device.findOneAndUpdate({ deviceId }, { $set: set }, { upsert: true, new: true, setDefaultsOnInsert: true });
  const wasOnline = before && deriveStatus(before) === 'online';
  // Emit on transitions and periodically with fresh telemetry (cheap; one doc)
  emit('device:status', toPublic(device));
  if (!wasOnline) logger.info(`Device ${deviceId} is ONLINE`);
  return device;
}

let timer = null;
function startOfflineMonitor() {
  if (timer) return;
  timer = setInterval(async () => {
    try {
      const cutoff = new Date(Date.now() - env.deviceOfflineTimeoutMs);
      const stale = await Device.find({ connectionStatus: 'online', lastSeen: { $lt: cutoff } });
      for (const d of stale) {
        d.connectionStatus = 'offline';
        await d.save();
        logger.warn(`Device ${d.deviceId} is OFFLINE (no data for ${env.deviceOfflineTimeoutMs} ms)`);
        emit('device:status', toPublic(d));
      }
    } catch (err) {
      if (err.name !== 'MongooseError') logger.error('Offline monitor:', err.message);
    }
  }, env.deviceStatusCheckIntervalMs);
  timer.unref?.();
}
function stopOfflineMonitor() { if (timer) clearInterval(timer); timer = null; }

module.exports = { touchDevice, deriveStatus, toPublic, startOfflineMonitor, stopOfflineMonitor };
