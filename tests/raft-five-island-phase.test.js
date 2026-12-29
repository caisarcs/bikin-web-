'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Islands = require('../game/raft/js/island-world-core.js');
const Fauna = require('../game/raft/js/fauna-database.js');
const Population = require('../game/raft/js/fauna-population-core.js');
const game = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const active = Islands.allIslands().slice(0, 5);
assert.equal(Islands.ACTIVE_ISLAND_COUNT, 5, 'fasa aktif didefinisikan terpusat');
assert.equal(active.length, 5);
assert.deepEqual(active.map(row => row.biome), ['rocky','wreck','lush','mangrove','urban']);
assert.match(game, /const ACTIVE_ISLAND_COUNT=IWC\.ACTIVE_ISLAND_COUNT\|\|5;[\s\S]*ST\.splice\(ACTIVE_ISLAND_COUNT\)/, 'runtime hanya membuat lima pulau tahap awal');
assert.match(game, /window\.RAFT_ACTIVE_ISLAND_COUNT=ACTIVE_ISLAND_COUNT/);
assert.equal(Islands.allIslands().length, 16, 'katalog ekspansi tetap utuh');
const server=fs.readFileSync('index.js','utf8');
assert.match(server,/const ACTIVE_ISLAND_COUNT = IslandWorld\.ACTIVE_ISLAND_COUNT/,'server menggunakan batas aktif yang sama');
assert.match(server,/i >= ACTIVE_ISLAND_COUNT \|\| !MPSEC\.validIslandPosition/,'server menolak interaksi ke 11 pulau yang belum aktif');
const expectedResources = [
  ['batu','pasir','tanahliat','bijihbesi','bijihtembaga'],
  ['besi','plastik','kayu','tali','baut'],
  ['kayu','kelapa','bunga','nanas','mangga'],
  ['kayu','daun','rumputlaut','tanahliat','kelapa'],
  ['besi','baut','engsel','ingotbesi','papanSirkuit']
];
for (let i=0;i<5;i++) {
  const island=active[i], biome=Islands.BIOMES[island.biome];
  for (const resource of expectedResources[i]) assert.ok(biome.pool.includes(resource), `${island.name} memiliki sumber daya ${resource}`);
  assert.equal(Islands.treeLayout(i).length, (72 + i % 15) * 2, `${island.name} memiliki kepadatan pohon dua kali lipat`);
  assert.ok(Islands.rockLayout(i,island.radius).length >= 52, `${island.name} memiliki denah bebatuan`);
  assert.ok(Islands.floraLayout(i).length >= 98, `${island.name} memiliki denah flora`);
  for (const habitat of Fauna.HABITATS) {
    const species=Fauna.BIOME_POOLS[island.biome][habitat];
    if (habitat==='shore' && island.biome==='urban') assert.equal(species.length,0,'Tangaroa urban tidak dipaksa punya satwa pantai');
    else assert.ok(species.length>0, `${island.name} memiliki fauna habitat ${habitat}`);
  }
}
const initial=Population.createInitial(Islands.allIslands(),Islands.radii());
for(let i=0;i<5;i++) for(const mob of initial.islands[i]) {
  const species=Fauna.getSpecies(mob.ty);
  assert.ok(species.biomes.includes(active[i].biome), `${species.id} cocok dengan bioma ${active[i].biome}`);
}
console.log('raft-five-island-phase: PASS (5 bioma aktif, sumber daya, pohon, batu, flora, fauna; katalog ekspansi tetap 16)');
