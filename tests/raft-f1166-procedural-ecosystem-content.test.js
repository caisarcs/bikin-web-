'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const IslandWorld = require('../game/raft/js/island-world-core.js');
const Fauna = require('../game/raft/js/fauna-database.js');
const FaunaPopulation = require('../game/raft/js/fauna-population-core.js');
const ProceduralCaches = require('../game/raft/js/procedural-cache-core.js');
const VillageSimulation = require('../game/raft/js/village-simulation-core.js');

const root = path.resolve(__dirname, '..');
const serverSource = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const clientSource = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');

function findDynamicIslands(seed = IslandWorld.DEFAULT_SEED) {
  const ids = IslandWorld.nearbyWorldIslands(0, 0, 16000, 16000, seed);
  return ids.map(index => IslandWorld.getIsland(index, seed)).filter(island => island?.infinite === true);
}

const dynamic = findDynamicIslands();
assert.ok(dynamic.length >= 12, 'sampel radial harus menghasilkan pulau dinamis dalam empat arah');
const large = dynamic.filter(island => island.worldLayer === 'large-procedural' && IslandWorld.isVillageEligible(island.index));
assert.ok(large.length >= 2, 'sampel harus mencakup pulau besar/raksasa untuk desa');
assert.ok(FaunaPopulation.MAX_PROCEDURAL_ISLANDS >= 512, 'fauna procedural harus bisa bertahan pada eksplorasi panjang');
assert.ok(FaunaPopulation.MAX_PROCEDURAL_TOTAL >= 16384, 'batas fauna global harus sesuai kapasitas 512 pulau');
const legacyFauna = FaunaPopulation.createInitial(IslandWorld.allIslands(), require('../game/raft/js/multiplayer-security-core.js').ISLAND_RADII);
const legacyIds = new Set(legacyFauna.islands.flat().map(row => row.id));
let nextId = FaunaPopulation.nextId(legacyFauna.islands);
const proceduralSnapshot = Object.create(null);

for (const island of [dynamic[0], dynamic[1], large[0], large[1]]) {
  const first = FaunaPopulation.createProceduralIsland(island, island.index, IslandWorld.DEFAULT_SEED, nextId);
  const duplicate = FaunaPopulation.createProceduralIsland(island, island.index, IslandWorld.DEFAULT_SEED, nextId);
  assert.deepEqual(first, duplicate, `fauna island ${island.index} harus deterministik`);
  assert.ok(first.length > 0 && first.length <= FaunaPopulation.MAX_PROCEDURAL_PER_ISLAND);
  for (const mob of first) {
    assert.ok(!legacyIds.has(mob.id), 'ID fauna procedural tidak boleh bentrok dengan fauna katalog');
    assert.ok(Math.abs(mob.x) <= 599 && Math.abs(mob.z) <= 599, 'koordinat harus dapat disimpan sebagai angka aman');
    assert.ok(Math.hypot(mob.hx, mob.hz) <= island.radius * 1.08);
    assert.ok(Fauna.getSpecies(mob.ty));
  }
  proceduralSnapshot[String(island.index)] = first;
  nextId = FaunaPopulation.nextId([first]);
}
assert.equal(FaunaPopulation.validateProceduralSnapshot(proceduralSnapshot, legacyFauna.islands), true);
const restored = FaunaPopulation.restoreProcedural(proceduralSnapshot);
assert.equal(restored.size, Object.keys(proceduralSnapshot).length);
assert.deepEqual(FaunaPopulation.snapshotProcedural(restored), proceduralSnapshot);

// Long-exploration persistence regression: 129 visited islands must not hit the old 128-island ceiling.
const longRunSnapshot = Object.create(null);
let longRunNextId = FaunaPopulation.nextId(legacyFauna.islands);
for (const island of dynamic.slice(0, 129)) {
  const rows = FaunaPopulation.createProceduralIsland(island, island.index, IslandWorld.DEFAULT_SEED, longRunNextId);
  longRunSnapshot[String(island.index)] = rows;
  longRunNextId = FaunaPopulation.nextId([rows]);
}
assert.equal(Object.keys(longRunSnapshot).length, 129);
assert.equal(FaunaPopulation.validateProceduralSnapshot(longRunSnapshot, legacyFauna.islands), true,
  'save fauna harus menerima lebih dari 128 pulau radial yang dikunjungi');
assert.ok(Object.values(longRunSnapshot).reduce((n, rows) => n + rows.length, 0) <= FaunaPopulation.MAX_PROCEDURAL_TOTAL);
assert.equal(FaunaPopulation.validateProceduralSnapshot({ '0600000000000001': [] }, legacyFauna.islands), false,
  'snapshot fauna harus menolak ID pulau non-kanonis');

