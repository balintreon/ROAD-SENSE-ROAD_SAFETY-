'use strict';
/**
 * Socket.IO: backend → dashboard real-time channel.
 * Browsers authenticate with the same JWT used for the REST API.
 * The ESP32 does NOT use Socket.IO; it posts over HTTPS.
 *
 * Events emitted to authenticated clients:
 *   reading:new    { deviceId, source, readings: [...] }
 *   event:new      { event summary }
 *   event:updated  { eventId, reviewStatus, ... }
 *   device:status  { device }
 */
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const logger = require('../utils/logger');

let io = null;

function initSockets(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.corsOrigins, credentials: true },
    pingInterval: 20000,
    pingTimeout: 20000,
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('unauthorized'));
    try {
      socket.data.user = jwt.verify(token, env.jwtSecret);
      return next();
    } catch {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('dashboard');
    logger.info(`Socket connected: ${socket.data.user?.username} (${socket.id})`);
    socket.emit('server:hello', { serverTime: new Date().toISOString(), offlineTimeoutMs: env.deviceOfflineTimeoutMs });
    socket.on('disconnect', (reason) => logger.info(`Socket disconnected: ${socket.id} (${reason})`));
  });
  return io;
}

function emit(event, payload) {
  if (io) io.to('dashboard').emit(event, payload);
}

function getIO() { return io; }

module.exports = { initSockets, emit, getIO };
