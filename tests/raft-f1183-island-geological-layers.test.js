'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');
const startupPath = path.join(root, 'game/raft/js/startup-auth.js');
const htmlPath = path.join(root, 'game/raft/index.html');
const rendererPath = path.join(root, 'game/raft/js/raft.js');
const serverPath = path.join(root, 'index.js');

const seed = 0x39a51f27;
const createdAt = 1760000000000;
const v1 = { version: 1, id: 'legacy-geology-world-0001', seed, createdAt, source: 'generated' };
const v2 = { version: 2, id: 'f1180-geology-world-0001', seed, shapeVersion: 2, createdAt, source: 'generated' };
const v3 = { version: 3, id: 'f1181-geology-world-0001', seed, shapeVersion: 2, terrainVersion: 2, createdAt, source: 'generated' };
const v4 = { version: 4, id: 'f1182-geology-world-0001', seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, createdAt, source: 'generated' };
const v5 = { version: 5, id: 'f1183-geology-world-0001', seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, createdAt, source: 'generated' };

function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

for (const identity of [v1, v2, v3, v4, v5]) assert.equal(Identity.isValidIdentity(identity), true, `identity v${identity.version} remains valid`);
assert.equal(Identity.normalizeIdentity(v4).geologyVersion, undefined, 'F11.82 saves do not silently gain geology v2');
assert.equal(Identity.normalizeIdentity(v5).geologyVersion, 2);
assert.equal(Identity.isValidIdentity({ ...v5, geologyVersion: 1 }), false, 'unsupported geology schema is rejected');
assert.equal(Identity.isValidIdentity({ ...v5, geologyVersion: undefined }), false, 'missing geology schema is rejected');

const generated = Identity.generatedIdentity({ randomBytes(size) {
  return Buffer.from(size === 16 ? '1234567890abcdef1234567890abcdef' : '39a51f27', 'hex');
} }, createdAt);
assert.equal(generated.version, 18);
assert.equal(generated.jungleVersion, 2);
assert.equal(generated.mountainVersion, 2);
assert.equal(generated.shapeVersion, 2);
assert.equal(generated.terrainVersion, 2);
assert.equal(generated.coastVersion, 2);
assert.equal(generated.geologyVersion, 2);
assert.equal(Identity.isValidIdentity(generated), true);

const oldWorld = load(v4);
const newWorld = load(v5);
assert.equal(oldWorld.GEOLOGY_VERSION, 1, 'F11.82 worlds retain the original four-layer geology');
assert.equal(newWorld.GEOLOGY_VERSION, 2, 'F11.83 worlds opt into the stratigraphic system');
assert.equal(newWorld.SHAPE_VERSION, 2);
assert.equal(newWorld.TERRAIN_VERSION, 2);
assert.equal(newWorld.COAST_VERSION, 2);
assert.equal(newWorld.islandIdentity(0).geologyVersion, 2);

const oldProfile = oldWorld.geologyProfile(0, seed);
assert.equal(oldProfile.layers.length, 4);
assert.equal(oldProfile.geologyVersion, undefined);
assert.equal(oldWorld.geologyDepositLayout(0, seed).length, 0, 'legacy world has no new mineral prospect zones');

const profile = newWorld.geologyProfile(0, seed);
assert.ok(profile && profile.layers.length === 6);
assert.equal(profile.geologyVersion, 2);
assert.ok(profile.formations.length >= 2);
assert.ok(Number.isFinite(profile.structuralOrientation));
assert.deepEqual(profile, newWorld.geologyProfile(0, seed), 'geological profile is deterministic and cached');
assert.deepEqual(profile.layers.map(layer => layer.name), ['humus', 'subsoil', 'saprolite', 'weathered-rock', 'parent-rock', 'bedrock']);
for (let i = 0; i < profile.layers.length; i++) {
  const layer = profile.layers[i];
  assert.ok(Number.isFinite(layer.minDepth) && layer.maxDepth > layer.minDepth);
  assert.ok(layer.hardness > 0 && layer.hardness <= 1);
  assert.ok(layer.porosity >= 0 && layer.porosity <= 1);
  assert.ok(Number.isInteger(layer.color));
  if (i) assert.equal(profile.layers[i - 1].maxDepth, layer.minDepth, 'strata intervals join without gaps or overlap');
}
assert.equal(profile.layers.at(-1).maxDepth, Infinity);

