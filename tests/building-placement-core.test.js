'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const B = require('../game/raft/js/building.js');

// Tangga boleh dipasang dahulu pada penyangga yang benar.
assert.equal(B.canPlaceStair(0, true, false), true, 'tangga bisa dipasang di atas fondasi');
assert.equal(B.canPlaceStair(1, true, false), true, 'tangga bisa dipasang di lantai atas');
// Lantai/dek dapat dipasang sebelum atau sesudah tangga.
assert.equal(B.canPlaceFloor(0, true, false), true, 'lantai pertama dapat dipasang');
assert.equal(B.canPlaceFloor(1, true, false), true, 'dek kedua dapat dipasang');
// Tetap menolak kondisi yang tidak aman.
assert.equal(B.canPlaceStair(2, true, false), false, 'tidak ada level ketiga');
assert.equal(B.canPlaceStair(0, false, false), false, 'tangga tanpa penyangga ditolak');
assert.equal(B.canPlaceStair(0, true, true), false, 'tangga ganda pada level yang sama ditolak');
assert.equal(B.canPlaceStair(0, true, false, true), false, 'tabrakan dengan bangunan ditolak');
assert.equal(B.canPlaceFloor(0, false, false), false, 'lantai tanpa penyangga ditolak');
assert.equal(B.canPlaceFloor(0, true, true), false, 'lantai duplikat ditolak');
const savedDirection = B.stairDirection(Math.PI / 2, undefined, undefined);
assert.ok(Math.abs(savedDirection.dx) < 1e-9 && Math.abs(savedDirection.dz + 1) < 1e-9, 'arah tangga lama dipulihkan dari rotasi');
assert.deepEqual(B.stairDirection(0, 1, 0), { dx: 1, dz: 0 }, 'arah dari save baru tetap dipertahankan');

const raft = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
assert.match(raft, /canPlaceStair\(level,support,stair,blocked\)/, 'aturan tangga digunakan oleh preview dan placement');
assert.match(raft, /canPlaceFloor\(level,support,builtAbove\)/, 'aturan lantai digunakan oleh preview dan placement');
assert.match(raft, /stairDirection\(p\.rot,p\.dx,p\.dz\)/, 'save lama memulihkan arah tangga');
assert.match(raft, /t<\.1\|\|t>12/, 'ray placement tidak menerima titik di belakang kamera');
assert.doesNotMatch(raft, /ok=support&&builtAbove&&!stair/, 'syarat lama yang mengunci urutan tangga tidak tersisa');
console.log('building-placement-core: 17 pemeriksaan lulus');
