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
const seed = 0x6a89f118;
const createdAt = 1767300000000;
const v10 = { version: 10, id: 'saved-f1188-wetland-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2,
  mountainVersion: 2, swampVersion: 2, createdAt, source: 'generated' };

function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}
function layoutPointX(generator, index, worldSeed) {
  const profile = generator.volcanicProfile(index, worldSeed);
  return profile.center.x;
}
function layoutPointZ(generator, index, worldSeed) {
  const profile = generator.volcanicProfile(index, worldSeed);
  return profile.center.z;
}
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1189a89f1189a89f1189a89f1189a89', 'hex');
  if (size === 4) return Buffer.from('6a89f118', 'hex');
  throw new Error('unexpected random byte request');
} });

assert.equal(Identity.isValidIdentity(v10), true, 'F11.88 v10 identities remain valid');
assert.equal(Identity.normalizeIdentity(v10).volcanoVersion, undefined, 'v10 worlds do not silently acquire volcanic terrain');
assert.equal(Identity.isValidIdentity({ ...v10, volcanoVersion: 2 }), false, 'volcanoVersion is exclusive to v11');
const fresh = Identity.generatedIdentity(makeCrypto(), createdAt);
assert.equal(fresh.version, 18);
assert.equal(fresh.biomeBlendVersion, 2, 'fresh worlds include the cumulative biome blending version');
assert.equal(fresh.swampVersion, 2, 'latest identity retains F11.88 wetland support');
assert.equal(fresh.volcanoVersion, 2);
assert.equal(Identity.isValidIdentity(fresh), true);
assert.equal(Identity.isValidIdentity({ ...fresh, volcanoVersion: 1 }), false);
assert.equal(Identity.isValidIdentity({ ...fresh, volcanoVersion: undefined }), false);

const legacy = load(v10);
assert.equal(legacy.MANGROVE_SWAMP_VERSION, 2, 'v10 keeps mangrove wetland v2');
assert.equal(legacy.VOLCANIC_VERSION, 1, 'v10 does not enable volcanic v2');
const volcanicIndex = legacy.allIslands(seed).findIndex((row, index) => legacy.islandShape(index, seed).form === 'volcanic');
assert.ok(volcanicIndex >= 0, 'fixed seed includes a volcanic landform island');
const legacyCalderaProbe = { x: 10, z: -12 };
const legacyHeight = legacy.terrainHeight(volcanicIndex, legacyCalderaProbe.x, legacyCalderaProbe.z, seed);
assert.equal(legacy.volcanicProfile(volcanicIndex, seed).eligible, false);
assert.equal(legacy.volcanicLayout(volcanicIndex, seed).eligible, false);
assert.equal(legacy.volcanicSample(volcanicIndex, 0, 0, seed), null);
assert.equal(legacy.terrainHeightfield(volcanicIndex, seed, 25).volcanicVersion, 1);

