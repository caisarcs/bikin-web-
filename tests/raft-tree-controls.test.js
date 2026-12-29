'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const html = fs.readFileSync('game/raft/index.html', 'utf8');
const css = fs.readFileSync('game/raft/css/raft.css', 'utf8');

assert.match(source, /window\.RAFT_COMBAT\s*=\s*Object\.freeze\(/,
  'combat IIFE harus mengekspor accessor senjata yang aman');
assert.match(source, /currentWeapon\s*:\s*\(\)\s*=>/,
  'accessor senjata harus menyediakan currentWeapon');
const patchStart = source.indexOf('/* PEMBARUAN RAFT:');
const patch = source.slice(patchStart);
const chopStart = patch.indexOf('const chop=');
const chopEnd = patch.indexOf("addEventListener('keydown'", chopStart);
const chop = patch.slice(chopStart, chopEnd);
assert.ok(chopStart >= 0 && chopEnd > chopStart, 'fungsi tebang pohon ditemukan');
assert.match(source, /RAFT_TREE_SHAKE_UPDATE\(dt\)/,
  'animasi pohon berjalan dari loop simulasi utama dengan delta waktu');
assert.doesNotMatch(source, /requestAnimationFrame\(shk\)/,
  'tidak ada loop RAF kedua yang terus hidup untuk animasi pohon');
assert.doesNotMatch(chop, /\bowned\s*\(|\bcur\b/,
  'fungsi tebang tidak boleh mengakses variabel lokal IIFE combat');
assert.match(chop, /RAFT_COMBAT\?\.currentWeapon\?\.\(\)/,
  'tebang mengambil senjata melalui accessor lintas-scope');
assert.match(patch, /code\s*==\s*['"]KeyH['"]\s*&&\s*!e\.repeat\)\s*chop\(\)/,
  'H menjadi tombol tebang yang terpisah');
assert.doesNotMatch(patch, /code\s*==\s*['"]KeyF['"]\)\s*chop\(\)/,
  'F tidak lagi memicu tebang');
assert.match(source, /code=='KeyF'\)atk\(\)/,
  'F tetap menjadi tombol serang');
assert.match(html, /id="bChop"/,
  'ada tombol tebang mobile yang terpisah');
assert.match(patch, /\$e\(['"]bChop['"]\).*addEventListener\(['"]click['"],chop\)/,
  'tombol mobile khusus menjalankan tebang');
assert.doesNotMatch(patch, /ma\.addEventListener\(['"]click['"],chop\)/,
  'tombol serang mobile tidak boleh menjalankan tebang');
assert.match(css, /#bChop\s*\{/,
  'tombol tebang mobile punya posisi khusus');

console.log('raft-tree-controls: 10 pemeriksaan lulus');
