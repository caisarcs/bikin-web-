'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sourcePath = path.join(__dirname, '..', 'game', 'raft', 'js', 'raft.js');
const source = fs.readFileSync(sourcePath, 'utf8');

// These canvas helpers used to be assigned after a semicolon without a
// declaration, leaking names onto window/globalThis in browser builds.
for (const name of ['rim', 'sil', 'sg']) {
  assert.doesNotMatch(
    source,
    new RegExp(`;\\s*${name}\\s*=`),
    `${name} must not be assigned as an undeclared global`
  );
  assert.match(
    source,
    new RegExp(`\\bconst\\s+${name}\\s*=`),
    `${name} must have an explicit local declaration`
  );
}

console.log('raft-global-scope: 6 pemeriksaan lulus');
