'use strict';
const mongoose = require('mongoose');

const DeviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, default: 'Road Sense ESP32' },
    source: { type: String, enum: ['hardware', 'simulated'], default: 'hardware' },
    connectionStatus: { type: String, enum: ['online', 'offline', 'never_connected'], default: 'never_connected' },
    lastSeen: { type: Date },
    lastReadingAt: { type: Date },
    lastEventAt: { type: Date },
    sensorStatus: {
      mpu6050: { type: Boolean, default: null },
      sw420: { type: Boolean, default: null },
    },
    // Only what the device itself reports. Missing values stay missing.
    wifi: {
      rssi: Number,
      ip: String,
      ssid: String,
    },
    firmwareVersion: String,
    uptimeMs: Number,
    freeHeap: Number,
    queueDepth: Number,
    droppedEvents: Number,
    timeSynced: Boolean,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('Device', DeviceSchema);
