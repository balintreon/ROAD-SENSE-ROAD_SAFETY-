'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { env } = require('../config/env');
const { HttpError } = require('../utils/errors');

// Used to equalise timing when the user does not exist
const DUMMY_HASH = bcrypt.hashSync('road-sense-timing-equaliser', 12);

function signToken(admin) {
  return jwt.sign(
    { sub: String(admin._id), username: admin.username, role: admin.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/** POST /api/auth/login { identifier, password } */
async function login(req, res) {
  const identifier = String(req.body.identifier).toLowerCase().trim();
  const admin = await Admin.findOne({ $or: [{ username: identifier }, { email: identifier }] }).select('+passwordHash');
  const ok = await bcrypt.compare(req.body.password, admin ? admin.passwordHash : DUMMY_HASH);
  if (!admin || !ok) throw new HttpError(401, 'Invalid username or password');
  admin.lastLoginAt = new Date();
  await admin.save();
  res.json({
    token: signToken(admin),
    user: { id: admin._id, username: admin.username, email: admin.email, role: admin.role },
  });
}

/** GET /api/auth/me */
async function me(req, res) {
  const admin = await Admin.findById(req.user.sub).lean();
  if (!admin) throw new HttpError(401, 'Account no longer exists');
  res.json({ user: { id: admin._id, username: admin.username, email: admin.email, role: admin.role } });
}

/** POST /api/auth/logout – JWTs are stateless; the client discards the token. */
function logout(_req, res) { res.status(204).end(); }

module.exports = { login, me, logout, signToken };
