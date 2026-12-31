'use strict';
const assert = require('node:assert/strict');
const World = require('../game/raft/js/open-world-generator-core.js');
const Security = require('../game/raft/js/multiplayer-security-core.js');
const Authority = require('../game/raft/js/raft-world-authority-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');

// Signed X/Z cells round-trip without changing the legacy forward-route ID namespace.
for (const cell of [
  { x: 6, z: 0 }, { x: -6, z: 0 }, { x: 0, z: 6 }, { x: 0, z: -6 },
  { x: -8, z: -18 }, { x: 1000000, z: 1000000 }, { x: -1000000, z: -1000000 }
]) {
  const id = World.pairWorldCell(cell.x, cell.z);
  assert.ok(Number.isSafeInteger(id), `world cell ${JSON.stringify(cell)} must have a safe stable ID`);
  const decoded = World.unpairWorldCell(id);
  assert.deepEqual({ x: decoded.cellX, z: decoded.cellZ }, cell);
}
assert.equal(World.pairWorldCell(-8, -18), World.pairCell(-8, 18), 'legacy southern-sector IDs remain unchanged');
assert.equal(World.unpairWorldCell(World.pairWorldCell(-8, -18)).legacy, true);
assert.equal(World.pairWorldCell(1000001, 0), null, 'world coordinate safety boundary is enforced');
assert.ok(World.WORLD_CELL_ID_BASE > World.INFINITE_WORLD_LIMIT * World.INFINITE_WORLD_LIMIT / 1000);

// Find a generated island in each cardinal sector. Occupancy remains seeded, not guaranteed per cell.
const sectors = {
  east: (x, z) => x > 0 && Math.abs(z) < Math.abs(x) * .5,
  west: (x, z) => x < 0 && Math.abs(z) < Math.abs(x) * .5,
  north: (x, z) => z > 0 && Math.abs(x) < Math.abs(z) * .5,
  south: (x, z) => z < 0 && Math.abs(x) < Math.abs(z) * .5
};
const found = {};
for (let z = -16; z <= 16; z++) {
  for (let x = -16; x <= 16; x++) {
    const island = World.infiniteIslandForWorldCell(x, z, World.DEFAULT_SEED);
    if (!island) continue;
    for (const [name, predicate] of Object.entries(sectors)) {
      if (!found[name] && predicate(island.x, island.worldZ)) found[name] = island;
    }
  }
}
for (const name of Object.keys(sectors)) {
  assert.ok(found[name], `deterministic seed must generate a sample island in ${name} sector`);
  const island = found[name];
  assert.equal(island.infinite, true);
  assert.equal(island.spatial, true);
  assert.equal(island.distance, -island.worldZ, 'legacy distance projection must match signed world Z');
  assert.equal(World.getIsland(island.index).name, island.name, 'island identity must resolve from its stable spatial ID');
  assert.ok(World.BIOMES[island.biome]);
  assert.ok(World.nearbyWorldIslands(island.x, island.worldZ, 260, 260).includes(island.index));
  assert.ok(Security.validIslandPosition(island.index, 0, 0), 'server security must resolve signed-world island IDs');
  assert.equal(Security.validIslandTravelDistance(island.index, island.distance, 180, island.x), true);
  // Procedural object slots and server harvesting remain available for signed-world IDs.
  const tree = World.treeLayout(island.index)[0];
  assert.ok(tree && Number.isFinite(tree.angle) && Number.isFinite(tree.radius));
  const makeId = (() => { let n = 0; return () => `f1162_item_${++n}`; })();
  const inventory = Inventory.fromLegacy({ kapak: 1 }, {}, { createId: makeId });
  const position = { x: Math.cos(tree.angle) * tree.radius, z: Math.sin(tree.angle) * tree.radius };
  const chop = Authority.applyTreeChop({}, inventory, { island: island.index, slot: 0, weapon: 'kapak' }, {
    position, random: () => .99, capacity: 5000
  });
  assert.equal(chop.ok, true, 'authoritative harvest must accept a signed-world island');
}

// A single local map/stream query must find all four sectors and remain deterministic.
const local = World.nearbyWorldIslands(0, 0, 16000, 16000, World.DEFAULT_SEED);
assert.ok(local.length > 100, `radial world query should expose many procedural candidates; got ${local.length}`);
assert.deepEqual(local, World.nearbyWorldIslands(0, 0, 16000, 16000, World.DEFAULT_SEED));
const quadrants = [0, 0, 0, 0];
for (const id of local) {
  const island = World.getIsland(id);
  if (!island) continue;
  for (const catalogIsland of World.allIslands(World.DEFAULT_SEED)) {
    const clearance = Math.hypot(island.x - catalogIsland.x, island.worldZ + catalogIsland.distance);
    assert.ok(clearance >= island.radius + catalogIsland.radius + 180,
      `radial island ${island.id} must not overlap catalogue island ${catalogIsland.id}`);
  }
  if (island.x >= 0 && island.worldZ < 0) quadrants[0]++;
  else if (island.x < 0 && island.worldZ < 0) quadrants[1]++;
  else if (island.x < 0 && island.worldZ >= 0) quadrants[2]++;
  else quadrants[3]++;
}
assert.ok(quadrants.every(count => count > 0), `all four map quadrants need islands: ${quadrants.join(',')}`);

const otherSeed = World.nearbyWorldIslands(0, 0, 16000, 16000, 0x13579bdf);
assert.notDeepEqual(local, otherSeed, 'different world seeds should change radial occupancy or island descriptors');

console.log(`raft-f1162-radial-world: PASS (${local.length} nearby islands; all four directions; stable legacy IDs; server harvest)`.trim());
