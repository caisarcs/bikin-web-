const assert = require('assert');
const C = require('../game/raft/js/island-catalog-core.js');
const Items = require('../game/raft/js/item-system-core.js');
const World = require('../game/raft/js/island-world-core.js');
assert.strictEqual(C.TYPES.length, 13);
for (const t of C.TYPES) {
  for (const v of Object.values(t)) assert.ok(v !== undefined && v !== '', t.id);
  for (const id of Object.keys(t.bonus)) assert.ok(Items.isItemId(id), `${t.id}:${id}`);
}
const seen = new Set();
for (const biome of Object.keys(C.BIOME_TYPES)) for (let i = 0; i < 300; i++) seen.add(C.classify({ id: 'p' + i, biome }, 7).id);
assert.strictEqual(seen.size, 13);
for (const island of World.allIslands()) assert.deepStrictEqual(C.classify(island, 7), C.classify(island, 7));
const base = { kayu: 1 };
C.withBonus(base, C.TYPES[5], 0);
assert.deepStrictEqual(base, { kayu: 1 });
assert.deepStrictEqual(C.withBonus(base, C.TYPES[5], 1), base);
console.log('island catalog OK');
