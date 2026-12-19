'use strict';
const http = require('http');
const mongoose = require('mongoose');
const { env, assertRuntimeConfig } = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { initSockets } = require('./sockets');
const { startOfflineMonitor, stopOfflineMonitor } = require('./services/deviceService');
const logger = require('./utils/logger');

async function main() {
  const problems = assertRuntimeConfig();
  if (problems.length) {
    problems.forEach((p) => logger.error(`Config: ${p}`));
    logger.error('Fix your .env (see .env.example) and restart.');
    process.exit(1);
  }

  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);

  // Start HTTP first so /api/health can report a DB problem instead of the process dying silently.
  await new Promise((resolve) => server.listen(env.port, resolve));
  logger.info(`Road Sense API listening on port ${env.port} (${env.nodeEnv})`);
  if (env.allowSimulation) logger.warn('Simulation mode ENABLED – simulated data is accepted and labelled "simulated".');

  // Keep retrying the initial connection; after that the driver reconnects by itself.
  for (let attempt = 1; ; attempt++) {
    try {
      await connectDB(env.mongoUri);
      break;
    } catch (err) {
      logger.error(`Could not connect to MongoDB (attempt ${attempt}): ${err.message}`);
      logger.error('Check MONGODB_URI and that your server IP (or 0.0.0.0/0) is in Atlas → Network Access. Retrying in 10 s.');
      await mongoose.disconnect().catch(() => {});
      await new Promise((r) => setTimeout(r, 10000));
    }
  }
  startOfflineMonitor();

  const shutdown = async (signal) => {
    logger.info(`${signal} received, shutting down`);
    stopOfflineMonitor();
    server.close();
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Fatal startup error:', err);
  process.exit(1);
});
