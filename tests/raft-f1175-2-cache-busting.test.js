'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const cacheKey = 'f1175-2-cache-bust-fix';

assert.match(html, new RegExp(`startup-auth\\.js\\?v=${cacheKey}`),
  'HTML entrypoint must request the updated startup loader');
assert.match(startup, new RegExp(`raft\\.js\\?v=${cacheKey}`),
  'startup loader must request the patched raft runtime');
assert.doesNotMatch(startup, /raft\.js\?v=f1175-mali-gpu-optimization/,
  'the stale F11.75 raft.js cache key must not remain in the loader');
assert.match(raft, /globalThis\.vesselLocalToWorldPoint\s*=\s*function\s+vesselLocalToWorldPoint/,
  'vessel coordinate helper must be visible from the outer classic-script scope');
assert.match(raft, /function\s+drawRope\s*\(/,
  'the existing hook-rope renderer must remain present');
assert.match(raft, /function\s+hookStep\s*\(/,
  'the existing hook simulation must remain present');
assert.match(raft, /hookStep\(dt,tm\)/,
  'the main simulation loop must continue updating the hook');

console.log('raft-f1175-2-cache-busting: 7 pemeriksaan lulus');
