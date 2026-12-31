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
const seed = 0x6a84f185;
const createdAt = 1767200000000;
const v5 = { version: 5, id: 'saved-f1183-tropical-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, createdAt, source: 'generated' };
const v6 = { version: 6, id: 'saved-f1184-tropical-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, createdAt, source: 'generated' };

function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

assert.equal(Identity.isValidIdentity(v5), true, 'F11.83 v5 world remains valid');
assert.equal(Identity.isValidIdentity(v6), true, 'F11.84 v6 world remains valid');
assert.equal(Identity.normalizeIdentity(v6).tropicalVersion, undefined, 'F11.84 save does not silently gain tropical content');
assert.equal(Identity.isValidIdentity({ ...v6, tropicalVersion: 2 }), false, 'tropical version must use the new identity schema');

const fresh = Identity.generatedIdentity({ randomBytes(size) {
  return Buffer.from(size === 16 ? 'abcdef0123456789abcdef0123456789' : '6a84f185', 'hex');
} }, createdAt);
assert.equal(fresh.version, 16);
assert.equal(fresh.biomeBlendVersion, 2, 'fresh worlds include the cumulative biome blending version');
assert.equal(fresh.jungleVersion, 2);
assert.equal(fresh.mountainVersion, 2);
assert.equal(fresh.biomeVersion, 2);
assert.equal(fresh.tropicalVersion, 2);
assert.equal(Identity.isValidIdentity(fresh), true);
assert.equal(Identity.isValidIdentity({ ...fresh, tropicalVersion: 1 }), false);
assert.equal(Identity.isValidIdentity({ ...fresh, tropicalVersion: undefined }), false);

const legacyV6 = load(v6);
assert.equal(legacyV6.BIOME_VERSION, 2, 'F11.84 biome profiles remain active on v6 saves');
assert.equal(legacyV6.TROPICAL_VERSION, 1, 'F11.84 save does not activate F11.85 tropical layer');
assert.equal(legacyV6.tropicalHabitatLayout(8, seed), null);
assert.equal(legacyV6.tropicalUnderstoryLayout(8, seed).length, 0);
assert.ok(legacyV6.treeLayout(8, seed).every(row => row.habitatZone === undefined), 'legacy tropical tree slots remain unchanged');
assert.ok(legacyV6.floraLayout(8, seed).every(row => row.variant === undefined), 'legacy tropical flora remains unchanged');

const current = load(fresh);
assert.equal(current.BIOME_VERSION, 2);
assert.equal(current.TROPICAL_VERSION, 2);
assert.equal(current.SHAPE_VERSION, 2);
assert.equal(current.TERRAIN_VERSION, 2);
assert.equal(current.COAST_VERSION, 2);
assert.equal(current.GEOLOGY_VERSION, 2);
const tropicalIndex = current.allIslands(seed).findIndex(island => island.biome === 'tropical');
assert.ok(tropicalIndex >= 0, 'fixture contains a tropical island');
const island = current.getIsland(tropicalIndex, seed);
const islandIdentity = current.islandIdentity(tropicalIndex, seed);
assert.equal(islandIdentity.tropicalVersion, 2);
assert.equal(islandIdentity.biomeVersion, 2);

const habitatA = current.tropicalHabitatLayout(tropicalIndex, seed);
const habitatB = current.tropicalHabitatLayout(tropicalIndex, seed);
assert.strictEqual(habitatA, habitatB, 'tropical habitat layout is deterministic and cached');
assert.equal(habitatA.version, 2);
assert.equal(habitatA.biome, 'tropical');
assert.equal(habitatA.zones.length, Object.values(habitatA.counts).reduce((a, b) => a + b, 0));
assert.ok(habitatA.counts['coastal-palm'] >= 2, 'coastal palm belt has stable zones');
assert.ok(habitatA.counts['fruit-grove'] >= 1, 'fruit grove zones are generated');
assert.ok(habitatA.counts['rainforest-core'] >= 1, 'rainforest interior zones are generated');
for (const zone of habitatA.zones) {
  assert.ok(Number.isFinite(zone.x) && Number.isFinite(zone.z) && Number.isFinite(zone.radius));
  assert.ok(zone.radius >= 22 && zone.radius <= 116);
  assert.ok(current.isLand(tropicalIndex, zone.x, zone.z, seed), `${zone.kind} center is on land`);
}

const treesA = current.treeLayout(tropicalIndex, seed);
const treesB = current.treeLayout(tropicalIndex, seed);
assert.strictEqual(treesA, treesB, 'tropical tree layout uses the bounded generator cache');
assert.equal(treesA.length, current.treeCount(tropicalIndex, seed), 'tree target count is retained');
assert.ok(treesA.length >= 24);
const zoneCounts = treesA.reduce((counts, row) => { counts[row.habitatZone] = (counts[row.habitatZone] || 0) + 1; return counts; }, {});
for (const kind of ['coastal-palm', 'fruit-grove', 'rainforest-core', 'sunlit-clearing']) assert.ok(zoneCounts[kind] > 0, `${kind} has placed trees`);
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'game/raft/assets/tree-library/metadata/catalog.json'), 'utf8'));
const catalogNames = new Set(catalog.assets.map(asset => asset.name));
for (const row of treesA) {
  assert.ok(Number.isFinite(row.angle) && Number.isFinite(row.radius) && Number.isFinite(row.groundY));
  assert.equal(row.tropicalVersion, 2);
  assert.ok(catalogNames.has(row.assetName), `tree asset ${row.assetName} exists in the bundled GLB catalog`);
  assert.ok(current.isLand(tropicalIndex, Math.cos(row.angle) * row.radius, Math.sin(row.angle) * row.radius, seed));
  if (row.habitatZone === 'coastal-palm') assert.equal(row.species, 'palm');
}

