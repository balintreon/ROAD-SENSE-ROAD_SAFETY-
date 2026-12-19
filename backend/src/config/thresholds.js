'use strict';
/**
 * Default classification thresholds (units: g and milliseconds).
 *
 * These are STARTING VALUES ONLY. They are not validated against real road
 * data. Tune them with the Calibration page using labelled samples recorded
 * on your own prototype and vehicle. Admins can edit them at runtime; the
 * stored values in MongoDB override these defaults.
 */
const DEFAULT_THRESHOLDS = Object.freeze({
  // |magnitude - baseline| above this counts as "active" motion when measuring duration
  activeDeviationG: 0.15,
  // Events whose peak deviation stays below this are ordinary vibrations
  normalMaxPeakG: 0.3,
  // Pothole: short, sharp event
  potholeMinPeakG: 0.6,
  potholeMaxDurationMs: 300,
  // A dip (towards free fall) of at least this size, before the main spike, suggests a drop into a hole
  potholeMinDipG: 0.2,
  // A peak this large is treated as pothole-like even without a preceding dip
  potholeStrongPeakG: 1.2,
  // Speed breaker: longer, smoother rise-then-fall
  speedBreakerMinDurationMs: 350,
  speedBreakerMaxPeakG: 1.2,
  // Severity bands on peak deviation
  severityMediumG: 0.8,
  severityHighG: 1.3,
  // Firmware event-trigger hint (firmware has its own compile-time copy)
  triggerDeviationG: 0.25,
});

const THRESHOLD_LIMITS = Object.freeze({
  activeDeviationG: [0.01, 2],
  normalMaxPeakG: [0.05, 3],
  potholeMinPeakG: [0.1, 4],
  potholeMaxDurationMs: [20, 3000],
  potholeMinDipG: [0, 1],
  potholeStrongPeakG: [0.2, 4],
  speedBreakerMinDurationMs: [50, 5000],
  speedBreakerMaxPeakG: [0.1, 4],
  severityMediumG: [0.1, 4],
  severityHighG: [0.2, 4],
  triggerDeviationG: [0.05, 2],
});

module.exports = { DEFAULT_THRESHOLDS, THRESHOLD_LIMITS };
