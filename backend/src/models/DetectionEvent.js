'use strict';
const mongoose = require('mongoose');

const CLASSIFICATIONS = ['potential_pothole', 'speed_breaker', 'normal_vibration', 'uncertain'];
const SEVERITIES = ['none', 'low', 'medium', 'high'];
const REVIEW_STATUSES = ['pending', 'confirmed', 'false_positive', 'reviewed'];

const SampleSchema = new mongoose.Schema(
  {
    t: Number, // ms relative to trigger (negative = before trigger)
    x: Number,
    y: Number,
    z: Number,
    m: Number, // magnitude (g)
    v: Boolean, // SW-420 state
  },
  { _id: false }
);

const DetectionEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    deviceId: { type: String, required: true, trim: true },
    classification: { type: String, enum: CLASSIFICATIONS, required: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    trigger: { type: String, enum: ['sw420', 'accel', 'both'], default: 'sw420' },
    sensorReadings: { type: [SampleSchema], default: [] },
    duration: { type: Number, required: true }, // active duration in ms
    // Peak values summarised for fast tables/charts
    peakAccelX: Number,
    peakAccelY: Number,
    peakAccelZ: Number,
    peakMagnitude: Number,
    features: { type: mongoose.Schema.Types.Mixed },
    reasons: { type: [String], default: [] },
    thresholdsUsed: { type: mongoose.Schema.Types.Mixed },
    timestamp: { type: Date, required: true },
    timeSource: { type: String },
    reviewStatus: { type: String, enum: REVIEW_STATUSES, default: 'pending' },
    reviewNote: { type: String, maxlength: 500 },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
    source: { type: String, enum: ['hardware', 'simulated'], default: 'hardware' },
    calibrationLabel: { type: String, default: null },
    email: {
      status: { type: String, enum: ['not_applicable', 'sent', 'skipped', 'failed'], default: 'not_applicable' },
      detail: String,
      at: Date,
    },
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
    },
  },
  { timestamps: { createdAt: 'receivedAt', updatedAt: 'updatedAt' }, versionKey: false }
);

DetectionEventSchema.index({ timestamp: -1 });
DetectionEventSchema.index({ source: 1, classification: 1, timestamp: -1 });
DetectionEventSchema.index({ deviceId: 1, timestamp: -1 });
DetectionEventSchema.index({ reviewStatus: 1 });

module.exports = mongoose.model('DetectionEvent', DetectionEventSchema);
module.exports.CLASSIFICATIONS = CLASSIFICATIONS;
module.exports.SEVERITIES = SEVERITIES;
module.exports.REVIEW_STATUSES = REVIEW_STATUSES;
