'use strict';
const assert = require('node:assert/strict');
require('../game/raft/js/item-recipes-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');
const Transactions = require('../game/raft/js/item-transaction-core.js');
let n = 0;
const createId = () => `tx_instance_${String(++n).padStart(8, '0')}`;
const request = (requestId, baseRevision, action, extra = {}) => ({ requestId, baseRevision, action, ...extra });

const initial = Inventory.fromLegacy({ daun: 6, kayu: 10, parang: 1, koin: 12 }, {}, { createId });
const ledger = Transactions.createLedger(initial);

// Crafting consumes server-owned inputs and creates stackable or durable outputs.
const crafted = Transactions.apply(ledger, request('request_craft_0001', 0, 'craft', { recipeId: 'tali' }), { createId, capacity: 250 });
assert.equal(crafted.ok, true);
assert.equal(crafted.revision, 1);
assert.equal(Inventory.count(ledger.state, 'daun'), 3);
assert.equal(Inventory.count(ledger.state, 'tali'), 1);

// Idempotency prevents replay from spending inputs or issuing duplicate output.
const replay = Transactions.apply(ledger, request('request_craft_0001', 0, 'craft', { recipeId: 'tali' }), { createId, capacity: 250 });
assert.equal(replay.ok, true);
assert.equal(replay.replayed, true);
assert.equal(Inventory.count(ledger.state, 'tali'), 1);
assert.equal(ledger.state.revision, 1);

// Stale revision returns the authoritative current inventory and cannot apply.
const stale = Transactions.apply(ledger, request('request_stale_0001', 0, 'craft', { recipeId: 'tali' }), { createId });
assert.equal(stale.ok, false);
assert.equal(stale.revision, 1);
assert.equal(stale.inventory.tali, 1);
assert.equal(Inventory.count(ledger.state, 'tali'), 1);

// Workbench and unlock gates are enforced server-side.
const noStation = Transactions.apply(ledger, request('request_tool_0001', 1, 'craft', { recipeId: 'parang' }), {
  createId, capacity: 250, canCraft: () => false
});
assert.equal(noStation.ok, false);
assert.match(noStation.reason, /Stasiun crafting/);
const locked = Transactions.apply(ledger, request('request_tool_0002', 1, 'craft', { recipeId: 'kapakbesi' }), {
  createId, capacity: 250, canCraft: () => true, unlocked: () => false
});
assert.equal(locked.ok, false);

// Drop removes items, pickup adds only the server-provided drop and capacity is atomic.
const dropped = Transactions.apply(ledger, request('request_drop_0001', 1, 'drop', { itemId: 'kayu', quantity: 2 }), { createId });
assert.equal(dropped.ok, true);
assert.equal(Inventory.count(ledger.state, 'kayu'), 8);
const drop = { id: 'abcdef012345abcdef012345', itemId: 'kayu', quantity: 2 };
const pickup = Transactions.apply(ledger, request('request_pickup_001', 2, 'pickup', { dropId: drop.id }), { drop, createId, capacity: 250 });
assert.equal(pickup.ok, true);
assert.equal(Inventory.count(ledger.state, 'kayu'), 10);

// Client-supplied grants are denied unless a trusted server source explicitly authorizes them.
const deniedGrant = Transactions.apply(ledger, request('request_grant_0001', 3, 'grant', { itemId: 'koin', quantity: 999 }), {});
assert.equal(deniedGrant.ok, false);
assert.equal(Inventory.count(ledger.state, 'koin'), 12);

// Durability mutation is tied to a unique instance, not a shared item-name counter.
const weapon = ledger.state.slots.find(slot => slot.id === 'parang');
assert.ok(weapon);
const damage = Transactions.apply(ledger, request('request_damage_01', 3, 'damage', { instanceUid: weapon.uid, amount: 9 }), {});
assert.equal(damage.ok, true);
assert.equal(Inventory.findInstance(ledger.state, weapon.uid).durability, weapon.durability - 9);

// Server-confirmed consumption removes exactly one item and replay cannot apply the effect twice.
const consumed = Transactions.apply(ledger, request('request_consume_001', 4, 'consume', { itemId: 'koin', quantity: 1 }), {});
assert.equal(consumed.ok, true);
assert.equal(Inventory.count(ledger.state, 'koin'), 11);
const consumedReplay = Transactions.apply(ledger, request('request_consume_001', 4, 'consume', { itemId: 'koin', quantity: 1 }), {});
assert.equal(consumedReplay.replayed, true);
assert.equal(Inventory.count(ledger.state, 'koin'), 11);

// World mining updates must survive the inventory transaction envelope so the
// server can broadcast the resource-node state to every connected client.
let committedResourceNodes = null;
const resourceUpdate = { island: 0, nodeId: 'outcrop-0', hits: 2, depleted: false, hitsRequired: 4 };
const resourceTransaction = Transactions.apply(ledger, request('request_resource_001', 5, 'world', {
  worldAction: 'mineResource', island: 0, nodeId: 'outcrop-0'
}), {
  applyWorldAction: () => ({ ok: true, resourceNodes: { '0:outcrop-0': { hits: 2, depleted: false } }, resourceNodesUpdate: resourceUpdate }),
  commitWorld: applied => { committedResourceNodes = applied.resourceNodes; }
});
assert.equal(resourceTransaction.ok, true);
assert.deepEqual(resourceTransaction.resourceNodesUpdate, resourceUpdate);
assert.deepEqual(committedResourceNodes, { '0:outcrop-0': { hits: 2, depleted: false } });

console.log('item-transaction-core: server-ledger revisions, craft validation, idempotency, stale replay, drop/pickup, grant denial, instance durability, resource-node update propagation PASS');
