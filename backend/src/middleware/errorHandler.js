'use strict';
const logger = require('../utils/logger');
const { env } = require('../config/env');

function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Payload too large' });
  if (err.name === 'MongooseServerSelectionError' || err.name === 'MongoNotConnectedError' ||
      /buffering timed out|before initial connection/i.test(err.message || '')) {
    return res.status(503).json({ error: 'Database unavailable. Check MONGODB_URI and Atlas network access.' });
  }
  if (err.name === 'ValidationError') return res.status(400).json({ error: 'Validation failed', details: err.message });
  const status = err.status || 500;
  if (status >= 500 && status !== 503) logger.error(`${req.method} ${req.originalUrl}:`, err.stack || err.message);
  res.status(status).json({
    error: status >= 500 && env.isProduction ? 'Internal server error' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}

module.exports = { notFound, errorHandler };
