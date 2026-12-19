'use strict';
/**
 * The ESP32 has no RTC. If it has synced NTP it sends ISO timestamps; otherwise
 * it sends its uptime (ms since boot) for each sample plus its current uptime
 * at send time. We then reconstruct wall-clock time relative to the server's
 * receive time. Timestamps far in the future/past are rejected and replaced.
 */
const MAX_SKEW_MS = 24 * 60 * 60 * 1000;

function resolveTimestamp({ timestamp, uptimeMs }, deviceUptimeMs, receivedAt = Date.now()) {
  if (timestamp) {
    const t = Date.parse(timestamp);
    if (Number.isFinite(t) && Math.abs(t - receivedAt) < MAX_SKEW_MS) {
      return { date: new Date(t), timeSource: 'device_ntp' };
    }
  }
  if (Number.isFinite(uptimeMs) && Number.isFinite(deviceUptimeMs) && deviceUptimeMs >= uptimeMs) {
    return { date: new Date(receivedAt - (deviceUptimeMs - uptimeMs)), timeSource: 'uptime_offset' };
  }
  return { date: new Date(receivedAt), timeSource: 'server_receive' };
}

module.exports = { resolveTimestamp };
