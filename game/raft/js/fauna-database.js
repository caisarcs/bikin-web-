/* BAGIAN 3 — Modular fauna catalogue. Shared by the authoritative server and tests. */
'use strict';

const SPECIES = Object.freeze({
  // Original island fauna. IDs and combat tuning are intentionally preserved for old saves/tests.
  crab: Object.freeze({ id:'crab', n:'Kepiting Kelapa', e:'🦀', hp:45, d:6, sp:2.4, aggro:8, reach:1.75, cd:1.5, style:'skittish', flee:10, c:0xd0562f, sc:.7, family:'crustacean', accent:0xf0b04d, habitat:'shore', biomes:['tropical','rocky','mangrove','coral','wreck','oasis'], food:['kerang','ikan kecil','sisa tumbuhan'], activity:'day', rarity:'common', group:[1,2], maxPopulation:7, loot:[{id:'daging',min:1,max:1},{id:'cangkang',min:1,max:2},{id:'koin',min:1,max:1,chance:.16}] }),
  boar: Object.freeze({ id:'boar', n:'Babi Hutan', e:'🐗', hp:90, d:10, sp:3.4, aggro:15, reach:2.05, cd:1.35, style:'charge', c:0x7a5233, sc:1, family:'mammal', accent:0xcda56b, habitat:'land', biomes:['tropical','rocky','mangrove','lush','oasis'], food:['akar','umbi','buah jatuh'], activity:'day', rarity:'uncommon', group:[1,2], maxPopulation:5, loot:[{id:'daging',min:2,max:3},{id:'kulit',min:1,max:1},{id:'taring',min:1,max:1,chance:.48},{id:'koin',min:1,max:2,chance:.28}] }),
  scorp: Object.freeze({ id:'scorp', n:'Kalajengking', e:'🦂', hp:110, d:13, sp:3, aggro:17, reach:2, cd:1.55, style:'venom', c:0x9a7b1f, sc:.9, family:'crustacean', accent:0xe5bd49, habitat:'land', biomes:['rocky','tropical','oasis','wreck'], food:['serangga','kadal kecil'], activity:'night', rarity:'uncommon', group:[1,2], maxPopulation:5, loot:[{id:'daging',min:1,max:2},{id:'kulit',min:1,max:1,chance:.55},{id:'racun',min:1,max:2,chance:.62},{id:'koin',min:1,max:2,chance:.4}] }),
  bear: Object.freeze({ id:'bear', n:'Beruang', e:'🐻', hp:260, d:24, sp:3.8, aggro:25, reach:2.6, cd:1.8, style:'heavy', c:0x4b3a2e, sc:1.6, family:'mammal', accent:0x9b7652, habitat:'land', biomes:['lush','cold','rocky'], food:['ikan','buah','madu'], activity:'day', rarity:'rare', group:[1,1], maxPopulation:2, loot:[{id:'daging',min:4,max:6},{id:'kulit',min:2,max:3},{id:'wol',min:1,max:2,chance:.45},{id:'taring',min:1,max:2,chance:.65},{id:'koin',min:2,max:3,chance:.7}] }),
  goat: Object.freeze({ id:'goat', n:'Kambing Pulau', e:'🐐', hp:55, d:0, sp:3.7, aggro:0, reach:0, cd:2, style:'passive', flee:13, c:0xc9b99b, sc:.82, family:'mammal', accent:0x6d5540, habitat:'land', biomes:['tropical','rocky','mangrove','lush','oasis','cold'], food:['rumput','daun','semak'], activity:'day', rarity:'common', group:[1,3], maxPopulation:8, domestic:true, breedable:true, maturityMs:45000, breedingCooldownMs:90000, loot:[{id:'daging',min:1,max:2},{id:'kulit',min:1,max:1},{id:'wol',min:1,max:2,chance:.55}] }),
  deer: Object.freeze({ id:'deer', n:'Rusa Tropis', e:'🦌', hp:70, d:0, sp:4.5, aggro:0, reach:0, cd:2, style:'passive', flee:16, c:0x9a6844, sc:1.05, family:'mammal', accent:0xe0c08b, habitat:'land', biomes:['tropical','mangrove','lush','cold','oasis'], food:['rumput','daun muda','buah'], activity:'day', rarity:'uncommon', group:[1,3], maxPopulation:7, breedable:true, maturityMs:60000, breedingCooldownMs:110000, loot:[{id:'daging',min:2,max:3},{id:'kulit',min:1,max:2},{id:'taring',min:1,max:1,chance:.12}] }),
  turtle: Object.freeze({ id:'turtle', n:'Penyu Pantai', e:'🐢', hp:95, d:0, sp:1.5, aggro:0, reach:0, cd:2, style:'passive', flee:7, c:0x3d8056, sc:1.05, family:'reptile', accent:0xc4a66a, habitat:'shore', biomes:['tropical','mangrove','coral','rocky','lush','oasis'], food:['rumput laut','ubur-ubur kecil'], activity:'day', rarity:'uncommon', group:[1,2], maxPopulation:5, breedable:true, maturityMs:80000, breedingCooldownMs:150000, loot:[{id:'daging',min:1,max:2},{id:'cangkang',min:1,max:2}] }),
  parrot: Object.freeze({ id:'parrot', n:'Burung Nuri', e:'🦜', hp:32, d:0, sp:5.1, aggro:0, reach:0, cd:2, style:'shy', flee:18, c:0x28a86b, sc:.58, family:'bird', accent:0xf5c33b, habitat:'air', height:5.2, biomes:['tropical','mangrove','lush','coral','oasis'], food:['biji','buah','kacang'], activity:'day', rarity:'common', group:[2,4], maxPopulation:10, breedable:true, maturityMs:40000, breedingCooldownMs:80000, loot:[{id:'bulu',min:2,max:4},{id:'daging',min:1,max:1}] }),
  snake: Object.freeze({ id:'snake', n:'Ular Karang', e:'🐍', hp:48, d:9, sp:3.4, aggro:11, reach:1.5, cd:2.1, style:'venom', c:0x5b8b43, sc:.72, family:'reptile', accent:0xe0bf4e, habitat:'land', biomes:['tropical','mangrove','lush','rocky','oasis'], food:['tikus','katak','burung kecil'], activity:'night', rarity:'uncommon', group:[1,1], maxPopulation:4, loot:[{id:'daging',min:1,max:1},{id:'racun',min:1,max:2,chance:.72},{id:'kulit',min:1,max:1,chance:.4}] }),

  // New terrestrial and domesticated fauna.
  rabbit: Object.freeze({ id:'rabbit', n:'Kelinci Pulau', e:'🐇', hp:24, d:0, sp:4.3, aggro:0, reach:0, cd:2, style:'shy', flee:14, c:0xc7a987, sc:.48, family:'mammal', accent:0xf0dfc9, habitat:'land', biomes:['tropical','rocky','lush','cold','oasis','wreck','coral'], food:['rumput','akar','daun muda'], activity:'dawn-dusk', rarity:'common', group:[2,4], maxPopulation:12, breedable:true, maturityMs:30000, breedingCooldownMs:65000, loot:[{id:'daging',min:1,max:1},{id:'kulit',min:1,max:1,chance:.25}] }),
  monkey: Object.freeze({ id:'monkey', n:'Monyet Kelapa', e:'🐒', hp:44, d:0, sp:4.2, aggro:5, reach:1.2, cd:2.2, style:'shy', flee:12, c:0x8b5a38, sc:.72, family:'mammal', accent:0xd7a779, habitat:'land', biomes:['tropical','mangrove','lush'], food:['kelapa','pisang','buah'], activity:'day', rarity:'uncommon', group:[2,4], maxPopulation:8, loot:[{id:'daging',min:1,max:1},{id:'kulit',min:1,max:1,chance:.25},{id:'koin',min:1,max:1,chance:.08}] }),
  iguana: Object.freeze({ id:'iguana', n:'Iguana Hijau', e:'🦎', hp:42, d:0, sp:2.8, aggro:0, reach:0, cd:2, style:'passive', flee:8, c:0x4e9b51, sc:.68, family:'reptile', accent:0xb8d16a, habitat:'shore', biomes:['tropical','mangrove','rocky','coral','oasis'], food:['daun','bunga','serangga'], activity:'day', rarity:'common', group:[1,2], maxPopulation:7, loot:[{id:'daging',min:1,max:1},{id:'kulit',min:1,max:1,chance:.2}] }),
  chicken: Object.freeze({ id:'chicken', n:'Ayam Pulau', e:'🐔', hp:30, d:0, sp:2.6, aggro:0, reach:0, cd:2, style:'shy', flee:7, c:0xe6dfc9, sc:.5, family:'bird', accent:0xc94c35, habitat:'land', biomes:['tropical','lush','mangrove','oasis','wreck','coral'], food:['biji','serangga','buah kecil'], activity:'day', rarity:'common', group:[2,4], maxPopulation:10, domestic:true, breedable:true, maturityMs:35000, breedingCooldownMs:70000, loot:[{id:'daging',min:1,max:1},{id:'bulu',min:1,max:2}] }),
  rat: Object.freeze({ id:'rat', n:'Tikus Kapal', e:'🐀', hp:18, d:0, sp:3.8, aggro:2, reach:.9, cd:2.4, style:'shy', flee:9, c:0x77716a, sc:.38, family:'mammal', accent:0xd7a7a0, habitat:'land', biomes:['wreck','urban','rocky'], food:['sisa makanan','biji','serangga'], activity:'night', rarity:'common', group:[2,4], maxPopulation:10, breedable:true, maturityMs:25000, breedingCooldownMs:55000, loot:[{id:'daging',min:1,max:1,chance:.5},{id:'kulit',min:1,max:1,chance:.12}] }),

  // Airborne fauna.
  seagull: Object.freeze({ id:'seagull', n:'Camar Laut', e:'🐦', hp:22, d:0, sp:5.8, aggro:0, reach:0, cd:2, style:'shy', flee:20, c:0xe6e6df, sc:.52, family:'bird', accent:0x526b82, habitat:'air', height:6.1, biomes:['tropical','rocky','mangrove','coral','wreck','urban','cold','oasis'], food:['ikan kecil','kerang','sisa makanan'], activity:'day', rarity:'common', group:[2,5], maxPopulation:12, loot:[{id:'bulu',min:1,max:3}] }),
  frigatebird: Object.freeze({ id:'frigatebird', n:'Burung Frigate', e:'🪶', hp:38, d:0, sp:6.2, aggro:0, reach:0, cd:2, style:'shy', flee:22, c:0x282d35, sc:.74, family:'bird', accent:0xb84e43, habitat:'air', height:8.2, biomes:['tropical','mangrove','coral','lush','oasis'], food:['ikan','cumi kecil'], activity:'day', rarity:'uncommon', group:[1,3], maxPopulation:7, loot:[{id:'bulu',min:2,max:4}] }),
  fruitbat: Object.freeze({ id:'fruitbat', n:'Kelelawar Buah', e:'🦇', hp:25, d:0, sp:4.8, aggro:0, reach:0, cd:2, style:'shy', flee:14, c:0x50404d, sc:.58, family:'bat', accent:0x9e7187, habitat:'air', height:4.8, biomes:['tropical','mangrove','lush','oasis'], food:['buah matang','nektar'], activity:'night', rarity:'uncommon', group:[2,4], maxPopulation:8, breedable:true, maturityMs:55000, breedingCooldownMs:100000, loot:[{id:'bulu',min:1,max:2}] }),

  // Surface and underwater fauna.
  dolphin: Object.freeze({ id:'dolphin', n:'Lumba-Lumba', e:'🐬', hp:100, d:0, sp:5.4, aggro:0, reach:0, cd:2, style:'passive', flee:18, c:0x638ca9, sc:1.05, family:'marine-mammal', accent:0xc6d9e4, habitat:'surface', height:.45, biomes:['tropical','mangrove','coral','rocky','oasis','lush','wreck','urban'], food:['ikan kecil','cumi'], activity:'day', rarity:'uncommon', group:[2,4], maxPopulation:8, loot:[{id:'ikan',min:1,max:2}] }),
  seal: Object.freeze({ id:'seal', n:'Anjing Laut', e:'🦭', hp:88, d:0, sp:3.7, aggro:0, reach:0, cd:2, style:'passive', flee:10, c:0x657078, sc:.96, family:'marine-mammal', accent:0xd1c7b7, habitat:'shore', height:.45, biomes:['cold','rocky'], food:['ikan','kerang'], activity:'day', rarity:'uncommon', group:[2,3], maxPopulation:6, loot:[{id:'daging',min:1,max:2},{id:'kulit',min:1,max:1}] }),
  reef_fish: Object.freeze({ id:'reef_fish', n:'Ikan Karang', e:'🐠', hp:12, d:0, sp:3.1, aggro:0, reach:0, cd:2, style:'shy', flee:7, c:0xf29a45, sc:.34, family:'fish', accent:0x3fbed0, habitat:'underwater', height:-2.2, biomes:['tropical','mangrove','coral','oasis','lush','wreck','urban'], food:['plankton','alga'], activity:'day', rarity:'common', group:[4,7], maxPopulation:18, breedable:true, maturityMs:22000, breedingCooldownMs:50000, loot:[{id:'ikan',min:1,max:2}] }),
  clownfish: Object.freeze({ id:'clownfish', n:'Ikan Badut', e:'🐠', hp:10, d:0, sp:2.4, aggro:0, reach:0, cd:2, style:'shy', flee:5, c:0xe97832, sc:.28, family:'fish', accent:0xf3eee0, habitat:'underwater', height:-2.8, biomes:['coral','tropical'], food:['plankton','alga'], activity:'day', rarity:'uncommon', group:[3,6], maxPopulation:16, breedable:true, maturityMs:22000, breedingCooldownMs:50000, loot:[{id:'ikan',min:1,max:1}] }),
  stingray: Object.freeze({ id:'stingray', n:'Pari Karang', e:'🦈', hp:68, d:5, sp:3.2, aggro:4, reach:1.5, cd:2.5, style:'skittish', flee:10, c:0x5c6269, sc:.95, family:'ray', accent:0x9ca8b1, habitat:'underwater', height:-3.1, biomes:['coral','mangrove','tropical','rocky'], food:['kerang','udang','ikan kecil'], activity:'day', rarity:'uncommon', group:[1,2], maxPopulation:4, loot:[{id:'ikan',min:1,max:2},{id:'kulit',min:1,max:1,chance:.2}] }),
  octopus: Object.freeze({ id:'octopus', n:'Gurita Karang', e:'🐙', hp:56, d:0, sp:2.7, aggro:6, reach:1.4, cd:2.5, style:'shy', flee:11, c:0x9b547b, sc:.76, family:'octopus', accent:0xe5a0ac, habitat:'underwater', height:-3.5, biomes:['coral','mangrove','tropical'], food:['kepiting kecil','kerang','ikan'], activity:'night', rarity:'rare', group:[1,1], maxPopulation:3, loot:[{id:'ikan',min:1,max:2},{id:'kerang',min:1,max:2},{id:'koin',min:1,max:1,chance:.1}] }),
  moray: Object.freeze({ id:'moray', n:'Belut Moray', e:'🐍', hp:78, d:10, sp:3.3, aggro:10, reach:1.7, cd:2, style:'venom', c:0x3f7656, sc:.82, family:'fish', accent:0xc9c54d, habitat:'underwater', height:-3.8, biomes:['coral','mangrove','tropical'], food:['ikan','gurita kecil'], activity:'night', rarity:'rare', group:[1,1], maxPopulation:3, loot:[{id:'ikan',min:1,max:2},{id:'racun',min:1,max:1,chance:.18}] }),
  lobster: Object.freeze({ id:'lobster', n:'Lobster Batu', e:'🦞', hp:62, d:5, sp:2.1, aggro:5, reach:1.3, cd:2.4, style:'skittish', flee:8, c:0xb94a37, sc:.68, family:'crustacean', accent:0xf3a34d, habitat:'underwater', height:-2.7, biomes:['coral','rocky','mangrove','tropical','oasis','wreck'], food:['kerang','alga','sisa ikan'], activity:'night', rarity:'uncommon', group:[1,2], maxPopulation:6, loot:[{id:'daging',min:1,max:2},{id:'cangkang',min:1,max:1}] }),
  crystal_crab: Object.freeze({ id:'crystal_crab', n:'Kepiting Kristal', e:'💎', hp:78, d:8, sp:2.2, aggro:7, reach:1.7, cd:1.8, style:'skittish', flee:9, c:0x5ca9b7, sc:.82, family:'crustacean', accent:0x9af3ee, habitat:'shore', biomes:['coral'], islandIndexes:[5,13], food:['kerang','alga'], activity:'night', rarity:'very-rare', group:[1,1], maxPopulation:2, loot:[{id:'cangkang',min:2,max:3},{id:'koin',min:1,max:2,chance:.28}] }),
  penguin: Object.freeze({ id:'penguin', n:'Penguin Kutub', e:'🐧', hp:58, d:0, sp:3.4, aggro:0, reach:0, cd:2, style:'passive', flee:9, c:0x303d4b, sc:.78, family:'bird', accent:0xf1e8d2, habitat:'shore', biomes:['cold'], islandIndexes:[6,14], food:['ikan','udang'], activity:'day', rarity:'rare', group:[2,4], maxPopulation:8, breedable:true, maturityMs:65000, breedingCooldownMs:120000, loot:[{id:'daging',min:1,max:1},{id:'bulu',min:2,max:3}] }),
  shark: Object.freeze({ id:'shark', n:'Hiu Laut', e:'🦈', hp:100, d:12, sp:5.4, aggro:34, reach:3.2, cd:1.85, style:'predator', c:0x3c4650, sc:1.2, family:'fish', accent:0x8b9aa5, habitat:'surface', height:-.25, biomes:['tropical','rocky','mangrove','coral','wreck','urban','cold','oasis'], food:['ikan','penyintas di air'], activity:'always', rarity:'uncommon', group:[1,1], maxPopulation:1, globalEntity:true, loot:[{id:'ikan',min:3,max:3},{id:'kulit',min:1,max:1}] })
});

