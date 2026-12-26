'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const I = require('../game/raft/js/island-world-core.js');

const extras = I.generateExtras();
assert.equal(extras.length, 8, 'delapan pulau eksplorasi dibuat');
assert.deepEqual(I.generateExtras(), extras, 'posisi dan bioma pulau stabil untuk seed yang sama');
assert.equal(I.allIslands().length, 16, 'delapan pulau cerita + delapan pulau eksplorasi');
assert.equal(I.radii().length, 16, 'server mengenali radius keenam belas pulau');
assert.deepEqual(I.routeOrder(), [0, 8, 1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15], 'rute mengikuti urutan jarak dan menyelingi pulau opsional');
assert.equal(I.adjacentIslands(0, 8), true, 'pulau opsional pertama berada di antara pulau cerita pertama dan kedua');
assert.equal(I.adjacentIslands(0, 1), true, 'dua pulau cerita berurutan tetap dapat dicapai');
assert.equal(I.adjacentIslands(0, 2), false, 'lompatan rute yang terlalu jauh ditolak');
assert.equal(I.adjacentIslands(0, 15), false, 'ujung peta tidak dianggap berdekatan');
assert.ok(extras.every(x => I.BIOMES[x.biome] && x.radius >= 36 && x.radius <= 48), 'bioma dan pulau eksplorasi yang diperbesar valid');
for (let i = 0; i < 16; i++) {
  const layout = I.treeLayout(i);
  assert.equal(layout.length, 8 + i % 5, `jumlah pohon pulau ${i} konsisten`);
  assert.deepEqual(I.treeLayout(i), layout, `posisi pohon pulau ${i} deterministik`);
  assert.ok(layout.every(t => Number.isFinite(t.angle) && t.radius >= 2.5 && t.radius < I.radii()[i] * .7 && t.height >= 3.2 && t.height <= 5.6), `pohon pulau ${i} berada dalam area pulau`);
  const flora = I.floraLayout(i);
  assert.equal(flora.length, 14 + i % 7, `vegetasi pulau ${i} deterministik`);
  assert.deepEqual(I.floraLayout(i), flora, `posisi vegetasi pulau ${i} stabil`);
  assert.ok(flora.every(f => I.FLORA_BY_BIOME[I.allIslands()[i].biome].includes(f.type) && f.radius <= I.radii()[i] * .68), `flora pulau ${i} cocok dengan bioma`);
  const offsets = I.cacheOffsets(i);
  assert.equal(offsets.length, 3, `pulau ${i} punya tiga peti`);
  assert.deepEqual(I.cacheOffsets(i), offsets, `lokasi peti pulau ${i} deterministik`);
  assert.ok(offsets.every(p => Math.hypot(p.x, p.z) < I.radii()[i] * .4), `peti pulau ${i} berada dekat pantai`);
  for (let c = 0; c < 3; c++) {
    const reward = I.cacheReward(i, c);
    assert.ok(reward && Object.keys(reward).length > 0, `peti ${i}:${c} memberi hadiah`);
    assert.deepEqual(I.cacheReward(i, c), reward, `hadiah peti ${i}:${c} deterministik`);
    assert.ok(Object.values(reward).every(n => Number.isInteger(n) && n > 0), `jumlah hadiah peti ${i}:${c} valid`);
  }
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
console.log('island-world-core: PASS (16 pulau diperbesar, 48 peti, pohon dan flora deterministik)');
