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
const seed = 0x6a84f187;
const createdAt = 1767200000000;
const v8 = { version: 8, id: 'saved-f1186-jungle-0001', seed, shapeVersion: 2, terrainVersion: 2,
  coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, createdAt, source: 'generated' };

function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

assert.equal(Identity.isValidIdentity(v8), true, 'F11.86 identity v8 remains valid');
assert.equal(Identity.normalizeIdentity(v8).mountainVersion, undefined, 'v8 save does not silently gain mountain generation');
assert.equal(Identity.isValidIdentity({ ...v8, mountainVersion: 2 }), false, 'mountainVersion belongs only to v9');
const fresh = Identity.generatedIdentity({ randomBytes(size) {
  return Buffer.from(size === 16 ? 'abcdef0123456789abcdef0123456789' : '6a84f187', 'hex');
} }, createdAt);
assert.equal(fresh.version, 18);
assert.equal(fresh.biomeBlendVersion, 2, 'fresh worlds include the cumulative biome blending version');
assert.equal(fresh.jungleVersion, 2);
assert.equal(fresh.mountainVersion, 2);
assert.equal(Identity.isValidIdentity(fresh), true);
assert.equal(Identity.isValidIdentity({ ...fresh, mountainVersion: 1 }), false);

const legacy = load(v8);
assert.equal(legacy.MOUNTAIN_VERSION, 1, 'v8 worlds preserve their previous terrain');
const legacyIndex = legacy.allIslands(seed).findIndex(row => row.biome === 'rocky');
assert.ok(legacyIndex >= 0, 'fixed test seed contains rocky island');
assert.equal(legacy.mountainLayout(legacyIndex, seed).eligible, false, 'v8 save does not activate mountain content');
const legacyHeight = legacy.terrainHeight(legacyIndex, 42, -31, seed);

const current = load(fresh);
assert.equal(current.MOUNTAIN_VERSION, 2);
assert.equal(current.islandIdentity(legacyIndex, seed).mountainVersion, 2);
const rockyIndex = current.allIslands(seed).findIndex(row => row.biome === 'rocky');
assert.equal(rockyIndex, legacyIndex, 'world identity version does not perturb existing island index/biome generation');
const layout = current.mountainLayout(rockyIndex, seed);
assert.equal(layout.eligible, true);
assert.strictEqual(layout, current.mountainLayout(rockyIndex, seed), 'mountain layout is deterministic and cached');
assert.ok(layout.ridges.length >= 1 && layout.ridges.length <= 3);
assert.ok(layout.peaks.length >= 2 && layout.peaks.length <= 12);
assert.ok(layout.passes.length <= 12);
assert.ok(layout.screeFields.length <= 12);
assert.ok(layout.boulders.length >= 8 && layout.boulders.length <= 40);
assert.ok(layout.outcrops.length >= 3 && layout.outcrops.length <= 13);
assert.ok(layout.groundCover.length >= 10 && layout.groundCover.length <= 46);
for (const row of [...layout.ridges, ...layout.peaks, ...layout.passes, ...layout.screeFields, ...layout.boulders, ...layout.outcrops, ...layout.groundCover]) {
  for (const value of Object.values(row)) if (typeof value === 'number') assert.ok(Number.isFinite(value), 'all layout numbers stay finite');
}
for (const row of [...layout.peaks, ...layout.passes, ...layout.screeFields, ...layout.boulders, ...layout.outcrops, ...layout.groundCover]) {
  assert.equal(current.isLand(rockyIndex, row.x, row.z, seed), true, 'mountain features stay on land');
}
assert.ok(layout.peaks.every(row => row.height > 0 && row.radius > 0));
const peak = layout.peaks[0];
const peakSample = current.mountainSample(rockyIndex, peak.x, peak.z, seed, .68);
assert.ok(peakSample?.active);
assert.ok(['exposed-rock', 'high-rock', 'scree-slope', 'montane-soil'].includes(peakSample.surface));
assert.ok(['alpine-scrub', 'montane-grass', 'foothill-scrub'].includes(peakSample.vegetationBand));
const mountainHeight = current.terrainHeight(rockyIndex, peak.x, peak.z, seed);
assert.ok(mountainHeight > legacy.terrainHeight(rockyIndex, peak.x, peak.z, seed) + 1,
  'v9 peak relief is added to the heightfield without altering the v8 terrain sampler');
