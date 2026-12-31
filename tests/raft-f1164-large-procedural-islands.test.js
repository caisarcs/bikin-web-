'use strict';
const assert = require('node:assert/strict');
const World = require('../game/raft/js/open-world-generator-core.js');
const Security = require('../game/raft/js/multiplayer-security-core.js');
const Authority = require('../game/raft/js/raft-world-authority-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');
const Noise = require('../game/raft/js/procedural-noise-core.js');
const fs = require('node:fs');
const path = require('node:path');

// A disjoint ID range keeps all previously generated radial islands unchanged.
assert.ok(World.WORLD_LARGE_CELL_ID_BASE > World.WORLD_CELL_ID_BASE + 9000000000000);
for (const cell of [{ x: 0, z: 0 }, { x: 8, z: -6 }, { x: -22, z: 18 }, { x: 1000000, z: -1000000 }]) {
  const id = World.pairLargeWorldCell(cell.x, cell.z);
  assert.ok(Number.isSafeInteger(id) && id >= World.WORLD_LARGE_CELL_ID_BASE);
  const decoded = World.unpairLargeWorldCell(id);
  assert.deepEqual({ x: decoded.cellX, z: decoded.cellZ }, cell);
  assert.equal(World.unpairWorldCell(id).large, true);
}
assert.equal(World.pairLargeWorldCell(1000001, 0), null);
assert.equal(World.pairLargeWorldCell(8, -6), World.pairLargeWorldCell(8, -6), 'large IDs are stable');

// Representative F11.62 radial island identity, radius and placement remain byte-stable.
const legacy = World.getIsland(4600000000000088);
assert.deepEqual({ id: legacy.id, x: legacy.x, z: legacy.worldZ, radius: legacy.radius, biome: legacy.biome }, {
  id: 'world-1-5', x: 1282.02, z: 7165.76, radius: 158.27, biome: 'wreck'
});
assert.equal(legacy.worldLayer, undefined);

const ids = World.nearbyWorldIslands(0, 0, 16000, 16000, World.DEFAULT_SEED);
const rows = ids.map(id => ({ id, island: World.getIsland(id) })).filter(row => row.island);
const large = rows.filter(row => row.island.worldLayer === 'large-procedural');
assert.ok(large.length >= 8, `sample should include several newly generated large islands; got ${large.length}`);
assert.deepEqual(ids, World.nearbyWorldIslands(0, 0, 16000, 16000, World.DEFAULT_SEED), 'expanded world queries stay deterministic');
assert.deepEqual(large.map(row => row.id), World.nearbyInfiniteIslands(0, 0, 16000, 16000, World.DEFAULT_SEED)
  .filter(id => World.getIsland(id)?.worldLayer === 'large-procedural'), 'legacy sailing-coordinate query exposes large islands');

const quadrantCounts = [0, 0, 0, 0];
for (const row of large) {
  const { id, island } = row;
  const size = World.islandSize(id, World.DEFAULT_SEED);
  const layout = World.landscapeLayout(id, World.DEFAULT_SEED);
  const profile = World.ecosystemProfile(id, World.DEFAULT_SEED);
  assert.ok(['large', 'giant'].includes(size.sizeClass), `${island.id} must classify as large/giant`);
  assert.ok(size.landArea >= 200000, 'land-area threshold is used instead of the radius label');
  assert.equal(World.isVillageEligible(id), true);
  assert.equal(layout.village.eligible, true);
  assert.equal(profile.villageEligible, true);
  assert.ok(layout.buildings.length >= 9 && layout.buildings.length <= 20);
  assert.ok(layout.people.length >= 6 && layout.people.length <= 13);
  assert.ok(layout.village.pathSegments >= 24 && layout.village.pathSegments <= 44);
  assert.ok(layout.village.plaza && World.isLand(id, layout.village.plaza.x, layout.village.plaza.z));
  const localSeed = World.deriveIslandSeed(World.DEFAULT_SEED, id, 0x51A7E11);
  const plazaSlope = Noise.sample(layout.village.plaza.x, layout.village.plaza.z, localSeed, island.biome).slope;
  assert.ok(plazaSlope <= .68, `village plaza should use buildable ground, got ${plazaSlope}`);
  for (const building of layout.buildings) {
    assert.equal(World.isLand(id, building.x, building.z), true, 'house placement must remain on land');
    const slope = Noise.sample(building.x, building.z, localSeed, island.biome).slope;
    assert.ok(slope <= .78, `house placement should prefer flat terrain, got ${slope}`);
  }
  assert.ok(World.treeCount(id) <= 4000, 'large-island tree budget stays bounded for mobile rendering');
  assert.equal(Security.validIslandPosition(id, 0, 0), true, 'multiplayer validation accepts large island IDs');
  assert.equal(Security.validIslandTravelDistance(id, island.distance, 180, island.x), true);
  assert.equal(Security.validStory({ D: 0, i: 0, r: [], cut: [`${id}:0`], X: 0, rv: 2 }), true, 'large island harvest keys fit persisted save validation');
  assert.ok(World.treeLayout(id).length > 0);
  const firstTree = World.treeLayout(id)[0];
  const position = { x: Math.cos(firstTree.angle) * firstTree.radius, z: Math.sin(firstTree.angle) * firstTree.radius };
  const inventory = Inventory.fromLegacy({ kapak: 1 }, {}, { createId: (() => { let n = 0; return () => `f1164_tree_${++n}`; })() });
  assert.equal(Authority.applyTreeChop({}, inventory, { island: id, slot: 0, weapon: 'kapak' }, {
    position, random: () => .99, capacity: 5000
  }).ok, true, 'server-authoritative harvesting accepts large procedural islands');
  if (island.x >= 0 && island.worldZ < 0) quadrantCounts[0]++;
  else if (island.x < 0 && island.worldZ < 0) quadrantCounts[1]++;
  else if (island.x < 0 && island.worldZ >= 0) quadrantCounts[2]++;
  else quadrantCounts[3]++;
}
assert.ok(quadrantCounts.every(count => count > 0), `large islands cover all four quadrants: ${quadrantCounts.join(',')}`);

// Large and legacy islands all retain a generous water gap; no radial islands overlap.
for (let a = 0; a < rows.length; a++) {
  for (let b = a + 1; b < rows.length; b++) {
    const A = rows[a].island, B = rows[b].island;
    const clearance = Math.hypot(A.x - B.x, A.worldZ - B.worldZ) - A.radius - B.radius;
    assert.ok(clearance >= 180, `islands ${A.id} and ${B.id} overlap or lose the 180 m water buffer (${clearance.toFixed(2)} m)`);
  }
}
for (const catalog of World.allIslands(World.DEFAULT_SEED)) {
  for (const row of large) {
    const island = row.island;
    const clearance = Math.hypot(island.x - catalog.x, island.worldZ + catalog.distance) - island.radius - catalog.radius;
    assert.ok(clearance >= 180, `large island ${island.id} must not overlap catalog island ${catalog.id}`);
  }
}

// Runtime must instantiate procedural settlement structures, not just generate metadata.
const raftRuntime = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
assert.match(raftRuntime, /const civilization=buildCivilization\(i,g,R\)/, 'all streamed procedural islands pass through village/ruin renderer');
assert.match(raftRuntime, /layout\.village\.pathSegments/, 'large villages render the expanded circular path');
assert.match(raftRuntime, /large\?'#91c98e'/, 'large islands are visually distinguished on the navigation map');

console.log(`raft-f1164-large-procedural-islands: PASS (${large.length} large/giant islands; all quadrants; villages; no overlaps; legacy IDs stable)`);
