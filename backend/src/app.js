'use strict';
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { env } = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();
  if (env.trustProxy) app.set('trust proxy', 1); // Render/Vercel sit behind a proxy
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(cors({
    origin(origin, cb) {
      // Allow non-browser clients (ESP32, curl) which send no Origin header
      if (!origin || env.corsOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  }));
  // Event windows can be ~40 KB; keep a firm upper bound.
  app.use(express.json({ limit: '256kb' }));
  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev', {
      // Readings arrive every second; only log failures for that route to keep logs readable
      skip: (req, res) => req.path === '/api/sensors/readings' && res.statusCode < 400,
    }));
  }

  app.get('/', (_req, res) => res.json({ name: 'Road Sense API', docs: '/api/health' }));
  app.use('/api', routes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