function freezeTree(value) {
  if (!value || typeof value !== 'object') return value;
  for (const child of Object.values(value)) freezeTree(child);
  return Object.freeze(value);
}
freezeTree(SPECIES);

const LEGACY_SPAWNS = Object.freeze([
  // Lima pulau aktif memakai fauna yang tercatat pada bioma masing-masing.
  ['crab','boar','goat','seagull'], ['crab','rat','chicken','seagull'], ['boar','deer','turtle','parrot'], ['crab','monkey','turtle','frigatebird'],
  ['rat','rat','dolphin','seagull'],
  // Populasi pulau ekspansi dipertahankan untuk aktivasi fase berikutnya.
  ['scorp','bear','turtle','parrot','snake'], ['bear','scorp','deer','goat','snake'], ['bear','turtle','parrot','goat'],
  ['crab','turtle','parrot','goat'], ['crab','deer','parrot','snake'], ['goat','deer','snake','parrot'], ['boar','goat','turtle','parrot'],
  ['deer','bear','snake','parrot'], ['turtle','crab','parrot','goat'], ['deer','bear','snake','goat'], ['turtle','parrot','deer','goat']
].map(row => Object.freeze(row.slice())));

const BIOME_IDS = Object.freeze(['tropical','rocky','mangrove','coral','lush','cold','wreck','urban','oasis']);
const HABITATS = Object.freeze(['land','shore','surface','underwater','air']);
const BIOME_POOLS = Object.freeze(Object.fromEntries(BIOME_IDS.map(biome => [biome, Object.freeze(Object.fromEntries(
  HABITATS.map(habitat => [habitat, Object.freeze(Object.values(SPECIES)
    .filter(row => row.habitat === habitat && row.biomes.includes(biome) && !row.globalEntity)
    .map(row => row.id))])
))])));

