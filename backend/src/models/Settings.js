'use strict';
const mongoose = require('mongoose');

// Singleton document (key: 'global') holding runtime-editable settings.
const SettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    thresholds: { type: mongoose.Schema.Types.Mixed, default: {} },
    calibration: {
      activeLabel: { type: String, default: null },
      deviceId: { type: String, default: null },
      startedAt: { type: Date, default: null },
      startedBy: { type: String, default: null },
    },
    updatedBy: String,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('Settings', SettingsSchema);
