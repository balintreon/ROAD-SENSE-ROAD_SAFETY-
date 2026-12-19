'use strict';
const mongoose = require('mongoose');
const logger = require('../utils/logger');

mongoose.set('strictQuery', true);
// Fail fast with a 503 instead of silently queueing queries while the database is unreachable.
mongoose.set('bufferCommands', false);

let listenersAttached = false;
async function connectDB(uri) {
  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
    mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
    mongoose.connection.on('error', (err) => logger.error('MongoDB error:', err.message));
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  return mongoose.connection;
}

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

module.exports = { connectDB, isDbConnected };
