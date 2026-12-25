'use strict';
const assert = require('node:assert/strict');
const torch = require('../game/raft/js/torch-core.js');

assert.equal(torch.id, 'obor');
assert.deepEqual({ ...torch.recipe.cost }, { kayu: 3, daun: 2, plastik: 1 });
assert.equal(torch.building.modelIndex, 22);
assert.deepEqual({ ...torch.building.c }, { obor: 1 });
assert.ok(torch.lightIntensity(0.0) > torch.lightIntensity(0.5),
  'cahaya obor lebih kuat tengah malam daripada tengah hari');
assert.ok(torch.lightIntensity(0.0) <= 1.3 && torch.lightIntensity(0.0) >= 1.1,
  'intensitas malam dibatasi agar konsisten');
assert.ok(torch.lightIntensity(0.5) >= 0.2 && torch.lightIntensity(0.5) <= 0.4,
  'intensitas siang rendah');
assert.equal(torch.lightIntensity(NaN), torch.lightIntensity(0.0),
  'nilai waktu yang tidak valid memakai fallback aman');

console.log('torch-core: 7 pemeriksaan lulus');
