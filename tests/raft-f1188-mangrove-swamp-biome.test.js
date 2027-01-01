'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');
const startupPath = path.join(root, 'game/raft/js/startup-auth.js');
const rendererPath = path.join(root, 'game/raft/js/raft.js');
const htmlPath = path.join(root, 'game/raft/index.html');
const seed = 0x6a84f188;
const createdAt = 1767300000000;

const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1188a88f1188a88f1188a88f1188a88', 'hex');
  if (size === 4) return Buffer.from('6a84f188', 'hex');
  throw new Error('unexpected random byte request');
} });
function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

// The last released identity (v9) remains valid and must never acquire the swamp layer silently.
const v9 = { version: 9, id: 'saved-f1187-mountain-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2,
  mountainVersion: 2, createdAt, source: 'generated' };
assert.equal(Identity.isValidIdentity(v9), true, 'F11.87 identity v9 remains valid');
assert.equal(Identity.normalizeIdentity(v9).swampVersion, undefined, 'v9 save does not silently activate swamp content');
assert.equal(Identity.isValidIdentity({ ...v9, swampVersion: 2 }), false, 'swampVersion belongs only to v10');

const fresh = { version: 10, id: 'f1188a88-f1188a88-f1188a88-f1188a88', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2,
  swampVersion: 2, createdAt, source: 'generated' };
assert.equal(Identity.isValidIdentity(fresh), true, 'F11.88 v10 identity remains valid after F11.89');
assert.equal(Identity.isValidIdentity({ ...fresh, swampVersion: 1 }), false);
const latest = Identity.generatedIdentity(makeCrypto(), createdAt);
assert.equal(latest.version, 18, 'new worlds preserve prior biome layers in cumulative F11.97 identity v18');
assert.equal(latest.biomeBlendVersion, 2, 'fresh worlds include biome blending v2');
assert.equal(latest.volcanoVersion, 2);
assert.equal(Identity.isValidIdentity(latest), true);

const legacy = load(v9);
assert.equal(legacy.MOUNTAIN_VERSION, 2, 'v9 keeps its mountain terrain');
assert.equal(legacy.MANGROVE_SWAMP_VERSION, 1, 'v9 does not opt into mangrove wetland v2');
const oldMangroveIndex = legacy.allIslands(seed).findIndex(row => row.biome === 'mangrove');
assert.ok(oldMangroveIndex >= 0, 'fixed fixture includes a mangrove island');
assert.equal(legacy.mangroveWetlandProfile(oldMangroveIndex, seed).eligible, false);
assert.equal(legacy.mangroveWetlandLayout(oldMangroveIndex, seed).eligible, false);
assert.equal(legacy.wetlandSample(oldMangroveIndex, 0, 0, seed), null);
const oldTreeSlots = legacy.treeLayout(oldMangroveIndex, seed).map(row => ({
  angle: row.angle, radius: row.radius, species: row.species, slot: row.slot, assetName: row.assetName
}));

const current = load(fresh);
assert.equal(current.MOUNTAIN_VERSION, 2, 'v10 retains F11.87 mountain generation');
assert.equal(current.MANGROVE_SWAMP_VERSION, 2, 'v10 activates F11.88 mangrove wetlands');
assert.equal(current.islandIdentity(oldMangroveIndex, seed).swampVersion, 2);
assert.equal(current.islandIdentity(oldMangroveIndex, seed).mountainVersion, 2);
const mangroveIndices = current.allIslands(seed).map((row, index) => row.biome === 'mangrove' ? index : -1).filter(index => index >= 0);
assert.ok(mangroveIndices.length >= 1, 'fixture includes mangrove islands');

