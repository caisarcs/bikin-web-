'use strict';
const assert = require('node:assert/strict');
const Loot = require('../game/raft/js/mob-loot-core.js');
const noRare = () => 0.99;
const alwaysRare = () => 0;
for (const type of ['crab', 'boar', 'scorp', 'bear']) {
  const result = Loot.roll(type, noRare);
  assert.ok(result.daging >= 1, `${type} selalu menjatuhkan daging`);
  for (const [id, count] of Object.entries(result)) assert.ok(Number.isInteger(count) && count > 0, `${type} loot ${id} valid`);
}
assert.ok(Loot.roll('crab', alwaysRare).koin >= 1, 'kepiting dapat menjatuhkan koin langka');
assert.ok(Loot.roll('scorp', alwaysRare).racun >= 1, 'kalajengking menjatuhkan bahan racun');
assert.ok(Loot.roll('bear', alwaysRare).wol >= 1, 'beruang menjatuhkan wol');
assert.deepEqual(Loot.roll('unknown', alwaysRare), {});
assert.deepEqual(Loot.roll('boar', 3), {});
console.log('mob-loot-core: tabel dan loot deterministik lulus');
