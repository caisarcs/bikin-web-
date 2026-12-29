'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const I = require('../game/raft/js/island-world-core.js');

const extras = I.generateExtras();
assert.equal(extras.length, 8, 'delapan pulau eksplorasi dibuat');
assert.deepEqual(I.generateExtras(), extras, 'posisi dan bioma pulau stabil untuk seed yang sama');
assert.equal(I.allIslands().length, 16, 'delapan pulau cerita + delapan pulau eksplorasi');
assert.equal(I.radii().length, 16, 'server mengenali radius keenam belas pulau');
assert.deepEqual(I.legacyRadii().slice(0, 8), [318, 354, 372, 372, 402, 372, 402, 438], 'radius dunia baru memakai skala enam kali');
assert.deepEqual(I.legacyRadii(), I.legacyRadii(), 'radius anchor legacy deterministik');
assert.deepEqual(I.routeOrder(), [0, 8, 1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15], 'rute mengikuti urutan jarak dan menyelingi pulau opsional');
assert.equal(I.adjacentIslands(0, 8), true, 'pulau opsional pertama berada di antara pulau cerita pertama dan kedua');
assert.equal(I.adjacentIslands(0, 1), true, 'dua pulau cerita berurutan tetap dapat dicapai');
assert.equal(I.adjacentIslands(0, 2), false, 'lompatan rute yang terlalu jauh ditolak');
assert.equal(I.adjacentIslands(0, 15), false, 'ujung peta tidak dianggap berdekatan');
assert.ok(extras.every(x => I.BIOMES[x.biome] && x.radius >= 300 && x.radius <= 408), 'pulau eksplorasi diperbesar enam kali dan valid');
assert.ok(I.STORY.every((x,i)=>x.distance===I.BASE_STORY[i].distance*5 && x.radius===I.BASE_STORY[i].radius*6), 'jarak pulau cerita 5x dan radius 6x');
assert.deepEqual(I.EXTRA_DISTANCE,[1450,2950,4800,7050,9600,12450,15950,20100], 'jarak pulau opsional diperjauh lima kali');
assert.ok(I.radii()[0] >= 318 && I.radii()[7] >= 438, 'pulau cerita juga diperbesar enam kali secara konsisten');
for (let i = 0; i < 16; i++) {
  const layout = I.treeLayout(i);
  assert.equal(layout.length, 34 + i % 9, `jumlah pohon hutan pulau ${i} bertambah dan konsisten`);
  assert.equal(layout.length, I.treeCount(i), `server dan klien memakai jumlah pohon pulau ${i} yang sama`);
  assert.ok(layout.every(t => ['palm','broadleaf','pine','mangrove','hardwood'].includes(t.species) && t.scale >= .78 && t.scale <= 1.6), `spesies dan ukuran pohon pulau ${i} valid`);
  assert.deepEqual(I.treeLayout(i), layout, `posisi pohon pulau ${i} deterministik`);
  assert.ok(layout.every(t => Number.isFinite(t.angle) && t.radius >= I.radii()[i] * .24 && t.radius < I.radii()[i] * .78 && t.height >= 6.2 && t.height <= 12), `pohon pulau ${i} berada dalam area pulau`);
  const flora = I.floraLayout(i);
  assert.equal(flora.length, 64 + i % 17, `vegetasi hutan pulau ${i} bertambah dan deterministik`);
  assert.deepEqual(I.floraLayout(i), flora, `posisi vegetasi pulau ${i} stabil`);
  assert.ok(flora.every(f => I.FLORA_BY_BIOME[I.allIslands()[i].biome].includes(f.type) && f.radius <= I.radii()[i] * .84 && f.scale >= .58 && f.scale <= 1.53 && Math.abs(f.y-I.terrainHeight(i,Math.cos(f.angle)*f.radius,Math.sin(f.angle)*f.radius))<=.0011 && f.yaw >= 0 && f.yaw < Math.PI * 2), `flora pulau ${i} cocok dengan bioma`);
  const rocks = I.rockLayout(i, I.radii()[i]);
  assert.equal(rocks.length, 26 + i % 13, `pulau ${i} punya sebaran batu procedural yang diperbanyak`);
  assert.deepEqual(I.rockLayout(i, I.radii()[i]), rocks, `batu pulau ${i} deterministik`);
  assert.ok(rocks.every(r => Number.isFinite(r.x) && Number.isFinite(r.y) && Math.hypot(r.x,r.z) <= I.radii()[i] * .95 && r.scaleX > .5 && r.scaleY > .3 && r.scaleZ > .4 && r.variant >= 0 && r.variant <= 2), `posisi dan ukuran batu pulau ${i} valid`);
  const offsets = I.cacheOffsets(i);
  assert.equal(offsets.length, 3, `pulau ${i} punya tiga peti`);
  assert.deepEqual(I.cacheOffsets(i), offsets, `lokasi peti pulau ${i} deterministik`);
  assert.ok(offsets.every(p => Math.hypot(p.x, p.z) < I.radii()[i] * .6), `peti pulau ${i} berada dekat pantai`);
  for (let c = 0; c < 3; c++) {
    const reward = I.cacheReward(i, c);
    assert.ok(reward && Object.keys(reward).length > 0, `peti ${i}:${c} memberi hadiah`);
    assert.deepEqual(I.cacheReward(i, c), reward, `hadiah peti ${i}:${c} deterministik`);
    assert.ok(Object.values(reward).every(n => Number.isInteger(n) && n > 0), `jumlah hadiah peti ${i}:${c} valid`);
  }
}
for (let i=0;i<16;i++) {
  const layout=I.landscapeLayout(i),R=I.radii()[i];
  assert.ok(layout.peaks.length>=2&&layout.peaks.length<=4, `pulau ${i} punya 2-4 puncak gunung`);
  assert.ok(layout.waterfalls.length>=1&&layout.waterfalls.length<=3, `pulau ${i} punya air terjun`);
  assert.ok(layout.buildings.length>=4&&layout.ruins.length>=5&&layout.people.length>=2, `pulau ${i} punya permukiman, reruntuhan dan penduduk`);
  const peakHeight=Math.max(...layout.peaks.map(peak=>I.terrainHeight(i,peak.x,peak.z))),coastHeight=I.terrainHeight(i,R*.975,0),centerHeight=I.terrainHeight(i,0,0);
  assert.ok(peakHeight>centerHeight+R*.08, `pulau ${i} punya relief gunung yang menonjol`);
  assert.ok(Number.isFinite(coastHeight)&&peakHeight>coastHeight+R*.05, `pulau ${i} punya lereng menuju tebing pantai`);
  assert.ok(layout.waterfalls.every(w=>w.radius<R*.8&&w.fall>R*.05), `air terjun pulau ${i} berada di lereng tebing`);
}
assert.notDeepEqual(I.generateExtras(123), extras, 'seed berbeda menghasilkan peta berbeda');
assert.deepEqual(I.treeLayout(12, 123), I.treeLayout(12, 123), 'seed dan indeks sama menghasilkan posisi pohon sama');
assert.equal(I.cacheReward(99, 0), null, 'indeks pulau tidak valid tidak memberi hadiah');
assert.equal(I.cacheReward(0, 3), null, 'indeks peti tidak valid tidak memberi hadiah');
const raftSource = fs.readFileSync(require.resolve('../game/raft/js/raft.js'), 'utf8');
const inventory = raftSource.match(/const inv=\{([^}]+)\}/);
assert.ok(inventory, 'inventaris game ditemukan untuk validasi hadiah bioma');
const itemIds = new Set([...inventory[1].matchAll(/([A-Za-z_$][\w$]*):/g)].map(match => match[1]));
for (const [biome, definition] of Object.entries(I.BIOMES)) {
  for (const item of definition.pool) assert.ok(itemIds.has(item), `bioma ${biome} tidak memberi item yang tidak dikenal (${item})`);
}
const html = fs.readFileSync(require.resolve('../game/raft/index.html'), 'utf8');
assert.ok(html.indexOf('island-world-core.js') < html.indexOf('islands.js') && html.indexOf('islands.js') < html.indexOf('raft.js'), 'island core dimuat sebelum helper pulau dan game');
console.log('island-world-core: PASS (jarak 5x, pulau 6x, 16 gunung, air terjun, desa, reruntuhan, hutan dan 48 peti)');
