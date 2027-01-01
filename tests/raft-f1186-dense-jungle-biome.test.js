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
const seed = 0x6a84f186;
const createdAt = 1767200000000;
const v7 = { version: 7, id: 'saved-f1185-tropical-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, createdAt, source: 'generated' };

function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

assert.equal(Identity.isValidIdentity(v7), true, 'F11.85 identity v7 remains valid');
assert.equal(Identity.normalizeIdentity(v7).jungleVersion, undefined, 'v7 save does not silently gain dense jungle');
assert.equal(Identity.isValidIdentity({ ...v7, jungleVersion: 2 }), false, 'jungle schema only belongs to v8');
const fresh = Identity.generatedIdentity({ randomBytes(size) {
  return Buffer.from(size === 16 ? 'abcdef0123456789abcdef0123456789' : '6a84f186', 'hex');
} }, createdAt);
assert.equal(fresh.version, 18);
assert.equal(fresh.biomeBlendVersion, 2, 'fresh worlds include the cumulative biome blending version');
assert.equal(fresh.tropicalVersion, 2);
assert.equal(fresh.jungleVersion, 2);
assert.equal(fresh.mountainVersion, 2);
assert.equal(Identity.isValidIdentity(fresh), true);
assert.equal(Identity.isValidIdentity({ ...fresh, jungleVersion: 1 }), false);
assert.equal(Identity.isValidIdentity({ ...fresh, jungleVersion: undefined }), false);
const savedV8 = { version: 8, id: 'saved-f1186-jungle-0001', seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, createdAt, source: 'generated' };
assert.equal(Identity.isValidIdentity(savedV8), true, 'F11.86 world identity v8 remains valid');
assert.equal(Identity.normalizeIdentity(savedV8).mountainVersion, undefined, 'v8 save is not silently migrated');

const legacy = load(v7);
assert.equal(legacy.TROPICAL_VERSION, 2, 'F11.85 tropical layer remains active on v7');
assert.equal(legacy.DENSE_JUNGLE_VERSION, 1, 'F11.85 worlds do not activate F11.86 jungle');
assert.equal(legacy.denseJungleLayout(2, seed).eligible, false);
const legacyLush = legacy.allIslands(seed).findIndex(row => row.biome === 'lush');
assert.ok(legacyLush >= 0);
const legacyTreeCount = legacy.treeCount(legacyLush, seed);
const legacyTrees = legacy.treeLayout(legacyLush, seed);

const current = load(fresh);
assert.equal(current.DENSE_JUNGLE_VERSION, 2);
assert.equal(current.islandIdentity(legacyLush, seed).jungleVersion, 2);
assert.equal(current.TROPICAL_VERSION, 2);
const lushIndex = current.allIslands(seed).findIndex(row => row.biome === 'lush');
const tropicalIndex = current.allIslands(seed).findIndex(row => row.biome === 'tropical');
assert.ok(lushIndex >= 0 && tropicalIndex >= 0, 'fixed seed contains both jungle-capable biomes');

const lushA = current.denseJungleLayout(lushIndex, seed);
const lushB = current.denseJungleLayout(lushIndex, seed);
assert.strictEqual(lushA, lushB, 'lush dense-jungle layout is deterministic and cached');
assert.equal(lushA.version, 2);
assert.equal(lushA.biome, 'lush');
assert.equal(lushA.eligible, true);
assert.ok(lushA.patches.length >= 4 && lushA.patches.length <= 12);
assert.ok(lushA.vines.length >= 4 && lushA.vines.length <= 26);
assert.ok(lushA.buttressRoots.length >= 6 && lushA.buttressRoots.length <= 38);
assert.ok(lushA.groundCover.length >= 18 && lushA.groundCover.length <= 88);
for (const row of [...lushA.patches, ...lushA.vines, ...lushA.buttressRoots, ...lushA.groundCover, ...lushA.sunGaps]) {
  for (const value of Object.values(row)) if (typeof value === 'number') assert.ok(Number.isFinite(value), 'layout numeric values remain finite');
}
for (const row of lushA.groundCover) assert.ok(current.isLand(lushIndex, row.x, row.z, seed), 'ground cover stays on land');
for (const row of lushA.sunGaps) assert.ok(current.isLand(lushIndex, row.x, row.z, seed), 'sun gaps stay on land');
const currentTrees = current.treeLayout(lushIndex, seed);
assert.ok(currentTrees.length > current.treeCount(lushIndex, seed) - 2);
assert.ok(current.treeCount(lushIndex, seed) >= Math.round(legacyTreeCount * 1.07), 'v8 slightly thickens lush canopy');
const stableTreeSlots = rows => rows.map(({ angle, radius, height, scale, species, assetName }) => ({ angle, radius, height, scale, species, assetName }));
assert.deepEqual(stableTreeSlots(currentTrees.slice(0, legacyTrees.length)), stableTreeSlots(legacyTrees), 'existing tree slot identities and positions remain stable before appended canopy density');
assert.ok(currentTrees.slice(0, legacyTrees.length).some((row, index) => row.groundY !== legacyTrees[index].groundY), 'new mountain terrain may update tree ground heights without changing harvest slot identity');
assert.ok(lushA.vines.every(row => Number.isInteger(row.hostSlot) && row.hostSlot >= 0 && row.hostSlot < currentTrees.length));
assert.ok(lushA.buttressRoots.every(row => Number.isInteger(row.hostSlot) && row.hostSlot >= 0 && row.hostSlot < currentTrees.length));

const tropical = current.denseJungleLayout(tropicalIndex, seed);
assert.equal(tropical.eligible, true, 'tropical rainforest core gets layered-jungle dressing');
assert.ok(tropical.patches.length >= 1);
assert.ok(tropical.counts.groundCover <= 88 && tropical.counts.vines <= 26);
const coarse = current.denseJungleLayout(lushIndex, seed, { coarse: true });
assert.ok(coarse.groundCover.length <= lushA.groundCover.length, 'coarse devices receive lower ground-cover budget');
assert.ok(coarse.vines.length <= lushA.vines.length);
const rockyIndex = current.allIslands(seed).findIndex(row => row.biome === 'rocky');
assert.ok(rockyIndex >= 0);
assert.equal(current.denseJungleLayout(rockyIndex, seed).eligible, false, 'rocky islands do not receive dense-jungle content');

const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
assert.match(identitySource, /const IDENTITY_KEYS_V8/);
assert.match(identitySource, /version: 18, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 8 && identity\.shapeVersion === 2 && identity\.terrainVersion === 2 && identity\.coastVersion === 2 && identity\.geologyVersion === 2 && identity\.biomeVersion === 2 && identity\.tropicalVersion === 2 && identity\.jungleVersion === 2/);
assert.match(generatorSource, /function denseJungleLayout/);
assert.match(renderer, /RAFT_OPEN_WORLD_GENERATOR\?\.denseJungleLayout/);
assert.match(renderer, /raftForestLayer='liana'/);
assert.match(renderer, /raftForestLayer='buttress-roots'/);
assert.match(renderer, /raftForestLayer='dense-jungle-ground-cover'/);
assert.match(renderer, /serverIdentity\.jungleVersion\|\|1/);
assert.match(html, /f1186=dense-jungle-biome/);
assert.match(startup, /f1186=dense-jungle-canopy/);
assert.ok(renderer.includes('const floraRewards={rami:{seratrami:2,seedrami:1}'), 'existing harvest reward map is unchanged');

console.log(`raft-f1186-dense-jungle-biome: PASS (identity v8 opt-in, v1-v7 compatibility, ${lushA.patches.length} canopy patches, ${lushA.vines.length} lianas, ${lushA.buttressRoots.length} buttress roots, ${lushA.groundCover.length} render-only ground-cover instances)`);
