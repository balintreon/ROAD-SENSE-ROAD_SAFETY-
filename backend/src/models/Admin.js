'use strict';
const mongoose = require('mongoose');

const AdminSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'viewer'], default: 'admin' },
    lastLoginAt: Date,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('Admin', AdminSchema);
