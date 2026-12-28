'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const audit = spawnSync(process.execPath, ['scripts/audit-babylon-api.js'], { encoding: 'utf8' });
assert.equal(audit.status, 0, audit.stderr);
assert.match(audit.stdout, /548 references across 54 API types/);
const map = fs.readFileSync('game/raft/BABYLON-API-MAP.md', 'utf8');
assert.ok(map.includes('**548 referensi `T.*` dari 54 jenis API**'));
for (const [name, count] of [['Mesh', 109], ['Group', 100], ['MeshStandardMaterial', 80], ['CylinderGeometry', 47]]) {
  assert.match(audit.stdout, new RegExp(`\\b${count}\\s+${name}\\b`), `${name} migration count must be audited`);
}
assert.match(map, /Three\.js tetap ada sebagai CPU-side authoring compatibility dan recovery fallback/);
assert.match(map, /Renderer GPU utama sudah Babylon/);
console.log('babylon-api-map: live source inventory, API counts and migration guard PASS');
