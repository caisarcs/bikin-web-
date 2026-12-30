'use strict';
const assert = require('node:assert/strict');
const IslandWorld = require('../game/raft/js/island-world-core.js');
const Security = require('../game/raft/js/multiplayer-security-core.js');
const Foliage = require('../game/raft/js/foliage-core.js');
const World = require('../game/raft/js/raft-world-authority-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');

// Islands are generated from integer cells rather than an authored catalogue.
const cell = { x: -8, d: 18 };
const id = IslandWorld.pairCell(cell.x, cell.d);
assert.ok(Number.isSafeInteger(id) && id > 16);
assert.deepEqual(IslandWorld.unpairCell(id), { cellX: cell.x, cellD: cell.d });
const island = IslandWorld.getIsland(id);
assert.ok(island && island.infinite, 'generated island resolves outside the 16-entry legacy catalogue');
assert.equal(island.index, id);
assert.equal(IslandWorld.getIsland(id).name, island.name, 'same seed and cell must reproduce the same island');
assert.equal(IslandWorld.getIsland(id).x, island.x);
assert.equal(IslandWorld.getIsland(id).distance, island.distance);
assert.ok(island.radius >= 112 && island.radius <= 200);
assert.ok(IslandWorld.BIOMES[island.biome]);
assert.ok(IslandWorld.nearbyInfiniteIslands(island.x, island.distance, 300, 300).includes(id));

// The coordinate domain reaches one million cells while IDs stay within JS safe integers.
for (const point of [{ x: 1000000, d: 1000000 }, { x: -1000000, d: 999999 }, { x: 0, d: 18 }]) {
  const encoded = IslandWorld.pairCell(point.x, point.d);
  assert.ok(Number.isSafeInteger(encoded));
  assert.deepEqual(IslandWorld.unpairCell(encoded), { cellX: point.x, cellD: point.d });
}
assert.ok(IslandWorld.INFINITE_WORLD_LIMIT >= IslandWorld.INFINITE_MAX_CELL * IslandWorld.INFINITE_CELL_SIZE + 260);
assert.equal(IslandWorld.pairCell(1000001, 18), null, 'coordinate safety boundary is enforced');
const farIdA = IslandWorld.pairCell(100000, 100000);
const farIdB = IslandWorld.pairCell(-100000, 100000);
assert.ok(farIdA > 0x100000000 && farIdB > 0x100000000);
assert.notEqual(IslandWorld.deriveIslandSeed(1, farIdA, 42), IslandWorld.deriveIslandSeed(1, farIdB, 42), 'high bits of large island IDs must affect procedural seeds');

// Sample a broad region: generated islands are numerous, not a 16/32/100 fixed list.
const generated = [];
for (let d = 18; d < 32; d++) for (let x = -12; x <= 12; x++) {
  const descriptor = IslandWorld.infiniteIslandForCell(x, d);
  if (descriptor) generated.push(descriptor);
}
assert.ok(generated.length > 100, `expected many generated islands in a large sample; got ${generated.length}`);
assert.ok(new Set(generated.map(row => row.index)).size === generated.length, 'generated IDs must be unique');
assert.ok(generated.some(row => row.cellX !== cell.x || row.cellD !== cell.d));

// The seed changes the pseudo-random world but each selected seed remains deterministic.
let seedDifference = false;
for (let d = 18; d < 24 && !seedDifference; d++) for (let x = -8; x <= 8 && !seedDifference; x++) {
  const a = IslandWorld.infiniteIslandForCell(x, d, 0x5a17f8);
  const b = IslandWorld.infiniteIslandForCell(x, d, 0x13579bdf);
  if (JSON.stringify(a) !== JSON.stringify(b)) seedDifference = true;
}
assert.equal(seedDifference, true, 'different seeds should produce different island occupancy or properties');

// Trees, gatherable flora, rocks, grass, shrubs and beach grass all derive from formula layouts.
const treeLayout = IslandWorld.treeLayout(id);
const floraLayout = IslandWorld.floraLayout(id);
const rockLayout = IslandWorld.rockLayout(id, island.radius);
assert.ok(treeLayout.length >= 24);
assert.deepEqual(IslandWorld.treeLayout(id), treeLayout, 'tree slots are stable across calls');
assert.ok(floraLayout.length >= 36);
assert.deepEqual(IslandWorld.floraLayout(id), floraLayout, 'flora slots are stable across calls');
assert.ok(rockLayout.length >= 24);
assert.ok(treeLayout.every(row => Number.isFinite(row.angle) && Number.isFinite(row.radius) && row.radius <= island.radius));
assert.ok(floraLayout.every(row => Number.isFinite(row.angle) && Number.isFinite(row.radius) && row.radius <= island.radius));
const groundA = Foliage.groundScatter(id, island.radius, true);
const groundB = Foliage.groundScatter(id, island.radius, true);
assert.ok(groundA.grass.length > 0 && groundA.shrubs.length > 0 && groundA.beachGrass.length > 0);
assert.deepEqual(groundA, groundB, 'understory, bushes and beach grass are deterministic per island ID');

// Server-authoritative harvest accepts generated IDs and the same formula slot coordinates.
const makeId = (() => { let next = 0; return () => `dynamic_item_${String(++next).padStart(4, '0')}`; })();
const axeState = Inventory.fromLegacy({ kapak: 1 }, {}, { createId: makeId });
const tree = treeLayout[0];
const treePosition = { x: Math.cos(tree.angle) * tree.radius, z: Math.sin(tree.angle) * tree.radius };
const treeResult = World.applyTreeChop({}, axeState, { island: id, slot: 0, weapon: 'kapak' }, {
  position: treePosition, random: () => .99, capacity: 5000
});
assert.equal(treeResult.ok, true, 'generated island tree harvest is accepted by authority');
assert.equal(treeResult.treeUpdate.island, id);
assert.ok(treeResult.harvestedTrees[`${id}:0`]);
const flora = floraLayout[0];
const floraPosition = { x: Math.cos(flora.angle) * flora.radius, z: Math.sin(flora.angle) * flora.radius };
const floraResult = World.applyFloraGather({}, Inventory.fromLegacy({}, {}, { createId: makeId }), {
  island: id, slot: 0
}, { position: floraPosition, capacity: 5000 });
assert.equal(floraResult.ok, true, 'generated island flora harvest is accepted by authority');
assert.equal(floraResult.floraUpdate.island, id);

// Multiplayer admission is tied to the host raft's actual island coordinates.
assert.equal(Security.validIslandPosition(id, 0, 0), true);
assert.equal(Security.validIslandPosition(id, island.radius * 2, 0), false);
assert.equal(Security.validIslandTravelDistance(id, island.distance, 180, island.x), true);
assert.equal(Security.validIslandTravelDistance(id, island.distance, 180, island.x + island.radius * 2 + 300), false);
const adjacent = IslandWorld.infiniteIslandForCell(cell.x, cell.d + 1);
assert.ok(adjacent && adjacent.infinite);
assert.equal(Security.validIslandTransition(id, adjacent.index), true, 'generated islands do not depend on a finite catalogue step index');
assert.equal(Security.validIslandPosition(Number.MAX_SAFE_INTEGER, 0, 0), false);

console.log(`infinite-archipelago: PASS (${generated.length} sampled islands; deterministic terrain, trees, flora, shrubs, beach grass and server harvest)`);
