'use strict';
const mongoose = require('mongoose');

const CALIBRATION_LABELS = ['stationary', 'gentle_tap', 'strong_impact', 'speed_breaker', 'pothole'];

/**
 * A labelled test sample used to tune and evaluate the classifier.
 * - Event-type samples reference a captured event window (eventId).
 * - 'stationary' samples summarise routine readings recorded during a session.
 */
const CalibrationSampleSchema = new mongoose.Schema(
  {
    label: { type: String, enum: CALIBRATION_LABELS, required: true },
    deviceId: { type: String, required: true },
    kind: { type: String, enum: ['event', 'stationary_window'], required: true },
    eventId: { type: String },
    features: { type: mongoose.Schema.Types.Mixed },
    // stationary window stats
    windowStart: Date,
    windowEnd: Date,
    readingCount: Number,
    source: { type: String, enum: ['hardware', 'simulated'], default: 'hardware' },
  },
  { timestamps: true, versionKey: false }
);

CalibrationSampleSchema.index({ label: 1, createdAt: -1 });

module.exports = mongoose.model('CalibrationSample', CalibrationSampleSchema);
module.exports.CALIBRATION_LABELS = CALIBRATION_LABELS;
