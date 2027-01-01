'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const Biomes = require('../game/raft/js/biome-architecture-core.js');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');
const startupPath = path.join(root, 'game/raft/js/startup-auth.js');
const htmlPath = path.join(root, 'game/raft/index.html');
const rendererPath = path.join(root, 'game/raft/js/raft.js');
const seed = 0x6a84f118;
const createdAt = 1767200000000;
const v5 = { version: 5, id: 'saved-f1183-biome-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, createdAt, source: 'generated' };
const v6 = { version: 6, id: 'new-f1184-biome-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, createdAt, source: 'generated' };

function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

assert.deepEqual(Biomes.BIOME_IDS, ['tropical', 'rocky', 'mangrove', 'coral', 'lush', 'cold', 'wreck', 'urban', 'oasis', 'volcanic', 'mysterious'], 'F11.90 adds mysterious without renaming the original ten biome IDs');
assert.equal(Biomes.getProfile('volcanic').family, 'volcanic-igneous');
assert.equal(Biomes.BIOME_ARCHITECTURE_VERSION, 2);
for (const id of Biomes.BIOME_IDS) {
  const profile = Biomes.getProfile(id);
  assert.ok(Object.isFrozen(profile) && Object.isFrozen(profile.climate) && Object.isFrozen(profile.resources));
  for (const section of ['climate', 'terrain', 'soil', 'water', 'surface', 'vegetation', 'fauna', 'resources', 'weather', 'settlement']) {
    assert.ok(profile[section] && typeof profile[section] === 'object', `${id} has ${section} profile`);
  }
  for (const key of ['temperature', 'moisture', 'rainfall']) assert.ok(profile.climate[key] >= 0 && profile.climate[key] <= 1);
  for (const key of ['freshwater', 'river', 'wetland', 'lagoon']) assert.ok(profile.water[key] >= 0 && profile.water[key] <= 1);
  for (const key of ['land', 'shore', 'air', 'underwater', 'diversity']) assert.ok(profile.fauna[key] >= 0 && profile.fauna[key] <= 1);
  for (const key of Object.keys(profile.resources)) assert.ok(profile.resources[key] >= 0 && profile.resources[key] <= 1);
  const a = Biomes.sampleBiome(id, 34.5, -82.25, seed);
  const b = Biomes.sampleBiome(id, 34.5, -82.25, seed);
  assert.deepEqual(a, b, `${id} field is deterministic`);
  assert.ok(Object.isFrozen(a));
  for (const key of ['temperature', 'moisture', 'rainfall', 'wetness', 'fertility', 'salinity', 'canopyDensity',
    'understoryDensity', 'grassDensity', 'windExposure', 'freshwaterPotential', 'riverPotential']) {
    assert.ok(Number.isFinite(a[key]) && a[key] >= 0 && a[key] <= 1, `${id}.${key} stays normalized`);
  }
}
assert.equal(Biomes.sampleBiome('unknown', 0, 0, seed).biome, 'tropical', 'unknown biome falls back safely');
assert.equal(Biomes.sampleBiome('tropical', NaN, 0, seed), null, 'non-finite coordinates are rejected');
const blend = Biomes.blendSamples(Biomes.sampleBiome('tropical', 0, 0, seed), Biomes.sampleBiome('lush', 0, 0, seed), .3);
assert.equal(blend.biome, 'tropical');
assert.equal(blend.secondaryBiome, 'lush');
assert.equal(blend.blend, .3);
assert.ok(blend.moisture >= 0 && blend.moisture <= 1);
assert.equal(Biomes.blendSamples(null, Biomes.sampleBiome('lush', 0, 0, seed), .5).biome, 'lush');

assert.equal(Identity.isValidIdentity(v5), true, 'F11.83 identity remains valid');
assert.equal(Identity.normalizeIdentity(v5).biomeVersion, undefined, 'F11.83 save does not gain biome schema');
assert.equal(Identity.isValidIdentity(v6), true, 'F11.84 identity is valid');
assert.equal(Identity.isValidIdentity({ ...v6, biomeVersion: 1 }), false, 'unsupported biome schema is rejected');
assert.equal(Identity.isValidIdentity({ ...v6, biomeVersion: undefined }), false, 'missing biome schema is rejected');
const freshIdentity = Identity.generatedIdentity({ randomBytes(size) {
  return Buffer.from(size === 16 ? 'abcdef0123456789abcdef0123456789' : '6a84f118', 'hex');
} }, createdAt);
assert.equal(freshIdentity.version, 18, 'new worlds advance through F11.97 environmental-props schema while v6 fixtures below stay historical');
assert.equal(freshIdentity.biomeBlendVersion, 2, 'new worlds include spatial biome blending');
assert.equal(freshIdentity.jungleVersion, 2);
assert.equal(freshIdentity.mountainVersion, 2);
assert.equal(freshIdentity.tropicalVersion, 2);
assert.equal(freshIdentity.geologyVersion, 2);
assert.equal(freshIdentity.biomeVersion, 2);

const old = load(v5);
const current = load(v6);
assert.equal(old.BIOME_VERSION, 1, 'v1-v5 world identities retain prior biome architecture behavior');
assert.equal(old.biomeArchitectureProfile(0, seed), null);
assert.equal(old.biomeFieldSample(0, 0, 0, seed), null);
assert.equal(old.ecosystemProfile(0, seed).biomeVersion, undefined, 'older save profile shape remains unchanged');
assert.equal(current.BIOME_VERSION, 2);
assert.equal(current.SHAPE_VERSION, old.SHAPE_VERSION);
assert.equal(current.TERRAIN_VERSION, old.TERRAIN_VERSION);
assert.equal(current.COAST_VERSION, old.COAST_VERSION);
assert.equal(current.GEOLOGY_VERSION, old.GEOLOGY_VERSION);
assert.equal(current.islandIdentity(0, seed).biomeVersion, 2);

const supported = new Set(Biomes.BIOME_IDS);
for (const island of current.allIslands(seed)) assert.ok(supported.has(island.biome), `island ${island.id} has a supported biome`);
for (let index = 0; index < current.allIslands(seed).length; index++) {
  const island = current.getIsland(index, seed);
  const architecture = current.biomeArchitectureProfile(index, seed);
  assert.ok(architecture && architecture.version === 2 && architecture.biome === island.biome);
  assert.strictEqual(architecture.profile, Biomes.getProfile(island.biome));
  const ecosystem = current.ecosystemProfile(index, seed);
  assert.equal(ecosystem.biomeVersion, 2);
  assert.equal(ecosystem.biomeFamily, architecture.family);
  assert.equal(ecosystem.vegetationProfile, architecture.vegetation);
  assert.equal(ecosystem.faunaProfile, architecture.fauna);
  assert.equal(ecosystem.resourceAffinities, architecture.resources);
  assert.ok(Number.isFinite(ecosystem.treeDensity) && ecosystem.treeDensity > 0);
  assert.ok(Number.isFinite(ecosystem.shrubDensity) && ecosystem.shrubDensity > 0);
  assert.ok(ecosystem.villageStyle);
}

let point = null;
const island = current.getIsland(0, seed);
for (let radial = island.radius * .08; radial < island.radius * .76 && !point; radial += island.radius * .04) {
  for (let slot = 0; slot < 64; slot++) {
    const angle = slot / 64 * Math.PI * 2;
    const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
    if (current.isLand(0, x, z, seed)) { point = { x, z }; break; }
  }
}
assert.ok(point, 'fixture island contains land');
const fieldA = current.biomeFieldSample(0, point.x, point.z, seed);
const fieldB = current.biomeFieldSample(0, point.x, point.z, seed);
assert.strictEqual(fieldA, fieldB, 'biome field sampling is cached');
assert.equal(fieldA.biomeVersion, 2);
assert.equal(fieldA.primaryBiome, island.biome);
assert.ok(fieldA.wetness >= 0 && fieldA.wetness <= 1 && fieldA.fertility >= 0 && fieldA.fertility <= 1);
assert.equal(current.biomeFieldSample(0, NaN, point.z, seed), null);
assert.equal(current.biomeFieldSample(-1, point.x, point.z, seed), null);

// The architecture schema only changes ecology density/profile data on new worlds.
assert.notEqual(current.treeCount(0, seed), old.treeCount(0, seed), 'new world tree density derives from biome architecture');
assert.ok(current.floraLayout(0, seed).length >= 36);
assert.ok(current.shrubLayout(0, seed).length >= 6);
assert.ok(current.floraLayout(0, seed).every(row => row.type === 'shrub' || current.FLORA_BY_BIOME[island.biome].includes(row.type)));
// Geometry and existing saved world layers remain byte-for-byte numerically compatible across schema versions.
for (const [x, z] of [[0, 0], [12, 18], [-34, 22], [66, -37], [108, 51], [22, 91]]) {
  assert.equal(current.terrainHeight(0, x, z, seed), old.terrainHeight(0, x, z, seed));
  assert.deepEqual(current.beachProfile(0, .47, seed), old.beachProfile(0, .47, seed));
  assert.deepEqual(current.geologyProfile(0, seed), old.geologyProfile(0, seed));
}

const startup = fs.readFileSync(startupPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
assert.ok(startup.indexOf("'./js/biome-architecture-core.js?v=f1184-biome-architecture'") < startup.indexOf("'./js/open-world-generator-core.js?v="));
assert.match(startup, /identity\.version === 6 && identity\.shapeVersion === 2 && identity\.terrainVersion === 2 && identity\.coastVersion === 2 && identity\.geologyVersion === 2 && identity\.biomeVersion === 2/);
assert.match(startup, /identity\.version === 7 && identity\.shapeVersion === 2 && identity\.terrainVersion === 2 && identity\.coastVersion === 2 && identity\.geologyVersion === 2 && identity\.biomeVersion === 2 && identity\.tropicalVersion === 2/);
assert.match(identitySource, /const IDENTITY_KEYS_V6/);
assert.match(identitySource, /version: 18, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(generatorSource, /function biomeArchitectureProfile/);
assert.match(generatorSource, /function biomeFieldSample/);
assert.match(renderer, /IWC\.BIOME_VERSION>=2&&IWC\.biomeFieldSample/);
assert.match(html, /f1184=biome-architecture/);
assert.match(html, /f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover/);
console.log('raft-f1184-biome-architecture: PASS (11 immutable biome profiles, deterministic climate fields, ecosystem architecture, v1-v5 compatibility, v6 opt-in, bounded sampling and renderer integration)');
