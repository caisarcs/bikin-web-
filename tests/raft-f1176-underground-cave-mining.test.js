'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const IslandWorld = require('../game/raft/js/island-world-core.js');
const Cave = require('../game/raft/js/cave-mining-core.js');
const Items = require('../game/raft/js/items.js');
const ItemSystem = require('../game/raft/js/item-system-core.js');
const ItemInventory = require('../game/raft/js/item-inventory-core.js');
const ItemTransactions = require('../game/raft/js/item-transaction-core.js');
require('../game/raft/js/item-recipes-core.js');

let sample = null;
for (let island = 0; island < 200 && !sample; island++) {
  const cave = IslandWorld.caveLayout(island)[0];
  if (cave) sample = { island, cave };
}
assert.ok(sample, 'procedural archipelago must contain at least one cave');
const { island, cave } = sample;
const room = Cave.roomLayout(cave);
const nodes = Cave.nodeLayout(island, cave);
assert.ok(room && room.floorY < cave.y - 20, 'cave chamber must be generated well below the surface entrance');
assert.equal(nodes.length, 5, 'each cave contains a bounded five-node mineral layout');
assert.deepEqual(Cave.nodeLayout(island, cave), nodes, 'mineral positions and rewards are deterministic');
assert.ok(Cave.isInsideRoom(island, cave.id, room.entry.x, room.floorY + .04, room.entry.z), 'player floor position is valid inside the underground room');
assert.equal(Cave.isInsideRoom(island, cave.id, cave.x, cave.y, cave.z), false, 'surface entrance is not considered an underground room position');
assert.equal(Cave.isNearNode(island, cave.id, nodes[0].id, nodes[0].x, nodes[0].y, nodes[0].z), true, 'mineral node reach is validated');
assert.equal(Cave.isNearNode(island, cave.id, 'vein-999', nodes[0].x, nodes[0].y, nodes[0].z), false, 'unknown mineral nodes are rejected');
let state = {};
for (let hit = 1; hit <= nodes[0].hitsRequired; hit++) {
  const result = Cave.applyHit(state, island, cave.id, nodes[0].id);
  assert.equal(result.ok, true, 'valid pickaxe hit should advance the vein');
  state = { ...state, [result.key]: { hits: result.update.hits, depleted: result.update.depleted } };
  if (hit < nodes[0].hitsRequired) assert.equal(result.reward, null, 'ore is not rewarded before the vein is depleted');
  else assert.deepEqual(result.reward, nodes[0].reward, 'completed vein gives its deterministic mineral reward');
}
assert.equal(Cave.applyHit(state, island, cave.id, nodes[0].id).ok, false, 'depleted vein cannot be mined again');
assert.equal(Cave.validateSnapshot(state), true, 'mining progress snapshot is valid');
assert.equal(Cave.validateSnapshot({ bad: { hits: 1, depleted: false } }), false, 'invalid mining records are rejected');

// Exercise the same inventory transaction path used by the server, including durability and ore reward.
let ledgerState = ItemInventory.add(ItemInventory.createEmpty(), 'beliung', 1,
  { createId: () => 'pickaxe_instance_0001' });
