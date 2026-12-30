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
assert.match(html, /startup-auth\.js/, 'gameplay dimuat setelah gerbang autentikasi');
assert.match(source, /bi\('bChop','axe','Tebang pohon'\)/,
  'modul gameplay membangun tombol tebang mobile terpisah setelah autentikasi');
assert.match(patch, /\$e\(['"]bChop['"]\).*addEventListener\(['"]click['"],chop\)/,
  'tombol mobile khusus menjalankan tebang');
assert.doesNotMatch(patch, /ma\.addEventListener\(['"]click['"],chop\)/,
  'tombol serang mobile tidak boleh menjalankan tebang');
assert.match(css, /#bChop\s*\{/,
  'tombol tebang mobile punya posisi khusus');


assert.match(source, /function createBatch\(geometry,material,count,castShadow,label\)[\s\S]*?mesh\.castShadow=!!castShadow;mesh\.receiveShadow=!!castShadow/, 'batch InstancedMesh mengaktifkan bayangan pada geometri high LOD');
assert.match(source, /trunk:createBatch\(geo\.trunk,(?:tm|treeTrunkMat),count,true,'high-trunk'\)/, 'batang high LOD menjadi shadow caster dan receiver');
assert.match(source, /branches:createBatch\(geo\.branches,branchMat,count,true,'high-branches'\)/, 'cabang high LOD menghasilkan dan menerima bayangan');
assert.match(source, /leaves:createBatch\(geo\.leaves,lm,count,true,'high-leaves'\)/, 'kanopi daun high LOD menghasilkan dan menerima bayangan');
assert.match(source, /lowCanopy:createBatch\(geo\.low,lowMat,count,false,'low-canopy'\)/, 'LOD pohon jauh mengurangi biaya shadow map');
assert.match(source, /left:-48,right:48,top:48,bottom:-48/, 'frustum bayangan mengikuti area gameplay lebih luas');
assert.match(source, /const half=48/, 'pusat shadow map memakai extent yang sama dengan frustum');
assert.match(source, /Math\.max\(28,Math\.min\(46,/, 'LOD caster menjaga pohon dekat tetap berada dalam shadow map tanpa membebani seluruh pulau');

console.log('raft-tree-controls: kontrol tebang, pohon InstancedMesh dan shadow LOD PASS');
