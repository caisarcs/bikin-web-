'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const World = require('../game/raft/js/open-world-generator-core.js');
const Noise = require('../game/raft/js/procedural-noise-core.js');
const Authority = require('../game/raft/js/raft-world-authority-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');

const digest = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

// Formula-based area classes and village rules are deterministic for the full catalogue.
const catalogue = World.allIslands(World.DEFAULT_SEED);
assert.equal(catalogue.length, 16);
for (let index = 0; index < catalogue.length; index++) {
  const size = World.islandSize(index, World.DEFAULT_SEED);
  const layout = World.landscapeLayout(index, World.DEFAULT_SEED);
  const profile = World.ecosystemProfile(index, World.DEFAULT_SEED);
  assert.ok(['large', 'giant'].includes(size.sizeClass), `${catalogue[index].id} should retain large-island classification`);
  assert.equal(World.isVillageEligible(index, World.DEFAULT_SEED), true);
  assert.equal(layout.village.eligible, true);
  assert.ok(layout.buildings.length >= 5 && layout.buildings.length <= 9);
  assert.ok(layout.people.length >= 4 && layout.people.length <= 7);
  assert.equal(layout.village.buildingCount, layout.buildings.length);
  assert.equal(layout.village.populationCount, layout.people.length);
  assert.equal(profile.villageEligible, true);
  assert.ok(profile.treeDensity > 0 && profile.shrubDensity > 0 && profile.flowerDensity > 0);
  for (const building of layout.buildings) {
    assert.equal(World.isLand(index, building.x, building.z), true, 'village buildings must be on land');
    const slope = Noise.sample(building.x, building.z,
      World.deriveIslandSeed(World.DEFAULT_SEED, index, 0x51A7E11), catalogue[index].biome).slope;
    assert.ok(slope <= .78, `village footprint should prefer buildable terrain (slope ${slope})`);
  }
}

// Smaller generated islands remain wild: no houses, villagers, or village trail.
const nearby = World.nearbyWorldIslands(0, 0, 16000, 16000, World.DEFAULT_SEED);
const wild = nearby.map(id => ({ id, island: World.getIsland(id), size: World.islandSize(id), layout: World.landscapeLayout(id) }))
  .filter(row => row.size.sizeClass === 'tiny' || row.size.sizeClass === 'small' || row.size.sizeClass === 'medium');
assert.ok(wild.length > 20, 'test sample should include many small/medium exploration islands');
for (const row of wild) {
  assert.equal(World.isVillageEligible(row.id), false);
  assert.equal(row.layout.village.eligible, false);
  assert.equal(row.layout.buildings.length, 0);
  assert.equal(row.layout.people.length, 0);
  assert.equal(row.layout.settlementRadius, 0);
  assert.equal(World.naturalLakeLayout(row.id).length, 0);
  assert.equal(World.waterwayLayout(row.id).length, 0);
  assert.equal(World.caveLayout(row.id).length, 0);
}

// Ecosystem and undergrowth formulas are repeatable, land-constrained, and biome-aware.
for (const row of wild.slice(0, 36)) {
  const first = World.shrubLayout(row.id, World.DEFAULT_SEED);
  const second = World.shrubLayout(row.id, World.DEFAULT_SEED);
  assert.deepEqual(first, second, 'shrub slots must be deterministic');
  assert.ok(first.length > 0, 'small islands should still carry undergrowth');
  for (const shrub of first) {
    assert.equal(shrub.type, 'shrub');
    assert.ok(Number.isFinite(shrub.y) && shrub.y >= 1);
    assert.ok(World.isLand(row.id, Math.cos(shrub.angle) * shrub.radius, Math.sin(shrub.angle) * shrub.radius));
  }
  const fullFlora = World.floraLayout(row.id, World.DEFAULT_SEED);
  assert.equal(fullFlora.filter(item => item.type === 'shrub').length, first.length);
  assert.ok(fullFlora.slice(-first.length).every(item => item.type === 'shrub'));
  assert.deepEqual(World.ecosystemProfile(row.id), World.ecosystemProfile(row.id));
}


