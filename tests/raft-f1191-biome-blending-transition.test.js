'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const Biomes = require('../game/raft/js/biome-architecture-core.js');
const identityPath = path.join(root, 'game/raft/js/world-identity-core.js');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');
const startupPath = path.join(root, 'game/raft/js/startup-auth.js');
const htmlPath = path.join(root, 'game/raft/index.html');
const rendererPath = path.join(root, 'game/raft/js/raft.js');
const packagePath = path.join(root, 'package.json');
const seed = 0x6a89f119;
const createdAt = 1767300000000;
const v12 = Object.freeze({ version: 12, id: 'saved-f1190-world-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2,
  mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, createdAt, source: 'generated' });
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1191a90f1191a90f1191a90f1191a90', 'hex');
  if (size === 4) return Buffer.from('6a89f119', 'hex');
  throw new Error('unexpected random byte request');
} });
function load(identity) {
  globalThis.RAFT_BIOME_ARCHITECTURE = Biomes;
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

const generated = Identity.generatedIdentity(makeCrypto(), createdAt);
assert.equal(generated.version, 18, 'fresh worlds use cumulative identity v18');
assert.equal(generated.biomeBlendVersion, 2, 'fresh worlds enable biome blending v2');
assert.equal(Identity.isValidIdentity(generated), true);
assert.equal(Identity.normalizeIdentity(generated).biomeBlendVersion, 2);
assert.equal(Identity.isValidIdentity({ ...generated, biomeBlendVersion: 1 }), false, 'unsupported blend version is rejected');
assert.equal(Identity.isValidIdentity({ ...generated, biomeBlendVersion: undefined }), false, 'missing blend version is rejected');
assert.equal(Identity.isValidIdentity(v12), true, 'F11.90 identity v12 remains valid');
assert.equal(Identity.normalizeIdentity(v12).biomeBlendVersion, undefined, 'v12 is not silently migrated');

const legacy = load(v12);
assert.equal(legacy.BIOME_BLEND_VERSION, 1, 'v12 keeps prior transition behavior');
assert.equal(legacy.biomeBlendLayout(0, seed), null, 'v12 does not activate new ecotone layout');
const legacyTreeLayouts = new Map();
const legacyFloraLayouts = new Map();
const legacyTerrain = new Map();
for (let index = 0; index < 16; index++) {
  legacyTreeLayouts.set(index, legacy.treeLayout(index, seed));
  legacyFloraLayouts.set(index, legacy.floraLayout(index, seed));
  const island = legacy.getIsland(index, seed);
  const x = island.radius * .21, z = island.radius * .13;
  legacyTerrain.set(index, [legacy.terrainHeight(index, x, z, seed), legacy.terrainSample(index, x, z, seed)]);
}
const current = load(generated);
assert.equal(current.BIOME_BLEND_VERSION, 2, 'v13 activates spatial biome blending');
assert.equal(current.RARE_ISLAND_VERSION, 2, 'rare islands remain enabled in v13');
assert.equal(current.VOLCANIC_VERSION, 2, 'volcanic layer remains enabled in v13');
assert.equal(current.MANGROVE_SWAMP_VERSION, 2, 'wetland layer remains enabled in v13');
assert.equal(current.islandIdentity(0, seed).biomeBlendVersion, 2);
assert.equal(current.biomeBlendLayout(0, seed).version, 2);

// Profile blending interpolates continuous climate, terrain, soil, water, weather and surface data.
const tropical = Biomes.getProfile('tropical'), lush = Biomes.getProfile('lush');
const blendProfile = Biomes.blendProfiles('tropical', 'lush', .4);
assert.ok(Math.abs(blendProfile.climate.temperature - (tropical.climate.temperature * .6 + lush.climate.temperature * .4)) < 1e-9);
assert.ok(Math.abs(blendProfile.vegetation.canopyDensity - (tropical.vegetation.canopyDensity * .6 + lush.vegetation.canopyDensity * .4)) < 1e-9);
assert.notEqual(blendProfile.surface.groundTint, tropical.surface.groundTint);
assert.notEqual(blendProfile.surface.groundTint, lush.surface.groundTint);
assert.ok(blendProfile.vegetation.treeForms.includes('banyan') || blendProfile.vegetation.treeForms.includes('broadleaf'));
assert.ok(Object.isFrozen(blendProfile) && Object.isFrozen(blendProfile.surface));
assert.equal(Biomes.blendProfiles('tropical', 'lush', 0), tropical, 'zero blend returns primary profile unchanged');

let layoutsChecked = 0, patchesChecked = 0, samplePoints = 0, blendHits = 0;
const secondaryBiomes = new Set();
const testSeeds = [];
for (let n = 0; n < 12; n++) testSeeds.push((seed + Math.imul(n, 0x9e3779b1)) >>> 0);
for (const testSeed of testSeeds) {
  for (let index = 0; index < 28; index++) {
    const island = current.getIsland(index, testSeed);
    if (!island) continue;
    const layout = current.biomeBlendLayout(index, testSeed);
    assert.ok(layout && layout.version === 2);
    assert.deepEqual(layout, current.biomeBlendLayout(index, testSeed), 'layout is deterministic and cache-stable');
    assert.ok(layout.patches.length >= 1 && layout.patches.length <= 4);
    layoutsChecked++;
    for (const patch of layout.patches) {
      assert.ok([patch.x, patch.z, patch.radiusX, patch.radiusZ, patch.rotation, patch.strength].every(Number.isFinite));
      assert.ok(patch.radiusX > 0 && patch.radiusZ > 0 && patch.strength > 0 && patch.strength <= .72);
      assert.equal(current.isLand(index, patch.x, patch.z, testSeed), true, 'transition anchors stay on land');
      assert.equal(current.isLake(index, patch.x, patch.z, testSeed), false, 'transition anchors avoid inland lakes');
      const local = current.biomeBlendSample(index, patch.x, patch.z, testSeed);
      assert.ok(local && Number.isFinite(local.weight) && local.weight >= 0 && local.weight <= .72);
      assert.ok(local.profile?.surface && local.profile?.weather && local.profile?.vegetation);
      if (local.secondaryBiome) { secondaryBiomes.add(local.secondaryBiome); blendHits++; }
      const field = current.biomeFieldSample(index, patch.x, patch.z, testSeed);
      assert.ok(field && field.biomeBlendVersion === 2 && field.surface && field.weather && field.soil);
      assert.ok(Number.isFinite(field.moisture) && Number.isFinite(field.temperature));
      samplePoints++; patchesChecked++;
    }
    const coarse = current.biomeBlendLayout(index, testSeed, { coarse: true });
    assert.ok(coarse.patches.length <= layout.patches.length, 'coarse transition budget never exceeds normal');
  }
}
assert.ok(layoutsChecked >= 180, 'broad island/seed matrix was exercised');
assert.ok(patchesChecked >= 400, 'many transition patches were sampled');
assert.ok(samplePoints >= 400);
assert.ok(blendHits > 100 && secondaryBiomes.size >= 4, 'multiple secondary biomes are blended');

// The new feature must not shift terrain heights, tree harvest slots, or flora slot coordinates.
for (let index = 0; index < 16; index++) {
  const oldTrees = legacyTreeLayouts.get(index), newTrees = current.treeLayout(index, seed);
  assert.deepEqual(newTrees, oldTrees, `tree slots/species/positions remain identical on island ${index}`);
  const oldFlora = legacyFloraLayouts.get(index), newFlora = current.floraLayout(index, seed);
  assert.equal(newFlora.length, oldFlora.length, `flora slot count remains unchanged on island ${index}`);
  for (let slot = 0; slot < oldFlora.length; slot++) {
    for (const key of ['angle', 'radius', 'scale', 'yaw', 'y']) assert.equal(newFlora[slot][key], oldFlora[slot][key], `flora ${index}:${slot} keeps ${key}`);
    assert.ok(current.FLORA_BY_BIOME.tropical.includes(newFlora[slot].type)
      || current.FLORA_BY_BIOME.lush.includes(newFlora[slot].type)
      || current.FLORA_BY_BIOME[legacy.getIsland(index, seed).biome]?.includes(newFlora[slot].type)
      || newFlora[slot].type === 'shrub'
      || Object.values(current.FLORA_BY_BIOME).some(pool => pool.includes(newFlora[slot].type)));
  }
  const island = current.getIsland(index, seed), x = island.radius * .21, z = island.radius * .13;
  const [oldHeight, oldSample] = legacyTerrain.get(index);
  assert.equal(current.terrainHeight(index, x, z, seed), oldHeight, `terrain height stays unchanged on island ${index}`);
  assert.deepEqual(current.terrainSample(index, x, z, seed), oldSample, `terrain sample stays unchanged on island ${index}`);
}

const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const identitySource = fs.readFileSync(identityPath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
assert.match(identitySource, /IDENTITY_KEYS_V13/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 16[\s\S]*identity\.biomeBlendVersion === 2[\s\S]*identity\.plantVersion === 2/);
assert.match(startup, /identity\.version >= 13 \? \{ biomeBlendVersion: 2 \} : \{\}/);
assert.match(generatorSource, /const BIOME_BLEND_VERSION[\s\S]*configuredIdentity\.biomeBlendVersion === 2/);
assert.match(generatorSource, /function biomeBlendLayout\(/);
assert.match(generatorSource, /function biomeBlendSample\(/);
assert.match(renderer, /BIOME_BLEND_VERSION/);
assert.match(renderer, /field\.surface/);
assert.match(renderer, /sampleLocalBiomeTransitionClimate/);
assert.match(renderer, /RAFT_BIOME_TRANSITION_DIAGNOSTICS/);
assert.match(renderer, /serverIdentity\.biomeBlendVersion\|\|1/);
assert.match(html, /f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover/);
assert.ok(pkg.scripts.test.includes('raft-f1191-biome-blending-transition.test.js'));
console.log(`raft-f1191-biome-blending-transition: PASS (${layoutsChecked} island/seed layouts, ${patchesChecked} patches, ${samplePoints} samples, ${secondaryBiomes.size} secondary biomes, ${blendHits} blended samples)`);
