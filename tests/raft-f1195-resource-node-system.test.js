'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

// The browser bootstrap injects the saved world identity before loading the generator.
globalThis.RAFT_WORLD_IDENTITY = Object.freeze({
  version: 16, id: 'f1195-test-world-0001', seed: 0x12345678,
  shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2,
  biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2,
  swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2,
  treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2,
  createdAt: 1, source: 'generated'
});

const IslandWorld = require('../game/raft/js/island-world-core.js');
const Resource = require('../game/raft/js/resource-node-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');
const Startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const Runtime = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const Server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const Html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');

assert.equal(IslandWorld.GEOLOGY_VERSION, 2, 'F11.95 uses the existing v2 geological foundation');
assert.equal(Resource.VERSION, 1);
assert.equal(Resource.MINING_COOLDOWN_MS, 460);

let checkedNodes = 0;
for (let island = 0; island < 16; island++) {
  const rows = Resource.nodeLayout(island);
  assert.deepEqual(Resource.nodeLayout(island), rows, `island ${island}: node layout is deterministic`);
  assert.ok(rows.length >= 2 && rows.length <= 5, `island ${island}: exposes its bounded geology prospects`);
  const deposits = IslandWorld.geologyDepositLayout(island);
  assert.equal(rows.length, deposits.length, `island ${island}: each geological prospect has one surface outcrop`);
  const ids = new Set();
  for (const node of rows) {
    checkedNodes++;
    assert.ok(!ids.has(node.id), 'node ids are unique per island');
    ids.add(node.id);
    assert.equal(node.island, island);
    assert.ok(IslandWorld.isLand(island, node.x, node.z), 'surface outcrop stays on land');
    assert.ok(Number.isFinite(node.y), 'surface outcrop is placed on sampled terrain height');
    assert.ok(Inventory.isId(node.itemId), `reward ${node.itemId} exists in the stable item catalogue`);
    assert.ok(node.hitsRequired >= 3 && node.hitsRequired <= 5);
    assert.ok(node.reward.quantity >= 1 && node.reward.quantity <= 3);
    assert.deepEqual(Resource.getNode(island, node.id), node);
    assert.equal(Resource.isNearNode(island, node.id, node.x, node.y, node.z), true);
    assert.equal(Resource.isNearNode(island, node.id, node.x + 100, node.y, node.z), false);
    assert.equal(Resource.getNode(island, 'outcrop-999'), null);
  }
}
assert.ok(checkedNodes >= 32, 'catalogue islands expose a useful amount of resource nodes');

// Infinite-world island IDs are sparse world-cell IDs, not the catalogue range.
for (const islandId of [100000, 200000, 500000]) {
  const descriptor = IslandWorld.getIsland(islandId);
  assert.ok(descriptor?.infinite, `island ${islandId}: procedural descriptor is resolvable`);
  const rows = Resource.nodeLayout(islandId);
  assert.ok(rows.length >= 2 && rows.length <= 5, `island ${islandId}: procedural resource nodes are generated`);
  assert.deepEqual(Resource.nodeLayout(islandId), rows, `island ${islandId}: infinite node IDs remain deterministic`);
  for (const row of rows) {
    checkedNodes++;
    assert.ok(IslandWorld.isLand(islandId, row.x, row.z), 'infinite outcrop stays on procedural island land');
    assert.equal(Inventory.isId(row.itemId), true, 'procedural reward uses an existing stable item ID');
  }
}

const island = 0, node = Resource.nodeLayout(island)[0];
let snapshot = Object.create(null), last = null;
for (let hitNumber = 1; hitNumber <= node.hitsRequired; hitNumber++) {
  last = Resource.applyHit(snapshot, island, node.id);
  assert.equal(last.ok, true, `hit ${hitNumber} is accepted`);
  assert.equal(last.update.hits, hitNumber);
  assert.equal(!!last.reward, hitNumber === node.hitsRequired, 'reward is issued only on the final hit');
  snapshot[last.key] = { hits: last.update.hits, depleted: last.update.depleted };
}
assert.deepEqual(last.reward, node.reward);
assert.equal(snapshot[Resource.keyFor(island, node.id)].depleted, true);
assert.equal(Resource.applyHit(snapshot, island, node.id).ok, false, 'depleted nodes cannot be mined twice');
assert.equal(Resource.validateSnapshot(snapshot), true);
assert.equal(Resource.validateSnapshot({ '0:outcrop-99': { hits: 1, depleted: false } }), false, 'unknown node ids are rejected');
assert.equal(Resource.validateSnapshot({ '0:outcrop-0': { hits: 99, depleted: true } }), false, 'oversized hit records are rejected');
assert.equal(Resource.validateSnapshot({ '0:outcrop-0': { hits: 2, depleted: true } }), false, 'depletion flags must match canonical hit requirements');
assert.equal(Resource.miningCooldownRemaining(1000, 1200), 260);
assert.equal(Resource.miningCooldownRemaining(1000, 1600), 0);
assert.equal(Resource.itemForMineral('iron-ore'), 'bijihbesi');
assert.equal(Resource.itemForMineral('copper-ore'), 'bijihtembaga');
assert.equal(Resource.itemForMineral('clay'), 'tanahliat');

assert.match(Startup, /resource-node-core\.js\?v=f1196-biome-resource-distribution-rarity/);
assert.ok(Startup.indexOf("'./js/resource-node-core.js?v=f1196-biome-resource-distribution-rarity'") < Startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime"), 'resource core loads before the island renderer');
assert.match(Startup, /\.\/js\/raft\.js\?v=[^']*&f1195=resource-node-system&f1195\.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'/);
assert.match(Startup, /f1195=resource-node-system/);
assert.match(Html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology&f1182=coastline-beach-formation[^']*&f1195=resource-node-system[^']*&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events/);
assert.match(Runtime, /function addSurfaceResourceNodes\(/);
assert.match(Runtime, /RAFT_RESOURCE_RUNTIME=Object\.freeze/);
assert.match(Runtime, /request\('mineResource'/);
assert.match(Runtime, /RAFT_RESOURCE_RUNTIME\?\.hydrate\(m\.resourceNodes\|\|\{\}\)/);
assert.match(Runtime, /case 'RN':if\(joined\)window\.RAFT_RESOURCE_RUNTIME\?\.applyMining\(m\)/);
assert.match(Server, /const ResourceNodeCore = require\('\.\/game\/raft\/js\/resource-node-core\.js'\)/);
assert.match(Server, /rawWorld\.resourceNodes === undefined \? \{\} : rawWorld\.resourceNodes/);
assert.match(Server, /ResourceNodeCore\.validateSnapshot\(rawResourceNodes, IslandWorld\.DEFAULT_SEED\)/);
assert.match(Server, /'mineResource'/);
assert.match(Server, /ResourceNodeCore\.isNearNode/);
assert.match(Server, /ResourceNodeCore\.applyHit\(world\.resourceNodes/);
assert.match(Server, /resourceNodes: world\.resourceNodes/);
assert.match(Server, /bc\(\{ t: 'RN', \.\.\.result\.resourceNodesUpdate \}\)/);
assert.match(fs.readFileSync(path.join(root, 'game/raft/js/item-transaction-core.js'), 'utf8'), /applied\.resourceNodesUpdate/);
console.log(`raft-f1195-resource-node-system: PASS (${checkedNodes} deterministic surface outcrops, server authority, save validation, runtime wiring)`);
