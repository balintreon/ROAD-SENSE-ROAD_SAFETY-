'use strict';
const mongoose = require('mongoose');
const { env } = require('../config/env');

const SensorReadingSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, trim: true },
    accelX: { type: Number, required: true },
    accelY: { type: Number, required: true },
    accelZ: { type: Number, required: true },
    magnitude: { type: Number, required: true },
    vibration: { type: Boolean, required: true },
    timestamp: { type: Date, required: true },
    timeSource: { type: String, enum: ['device_ntp', 'uptime_offset', 'server_receive'], default: 'server_receive' },
    deviceUptimeMs: { type: Number },
    // 'hardware' = physical ESP32, 'simulated' = development simulator only
    source: { type: String, enum: ['hardware', 'simulated'], default: 'hardware' },
    // Reserved for a future GPS module (NEO-6M). Never populated with invented values.
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
    },
  },
  { versionKey: false }
);

SensorReadingSchema.index({ deviceId: 1, timestamp: -1 });
SensorReadingSchema.index({ source: 1, timestamp: -1 });
if (env.readingTtlDays > 0) {
  // Routine readings expire automatically; detection events are kept separately and permanently.
  SensorReadingSchema.index({ timestamp: 1 }, { expireAfterSeconds: env.readingTtlDays * 86400 });
}

module.exports = mongoose.model('SensorReading', SensorReadingSchema);
