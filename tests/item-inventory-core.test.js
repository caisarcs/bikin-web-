'use strict';
const assert = require('node:assert/strict');
const Items = require('../game/raft/js/items.js').items;
const Inventory = require('../game/raft/js/item-inventory-core.js');
let serial = 0;
const createId = () => `test_instance_${String(++serial).padStart(8, '0')}`;

// Legacy save migration preserves counts while durable tools become distinct instances.
const legacy = { kayu: 140, daun: 7, jangkar: 2, parang: 2, unknown_old_item: 99, invalid: -1 };
const migrated = Inventory.fromLegacy(legacy, { jangkar: 73, parang: 41 }, { createId });
assert.ok(migrated && Inventory.validate(migrated));
assert.equal(Inventory.toLegacy(migrated).kayu, 140);
assert.equal(Inventory.toLegacy(migrated).daun, 7);
assert.equal(Inventory.toLegacy(migrated).jangkar, 2);
assert.equal(Inventory.toLegacy(migrated).parang, 2);
assert.equal(Inventory.toLegacy(migrated).unknown_old_item, undefined);
const anchors = migrated.slots.filter(slot => slot.id === 'jangkar');
assert.equal(anchors.length, 2);
assert.notEqual(anchors[0].uid, anchors[1].uid);
assert.equal(anchors[0].durability, 73);
assert.equal(anchors[1].durability, Items.jangkar.durability);

// Stack split preserves total quantities without exceeding the catalogue cap.
const wood = migrated.slots.find(slot => slot.id === 'kayu');
assert.ok(wood && wood.quantity <= Items.kayu.stack);
const split = Inventory.remove(migrated, 'kayu', 27);
assert.ok(split.ok);
assert.equal(Inventory.count(split.state, 'kayu'), 113);
assert.equal(Inventory.count(migrated, 'kayu'), 140, 'pure operation does not mutate its input');
assert.ok(Inventory.validate(split.state));

// Instance damage affects exactly one unique durable tool.
const damaged = Inventory.damage(migrated, anchors[0].uid, 9);
assert.ok(damaged.ok);
assert.equal(Inventory.findInstance(damaged.state, anchors[0].uid).durability, 64);
assert.equal(Inventory.findInstance(damaged.state, anchors[1].uid).durability, Items.jangkar.durability);
const broken = Inventory.damage(damaged.state, anchors[0].uid, 1000);
assert.ok(broken.ok && broken.broken);
assert.equal(Inventory.findInstance(broken.state, anchors[0].uid), null);
assert.equal(Inventory.count(broken.state, 'jangkar'), 1);

// Durable transfer retains the physical instance UID and durability.
const destination = Inventory.createEmpty();
const transfer = Inventory.transfer(migrated, destination, anchors[1].uid, 1, { createId });
assert.ok(transfer.ok);
assert.equal(transfer.instanceUid, anchors[1].uid);
assert.equal(Inventory.findInstance(transfer.destination, anchors[1].uid).durability, anchors[1].durability);
assert.equal(Inventory.findInstance(transfer.source, anchors[1].uid), null);

// Stack qualities do not merge with one another; weight and slot limits are enforced.
const empty = Inventory.createEmpty();
const standard = Inventory.add(empty, 'daun', 10, { createId, capacity: 250 });
const superior = Inventory.add(standard.state, 'daun', 5, { createId, capacity: 250, quality: 'superior' });
assert.ok(standard.ok && superior.ok);
assert.equal(superior.state.slots.length, 2);
assert.equal(Inventory.count(superior.state, 'daun'), 15);
assert.ok(Inventory.totalWeight(superior.state) > 0);
const tooHeavy = Inventory.add(empty, 'kayu', 99, { createId, capacity: 1 });
assert.equal(tooHeavy.ok, false);
assert.equal(tooHeavy.added, 0);

// Reject duplicate instance IDs, malformed quality, overstacked slots and unknown item IDs.
const duplicateUid = structuredClone(migrated);
duplicateUid.slots[1].uid = duplicateUid.slots[0].uid;
assert.equal(Inventory.validate(duplicateUid), false);
const badQuality = structuredClone(migrated);
badQuality.slots[0].quality = 'mythic-hax';
assert.equal(Inventory.validate(badQuality), false);
const overstack = structuredClone(migrated);
const woodSlot = overstack.slots.find(slot => slot.id === 'kayu');
woodSlot.quantity = Items.kayu.stack + 1;
assert.equal(Inventory.validate(overstack), false);
const unknown = structuredClone(migrated);
unknown.slots[0].id = 'administrator';
assert.equal(Inventory.validate(unknown), false);

console.log('item-inventory-core: legacy migration, unique instances, stack split, quality separation, weight, durability, transfer, validation PASS');
