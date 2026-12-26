'use strict';
const assert = require('node:assert/strict');
const Nav = require('../game/raft/js/navigation-core.js');

assert.equal(Nav.courseX(-999), -48, 'haluan dibatasi ke kiri');
assert.equal(Nav.courseX(999), 48, 'haluan dibatasi ke kanan');
assert.equal(Nav.courseX('invalid'), 0, 'haluan tidak valid kembali ke tengah');
assert.equal(Nav.steer(0, -1), -4, 'tombol kiri mengubah haluan');
assert.equal(Nav.steer(0, 1), 4, 'tombol kanan mengubah haluan');
assert.equal(Nav.steer(47, 1), 48, 'haluan tidak melewati batas');
assert.equal(Nav.steer(-47, -1), -48, 'haluan tidak melewati batas kiri');
assert.equal(Nav.courseForIsland(-14, 0), -14, 'kemudi dapat menyelaraskan pulau ke posisi rakit');
assert.equal(Nav.islandLocalX(-14, -14), 0, 'pulau berpindah ke jalur lokal rakit');
assert.deepEqual(Nav.mapPosition(150, 0, 0, -14), { x: -14, d: 150 }, 'marker peta memperhitungkan haluan dan jarak');
assert.deepEqual(Nav.mapPosition(150, 3, 2, 5), { x: 7, d: 147 }, 'marker peta ikut posisi pemain lokal');
console.log('navigation-core: PASS (10 assertions)');