const RARITY_WEIGHT = Object.freeze({ common:70, uncommon:22, rare:7, 'very-rare':1 });
function getSpecies(id) { return SPECIES[id] || null; }
function categoryTags(species) {
  const tags = [species.domestic ? 'tame' : 'wild'];
  if (species.d > 0) tags.push('predator');
  if (species.rarity === 'rare' || species.rarity === 'very-rare') tags.push('rare');
  if (species.activity === 'night') tags.push('nocturnal');
  if (species.breedable) tags.push('breedable');
  if (species.globalEntity) tags.push('global');
  return tags;
}
function listSpecies(filter = {}) {
  return Object.values(SPECIES).filter(species => {
    if (filter.habitat && species.habitat !== filter.habitat) return false;
    if (filter.biome && !species.biomes.includes(filter.biome)) return false;
    if (filter.category && !categoryTags(species).includes(filter.category)) return false;
    if (filter.breedable === true && !species.breedable) return false;
    if (filter.domestic !== undefined && !!species.domestic !== filter.domestic) return false;
    if (filter.rarity && species.rarity !== filter.rarity) return false;
    if (filter.globalEntity === false && species.globalEntity) return false;
    return true;
  });
}
function isActive(activity, tod) {
  if (!Number.isFinite(tod)) tod = .5;
  tod = ((tod % 1) + 1) % 1;
  if (activity === 'night') return tod < .25 || tod >= .75;
  if (activity === 'dawn-dusk') return (tod >= .17 && tod < .32) || (tod >= .67 && tod < .82);
  if (activity === 'day') return tod >= .25 && tod < .75;
  return true;
}
function serverStats() { return SPECIES; }
function clientMetadata() {
  const out = Object.create(null);
  for (const [id, row] of Object.entries(SPECIES)) out[id] = Object.freeze({
    n:row.n,e:row.e,hp:row.hp,c:row.c,sc:row.sc,family:row.family,accent:row.accent,
    habitat:row.habitat,height:row.height === undefined ? (row.habitat === 'air' ? 5 : row.habitat === 'underwater' ? -2.5 : row.habitat === 'surface' ? .4 : row.habitat === 'shore' ? .8 : 1.6) : row.height,
    activity:row.activity,rarity:row.rarity,flee:row.flee||0,style:row.style,d:row.d,
    biomes:row.biomes,group:row.group
  });
  return Object.freeze(out);
}
function validateDatabase() {
  const ids = Object.keys(SPECIES);
  if (ids.length < 20) return false;
  for (const [id, row] of Object.entries(SPECIES)) {
    if (row.id !== id || !/^[a-z0-9_]+$/.test(id) || !row.n || !row.e || !Number.isFinite(row.hp) || row.hp <= 0 || !Number.isFinite(row.sc) || row.sc <= 0 || !Number.isFinite(row.d) || row.d < 0 || !Number.isFinite(row.sp) || row.sp <= 0) return false;
    if (!['land','shore','surface','underwater','air'].includes(row.habitat) || !['mammal','reptile','bird','bat','fish','ray','octopus','crustacean','marine-mammal'].includes(row.family)) return false;
    if (!Array.isArray(row.biomes) || !row.biomes.length || !Array.isArray(row.food) || !row.food.length) return false;
    if (!['day','night','dawn-dusk','always'].includes(row.activity) || !['passive','shy','skittish','charge','venom','heavy','predator'].includes(row.style)) return false;
    if (!['common','uncommon','rare','very-rare'].includes(row.rarity) || (row.height !== undefined && !Number.isFinite(row.height))) return false;
    if (row.biomes.some(biome => !BIOME_IDS.includes(biome))) return false;
    if (row.islandIndexes && (!Array.isArray(row.islandIndexes) || !row.islandIndexes.length || row.islandIndexes.some(index => !Number.isSafeInteger(index) || index < 0 || index >= 16))) return false;
    if (!Array.isArray(row.group) || row.group.length !== 2 || !row.group.every(Number.isSafeInteger) || row.group[0] < 1 || row.group[1] < row.group[0]) return false;
    if (!Array.isArray(row.loot) || row.loot.some(entry => !entry || typeof entry.id !== 'string' || !Number.isInteger(entry.min) || !Number.isInteger(entry.max) || entry.min < 1 || entry.max < entry.min || (entry.chance !== undefined && (!Number.isFinite(entry.chance) || entry.chance < 0 || entry.chance > 1)))) return false;
    if (!Number.isInteger(row.maxPopulation) || row.maxPopulation < row.group[0]) return false;
    if (row.breedable && (!(row.maturityMs > 0) || !(row.breedingCooldownMs > 0))) return false;
    if (row.domestic && row.d > 0) return false;
    if (row.globalEntity !== undefined && typeof row.globalEntity !== 'boolean') return false;
  }
  return true;
}

module.exports = Object.freeze({ SPECIES, LEGACY_SPAWNS, BIOME_POOLS, BIOME_IDS, HABITATS, RARITY_WEIGHT, getSpecies, listSpecies, categoryTags, isActive, serverStats, clientMetadata, validateDatabase });
