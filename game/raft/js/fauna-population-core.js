/* Server-authoritative fauna population, deterministic spawn, save migration and breeding. */
'use strict';
const Fauna = require('./fauna-database.js');
const IslandWorld = require('./island-world-core.js');
const LEGACY_RADII = IslandWorld.legacyRadii();
const VERSION = 1;
const MAX_PER_ISLAND = 40;
const MAX_TOTAL = 640;
const RECORD_KEYS = new Set(['id','ty','hx','hz','x','z','y','hp','ry','cd','rt','tx','tz','wt','tg','ageMs','sex','breedAt','groupId']);

function makeRng(seed) {
  let state = (Number(seed) >>> 0) || 0x6d2b79f5;
  return () => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
function weightedPick(list, random) {
  let total = 0;
  const weights = list.map(id => { const s = Fauna.getSpecies(id); const w = s ? (Fauna.RARITY_WEIGHT[s.rarity] || 1) : 0; total += w; return w; });
  if (!total) return list[0];
  let draw = random() * total;
  for (let i = 0; i < list.length; i++) { draw -= weights[i]; if (draw <= 0) return list[i]; }
  return list[list.length - 1];
}
function resolveHeight(species) {
  if (Number.isFinite(species.height)) return species.height;
  return species.habitat === 'air' ? 5 : species.habitat === 'underwater' ? -2.5 : species.habitat === 'surface' ? .4 : species.habitat === 'shore' ? .8 : 1.6;
}
function createMob(id, speciesId, x, z, random, groupId = 0, ageMs = 0) {
  const species = Fauna.getSpecies(speciesId);
  if (!species) throw new Error(`Fauna tidak dikenal: ${speciesId}`);
  const adultAge = species.breedable ? species.maturityMs : 0;
  const initialAge = ageMs === undefined || ageMs === null ? adultAge : ageMs;
  return {
    id, ty:speciesId, hx:x, hz:z, x, z, y:resolveHeight(species), hp:species.hp, ry:0, cd:0, rt:0,
    tx:x, tz:z, wt:0, tg:0, ageMs:Math.max(0, initialAge), sex:random() < .5 ? 'f' : 'm',
    breedAt:0, groupId
  };
}
function validateRecord(row, seenIds) {
  if (!row || typeof row !== 'object' || Array.isArray(row) || Object.keys(row).some(key => !RECORD_KEYS.has(key))) return false;
  const species = Fauna.getSpecies(row.ty);
  if (!species || !Number.isSafeInteger(row.id) || row.id < 1 || seenIds.has(row.id)) return false;
  if (!['hx','hz','x','z','y','hp','ry','cd','tx','tz'].every(key => Number.isFinite(row[key]))) return false;
  if (Math.abs(row.hx) > 600 || Math.abs(row.hz) > 600 || Math.abs(row.x) > 600 || Math.abs(row.z) > 600 || row.y < -40 || row.y > 320) return false;
  if (row.hp < 0 || row.hp > species.hp || row.cd < -1000 || row.cd > 3600 || row.rt !== 0 && (!Number.isSafeInteger(row.rt) || row.rt < 0)) return false;
  if (row.wt !== undefined && !Number.isFinite(row.wt)) return false;
  if (row.tg !== undefined && (!Number.isSafeInteger(row.tg) || row.tg < 0)) return false;
  if (!Number.isSafeInteger(row.ageMs) || row.ageMs < 0 || row.ageMs > 31536000000) return false;
  if (!['f','m'].includes(row.sex)) return false;
  if (!Number.isSafeInteger(row.breedAt) || row.breedAt < 0) return false;
  if (!Number.isSafeInteger(row.groupId) || row.groupId < 0) return false;
  seenIds.add(row.id);
  return true;
}
function validateSnapshot(snapshot, islandCount) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) || snapshot.v !== VERSION || !Array.isArray(snapshot.islands) || snapshot.islands.length !== islandCount) return false;
  if (Object.keys(snapshot).some(key => !['v','clock','islands'].includes(key))) return false;
  if (snapshot.clock !== undefined && (!snapshot.clock || typeof snapshot.clock !== 'object' || Array.isArray(snapshot.clock)
    || Object.keys(snapshot.clock).some(key => !['tod','day'].includes(key))
    || !Number.isFinite(snapshot.clock.tod) || snapshot.clock.tod < 0 || snapshot.clock.tod >= 1
    || !Number.isSafeInteger(snapshot.clock.day) || snapshot.clock.day < 1)) return false;
  const ids = new Set(); let total = 0;
  for (const island of snapshot.islands) {
    if (!Array.isArray(island) || island.length > MAX_PER_ISLAND) return false;
    total += island.length; if (total > MAX_TOTAL) return false;
    for (const row of island) if (!validateRecord(row, ids)) return false;
  }
  return true;
}
function chooseBiomeSpecies(biome, habitat, islandIndex, random) {
  const pool = (Fauna.BIOME_POOLS[biome] || Fauna.BIOME_POOLS.tropical)[habitat] || [];
  const eligible = pool.filter(id => {
    const row = Fauna.getSpecies(id);
    return row && row.habitat === habitat && row.biomes.includes(biome) && (!row.islandIndexes || row.islandIndexes.includes(islandIndex));
  });
  return eligible.length ? weightedPick(eligible, random) : null;
}
function makePack(islandIndex, biome, habitat, speciesId, radius, random, idRef, groupId) {
  const species = Fauna.getSpecies(speciesId);
  if (!species) return [];
  const count = Math.min(species.maxPopulation, species.group[0] + Math.floor(random() * (species.group[1] - species.group[0] + 1)));
  const ring = habitat === 'land' ? .62 : habitat === 'air' ? .58 : habitat === 'surface' ? .91 : habitat === 'underwater' ? .96 : .86;
  const inner = habitat === 'land' || habitat === 'air' ? .24 : habitat === 'shore' ? .70 : habitat === 'surface' ? .84 : .88;
  const angle = random() * Math.PI * 2;
  const anchorRadius = radius * (inner + random() * (ring - inner));
  const ax = Math.cos(angle) * anchorRadius, az = Math.sin(angle) * anchorRadius;
  const rows = [];
  for (let i = 0; i < count; i++) {
    if (idRef.value > MAX_TOTAL * 20) break;
    const spread = count > 1 ? 1.1 : .25;
    const x = ax + (random() - .5) * spread, z = az + (random() - .5) * spread;
    const age = species.breedable ? species.maturityMs + Math.floor(random() * species.maturityMs) : 0;
    const mob = createMob(idRef.value++, speciesId, x, z, random, groupId, age);
    if (species.habitat === 'land' || species.habitat === 'shore') mob.y = IslandWorld.terrainHeight(islandIndex, x, z);
    rows.push(mob);
  }
  return rows;
}
function createInitial(islands, radii, seed = 0x5a17f8) {
  if (!Array.isArray(islands) || !Array.isArray(radii) || islands.length !== radii.length) throw new TypeError('Data pulau dan radius tidak cocok.');
  const random = makeRng(seed), groups = [], idRef = { value:1 }, groupCounter = { value:1 };
  for (let i = 0; i < islands.length; i++) {
    const radius = Number(radii[i]) || 40, legacy = Fauna.LEGACY_SPAWNS[i] || ['crab','parrot'];
    const group = [];
    // Keep legacy creature IDs/order; correct home positions only when the old point is water or a model void.
    legacy.forEach((speciesId, slot) => {
      const angle = slot * 2.4 + i, r = (LEGACY_RADII[i] || radius) * .035;
      let x = Math.cos(angle) * r, z = Math.sin(angle) * r;
      const legacySpecies = Fauna.getSpecies(speciesId), needsGround = legacySpecies && (legacySpecies.habitat === 'land' || legacySpecies.habitat === 'shore');
      if (needsGround && IslandWorld.isLand && !IslandWorld.isLand(i, x, z)) {
        // Keep legacy creature IDs/order, but move lake/void spawns to a valid nearby shore point.
        let found = false;
        const lake = IslandWorld.lakeInfo?.(i), minimum = lake ? lake.maskRadius + 5 : radius * .08;
        for (let attempt = 0; attempt < 96 && !found; attempt++) {
          const a = angle + attempt * 2.399963229728653, rr = minimum + (attempt % 8) * 1.1;
          const tx = Math.cos(a) * rr, tz = Math.sin(a) * rr;
          if (IslandWorld.isLand(i, tx, tz)) { x = tx; z = tz; found = true; }
        }
      }
      const legacyMob = createMob(idRef.value++, speciesId, x, z, random, groupCounter.value++);
      legacyMob.y = needsGround ? IslandWorld.terrainHeight(i, x, z) : resolveHeight(legacySpecies);
      group.push(legacyMob);
    });
    // Add one population group per habitat. The biome database decides eligibility.
    const habitats = ['land','shore','surface','underwater','air'];
    const appendPack = (habitat, speciesId) => {
      const species = Fauna.getSpecies(speciesId);
      if (!species || group.length >= MAX_PER_ISLAND) return;
      const remainingSpecies = Math.max(0, species.maxPopulation - populationCount(group, speciesId));
      const remainingIsland = MAX_PER_ISLAND - group.length;
      if (!remainingSpecies || !remainingIsland) return;
      const pack = makePack(i, islands[i].biome, habitat, speciesId, radius, random, idRef, groupCounter.value++);
      group.push(...pack.slice(0, Math.min(remainingSpecies, remainingIsland)));
    };
    const primaryByHabitat = Object.create(null);
    for (const habitat of habitats) {
      const speciesId = chooseBiomeSpecies(islands[i].biome, habitat, i, random);
      primaryByHabitat[habitat] = speciesId;
      if (speciesId) appendPack(habitat, speciesId);
    }
    // A second endemic land group makes the enlarged forests feel inhabited.
    const landPool = (Fauna.BIOME_POOLS[islands[i].biome]?.land || []).filter(id => id !== primaryByHabitat.land && Fauna.getSpecies(id)?.habitat === 'land');
    if (landPool.length && group.length < MAX_PER_ISLAND - 4) appendPack('land', landPool[i % landPool.length]);
    // A second shoal introduces more underwater species without flooding land or the client renderer.
    const underwaterPool = (Fauna.BIOME_POOLS[islands[i].biome]?.underwater || []).filter(id => {
      const row = Fauna.getSpecies(id);
      return id !== primaryByHabitat.underwater && row && (!row.islandIndexes || row.islandIndexes.includes(i));
    });
    if (underwaterPool.length && group.length < MAX_PER_ISLAND - 2) {
      const secondary = underwaterPool[i % underwaterPool.length];
      appendPack('underwater', secondary);
    }
    // Endemic species have a deliberately small, location-restricted foothold in their native islands.
    for (const species of Object.values(Fauna.SPECIES).filter(row => row.islandIndexes?.includes(i) && row.biomes.includes(islands[i].biome))) {
      if (!populationCount(group, species.id) && group.length < MAX_PER_ISLAND) appendPack(species.habitat, species.id);
    }
    groups.push(group.slice(0, MAX_PER_ISLAND));
  }
  // Seed coverage makes every non-global species obtainable in a fresh fixed-seed world.
  for (const species of Object.values(Fauna.SPECIES)) {
    if (species.globalEntity) continue;
    const target = Number.isSafeInteger(species.minimumWorldPopulation) ? species.minimumWorldPopulation : 1;
    let current = groups.reduce((sum, group) => sum + populationCount(group, species.id), 0);
    while (current < target) {
      const candidates = islands.map((island, index) => ({ island, index })).filter(({ island, index }) =>
        species.biomes.includes(island.biome) && (!species.islandIndexes || species.islandIndexes.includes(index))
        && groups[index].length < MAX_PER_ISLAND && populationCount(groups[index], species.id) < species.maxPopulation);
      if (!candidates.length) break;
      const candidate = candidates[(species.id.length + current) % candidates.length];
      const group = groups[candidate.index], remaining = Math.min(species.maxPopulation - populationCount(group, species.id), MAX_PER_ISLAND - group.length);
      const pack = makePack(candidate.index, candidate.island.biome, species.habitat, species.id, Number(radii[candidate.index]) || 40, random, idRef, groupCounter.value++);
      const added = pack.slice(0, remaining);
      if (!added.length) break;
      group.push(...added); current += added.length;
    }
  }
  return { v:VERSION, clock:{ tod:.3, day:1 }, islands:groups };
}
function restore(snapshot) {
  return { v:VERSION, clock:{ tod:snapshot.clock?.tod ?? .3, day:snapshot.clock?.day ?? 1 }, islands:snapshot.islands.map(group => group.map(row => ({ ...row }))) };
}
function snapshot(groups, clock = { tod:.3, day:1 }) {
  return { v:VERSION, clock:{ tod:Number.isFinite(clock.tod) ? ((clock.tod % 1) + 1) % 1 : .3, day:Number.isSafeInteger(clock.day) && clock.day > 0 ? clock.day : 1 },
    islands:groups.map(group => group.map(row => ({ id:row.id, ty:row.ty, hx:row.hx, hz:row.hz, x:row.x, z:row.z, y:row.y, hp:row.hp, ry:row.ry, cd:row.cd, rt:row.rt || 0, tx:row.tx, tz:row.tz, wt:row.wt || 0, tg:row.tg || 0, ageMs:Math.max(0, Math.floor(row.ageMs || 0)), sex:row.sex || 'f', breedAt:row.breedAt || 0, groupId:row.groupId || 0 }))) };
}
function nextId(groups) { let max = 0; for (const group of groups) for (const row of group) if (row.id > max) max = row.id; return max + 1; }
function respawnMob(mob, species, now, islandIndex) { if (!mob || !species || mob.hp > 0 || !Number.isFinite(now) || !mob.rt || now < mob.rt) return false; mob.hp = species.hp; mob.x = mob.hx; mob.z = mob.hz; mob.y = (species.habitat === 'land' || species.habitat === 'shore') && Number.isInteger(islandIndex) ? IslandWorld.terrainHeight(islandIndex, mob.x, mob.z) : resolveHeight(species); mob.rt = 0; mob.tg = 0; mob.cd = 0; return true; }
function populationCount(group, speciesId, includeDead = true) { return group.reduce((count, row) => count + (row.ty === speciesId && (includeDead || row.hp > 0) ? 1 : 0), 0); }
function tryBreed(group, parent, now, random, newId, islandIndex = 0) {
  const species = Fauna.getSpecies(parent.ty);
  if (!species || !species.breedable || parent.hp <= 0 || parent.ageMs < species.maturityMs || parent.breedAt > now || populationCount(group, parent.ty) >= species.maxPopulation) return null;
  const mate = group.find(candidate => candidate !== parent && candidate.ty === parent.ty && candidate.hp > 0
    && candidate.sex !== parent.sex && candidate.ageMs >= species.maturityMs && candidate.breedAt <= now
    && Math.hypot(candidate.x - parent.x, candidate.z - parent.z) <= 8);
  if (!mate) return null;
  parent.breedAt = mate.breedAt = now + species.breedingCooldownMs;
  const x = (parent.x + mate.x) / 2 + (random() - .5) * .8;
  const z = (parent.z + mate.z) / 2 + (random() - .5) * .8;
  const child = createMob(newId, parent.ty, x, z, random, parent.groupId, 0);
  if (species.habitat === 'land' || species.habitat === 'shore') child.y = IslandWorld.terrainHeight(islandIndex, x, z);
  child.breedAt = now + species.maturityMs;
  return child;
}
module.exports = Object.freeze({ VERSION, MAX_PER_ISLAND, MAX_TOTAL, makeRng, validateSnapshot, createInitial, restore, snapshot, nextId, populationCount, tryBreed, respawnMob, resolveHeight });