let totalChannels = 0, totalPools = 0, totalPneumatophores = 0, totalPlants = 0;
for (const index of mangroveIndices) {
  const first = current.mangroveWetlandLayout(index, seed);
  const second = current.mangroveWetlandLayout(index, seed);
  assert.strictEqual(first, second, 'wetland layouts use deterministic bounded cache');
  assert.equal(first.eligible, true);
  assert.equal(first.version, 2);
  assert.ok(first.channels.length >= 2 && first.channels.length <= 5);
  assert.ok(first.pools.length >= 3 && first.pools.length <= 9);
  assert.ok(first.mudflats.length >= 4 && first.mudflats.length <= 10);
  assert.ok(first.rootFans.length <= 108);
  assert.ok(first.pneumatophores.length <= 104);
  assert.ok(first.reeds.length <= 58);
  assert.ok(first.marshPlants.length <= 54);
  assert.ok(first.fallenLogs.length <= 6);
  for (const channel of first.channels) {
    assert.ok(channel.points.length >= 5);
    for (const point of channel.points) {
      assert.ok(Number.isFinite(point.x) && Number.isFinite(point.z) && Number.isFinite(point.y));
      assert.equal(current.isLand(index, point.x, point.z, seed), true, 'tidal channel ribbon samples stay on land');
    }
  }
  for (const row of [...first.pools, ...first.mudflats, ...first.rootFans, ...first.pneumatophores, ...first.reeds,
    ...first.marshPlants, ...first.fallenLogs]) {
    for (const value of Object.values(row)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
    assert.equal(current.isLand(index, row.x, row.z, seed), true, 'wetland decoration positions remain on land');
  }
  const coarse = current.mangroveWetlandLayout(index, seed, { coarse: true });
  for (const name of ['channels', 'pools', 'mudflats', 'rootFans', 'pneumatophores', 'reeds', 'marshPlants', 'fallenLogs']) {
    assert.ok(coarse[name].length <= first[name].length, `coarse ${name} budget never exceeds normal layout`);
  }
  const wetPoint = first.pools[0] || first.mudflats[0];
  const sample = current.wetlandSample(index, wetPoint.x, wetPoint.z, seed);
  assert.ok(sample && sample.version === 2);
  assert.ok(['tidal-mudflat', 'upper-mudflat', 'brackish-pool', 'tidal-channel', 'mangrove-grove', 'mudflat-fringe'].includes(sample.zone));
  assert.ok(Number.isFinite(sample.moisture) && sample.moisture >= 0 && sample.moisture <= 1);
  assert.ok(Number.isFinite(sample.salinity) && sample.salinity >= 0 && sample.salinity <= 1);
  assert.ok(Number.isFinite(sample.waterDepth) && sample.waterDepth >= 0);
  const terrain = current.terrainSample(index, wetPoint.x, wetPoint.z, seed);
  assert.equal(terrain.wetland.version, 2, 'terrain surface sample exposes wetland metadata on v10');
  totalChannels += first.channels.length; totalPools += first.pools.length;
  totalPneumatophores += first.pneumatophores.length; totalPlants += first.marshPlants.length;
  const legacySlots = legacy.treeLayout(index, seed).map(row => ({
    angle: row.angle, radius: row.radius, species: row.species, slot: row.slot, assetName: row.assetName
  }));
  const currentSlots = current.treeLayout(index, seed).map(row => ({
    angle: row.angle, radius: row.radius, species: row.species, slot: row.slot, assetName: row.assetName
  }));
  assert.deepEqual(currentSlots, legacySlots, 'F11.87 saved harvest slot prefix remains stable across the F11.88 identity opt-in');
}
assert.ok(totalChannels >= 2 && totalPools >= 3 && totalPneumatophores > 0 && totalPlants > 0);
assert.equal(current.wetlandSample(oldMangroveIndex, NaN, 0, seed), null, 'invalid coordinates safely return null');
const nonMangroveIndex = current.allIslands(seed).findIndex(row => row.biome !== 'mangrove');
assert.ok(nonMangroveIndex >= 0);
assert.equal(current.wetlandSample(nonMangroveIndex, 0, 0, seed), null, 'wetland sampling is isolated to mangrove islands');

const coarseProbe = current.mangroveWetlandLayout(oldMangroveIndex, seed, { coarse: true });
assert.ok(coarseProbe.counts.channels <= 2);

const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
assert.match(identitySource, /const IDENTITY_KEYS_V10/);
assert.match(identitySource, /const IDENTITY_KEYS_V10/);
assert.match(identitySource, /const IDENTITY_KEYS_V11/);
assert.match(identitySource, /version: 18, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 10[\s\S]*identity\.swampVersion === 2/);
assert.match(startup, /identity\.version >= 10 \? \{ swampVersion: 2 \} : \{\}/);
assert.match(generatorSource, /function mangroveWetlandProfile/);
assert.match(generatorSource, /function mangroveWetlandLayout/);
assert.match(generatorSource, /function wetlandSample/);
assert.match(generatorSource, /MANGROVE_SWAMP_VERSION/);
assert.match(renderer, /mangroveWetlandLayout/);
assert.match(renderer, /raftWetlandLayer='tidal-channel'/);
assert.match(renderer, /RAFT_WETLAND_DIAGNOSTICS/);
assert.match(renderer, /serverIdentity\.swampVersion\|\|1/);
assert.match(html, /f1188=mangrove-swamp-biome/);
assert.ok(renderer.includes('const floraRewards={rami:{seratrami:2,seedrami:1}'), 'existing flora reward map remains unchanged');

console.log(`raft-f1188-mangrove-swamp-biome: PASS (${mangroveIndices.length} mangrove islands, ${totalChannels} channels, ${totalPools} pools, ${totalPneumatophores} pneumatophores, ${totalPlants} marsh plants)`);
