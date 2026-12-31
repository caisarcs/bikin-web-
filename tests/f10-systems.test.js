'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const validator = require('../game/raft/js/server-validation-core.js');
const demolition = require('../game/raft/js/demolition-core.js');
for (const [type, label] of [[23,'atap'],[24,'balkon'],[25,'furnitur'],[26,'mesin'],[27,'workshop'],[28,'penyiram'],[29,'gudangPanen'],[30,'kemudi'],[31,'perahu']]) {
  assert.ok(src.includes("'" + label + "'"), label + ' ada di katalog model');
  assert.equal(demolition.isRemovableType(type), true, label + ' bisa dibongkar');
}
assert.match(src, /engineProp=props\.find\(p=>p\.t===26\).*engineProp\.fuel/);
assert.match(src, /spr\.tank=Math\.max\(0,spr\.tank-dt\*\.025\)/);
assert.match(src, /p\.crop\.remaining-=dt\*\(irrigated\?2:1\)/);
assert.match(src, /const store=props\.find\(q=>q\.t===29/);
assert.match(src, /low-mats/ , 'menu bangunan menandai material yang kurang');
assert.match(src, /!materialsReady\?0xff3030/, 'ghost bangunan menjadi merah saat material kurang');
assert.match(src, /t===27[\s\S]*Workshop Upgrade/);
const world = { cells:['0,0'], floors:[], decks:[], fences:[], props:[
  {k:'0,0',x:0,z:0,t:26,fuel:80},
  {k:'0,0',x:1,z:0,t:28,tank:100},
  {k:'0,0',x:2,z:0,t:29,storage:{kentang:3}},
  {k:'0,0',x:0,z:1,t:30},
  {k:'0,0',x:1,z:1,t:31}
], rg:{} };
assert.equal(validator.isRaft(world), true, 'server menerima tipe F10 dan status mesin/penyiram/gudang');
world.props[1].tank = 101;
assert.equal(validator.isRaft(world), false, 'server menolak tangki di atas kapasitas');
assert.match(src, /else if\(t===30\)[\s\S]*Kemudi kiri[\s\S]*Kemudi kanan[\s\S]*Trim layar[\s\S]*Throttle mesin[\s\S]*else if\(t===31\)[\s\S]*Naiki dan kemudikan/, 'kemudi dan rakit kedua membuka kontrol arah');
assert.match(src, /Perahu Kecil[\s\S]*once:true\}\);BI\.push\([^)]*perahu/, 'rakit kedua hanya dapat dibangun sekali');
assert.match(src, /boatLevel:p\.t===31[\s\S]*boatFuel:p\.t===31/, 'level dan bahan bakar perahu tersimpan');
assert.match(src, /motor\?9\.2:level>=2\?6\.6:5\.1/, 'upgrade meningkatkan kecepatan kendaraan');
console.log('f10-systems: pemeriksaan lulus');
