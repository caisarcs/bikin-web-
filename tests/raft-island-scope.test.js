'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const patchStart = source.indexOf('/* PEMBARUAN RAFT:');
assert.notEqual(patchStart, -1, 'patch gameplay lama ditemukan');
const patch = source.slice(patchStart);

assert.doesNotMatch(patch, /\bIS\s*\.forEach\s*\(/,
  'inisialisasi pohon harus memakai daftar pulau yang tersedia di window.ISX');
assert.doesNotMatch(patch, /\bIS\s*\[\s*n\.k\s*\]/,
  'lookup pulau untuk peti harus memakai window.ISX');
assert.match(patch, /window\.ISX/,
  'patch gameplay menggunakan daftar pulau yang diekspor secara eksplisit');
assert.doesNotMatch(patch, /R\.domElement\.addEventListener\(['"]mousedown['"],\s*chop\)/,
  'tebang pohon tidak boleh berbagi klik mouse utama dengan aksi pemain');
assert.match(patch, /KeyH/ , 'pemain desktop menebang dengan tombol H');
assert.doesNotMatch(patch, /KeyF['"]\)chop\(/, 'F tidak memicu tebang pohon');

console.log('raft-island-scope: 5 pemeriksaan lulus');
