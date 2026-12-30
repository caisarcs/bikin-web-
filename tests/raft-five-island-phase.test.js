'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Islands = require('../game/raft/js/island-world-core.js');
const Fauna = require('../game/raft/js/fauna-database.js');
const Population = require('../game/raft/js/fauna-population-core.js');
const game = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const active = Islands.allIslands().slice(0, Islands.ACTIVE_ISLAND_COUNT);
assert.equal(Islands.ACTIVE_ISLAND_COUNT, 8, 'delapan pulau story menjadi jalur campaign');
assert.equal(active.length, 8);
assert.deepEqual(active.map(row => row.biome), ['rocky','wreck','lush','mangrove','urban','coral','cold','oasis']);
assert.match(game, /const ACTIVE_ISLAND_COUNT=IWC\.ACTIVE_ISLAND_COUNT\|\|5,MAX_TREE_CUTS=IWC\.MAX_STORED_TREE_CUTS\|\|IWC\.totalTreeCount[\s\S]*ST\.splice\(ACTIVE_ISLAND_COUNT\)/, 'runtime menyiapkan delapan pulau campaign dan memisahkan eksplorasi procedural');
assert.match(game, /window\.RAFT_ACTIVE_ISLAND_COUNT=ACTIVE_ISLAND_COUNT/);
assert.equal(Islands.allIslands().length, 16, '16 entri katalog legacy dipertahankan demi kompatibilitas save');
const firstInfinite = Islands.infiniteIslandForCell(-8, 18);
assert.ok(firstInfinite && firstInfinite.infinite, 'grid procedural menambah pulau di luar katalog legacy');
assert.ok(firstInfinite.index > 16);
const server=fs.readFileSync('index.js','utf8');
assert.match(server,/const ACTIVE_ISLAND_COUNT = IslandWorld\.ACTIVE_ISLAND_COUNT/,'server menggunakan batas campaign yang sama');
const movementBranch = server.split("} else if (m.t === 'm')")[1]?.split("} else if (m.t === 'E')")[0] || '';
assert.match(movementBranch,/MPSEC\.validIslandPosition\(i, x, z\)/,'server menerima pulau procedural yang valid');
assert.doesNotMatch(movementBranch,/i\s*>=\s*ACTIVE_ISLAND_COUNT/,'server tidak memotong pulau procedural ke jumlah campaign');
const expectedResources = [
  ['batu','pasir','tanahliat','bijihbesi','bijihtembaga'],
  ['besi','plastik','kayu','tali','baut'],
  ['kayu','kelapa','bunga','nanas','mangga'],
  ['kayu','daun','rumputlaut','tanahliat','kelapa'],
  ['besi','baut','engsel','ingotbesi','papanSirkuit'],
  ['pasir','rumputlaut','batu','kerang','bunga'],
  ['batu','bijihbesi','bijihtembaga','bulu','kulit'],
  ['kelapa','air','bunga','nanas','semangka','mangga']
];
for (let i=0;i<8;i++) {
  const island=active[i], biome=Islands.BIOMES[island.biome];
  for (const resource of expectedResources[i]) assert.ok(biome.pool.includes(resource), `${island.name} memiliki sumber daya ${resource}`);
  assert.equal(Islands.treeLayout(i).length, Islands.treeCount(i), `${island.name} jumlah pohon mengikuti luas dan bioma procedural`);
  assert.ok(Islands.rockLayout(i,island.radius).length >= 24, `${island.name} memiliki denah bebatuan`);
  assert.ok(Islands.floraLayout(i).length >= 36, `${island.name} memiliki denah flora`);
  for (const habitat of Fauna.HABITATS) {
    const species=Fauna.BIOME_POOLS[island.biome][habitat];
    if ((habitat==='shore' && island.biome==='urban') || (island.biome==='cold' && ['surface','underwater'].includes(habitat))) assert.equal(species.length,0,`${island.name} tidak dipaksa memiliki fauna ${habitat}`);
    else assert.ok(species.length>0, `${island.name} memiliki fauna habitat ${habitat}`);
  }
}
const initial=Population.createInitial(Islands.allIslands(),Islands.radii());
for(let i=0;i<5;i++) for(const mob of initial.islands[i]) {
  const species=Fauna.getSpecies(mob.ty);
  assert.ok(species.biomes.includes(active[i].biome), `${species.id} cocok dengan bioma ${active[i].biome}`);
}
console.log('raft-campaign-and-infinite-exploration: PASS (8 story islands, legacy catalogue preserved, procedural open-world islands outside catalogue)');
