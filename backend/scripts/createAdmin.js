#!/usr/bin/env node
'use strict';
/**
 * Creates (or resets the password of) an admin account.
 * Credentials are taken from environment variables or prompted for — never hardcoded.
 *
 *   ADMIN_USERNAME=admin ADMIN_EMAIL=you@example.com npm run create-admin
 *   (you will be prompted for the password if ADMIN_PASSWORD is not set)
 */
const readline = require('readline');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { env } = require('../src/config/env');
const Admin = require('../src/models/Admin');

function ask(question, hidden = false) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? s : '*');
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a.trim()); }));
}

(async () => {
  if (!env.mongoUri) { console.error('MONGODB_URI is not set (.env)'); process.exit(1); }
  const username = (process.env.ADMIN_USERNAME || (await ask('Admin username: '))).toLowerCase();
  const email = (process.env.ADMIN_EMAIL || (await ask('Admin email: '))).toLowerCase();
  const password = process.env.ADMIN_PASSWORD || (await ask('Password (min 10 chars): ', true));

  if (!/^[a-z0-9_.-]{3,32}$/.test(username)) { console.error('Username: 3-32 chars, letters/digits/_ . -'); process.exit(1); }
  if (!/^\S+@\S+\.\S+$/.test(email)) { console.error('Invalid email'); process.exit(1); }
  if (password.length < 10) { console.error('Password must be at least 10 characters'); process.exit(1); }

  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await Admin.findOne({ $or: [{ username }, { email }] });
  if (existing) {
    existing.passwordHash = passwordHash;
    existing.email = email;
    existing.username = username;
    await existing.save();
    console.log(`Updated admin "${username}".`);
  } else {
    await Admin.create({ username, email, passwordHash, role: 'admin' });
    console.log(`Created admin "${username}".`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