for (const island of dynamic.slice(0, 24).concat(large)) {
  const first = IslandWorld.cacheOffsets(island.index);
  const second = IslandWorld.cacheOffsets(island.index);
  assert.deepEqual(first, second, 'posisi peti harus deterministik');
  assert.equal(first.length, 3);
  for (let slot = 0; slot < 3; slot++) {
    const position = ProceduralCaches.position(island.index, slot);
    assert.ok(position && IslandWorld.isLand(island.index, position.x, position.z), 'peti harus di daratan');
    assert.equal(IslandWorld.isLake(island.index, position.x, position.z), false, 'peti tidak boleh di danau');
    if (island.worldLayer === 'large-procedural') {
      assert.equal(IslandWorld.villageClearance(island.index, position.x, position.z, 6), false,
        'peti pulau besar harus menghindari zona bangunan');
    }
    assert.deepEqual(ProceduralCaches.reward(island.index, slot), ProceduralCaches.reward(island.index, slot));
  }
  const key = ProceduralCaches.keyFor(island.index, 1);
  assert.equal(key, `${island.index}:1`);
  const claimed = ProceduralCaches.markClaimed({}, island.index, 1);
  assert.equal(ProceduralCaches.isClaimed(claimed, island.index, 1), true);
  assert.equal(ProceduralCaches.validateSnapshot(claimed), true);
  assert.equal(ProceduralCaches.markClaimed(claimed, island.index, 1)[key], 1);
}
assert.equal(ProceduralCaches.keyFor(16, 3), null);
assert.equal(ProceduralCaches.validateSnapshot({ '00016:0': 1 }), false);
assert.equal(ProceduralCaches.validateSnapshot({ '6000000000000001:0': 1 }), false,
  'klaim peti hanya boleh untuk island ID procedural yang benar-benar ada');

const villageIsland = large.find(island => IslandWorld.landscapeLayout(island.index).people.length > 0);
assert.ok(villageIsland, 'butuh desa untuk pengujian rutinitas penduduk');
const dawn = VillageSimulation.snapshot(villageIsland.index, .1);
const work = VillageSimulation.snapshot(villageIsland.index, .4);
const market = VillageSimulation.snapshot(villageIsland.index, .75);
const night = VillageSimulation.snapshot(villageIsland.index, .95);
assert.deepEqual(work, VillageSimulation.snapshot(villageIsland.index, .4), 'jadwal desa harus deterministik');
assert.ok(dawn.people.every(person => person.action === 'rest'));
assert.ok(work.people.every(person => person.action === 'work'));
assert.ok(market.people.every(person => person.action === 'market'));
assert.ok(night.people.every(person => person.action === 'rest'));
for (const row of [...dawn.people, ...work.people, ...market.people, ...night.people]) {
  assert.ok(VillageSimulation.validGround(villageIsland.index, row.x, row.z));
  assert.ok(['scout','gatherer','builder'].includes(row.role));
}

assert.match(serverSource, /\\d\{1,16\}:\\d\{1,5\}/, 'validator panen server harus menerima ID pulau sampai 16 digit');
assert.match(serverSource, /validateProceduralSnapshot/);
assert.match(serverSource, /ensureProceduralFauna/);
assert.match(serverSource, /ProceduralCaches\.position/);
assert.match(serverSource, /ProceduralCaches\.markClaimed/);
assert.match(serverSource, /getFaunaGroup\(i\)/);
assert.match(serverSource, /VillageSimulation\.snapshot/);
assert.match(serverSource, /proceduralCaches: world\.proceduralCaches/);
assert.ok(clientSource.includes("proceduralCacheFlags[id+':'+cacheSlot]"));
assert.match(clientSource, /RAFT_VILLAGE_SYNC=Object\.freeze/);
assert.match(clientSource, /case 'VI':window\.RAFT_VILLAGE_SYNC/);
assert.match(clientSource, /if\(m\.i!==isl\|\|!Number\.isSafeInteger\(m\.i\)/,
  'sinkronisasi fauna klien tidak boleh membatasi island ID dinamis');
assert.doesNotMatch(clientSource, /m\.i!==isl\|\|m\.i>=8/);
assert.doesNotMatch(clientSource, /isl<0\|\|isl>=8/);

console.log(`RAFT F11.66 PROCEDURAL ECOSYSTEM CONTENT: PASS (${dynamic.length} dynamic islands sampled, ${large.length} large/giant eligible villages, ${Object.values(proceduralSnapshot).reduce((n, rows) => n + rows.length, 0)} fauna saved)`);