assert.ok(current.terrainHeight(rockyIndex, 42, -31, seed) >= legacyHeight, 'v9 terrain remains finite and bounded above sea level');
const heightfield = current.terrainHeightfield(rockyIndex, seed);
assert.equal(heightfield.mountainVersion, 2);
assert.ok(heightfield.maxHeight > heightfield.minHeight);
const sample = current.terrainSample(rockyIndex, peak.x, peak.z, seed);
assert.equal(sample.mountain.version, 2);
assert.ok(Number.isFinite(sample.height) && Number.isFinite(sample.slope));
const coarse = current.mountainLayout(rockyIndex, seed, { coarse: true });
assert.ok(coarse.boulders.length <= layout.boulders.length);
assert.ok(coarse.outcrops.length <= layout.outcrops.length);
assert.ok(coarse.groundCover.length <= layout.groundCover.length);

const urbanMountain = current.allIslands(seed).findIndex(row => row.biome === 'urban' && ['jagged', 'ridge', 'mesa'].includes(current.islandShape(current.allIslands(seed).indexOf(row), seed).form));
if (urbanMountain >= 0) assert.equal(current.mountainLayout(urbanMountain, seed).eligible, true, 'rugged mountain landforms can also receive rocky relief');
const invalid = current.mountainSample(rockyIndex, NaN, 0, seed);
assert.equal(invalid, null);

// Deterministic fuzz across seed/island pairs and cache/LOD boundaries.
let layoutsChecked = 0, peakCount = 0, boulderCount = 0, maxHeight = -Infinity;
for (let s = 0; s < 6; s++) {
  const testSeed = (seed + Math.imul(s, 0x9e3779b1)) >>> 0;
  for (let index = 0; index < 24; index++) {
    const island = current.getIsland(index, testSeed);
    if (!island) continue;
    const first = current.mountainLayout(index, testSeed);
    const second = current.mountainLayout(index, testSeed);
    assert.deepEqual(first, second, 'seed/island mountain layout is stable');
    if (!first.eligible) continue;
    layoutsChecked++;
    peakCount += first.peaks.length;
    boulderCount += first.boulders.length;
    for (const row of [...first.peaks, ...first.boulders, ...first.outcrops, ...first.groundCover]) {
      assert.ok(Number.isFinite(row.x) && Number.isFinite(row.z));
      assert.equal(current.isLand(index, row.x, row.z, testSeed), true);
    }
    const field = current.terrainHeightfield(index, testSeed, 25);
    maxHeight = Math.max(maxHeight, field.maxHeight);
  }
}
assert.ok(layoutsChecked > 8, 'fuzz includes multiple rocky/alpine/rugged islands');
assert.ok(peakCount > 20 && boulderCount > 60);
assert.ok(Number.isFinite(maxHeight));

const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
assert.match(identitySource, /const IDENTITY_KEYS_V9/);
assert.match(identitySource, /version: 18, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 9[\s\S]*identity\.mountainVersion === 2/);
assert.match(startup, /identity\.version >= 9 \? \{ mountainVersion: 2 \} : \{\}/);
assert.match(generatorSource, /function mountainProfile/);
assert.match(generatorSource, /function mountainLayout/);
assert.match(generatorSource, /function mountainSample/);
assert.match(generatorSource, /MOUNTAIN_VERSION >= 2 \? mountainReliefAt/);
assert.match(renderer, /RAFT_OPEN_WORLD_GENERATOR\?\.mountainLayout/);
assert.match(renderer, /raftMountainLayer='alpine-ground-cover'/);
assert.match(renderer, /serverIdentity\.mountainVersion\|\|1/);
assert.match(renderer, /RAFT_MOUNTAIN_DIAGNOSTICS/);
assert.match(html, /f1187=mountain-rocky-biome/);
assert.ok(renderer.includes('const floraRewards={rami:{seratrami:2,seedrami:1}'), 'existing harvest reward map remains unchanged');

console.log(`raft-f1187-mountain-rocky-biome: PASS (v9 opt-in, v1-v8 compatibility, ${layoutsChecked} deterministic layouts, ${peakCount} peaks, ${boulderCount} boulders, max terrain ${maxHeight.toFixed(2)})`);