let land = null;
const island = newWorld.getIsland(0, seed);
for (let radial = island.radius * .16; radial < island.radius * .78 && !land; radial += island.radius * .035) {
  for (let angle = 0; angle < Math.PI * 2; angle += .17) {
    const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
    if (newWorld.isLand(0, x, z, seed)) { land = { x, z }; break; }
  }
}
assert.ok(land, 'fixture world provides valid land for geology samples');
const sampleDepths = [.1, .7, 2.2, 6.5, 18, 34];
for (const [index, depth] of sampleDepths.entries()) {
  const sample = newWorld.geologySample(0, land.x, land.z, depth, seed);
  assert.ok(sample && sample.geologyVersion === 2, 'sample carries the active geological schema version');
  assert.equal(sample.stratumIndex, index);
  assert.equal(sample.stratum, profile.layers[index].name);
  assert.equal(sample.layer, profile.layers[index].material);
  assert.equal(sample.color, profile.layers[index].color);
  assert.equal(sample.hardness, profile.layers[index].hardness);
  assert.ok(sample.porosity >= 0 && sample.porosity <= 1);
  assert.equal(sample.formation, profile.formations[0]);
}
assert.equal(newWorld.geologySample(0, land.x, land.z, -1, seed), null);
assert.equal(newWorld.geologySample(0, 999999, 999999, 1, seed), null);

const depositsA = newWorld.geologyDepositLayout(0, seed);
const depositsB = newWorld.geologyDepositLayout(0, seed);
assert.strictEqual(depositsA, depositsB, 'mineral zone layout is bounded and cached');
assert.ok(depositsA.length >= 2 && depositsA.length <= 5, 'island has a small, bounded number of prospect zones');
assert.ok(depositsA.every(zone => newWorld.isLand(0, zone.x, zone.z, seed)), 'prospect zones are placed on land');
assert.ok(depositsA.every(zone => zone.maxDepth > zone.minDepth && zone.radius > 0 && zone.richness >= .34 && zone.richness <= .92));
assert.deepEqual(depositsA, newWorld.geologyDepositLayout(0, seed), 'prospect zones are deterministic for the same seed');
const zone = depositsA[0], midDepth = (zone.minDepth + zone.maxDepth) / 2;
const prospect = newWorld.geologyPotential(0, zone.x, zone.z, midDepth, seed);
assert.ok(prospect && prospect.id === zone.id && prospect.mineral === zone.mineral);
assert.ok(prospect.concentration > 0 && prospect.concentration <= zone.richness);
const depositSample = newWorld.geologySample(0, zone.x, zone.z, midDepth, seed);
assert.equal(depositSample.deposit.id, zone.id, 'depth-aware geology sample resolves the nearby prospect zone');
assert.equal(newWorld.geologyPotential(0, zone.x + zone.radius * 2, zone.z, midDepth, seed), null,
  'prospect does not leak beyond its bounded influence radius');
assert.equal(newWorld.geologyPotential(0, zone.x, zone.z, 0, seed), null,
  'surface layer does not falsely expose a deep mineral prospect');

const terrain = newWorld.terrainSample(0, land.x, land.z, seed);
assert.ok(terrain && terrain.geology && terrain.geology.stratumIndex >= 0);
assert.equal(terrain.terrainVersion, 2);
assert.equal(terrain.geology.formation, profile.formations[0]);

// Geology v2 is metadata/material-only in this stage: shape, terrain, beach, save and mining authority stay fixed.
for (const [x, z] of [[0, 0], [14, 18], [-38, 22], [71, -35], [112, 54], [20, 90], [-100, -55]]) {
  assert.equal(newWorld.terrainHeight(0, x, z, seed), oldWorld.terrainHeight(0, x, z, seed),
    'geological layering does not move F11.82 terrain or coast geometry');
}
assert.deepEqual(newWorld.beachProfile(0, .37, seed), oldWorld.beachProfile(0, .37, seed),
  'F11.82 coastline remains identical across geology schema versions');
assert.deepEqual(newWorld.coastlineLayout(0, seed), oldWorld.coastlineLayout(0, seed),
  'island shape remains identical across geology schema versions');
assert.match(fs.readFileSync(serverPath, 'utf8'), /worldIdentity: world\.worldIdentity/,
  'server continues to synchronize the authoritative world identity; geological zones are not client-authoritative loot');
assert.doesNotMatch(fs.readFileSync(serverPath, 'utf8'), /geologyPotential/,
  'F11.83 does not change server mining reward transactions');

const source = fs.readFileSync(generatorPath, 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
assert.match(identitySource, /const IDENTITY_KEYS_V5/);
assert.match(identitySource, /version: 18, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 5 && identity\.shapeVersion === 2 && identity\.terrainVersion === 2 && identity\.coastVersion === 2 && identity\.geologyVersion === 2/);
assert.match(startup, /f1183=island-geological-layers/);
assert.match(html, /f1183=island-geological-layers/);
assert.match(source, /function geologyDepositLayout/);
assert.match(source, /function geologyPotential/);
assert.match(source, /const GEOLOGY_LAYERS_V2/);
assert.match(renderer, /IWC\.GEOLOGY_VERSION>=2/);
assert.match(renderer, /raftTerrainFoundation/);
console.log('raft-f1183-island-geological-layers: PASS (identity v5, v1-v4 compatibility, six deterministic strata, mineral prospect zones, renderer materials, unchanged terrain/coast/mining authority)');
