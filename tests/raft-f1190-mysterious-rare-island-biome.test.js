'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const Biomes = require('../game/raft/js/biome-architecture-core.js');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');
const startupPath = path.join(root, 'game/raft/js/startup-auth.js');
const rendererPath = path.join(root, 'game/raft/js/raft.js');
const htmlPath = path.join(root, 'game/raft/index.html');
const biomePath = path.join(root, 'game/raft/js/biome-architecture-core.js');
const identityPath = path.join(root, 'game/raft/js/world-identity-core.js');
const seed = 0x6a89f118;
const createdAt = 1767300000000;
const identityBase = {
  id: 'saved-f1190-rare-world-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2,
  jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2,
  createdAt, source: 'generated'
};
const v11 = Object.freeze({ ...identityBase, version: 11 });
const v12 = Object.freeze({ ...identityBase, version: 12, rareVersion: 2 });
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1190a90f1190a90f1190a90f1190a90', 'hex');
  if (size === 4) return Buffer.from('6a89f118', 'hex');
  throw new Error('unexpected random byte request');
} });
function load(identity) {
  globalThis.RAFT_BIOME_ARCHITECTURE = Biomes;
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

// F11.89 identity v11 stays valid and does not silently opt into mysterious islands.
assert.equal(Identity.isValidIdentity(v11), true, 'F11.89 world identity v11 remains valid');
assert.equal(Identity.normalizeIdentity(v11).rareVersion, undefined, 'v11 normalization does not add rareVersion');
assert.equal(Identity.isValidIdentity({ ...v11, rareVersion: 2 }), false, 'rareVersion belongs only to v12');
const generated = Identity.generatedIdentity(makeCrypto(), createdAt);
assert.equal(generated.version, 18, 'new worlds preserve prior layers in cumulative F11.97 identity v18');
assert.equal(generated.biomeBlendVersion, 2, 'new worlds opt into F11.91 biome blending');
assert.equal(generated.rareVersion, 2, 'new worlds opt into rare-island layer v2');
assert.equal(Identity.isValidIdentity(generated), true);
assert.equal(Identity.isValidIdentity({ ...generated, rareVersion: 1 }), false, 'unsupported rare version is rejected');
assert.equal(Identity.isValidIdentity({ ...generated, rareVersion: undefined }), false, 'missing rareVersion is rejected');
assert.equal(Identity.isValidIdentity({ ...generated, volcanoVersion: 1 }), false, 'v12 requires cumulative volcanic version');
assert.equal(Identity.normalizeIdentity(generated).rareVersion, 2);

// The original ten biome IDs remain in order; mysterious is appended as biome eleven.
assert.deepEqual(Biomes.BIOME_IDS.slice(0, 10), [
  'tropical', 'rocky', 'mangrove', 'coral', 'lush', 'cold', 'wreck', 'urban', 'oasis', 'volcanic'
]);
assert.equal(Biomes.BIOME_IDS[10], 'mysterious');
assert.equal(Biomes.BIOME_IDS.length, 11);
const mysterious = Biomes.getProfile('mysterious');
assert.equal(mysterious.id, 'mysterious');
assert.equal(mysterious.family, 'rare-ancient-island');
assert.ok(Object.isFrozen(mysterious) && Object.isFrozen(mysterious.resources));
assert.ok(mysterious.resources['luminous-crystal'] >= .9);
assert.ok(mysterious.resources['ancient-stone'] >= .85);
assert.ok(mysterious.resources['rare-herb'] >= .7);
assert.ok(Biomes.sampleBiome('mysterious', 12.5, -8.25, seed));
assert.equal(Biomes.sampleBiome('mysterious', NaN, 0, seed), null);

const legacy = load(v11);
assert.equal(legacy.RARE_ISLAND_VERSION, 1, 'identity v11 keeps rare layer disabled');
assert.equal(legacy.rareIslandProfile(12, seed).eligible, false);
assert.equal(legacy.rareIslandLayout(12, seed).eligible, false);
assert.equal(legacy.rareIslandSample(12, 0, 0, seed), null);

const current = load(v12);
assert.equal(current.RARE_ISLAND_VERSION, 2, 'identity v12 enables rare-island layer');
assert.equal(current.VOLCANIC_VERSION, 2, 'v12 retains volcanic biome features');
assert.equal(current.MOUNTAIN_VERSION, 2, 'v12 retains mountain terrain');
assert.equal(current.MANGROVE_SWAMP_VERSION, 2, 'v12 retains mangrove wetland layer');
assert.equal(current.islandIdentity(0, seed).rareVersion, 2, 'v12 world identity carries the feature schema even on ordinary story islands');
assert.equal(current.islandIdentity(0, seed).environmentBiome, undefined, 'story-island identity does not receive the rare environment overlay');
for (let index = 0; index < current.STORY.length; index++) {
  assert.equal(current.rareIslandProfile(index, seed).eligible, false, 'eight story islands remain unchanged');
  assert.equal(current.rareIslandLayout(index, seed).eligible, false);
}

// Find multiple deterministic rare exploration islands across a repeatable seed matrix.
const discovered = [];
const themes = new Set();
const rarityCounts = { rare: 0, mythic: 0 };
let totalLayouts = 0, totalMonoliths = 0, totalCrystals = 0, totalMist = 0, totalArches = 0, totalPlants = 0, totalRelics = 0;
const fuzzSeeds = [];
for (let s = 0; s < 24; s++) fuzzSeeds.push((seed + Math.imul(s, 0x9e3779b1)) >>> 0);
for (const testSeed of fuzzSeeds) {
  for (let index = current.STORY.length; index < 28; index++) {
    const profile = current.rareIslandProfile(index, testSeed);
    if (!profile?.eligible) continue;
    assert.equal(profile.biome, 'mysterious');
    assert.ok(['rare', 'mythic'].includes(profile.rarity));
    assert.ok(['ancient-sanctuary', 'crystal-garden', 'mist-hollow', 'luminous-grotto'].includes(profile.theme));
    assert.equal(current.isLand(index, profile.center.x, profile.center.z, testSeed), true);
    assert.equal(current.isLake(index, profile.center.x, profile.center.z, testSeed), false);
    assert.strictEqual(profile, current.rareIslandProfile(index, testSeed), 'rare profile is stable through bounded cache');
    const layout = current.rareIslandLayout(index, testSeed);
    assert.strictEqual(layout, current.rareIslandLayout(index, testSeed), 'rare layout is deterministic and cached');
    assert.equal(layout.eligible, true);
    assert.equal(layout.environmentBiome, 'mysterious');
    assert.equal(layout.profile.theme, profile.theme);
    assert.ok(Object.isFrozen(layout) && Object.isFrozen(layout.monoliths));
    const coarse = current.rareIslandLayout(index, testSeed, { coarse: true });
    for (const group of ['monoliths', 'crystalClusters', 'mistPools', 'stoneArches', 'luminousPlants', 'relicSites']) {
      assert.ok(coarse[group].length <= layout[group].length, `coarse ${group} budget does not exceed normal layout`);
    }
    for (const row of [...layout.monoliths, ...layout.crystalClusters, ...layout.mistPools,
      ...layout.stoneArches, ...layout.luminousPlants, ...layout.relicSites]) {
      assert.ok([row.x, row.y, row.z].every(Number.isFinite), 'decorative coordinates are finite');
      assert.equal(current.isLand(index, row.x, row.z, testSeed), true, 'decorations stay on land');
      assert.equal(current.isLake(index, row.x, row.z, testSeed), false, 'decorations avoid lakes');
    }
    const sample = current.rareIslandSample(index, profile.center.x, profile.center.z, testSeed);
    assert.ok(sample);
    assert.equal(sample.biome, 'mysterious');
    assert.equal(sample.theme, profile.theme);
    assert.ok(['relic-court', 'crystal-basin', 'mist-hollow', 'ancient-grove', 'shrouded-fringe'].includes(sample.zone));
    assert.ok(Number.isFinite(sample.fogDensity) && sample.fogDensity >= 0 && sample.fogDensity <= 1);
    assert.ok(Number.isFinite(sample.luminousStrength) && sample.luminousStrength >= 0);
    assert.deepEqual(sample.resourceHints, ['luminous-crystal', 'ancient-stone', 'rare-herb']);
    assert.equal(current.biomeArchitectureProfile(index, testSeed).biome, 'mysterious');
    assert.equal(current.biomeFieldSample(index, profile.center.x, profile.center.z, testSeed).primaryBiome, 'mysterious');
    assert.equal(current.ecosystemProfile(index, testSeed).biome, 'mysterious');
    const identity = current.islandIdentity(index, testSeed);
    assert.equal(identity.rareVersion, 2);
    assert.equal(identity.environmentBiome, 'mysterious');
    assert.equal(identity.rarity, profile.rarity);
    assert.equal(identity.rareTheme, profile.theme);
    discovered.push({ seed: testSeed, index, theme: profile.theme, rarity: profile.rarity });
    themes.add(profile.theme);
    rarityCounts[profile.rarity]++;
    totalLayouts++;
    totalMonoliths += layout.counts.monoliths;
    totalCrystals += layout.counts.crystals;
    totalMist += layout.counts.mistPools;
    totalArches += layout.counts.stoneArches;
    totalPlants += layout.counts.luminousPlants;
    totalRelics += layout.counts.relicSites;
    if (discovered.length >= 18) break;
  }
  if (discovered.length >= 18) break;
}
assert.ok(discovered.length >= 12, `fuzz matrix should discover multiple rare islands, found ${discovered.length}`);
assert.ok(themes.size >= 3, 'fuzz matrix covers multiple rare-island themes');
assert.ok(rarityCounts.rare > 0);
assert.ok(totalLayouts > 0 && totalMonoliths > 0 && totalCrystals > 0 && totalMist > 0 && totalArches > 0 && totalPlants > 0 && totalRelics > 0);

// The rare layer is a visual/environmental overlay: no terrain deformation, harvest-slot movement, or loot transaction changes.
let terrainProbes = 0, treeSlotProbes = 0;
for (let s = 0; s < 6; s++) {
  const testSeed = (seed + Math.imul(s, 0x9e3779b1)) >>> 0;
  for (let index = current.STORY.length; index < current.STORY.length + 14; index++) {
    const legacyTrees = legacy.treeLayout(index, testSeed).map(row => ({
      slot: row.slot, angle: row.angle, radius: row.radius, species: row.species, assetName: row.assetName
    }));
    const currentTrees = current.treeLayout(index, testSeed).map(row => ({
      slot: row.slot, angle: row.angle, radius: row.radius, species: row.species, assetName: row.assetName
    }));
    assert.deepEqual(currentTrees, legacyTrees, 'rare overlay preserves legacy tree harvest-slot prefix/layout');
    treeSlotProbes++;
    const points = [[0, 0], [8, -12], [-17, 9], [22, 16], [-31, -14]];
    for (const [x, z] of points) {
      assert.equal(current.terrainHeight(index, x, z, testSeed), legacy.terrainHeight(index, x, z, testSeed),
        'rare environment does not modify existing terrain height');
      terrainProbes++;
    }
  }
}
assert.equal(current.rareIslandSample(12, NaN, 0, seed), null);
assert.equal(current.rareIslandSample(12, 1e6, 1e6, seed), null);

const identitySource = fs.readFileSync(identityPath, 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const biomeSource = fs.readFileSync(biomePath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.match(identitySource, /const IDENTITY_KEYS_V12/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 16[\s\S]*identity\.plantVersion === 2/);
assert.match(startup, /identity\.version >= 12 \? \{ rareVersion: 2 \} : \{\}/);
assert.match(generatorSource, /const RARE_ISLAND_VERSION[\s\S]*configuredIdentity\.version >= 12/);
for (const apiName of ['rareIslandProfile', 'rareIslandLayout', 'rareIslandSample']) assert.match(generatorSource, new RegExp(`function ${apiName}\\(`));
assert.match(generatorSource, /environmentBiome: 'mysterious'/);
assert.match(generatorSource, /index >= STORY\.length/);
assert.match(generatorSource, /isLake\(index, x, z, seed\)/);
assert.match(biomeSource, /mysterious: \{/);
assert.match(renderer, /RAFT_OPEN_WORLD_GENERATOR\?\.rareIslandLayout/);
assert.match(renderer, /raftRareLayer='luminous-crystal-shards'/);
assert.match(renderer, /raftRareIsland=/);
assert.match(renderer, /RAFT_RARE_ISLAND_DIAGNOSTICS/);
assert.match(renderer, /serverIdentity\.rareVersion\|\|1/);
assert.match(html, /f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover/);
assert.ok(packageJson.scripts.test.includes('raft-f1190-mysterious-rare-island-biome.test.js'), 'F11.90 test is registered in npm test');
console.log(`raft-f1190-mysterious-rare-island-biome: PASS (${discovered.length} rare islands, ${themes.size} themes, ${totalMonoliths} monoliths, ${totalCrystals} crystals, ${totalPlants} luminous plants, ${treeSlotProbes} tree-slot layouts, ${terrainProbes} terrain probes)`);
