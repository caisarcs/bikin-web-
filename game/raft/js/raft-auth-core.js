(function (root) {
  'use strict';
  const crypto = typeof require === 'function' ? require('node:crypto') : null;
  const USERNAME = /^[\p{L}\p{N}_.-]{3,16}$/u;
  const HASH_PREFIX = 'scrypt$16384$8$1$';
  function normalizeUsername(value) {
    if (typeof value !== 'string') return null;
    const name = value.normalize('NFC').trim();
    return USERNAME.test(name) ? name : null;
  }
  function passwordValid(value, min = 8) {
    return typeof value === 'string' && value.length >= min && value.length <= 128 && !/[\u0000-\u001f\u007f]/.test(value);
  }
  function hashPassword(password, salt) {
    if (!crypto) throw new Error('Password hashing hanya tersedia di server Node.js.');
    if (!passwordValid(password, 1)) throw new TypeError('Password tidak valid.');
    const saltBytes = salt ? Buffer.from(salt, 'base64url') : crypto.randomBytes(16);
    if (saltBytes.length < 16 || saltBytes.length > 64) throw new TypeError('Salt tidak valid.');
    const digest = crypto.scryptSync(password, saltBytes, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    return HASH_PREFIX + saltBytes.toString('base64url') + '$' + digest.toString('base64url');
  }
  function verifyPassword(password, encoded) {
    if (!crypto || !passwordValid(password, 1) || typeof encoded !== 'string' || !encoded.startsWith(HASH_PREFIX)) return false;
    const parts = encoded.slice(HASH_PREFIX.length).split('$');
    if (parts.length !== 2) return false;
    try {
      const salt = Buffer.from(parts[0], 'base64url'), expected = Buffer.from(parts[1], 'base64url');
      if (salt.length < 16 || salt.length > 64 || expected.length !== 64) return false;
      const actual = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
      return crypto.timingSafeEqual(actual, expected);
    } catch (_) { return false; }
  }
  function validStoredAccount(uid, row) {
    return /^[a-f0-9]{24}$/.test(uid || '') && !!row && typeof row === 'object' && !Array.isArray(row)
      && row.uid === uid && normalizeUsername(row.username) === row.username
      && (row.role === 'admin' || row.role === 'player') && typeof row.passwordHash === 'string'
      && row.passwordHash.startsWith(HASH_PREFIX) && typeof row.mustChangePassword === 'boolean';
  }
  const api = Object.freeze({ normalizeUsername, passwordValid, hashPassword, verifyPassword, validStoredAccount });
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RAFT_AUTH_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
