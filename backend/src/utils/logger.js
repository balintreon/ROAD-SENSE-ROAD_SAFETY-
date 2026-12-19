'use strict';
const ts = () => new Date().toISOString();
const silent = process.env.NODE_ENV === 'test' && !process.env.DEBUG_LOGS;

module.exports = {
  info: (...a) => !silent && console.log(`[${ts()}] INFO `, ...a),
  warn: (...a) => !silent && console.warn(`[${ts()}] WARN `, ...a),
  error: (...a) => console.error(`[${ts()}] ERROR`, ...a),
};