// New shrub slots are gatherable through the same server-authoritative transaction path.
const shrubIsland = wild.find(row => row.layout && World.shrubLayout(row.id).length > 0);
assert.ok(shrubIsland, 'a procedural island must provide a shrub test target');
const shrubSlot = World.floraLayout(shrubIsland.id).findIndex(item => item.type === 'shrub');
assert.ok(shrubSlot >= 0);
const shrubSpec = World.floraLayout(shrubIsland.id)[shrubSlot];
const shrubPosition = { x: Math.cos(shrubSpec.angle) * shrubSpec.radius, z: Math.sin(shrubSpec.angle) * shrubSpec.radius };
const shrubInventory = Inventory.fromLegacy({}, {}, { createId: (() => { let n = 0; return () => `f1163_shrub_${++n}`; })() });
const shrubHarvest = Authority.applyFloraGather({}, shrubInventory,
  { island: shrubIsland.id, slot: shrubSlot }, { position: shrubPosition, capacity: 5000 });
assert.equal(shrubHarvest.ok, true, 'server should accept the new shrub slot');
assert.deepEqual(shrubHarvest.reward, { daun: 2 });
assert.equal(Inventory.count(shrubHarvest.inventoryState, 'daun'), 2);
assert.equal(Authority.applyFloraGather(shrubHarvest.harvestedFlora, shrubHarvest.inventoryState,
  { island: shrubIsland.id, slot: shrubSlot }, { position: shrubPosition, capacity: 5000 }).ok, false,
  'a harvested shrub cannot be collected twice');

// Saved tree slots and original flora slot prefixes remain byte-stable; shrubs are appended only.
const legacyBaselines = [
  { id: 0, floraCount: 130, flora: '628fbd22e5557ba514ac89f5a3ecc119738533bf3fd294986014261249f7e82f', tree: '6dd2e4ecf2236fea6a7835ff5df65826730409bef7a03e8d0f96361fd5c6e2d8' },
  { id: 1, floraCount: 119, flora: '57cde4d093cd5b13946b92322cd5a513f5a9459c1a2be2af91a83b4ab81566ff', tree: 'c1c56c3f9867cce1f08b342bc409b22fd19e409d1c3181ef6dfc21442e483bfb' },
  { id: 15, floraCount: 128, flora: 'e4e484078b0e0497d2874734cd046ad24934555afd6568bed7e73a66e78d21de', tree: '9cb81695aa8426ebc9d5b2e93dc7d522f2cff5959dcc518d20e2c2f19b6f282e' },
  { id: 4600000000000088, floraCount: 36, flora: '2fd52083272e87c7aa4e55aedb6e3d876d96acb447956d5ee058783d118ace9c', tree: 'db65ba7d7dfe30fa4b8ad3104580fc1d32c03d90f6ab3210069f6d4bd3365ae1' }
];
for (const baseline of legacyBaselines) {
  const flora = World.floraLayout(baseline.id, World.DEFAULT_SEED);
  assert.equal(digest(flora.slice(0, baseline.floraCount)), baseline.flora,
    `legacy flora gather slots changed for island ${baseline.id}`);
  assert.equal(digest(World.treeLayout(baseline.id, World.DEFAULT_SEED)), baseline.tree,
    `legacy tree slots changed for island ${baseline.id}`);
  assert.ok(flora.length >= baseline.floraCount, 'new flora may only append after legacy slots');
}

// All biome profiles expose complete ecological controls.
for (const biome of Object.keys(World.BIOMES)) {
  assert.ok(World.HABITAT_ECOSYSTEM[biome], `missing habitat profile for ${biome}`);
  assert.ok(World.SHRUB_DENSITY_BY_BIOME[biome] > 0, `missing shrub density for ${biome}`);
}
assert.equal(World.islandSize(-1).sizeClass, 'unknown');
assert.equal(World.isVillageEligible(-1), false);

console.log(`raft-f1163-ecosystem-island-classification: PASS (${catalogue.length} catalogue islands; ${wild.length} wild islands; legacy tree/flora slots stable)`);
