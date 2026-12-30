'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const demolition = require('../game/raft/js/demolition-core.js');
const source = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const html = fs.readFileSync('game/raft/index.html', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');

assert.equal(demolition.isRemovableType(0), false, 'pondasi/fondasi sel dilindungi');
assert.equal(demolition.isRemovableType(1), true, 'meja kerja dapat dibongkar');
assert.equal(demolition.isRemovableType(22), true, 'obor dapat dibongkar');
assert.equal(demolition.isRemovableType(-1), false, 'indeks negatif ditolak');
assert.equal(demolition.isRemovableType(31), true, 'rakit kedua dapat dibongkar');
assert.equal(demolition.isRemovableType(32), false, 'indeks setelah rakit kedua ditolak');
const catalog = [{ c: { kayu: 2, plastik: 1 } }, { c: { obor: 1 } }];
const refund = demolition.refundFor(1, catalog);
assert.deepEqual(refund, { obor: 1 });
refund.obor = 99;
assert.equal(catalog[1].c.obor, 1, 'refund tidak mengubah katalog asli');
assert.deepEqual(demolition.refundFor(0, catalog), null, 'pondasi tidak punya refund bongkar');
const sharedMaterial = { disposed: 0, dispose() { this.disposed++; } };
const uniqueMaterial = { disposed: 0, dispose() { this.disposed++; } };
const geometry = { disposed: 0, dispose() { this.disposed++; } };
const mockRoot = { traverse(fn) { fn({ geometry, material: [sharedMaterial, uniqueMaterial] }); } };
assert.equal(demolition.disposeObjectResources(mockRoot, [sharedMaterial]), true,
  'pembersihan resource menerima objek Three.js');
assert.equal(geometry.disposed, 1, 'geometri objek yang dibongkar dibersihkan');
assert.equal(sharedMaterial.disposed, 0, 'material bersama tetap hidup');
assert.equal(uniqueMaterial.disposed, 1, 'material khusus objek ikut dibersihkan');
assert.match(html, /startup-auth\.js/, 'modul gameplay menunggu gerbang autentikasi');
const moduleOrder = Array.from(startup.matchAll(/[\"'](\.\/js\/[^\"']+|\.\/assets\/vendor\/[^\"']+|\.\/shaders\/[^\"']+)[\"']/g), m => m[1]);
assert.ok(moduleOrder.indexOf('./js/demolition-core.js') < moduleOrder.indexOf('./js/raft.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles'), 'helper bongkar dimuat sebelum gameplay');
assert.match(source, /demolitionMode/,
  'gameplay punya state mode bongkar');
assert.match(source, /document\.querySelectorAll\('#bb button\[data-i\]'\)/,
  'tombol Mode Bongkar tidak tertangkap sebagai pilihan katalog bangunan');
assert.match(source, /\$\('bb'\)\.prepend\(db\)/,
  'tombol Mode Bongkar terlihat di awal panel bangunan');
assert.match(source, /demolishTarget\(/,
  'aksi bangun diarahkan ke proses bongkar saat mode aktif');
assert.match(source, /floorMeshes/,
  'lantai atas punya referensi runtime untuk dibongkar');
assert.match(source, /p\.mesh\s*=\s*o/,
  'props menyimpan referensi mesh runtime');
assert.match(source, /f\.mesh\s*=\s*o/,
  'pagar menyimpan referensi mesh runtime');
assert.match(source, /floorMeshes\.set\(g\.k,o\)/,
  'lantai atas yang baru dipasang terdaftar untuk dibongkar');
assert.match(source, /floorMeshes\.set\(k,o\)/,
  'lantai atas mendapatkan referensi setelah load');
assert.match(source, /record\.storage[\s\S]*inv\[k\]=\(inv\[k\]\|\|0\)\+n/,
  'isi peti dikembalikan langsung ke inventaris');
assert.match(source, /record\.job&&record\.job\.remaining>0[\s\S]*record\.res&&record\.res\.remaining>0[\s\S]*record\.cook&&record\.cook\.remaining>0[\s\S]*record\.crop/,
  'smelting, pengeringan, penelitian, memasak, dan tanaman aktif dilindungi dari kehilangan progres');
assert.match(source, /refundFor\(type,B\)/,
  'biaya pembangunan dikembalikan dari katalog asli');
assert.match(source, /function disposeDemolishedResources\(root\)\{const shared=\[\.\.\.Object\.values\(PMC\),\.\.\.WM\];RAFT_DEMOLITION\.disposeObjectResources\(root,shared\)\}/,
  'pembongkaran membersihkan geometri dan material unik sambil menjaga material cache bersama');
assert.match(source, /disposeDemolishedResources\(mesh\)/,
  'pembongkaran memakai pembersihan resource terkontrol');
assert.doesNotMatch(source, /if\(GFX\.disposeTree\)GFX\.disposeTree\(mesh\)/,
  'pembongkaran tidak membuang material yang dipakai bersama objek lain');
assert.match(source, /hit\.distance>6\.5/,
  'pembongkaran dibatasi jarak raycast');
assert.match(source, /if\(e\.code==['"]KeyX['"]&&bm&&!menu\)toggleDemolitionMode\(\)/,
  'mode bongkar bisa dibatalkan dengan X');
assert.doesNotMatch(source, /props:props\.map\(p=>\(\{[^}]*mesh:/s,
  'mesh Three.js tidak disimpan ke JSON');

console.log('raft-demolition: 32 pemeriksaan lulus');