const current = load(fresh);
assert.equal(current.MANGROVE_SWAMP_VERSION, 2, 'v11 retains the wetland layer');
assert.equal(current.VOLCANIC_VERSION, 2);
assert.equal(current.islandIdentity(volcanicIndex, seed).volcanoVersion, 2);
assert.equal(current.islandIdentity(volcanicIndex, seed).swampVersion, 2);
assert.equal(current.islandIdentity(volcanicIndex, seed).environmentBiome, 'volcanic');
assert.equal(Biomes.getProfile('volcanic').resources.sulfur, .96);
const architecture = current.biomeArchitectureProfile(volcanicIndex, seed);
assert.equal(architecture.biome, 'volcanic', 'v11 volcanic landforms use the dedicated volcanic architecture profile');
assert.equal(architecture.baseBiome, current.getIsland(volcanicIndex, seed).biome);
assert.equal(architecture.profile, Biomes.getProfile('volcanic'));
const biomeField = current.biomeFieldSample(volcanicIndex, layoutPointX(current, volcanicIndex, seed), layoutPointZ(current, volcanicIndex, seed), seed);
assert.equal(biomeField.biome, 'volcanic', 'volcanic environmental sampling uses the new profile');
assert.equal(current.ecosystemProfile(volcanicIndex, seed).biome, 'volcanic');
const profile = current.volcanicProfile(volcanicIndex, seed);
assert.equal(profile.eligible, true);
assert.equal(profile.version, 2);
assert.equal(profile.landform, 'volcanic');
assert.ok(['stratovolcano', 'shield-caldera'].includes(profile.style));
assert.ok(profile.caldera.radius > 0 && profile.caldera.floorDepth > 0 && profile.caldera.rimHeight > 0);
const layout = current.volcanicLayout(volcanicIndex, seed);
assert.strictEqual(layout, current.volcanicLayout(volcanicIndex, seed), 'volcanic layout is deterministic and bounded-cached');
assert.equal(layout.eligible, true);
assert.ok(layout.lavaFlows.length >= 1 && layout.lavaFlows.length <= 3);
assert.ok(layout.fumaroles.length >= 3 && layout.fumaroles.length <= 8);
assert.ok(layout.ashFields.length >= 3 && layout.ashFields.length <= 9);
assert.ok(layout.obsidianOutcrops.length >= 3 && layout.obsidianOutcrops.length <= 8);
assert.ok(layout.basaltColumns.length >= 4 && layout.basaltColumns.length <= 13);
assert.ok(layout.mineralProspects.length >= 2 && layout.mineralProspects.length <= 4);
assert.ok(layout.thermalZones.length <= 4);
assert.equal(current.isLand(volcanicIndex, layout.caldera.x, layout.caldera.z, seed), true);
for (const flow of layout.lavaFlows) {
  assert.ok(flow.points.length >= 6);
  for (const point of flow.points) {
    assert.ok([point.x, point.y, point.z, point.width].every(Number.isFinite));
    assert.ok(point.width > 0);
    assert.equal(current.isLand(volcanicIndex, point.x, point.z, seed), true, 'lava flow segments remain on land');
  }
}
for (const row of [...layout.fumaroles, ...layout.ashFields, ...layout.obsidianOutcrops,
  ...layout.basaltColumns, ...layout.mineralProspects, ...layout.thermalZones]) {
  for (const value of Object.values(row)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
  assert.equal(current.isLand(volcanicIndex, row.x, row.z, seed), true, 'volcanic points remain on land');
}
assert.ok(layout.mineralProspects.every(row => ['sulfur', 'obsidian', 'pumice', 'copper-ore', 'iron-ore'].includes(row.mineral)));
const coarse = current.volcanicLayout(volcanicIndex, seed, { coarse: true });
for (const name of ['lavaFlows', 'fumaroles', 'ashFields', 'obsidianOutcrops', 'basaltColumns', 'mineralProspects', 'thermalZones']) {
  assert.ok(coarse[name].length <= layout[name].length, `coarse ${name} budget never exceeds normal layout`);
}
const craterSample = current.volcanicSample(volcanicIndex, layout.caldera.x, layout.caldera.z, seed);
assert.ok(craterSample && craterSample.version === 2);
assert.equal(craterSample.surface, 'caldera-floor');
assert.ok(craterSample.thermalIndex >= 0 && craterSample.thermalIndex <= 1);
const terrain = current.terrainSample(volcanicIndex, layout.caldera.x, layout.caldera.z, seed);
assert.equal(terrain.volcanic.version, 2, 'terrain sample exposes volcanic metadata');
assert.equal(current.terrainHeightfield(volcanicIndex, seed, 25).volcanicVersion, 2);
const currentHeight = current.terrainHeight(volcanicIndex, layout.caldera.x, layout.caldera.z, seed);
const oldSamePointHeight = legacy.terrainHeight(volcanicIndex, layout.caldera.x, layout.caldera.z, seed);
assert.ok(Number.isFinite(currentHeight) && currentHeight >= .095);
assert.ok(currentHeight < oldSamePointHeight - 1, 'new caldera depression is integrated into the v11 heightfield');

const oldSlots = legacy.treeLayout(volcanicIndex, seed).map(row => ({ angle: row.angle, radius: row.radius, slot: row.slot, species: row.species, assetName: row.assetName }));
const newSlots = current.treeLayout(volcanicIndex, seed).map(row => ({ angle: row.angle, radius: row.radius, slot: row.slot, species: row.species, assetName: row.assetName }));
assert.deepEqual(newSlots, oldSlots, 'volcanic terrain does not shift existing tree harvest slot identities');
const nonVolcanic = current.allIslands(seed).findIndex((row, index) => current.islandShape(index, seed).form !== 'volcanic');
assert.ok(nonVolcanic >= 0);
assert.equal(current.volcanicLayout(nonVolcanic, seed).eligible, false, 'volcanic dressing remains isolated to volcanic landforms');
assert.equal(current.volcanicSample(nonVolcanic, NaN, 0, seed), null);

let eligibleCount = 0, flowCount = 0, ventCount = 0, prospectCount = 0;
for (let s = 0; s < 8; s++) {
  const testSeed = (seed + Math.imul(s, 0x9e3779b1)) >>> 0;
  const world = current;
  for (let index = 0; index < 24; index++) {
    const island = world.getIsland(index, testSeed);
    if (!island || world.islandShape(index, testSeed).form !== 'volcanic') continue;
    const row = world.volcanicLayout(index, testSeed);
    assert.deepEqual(row, world.volcanicLayout(index, testSeed), 'volcanic seed/island layout remains deterministic');
    assert.equal(row.eligible, true);
    eligibleCount++; flowCount += row.lavaFlows.length; ventCount += row.fumaroles.length; prospectCount += row.mineralProspects.length;
    for (const flow of row.lavaFlows) for (const point of flow.points) assert.equal(world.isLand(index, point.x, point.z, testSeed), true);
  }
}
assert.ok(eligibleCount >= 8, 'fuzz includes multiple volcanic islands');
assert.ok(flowCount > 8 && ventCount > 25 && prospectCount > 15);

const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
assert.match(identitySource, /const IDENTITY_KEYS_V11/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 11[\s\S]*identity\.volcanoVersion === 2/);
assert.match(startup, /identity\.version >= 11 \? \{ volcanoVersion: 2 \} : \{\}/);
assert.match(generatorSource, /function volcanicProfile/);
assert.match(generatorSource, /function volcanicLayout/);
assert.match(generatorSource, /function volcanicSample/);
assert.match(generatorSource, /function terrainHeightV4Raw/);
assert.match(generatorSource, /VOLCANIC_VERSION >= 2 \? terrainHeightV4Raw/);
assert.match(renderer, /RAFT_OPEN_WORLD_GENERATOR\?\.volcanicLayout/);
assert.match(renderer, /raftVolcanicLayer='cooled-lava-glow'/);
assert.match(renderer, /raftVolcanicIsland/);
assert.match(renderer, /serverIdentity\.volcanoVersion\|\|1/);
assert.match(renderer, /RAFT_VOLCANIC_DIAGNOSTICS/);
assert.match(html, /f1189=volcanic-island-biome/);
console.log(`raft-f1189-volcanic-island-biome: PASS (${eligibleCount} volcanic layouts, ${flowCount} lava paths, ${ventCount} fumaroles, ${prospectCount} mineral prospect zones)`);
