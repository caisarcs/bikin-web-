'use strict';
const assert = require('node:assert/strict');
const Fauna = require('../game/raft/js/fauna-database.js');
const Loot = require('../game/raft/js/mob-loot-core.js');
const legacy = {
  crab:[45,6,2.4,'skittish',0xd0562f,.7], boar:[90,10,3.4,'charge',0x7a5233,1],
  scorp:[110,13,3,'venom',0x9a7b1f,.9], bear:[260,24,3.8,'heavy',0x4b3a2e,1.6],
  goat:[55,0,3.7,'passive',0xc9b99b,.82], deer:[70,0,4.5,'passive',0x9a6844,1.05],
  turtle:[95,0,1.5,'passive',0x3d8056,1.05], parrot:[32,0,5.1,'shy',0x28a86b,.58],
  snake:[48,9,3.4,'venom',0x5b8b43,.72]
};
assert.equal(Fauna.validateDatabase(), true, 'database spesies valid');
assert.ok(Object.isFrozen(Fauna.SPECIES) && Object.isFrozen(Fauna.getSpecies('crab').biomes) && Object.isFrozen(Fauna.getSpecies('crab').loot[0]), 'database dan nested record tidak dapat berubah saat runtime');
assert.equal(Object.keys(Fauna.SPECIES).length, 28, 'katalog berisi 28 entri fauna termasuk entitas hiu global');
for (const [id, expected] of Object.entries(legacy)) {
  const row = Fauna.getSpecies(id);
  assert.ok(row, `spesies lama ${id} dipertahankan`);
  assert.deepEqual([row.hp,row.d,row.sp,row.style,row.c,row.sc], expected, `${id} mempertahankan atribut dan tuning lama`);
}
for (const row of Fauna.listSpecies()) {
  assert.ok(row.n && row.e && row.family && row.habitat, `${row.id} memiliki identitas, model, dan habitat`);
  assert.ok(row.biomes.length && row.food.length && row.activity && row.rarity && row.loot.length, `${row.id} memiliki bioma, makanan, jadwal, kelangkaan, dan loot`);
  assert.ok(Fauna.categoryTags(row).includes(row.domestic ? 'tame' : 'wild'));
  assert.ok(Loot.isValidTable(Loot.TABLES[row.id]), `${row.id} loot terdaftar dan valid`);
}
for (const [biome, habitats] of Object.entries(Fauna.BIOME_POOLS)) {
  for (const [habitat, ids] of Object.entries(habitats)) {
    for (const id of ids) {
      const row = Fauna.getSpecies(id);
      assert.equal(row.habitat, habitat, `${id} tidak salah habitat di ${biome}`);
      assert.ok(row.biomes.includes(biome), `${id} memang hidup di bioma ${biome}`);
      assert.equal(row.globalEntity, undefined, 'hiu global tidak disalin sebagai mob spawn pulau');
    }
  }
}
for (const habitat of Fauna.HABITATS) assert.ok(Fauna.listSpecies({ habitat }).length > 0, `habitat ${habitat} memiliki katalog fauna`);
assert.ok(Fauna.listSpecies({ category:'predator' }).length >= 8, 'kategori predator tersedia');
assert.ok(Fauna.listSpecies({ category:'rare' }).some(row => row.id === 'crystal_crab'), 'fauna langka terindeks');
assert.ok(Fauna.listSpecies({ category:'nocturnal' }).some(row => row.id === 'fruitbat'), 'fauna nokturnal terindeks');
assert.ok(Fauna.listSpecies({ category:'breedable' }).length >= 8, 'spesies berkembang biak terindeks');
assert.ok(Fauna.listSpecies({ category:'tame' }).every(row => row.domestic), 'fauna jinak/domestik terpisah');
assert.equal(Fauna.isActive('day', .5), true);
assert.equal(Fauna.isActive('day', .9), false);
assert.equal(Fauna.isActive('night', .9), true);
assert.equal(Fauna.isActive('night', .5), false);
assert.equal(Fauna.isActive('dawn-dusk', .2), true);
assert.equal(Fauna.isActive('dawn-dusk', .5), false);
for (const id of Object.keys(Fauna.SPECIES)) assert.ok(Loot.roll(id, () => .01) && typeof Loot.roll(id, () => .01) === 'object');
console.log('fauna-database: 28 spesies, kompatibilitas 9 mob lama, habitat, kategori, jadwal, dan loot lulus');