const floraA = current.floraLayout(tropicalIndex, seed);
const floraB = current.floraLayout(tropicalIndex, seed);
assert.deepEqual(floraA, floraB, 'tropical understory slots are deterministic');
const understory = floraA.filter(row => row.variant);
assert.ok(understory.length >= 10 && understory.length <= 38, 'tropical visual undergrowth stays within the mobile instance budget');
assert.deepEqual(new Set(understory.map(row => row.variant)), new Set(['pandanus', 'beach-vine', 'seagrape', 'bromeliad']));
assert.ok(understory.every(row => ['grass', 'fern', 'shrub', 'flower'].includes(row.type)));
assert.ok(understory.every(row => Number.isFinite(row.y) && Number.isFinite(row.angle) && Number.isFinite(row.radius)));
assert.ok(floraA.every(row => row.type === 'shrub' || current.FLORA_BY_BIOME.tropical.includes(row.type)));

const rockyIndex = current.allIslands(seed).findIndex(row => row.biome === 'rocky');
assert.ok(rockyIndex >= 0);
assert.equal(current.tropicalHabitatLayout(rockyIndex, seed), null, 'non-tropical islands do not receive tropical habitat zones');
assert.equal(current.tropicalUnderstoryLayout(rockyIndex, seed).length, 0);
assert.ok(current.floraLayout(rockyIndex, seed).every(row => row.variant === undefined));

const startup = fs.readFileSync(startupPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
assert.match(startup, /identity\.version === 7 && identity\.shapeVersion === 2 && identity\.terrainVersion === 2 && identity\.coastVersion === 2 && identity\.geologyVersion === 2 && identity\.biomeVersion === 2 && identity\.tropicalVersion === 2/);
assert.match(identitySource, /const IDENTITY_KEYS_V7/);
assert.match(identitySource, /version: 16, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(generatorSource, /function tropicalHabitatLayout/);
assert.match(generatorSource, /function tropicalUnderstoryLayout/);
assert.match(renderer, /f\.variant==='pandanus'/);
assert.match(renderer, /f\.variant==='beach-vine'/);
assert.match(renderer, /f\.variant==='seagrape'/);
assert.match(renderer, /f\.variant==='bromeliad'/);
assert.ok(renderer.includes('serverIdentity.tropicalVersion||1') && renderer.includes('localIdentity.tropicalVersion||1'), 'server and client compare tropical identity versions');
assert.match(html, /f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover/);
assert.match(startup, /f1185=tropical-island-habitat&f1186=dense-jungle-canopy&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover/);

console.log(`raft-f1185-tropical-island-biome: PASS (v7 opt-in, v1-v6 compatibility, 4 tropical habitat zones, ${treesA.length} deterministic trees, ${understory.length} mobile-budget undergrowth slots, GLB catalog validation)`);
