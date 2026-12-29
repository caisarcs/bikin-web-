'use strict';
const assert = require('node:assert/strict');
const Fauna = require('../game/raft/js/fauna-database.js');
const Population = require('../game/raft/js/fauna-population-core.js');
const Islands = require('../game/raft/js/island-world-core.js');
const allIslands = Islands.allIslands(), radii = Islands.radii();
const first = Population.createInitial(allIslands, radii);
const second = Population.createInitial(allIslands, radii);
assert.deepEqual(first, second, 'spawn awal deterministik');
assert.equal(first.islands.length, allIslands.length, 'seluruh pulau memiliki data populasi');
assert.ok(Population.validateSnapshot(first, allIslands.length), 'snapshot awal valid');
const rows = first.islands.flat();
assert.equal(rows.length, 349, 'seed dunia baru menghasilkan populasi satwa yang lebih besar');
assert.equal(new Set(rows.map(row => row.id)).size, rows.length, 'ID fauna unik');
assert.ok(first.islands.every((group,i)=>group.every(row=>Math.hypot(row.x,row.z)<=radii[i])), 'spawn berada dalam batas pulau yang sesuai');
for (let i=0;i<first.islands.length;i++) {
  assert.ok(first.islands[i].length <= Population.MAX_PER_ISLAND, `pulau ${i} tidak melewati cap populasi`);
  const groupIds = new Map();
  for (const row of first.islands[i]) groupIds.set(row.groupId, (groupIds.get(row.groupId)||0)+1);
  assert.ok([...groupIds.values()].some(count => count > 1), `pulau ${i} mempunyai spesies yang berkelompok`);
  for (let rowIndex=0;rowIndex<first.islands[i].length;rowIndex++) {
    const row = first.islands[i][rowIndex];
    const species = Fauna.getSpecies(row.ty);
    assert.ok(species, 'record menunjuk ke spesies yang dikenal');
    if (i < 5 || rowIndex >= Fauna.LEGACY_SPAWNS[i].length) {
      assert.ok(species.biomes.includes(allIslands[i].biome), `${row.ty} hanya muncul pada bioma yang didaftarkan`);
      assert.ok(!species.islandIndexes || species.islandIndexes.includes(i), `${row.ty} menghormati batas pulau endemik`);
    }
    assert.ok(Math.abs(row.x) <= radii[i] && Math.abs(row.z) <= radii[i]);
    assert.ok(Number.isFinite(row.y));
    if (species.habitat === 'underwater') assert.ok(row.y < 0, `${row.ty} muncul di bawah air`);
    if (species.habitat === 'air') assert.ok(row.y >= 4, `${row.ty} muncul di udara`);
    if (species.habitat === 'surface') assert.ok(row.y > 0 && row.y < 1, `${row.ty} muncul di permukaan laut`);
    assert.ok(Population.populationCount(first.islands[i], row.ty) <= species.maxPopulation, `${row.ty} menghormati cap spesies`);
  }
}
const oldIds = Fauna.LEGACY_SPAWNS.flat();
for (const id of oldIds) assert.ok(rows.some(row => row.ty === id), `spesies lama ${id} tetap muncul`);
for (const species of Fauna.listSpecies({globalEntity:false})) assert.ok(rows.some(row => row.ty === species.id), `spesies ${species.id} memiliki populasi awal di dunia`);
for (const [id,allowed] of [['crystal_crab',[5,13]],['penguin',[6,14]]]) {
  const actual=first.islands.map((group,index)=>group.some(row=>row.ty===id)?index:null).filter(index=>index!==null);
  assert.deepEqual(actual,allowed,`${id} hanya muncul di pulau endemiknya`);
}
for (let i=0;i<Fauna.LEGACY_SPAWNS.length;i++) {
  const legacy = first.islands[i].slice(0, Fauna.LEGACY_SPAWNS[i].length);
  assert.deepEqual(legacy.map(row => row.ty), Fauna.LEGACY_SPAWNS[i], `urutan fauna awal pulau ${i} sesuai denah bioma`);
  for (const row of legacy) {
    const species = Fauna.getSpecies(row.ty);
    if (species.habitat === 'land' || species.habitat === 'shore') assert.ok(Math.abs(row.y-Islands.terrainHeight(i,row.x,row.z))<.001, 'fauna darat/pesisir mengikuti terrain');
    else if (species.habitat === 'air') assert.ok(row.y >= 4, 'fauna udara berada di atas terrain');
    else if (species.habitat === 'underwater') assert.ok(row.y < 0, 'fauna bawah air berada di bawah permukaan');
    else if (species.habitat === 'surface') assert.ok(row.y > 0 && row.y < 1, 'fauna permukaan laut berada di permukaan');
  }
  const anchorRadius = Islands.legacyRadii()[i] * .035;
  const anchorAngle = i;
  const expectedX = Math.cos(anchorAngle) * anchorRadius, expectedZ = Math.sin(anchorAngle) * anchorRadius;
  const anchorSpecies = Fauna.getSpecies(legacy[0].ty);
  const anchorNeedsGround = anchorSpecies && (anchorSpecies.habitat === 'land' || anchorSpecies.habitat === 'shore');
  if (!anchorNeedsGround || Islands.isLand(i, expectedX, expectedZ)) {
    assert.ok(Math.hypot(legacy[0].x - expectedX, legacy[0].z - expectedZ) < 1e-9, `anchor fauna valid pulau ${i} tetap di koordinat lama`);
  } else {
    assert.ok(Islands.isLand(i, legacy[0].x, legacy[0].z), `anchor fauna pulau ${i} dipindah dari lake/void ke daratan valid`);
    assert.ok(Math.hypot(legacy[0].x - expectedX, legacy[0].z - expectedZ) > 1, `anchor fauna pulau ${i} benar-benar keluar dari pijakan yang tidak ada`);
  }
}
const saved = Population.snapshot(first.islands, first.clock);
assert.ok(Population.validateSnapshot(saved, allIslands.length), 'save fauna lolos validasi');
assert.deepEqual(Population.snapshot(Population.restore(saved).islands, Population.restore(saved).clock), saved, 'save/load menjaga seluruh data fauna');
const damaged = structuredClone(saved); damaged.islands[0][0].id = damaged.islands[0][1].id;
assert.equal(Population.validateSnapshot(damaged, allIslands.length), false, 'ID duplikat ditolak');
const unknown = structuredClone(saved); unknown.islands[0][0].ty = 'unknown-mob';
assert.equal(Population.validateSnapshot(unknown, allIslands.length), false, 'spesies tidak dikenal ditolak');
const tooMany = structuredClone(saved); tooMany.islands[0] = Array(Population.MAX_PER_ISLAND+1).fill(tooMany.islands[0][0]);
assert.equal(Population.validateSnapshot(tooMany, allIslands.length), false, 'snapshot melampaui cap ditolak');
const respawn = { hp:0,hx:3,hz:4,x:0,z:0,y:-3,rt:5000,tg:9,cd:1 };
assert.equal(Population.respawnMob(respawn, Fauna.getSpecies('reef_fish'), 4999), false, 'respawn belum waktunya');
assert.equal(Population.respawnMob(respawn, Fauna.getSpecies('reef_fish'), 5000), true, 'mob hidup kembali setelah jeda respawn');
assert.deepEqual([respawn.hp,respawn.x,respawn.z,respawn.y,respawn.rt,respawn.tg], [12,3,4,-2.2,0,0]);
function parent(id, sex) { return { id,ty:'chicken',hp:30,x:0,z:0,hx:0,hz:0,y:1.6,ageMs:100000,sex,breedAt:0,groupId:4 }; }
const pair=[parent(1,'f'),parent(2,'m')];
const baby=Population.tryBreed(pair,pair[0],1000,()=>.5,3);
assert.ok(baby && baby.id===3 && baby.ageMs===0, 'pasangan dewasa menghasilkan anak baru');
assert.equal(Population.populationCount([...pair,baby],'chicken'),3);
assert.equal(Population.tryBreed([...pair,baby],pair[0],1001,()=>.5,4),null,'cooldown mencegah berkembang biak berulang');
const capped=Array.from({length:Fauna.getSpecies('chicken').maxPopulation},(_,i)=>parent(i+1,i%2?'m':'f'));
assert.equal(Population.tryBreed(capped,capped[0],999999,()=>.5,99),null,'cap populasi spesies dipatuhi');
console.log(`fauna-population: ${rows.length} spawn deterministik, habitat, kelompok, cap, save/load, respawn dan breeding lulus`);
