'use strict';
const assert = require('node:assert/strict');
const Items = require('../game/raft/js/items.js');
assert.equal(Items.crops.seedaloe.produce, 'lidahbuaya');
assert.equal(Items.crops.seedrami.produce, 'seratrami');
assert.equal(Items.crops.seedrami.yield, 3);
assert.ok(Items.crops.seedaloe.seconds > Items.crops.seedkentang.seconds);
for (const id of Items.itemIds) assert.ok(Items.items[id].name && Items.items[id].icon, `item ${id} memiliki nama dan ikon`);
console.log('items-crops-core: katalog dan 7 tanaman lulus');