assert.equal(ledgerState.ok, true, 'test pickaxe can be registered in the inventory ledger');
const ledger = ItemTransactions.createLedger(ledgerState.state);
let authoritativeMining = {};
let lastReward = null;
for (let hit = 1; hit <= nodes[0].hitsRequired; hit++) {
  const requestId = `mine-cave-test-${String(hit).padStart(4, '0')}`;
  const result = ItemTransactions.apply(ledger, {
    requestId, baseRevision: ledger.state.revision, action: 'world', worldAction: 'mineCave',
    island, caveId: cave.id, nodeId: nodes[0].id, weapon: 'beliung'
  }, {
    capacity: ItemSystem.DEFAULT_CAPACITY,
    applyWorldAction(request, inventoryState) {
      assert.equal(Cave.isInsideRoom(island, cave.id, nodes[0].x, nodes[0].y, nodes[0].z), true);
      assert.equal(Cave.isNearNode(island, cave.id, request.nodeId, nodes[0].x, nodes[0].y, nodes[0].z), true);
      const slot = inventoryState.slots.find(row => row.id === 'beliung' && row.durability > 0);
      assert.ok(slot, 'pickaxe instance remains durable for every strike');
      const mining = Cave.applyHit(authoritativeMining, island, cave.id, request.nodeId);
      assert.equal(mining.ok, true);
      const damaged = ItemInventory.damage(inventoryState, slot.uid, 1);
      assert.equal(damaged.ok, true);
      let nextInventory = damaged.state;
      if (mining.reward) {
        lastReward = mining.reward;
        const added = ItemInventory.add(nextInventory, mining.reward.itemId, mining.reward.quantity,
          { capacity: ItemSystem.DEFAULT_CAPACITY, createId: () => 'mined_ore_instance_0001' });
        assert.equal(added.ok, true);
        nextInventory = added.state;
      }
      return { ok: true, inventoryState: nextInventory, damage: { broken: damaged.broken },
        caveMiningUpdate: mining.update, caveMining: { ...authoritativeMining, [mining.key]: { hits: mining.update.hits, depleted: mining.update.depleted } } };
    },
    commitWorld(applied) { authoritativeMining = applied.caveMining; }
  });
  assert.equal(result.ok, true, 'server-style mine transaction is accepted');
  assert.equal(!!result.caveMiningUpdate, true, 'transaction returns the canonical mining update');
}
assert.deepEqual(lastReward, nodes[0].reward, 'ledger transaction returns mineral only at depletion');
assert.equal(ItemInventory.count(ledger.state, lastReward.itemId), lastReward.quantity, 'mined ore is added to canonical inventory');
assert.equal(ledger.state.slots.find(row => row.id === 'beliung').durability, Items.items.beliung.durability - nodes[0].hitsRequired,
  'each mining strike consumes one pickaxe durability point');
assert.ok(Items.items.beliung?.durability > 0 && Items.items.beliungbesi?.durability > 0, 'both pickaxe tiers are durable catalogue tools');
const recipeMap = ItemSystem.recipes();
assert.equal(recipeMap.beliung?.equipment, true, 'basic pickaxe recipe creates equipment');
assert.deepEqual(recipeMap.beliungbesi?.requiresGear, ['beliung'], 'iron pickaxe is gated behind the basic pickaxe');

const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);
assert.match(startup, /cave-mining-core\.js\?v=f1177-cave-immersive-tunnel/);
assert.match(startup, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/);
assert.match(raft, /const blocker=go\?nextIslandBlocker\(\):null/, 'HUD has its own blocker variable in its scope');
assert.match(raft, /roomGroup\.visible=false/, 'underground room is hidden until the cave is entered');
assert.match(raft, /crystals\.push\(shard\)/, 'mineral crystal pieces are tracked with their vein');
assert.match(raft, /node\.crystals\|\|\[\]\)\.forEach\(shard=>\{shard\.visible=visible\}/, 'depleted minerals also hide their attached crystal pieces');
assert.match(raft, /Math\.min\(15,cave\.entranceRadius\*\.92\)/, 'cave interaction range scales with the actual entrance size');
assert.match(raft, /caveMineButton/, 'player can trigger a mining action');
assert.match(raft, /RAFT_ITEM_TX\?\.online\(\)\).*request\('mineCave'/, 'online mining uses a server transaction');
assert.match(raft, /RAFT_CAVE_RUNTIME\?\.getActive\?\.\(\)/, 'player movement reads active cave state');
assert.match(server, /const worldActions = new Set\(\[[^\]]*'mineCave'/, 'server routes mining through the world action transaction ledger');
assert.match(server, /CaveCore\.isInsideRoom/, 'server validates underground room position');
assert.match(server, /CaveCore\.isNearNode/, 'server validates mineral node reach');
assert.match(server, /bc\(\{ t: 'CM'/, 'server broadcasts cave mining updates');
assert.match(server, /result\.gear = profile\.me\.gear/, 'server returns a broken pickaxe gear-state update to the client');
assert.match(server, /caveMining: world\.caveMining/, 'server restores cave progress to joining clients');
console.log(`raft-f1176-underground-cave-mining: PASS (island=${island}, cave=${cave.id}, nodes=${nodes.length}, hits=${nodes[0].hitsRequired})`);
