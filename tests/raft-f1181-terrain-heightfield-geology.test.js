'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');

function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}
const seed = 0x39a51f27;
const v1 = load({ version: 1, id: 'legacy-terrain-world-0001', seed, createdAt: 1760000000000, source: 'generated' });
const v2 = load({ version: 2, id: 'f1180-terrain-world-0001', seed, shapeVersion: 2, createdAt: 1760000000000, source: 'generated' });
const v3Identity = { version: 3, id: 'f1181-terrain-world-0001', seed, shapeVersion: 2, terrainVersion: 2, createdAt: 1760000000000, source: 'generated' };
const v3 = load(v3Identity);

assert.equal(v1.TERRAIN_VERSION, 1, 'legacy identity keeps the original point terrain');
assert.equal(v2.TERRAIN_VERSION, 1, 'F11.80 identity keeps its original point terrain');
assert.equal(v3.TERRAIN_VERSION, 2, 'new F11.81 identity opts into heightfield terrain');
assert.equal(v3.SHAPE_VERSION, 2, 'terrain v2 remains paired with the F11.80 coastline shape');
assert.equal(v3.islandIdentity(0).terrainVersion, 2, 'island identity carries terrain version');

const samplePoints = [[0, 0], [14, 18], [-38, 22], [71, -35], [112, 54]];
const f1180Golden = [[0, 0, 1], [14, 18, .095], [-38, 22, 55.106], [71, -35, 62.472], [112, 54, 101.514], [20, 90, 75.374], [-100, -55, 29.677]];
const landPoint = (() => { const radius = v3.getIsland(0, seed).radius; for (let r = radius * .18; r < radius * .78; r += radius * .035) for (let a = 0; a < Math.PI * 2; a += .19) { const x = Math.cos(a) * r, z = Math.sin(a) * r; if (v3.isLand(0, x, z, seed) && !v3.isLake(0, x, z, seed)) return [x, z]; } throw new Error('fixture seed has no suitable land sample'); })();
for (const [x, z, expected] of f1180Golden) {
  assert.equal(v2.terrainHeight(0, x, z), expected, 'F11.80 saved-world terrain golden remains byte-for-byte numerically stable');
  assert.equal(v2.terrainHeight(0, x, z), v2.terrainHeightBase(0, x, z), 'F11.80 terrain API remains on the original sampler');
}

const fieldA = v3.terrainHeightfield(0, seed, 49);
const fieldB = v3.terrainHeightfield(0, seed, 49);
assert.strictEqual(fieldA, fieldB, 'same heightfield key returns the bounded cached object');
assert.equal(fieldA.resolution, 49);
assert.equal(fieldA.heights.length, 49 * 49);
assert.equal(fieldA.landMask.length, 49 * 49);
assert.equal(fieldA.terrainVersion, 2);
assert.equal(v3.terrainHeight(0, 0, 0, seed), v3.lakeInfo(0, seed).surfaceY, 'legacy story lake water level is retained by the new heightfield');
assert.ok(fieldA.landSamples > 500 && fieldA.landSamples < 49 * 49, 'heightfield includes both island and sea cells');
assert.ok(fieldA.minHeight >= .095 && fieldA.maxHeight > fieldA.minHeight + 2, 'terrain has a useful bounded elevation range');
assert.ok(Object.isFrozen(fieldA) && Object.isFrozen(fieldA.heights) && Object.isFrozen(fieldA.landMask), 'heightfield arrays are immutable');
assert.equal(v3.terrainHeightfield(0, seed, 48).resolution, 49, 'even requested sizes normalize to an odd grid');
assert.equal(v3.terrainHeightfield(0, seed, 1000).resolution, 97, 'heightfield resolution is capped for memory safety');
assert.equal(v3.terrainHeightfield(0, seed, 1e40).resolution, 97, 'very large finite resolutions remain capped safely');
assert.equal(v3.terrainHeightfield(-1, seed), null, 'invalid island returns no field');
assert.equal(v3.terrainHeightfield(0, seed, NaN), null, 'invalid grid size is rejected');
assert.equal(v3.sampleTerrainHeightfield(0, fieldA.extent + 1, 0, seed), .095, 'outside the heightfield returns sea datum');

for (const [x, z] of samplePoints) {
  const height = v3.terrainHeight(0, x, z);
  assert.ok(Number.isFinite(height) && height >= .095, 'heightfield sample is finite and never below sea level');
  assert.equal(height, v3.terrainHeightBase(0, x, z), 'gameplay and terrain facade use the same sampled field');
}

const profile = v3.geologyProfile(0, seed);
assert.ok(profile && profile.layers.length === 4, 'each island exposes four ordered geological strata');
assert.equal(profile.islandId, v3.getIsland(0, seed).id);
assert.ok(profile.bedrock && profile.mineralHints.length >= 2);
assert.deepEqual(profile, v3.geologyProfile(0, seed), 'geology profile is deterministic');
assert.equal(v3.geologySample(0, landPoint[0], landPoint[1], 0, seed).layer, profile.surfaceSoil, 'surface stratum matches biome soil');
assert.equal(v3.geologySample(0, landPoint[0], landPoint[1], 1.2, seed).layer, profile.layers[1].material, 'subsoil sample follows depth intervals');
assert.equal(v3.geologySample(0, landPoint[0], landPoint[1], 12, seed).layer, profile.bedrock, 'deep sample resolves to bedrock');
assert.equal(v3.geologySample(0, landPoint[0], landPoint[1], -1, seed), null, 'negative geological depth is rejected');
assert.equal(v3.geologySample(0, 99999, 99999, 0, seed), null, 'geology outside land is unavailable');

const terrain = v3.terrainSample(0, landPoint[0], landPoint[1], seed);
assert.ok(terrain && Number.isFinite(terrain.height) && Number.isFinite(terrain.slope));
assert.ok(['flat', 'rolling', 'steep', 'cliff'].includes(terrain.grade));
assert.ok(Math.abs(Math.hypot(terrain.normal.x, terrain.normal.y, terrain.normal.z) - 1) < .015, 'terrain normal is normalized');
assert.ok(terrain.geology && terrain.geology.hardness >= .16 && terrain.geology.hardness <= .88);
assert.equal(terrain.terrainVersion, 2);
assert.equal(v3.terrainSample(0, 99999, 99999, seed), null, 'terrain sample outside land is null');

let changed = false;
for (let z = -90; z <= 90 && !changed; z += 15) for (let x = -90; x <= 90; x += 15) {
  if (Math.abs(v3.terrainHeight(0, x, z) - v2.terrainHeight(0, x, z)) > .015) { changed = true; break; }
}
assert.equal(changed, true, 'new-world terrain v2 contributes a distinct heightfield while saved v2 worlds stay unchanged');

let fuzzPairs = 0, fuzzCells = 0;
for (const testSeed of [0, 1, 0x12345678, 0xffffffff, 0xdeadbeef]) for (let index = 0; index < 16; index++) {
  const field = v3.terrainHeightfield(index, testSeed, 17);
  assert.ok(field && field.heights.every(Number.isFinite), `terrain field ${testSeed}:${index} contains finite heights`);
  assert.ok(field.landSamples > 0 && field.maxHeight >= field.minHeight, `terrain field ${testSeed}:${index} has valid land range`);
  const island = v3.getIsland(index, testSeed);
  let sampledLand = false;
  for (let slot = 0; slot < 64 && !sampledLand; slot++) {
    const angle = slot / 64 * Math.PI * 2, x = Math.cos(angle) * island.radius * .4, z = Math.sin(angle) * island.radius * .4;
    if (!v3.isLand(index, x, z, testSeed)) continue;
    const sample = v3.terrainSample(index, x, z, testSeed);
    assert.ok(sample && Number.isFinite(sample.height) && Number.isFinite(sample.slope), `terrain sample ${testSeed}:${index} is finite`);
    sampledLand = true;
  }
  assert.equal(sampledLand, true, `terrain field ${testSeed}:${index} provides a land sample`);
  fuzzPairs++; fuzzCells += field.heights.length;
}
assert.equal(fuzzPairs, 80, '80 deterministic island/seed combinations are checked');
assert.equal(fuzzCells, 23120, 'heightfield fuzz covers every sampled grid cell');

const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const bootstrap = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const renderer = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
assert.match(identitySource, /const IDENTITY_KEYS_V3/);
assert.match(identitySource, /version: 16, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(bootstrap, /identity\.version === 3 && identity\.shapeVersion === 2 && identity\.terrainVersion === 2/);
assert.match(bootstrap, /terrainVersion: 2/);
assert.match(bootstrap, /f1181-terrain-heightfield-geology/);
assert.match(bootstrap, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/);
assert.match(renderer, /IWC\.TERRAIN_VERSION>=2&&IWC\.terrainSample/);
assert.match(renderer, /raftTerrainFoundation/);
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);
assert.match(generatorSource, /TERRAIN_HEIGHTFIELD_CACHE/);
assert.match(generatorSource, /function terrainHeightV1Base/);
console.log('raft-f1181-terrain-heightfield-geology: PASS (identity v3 opt-in, v1/v2 compatibility, deterministic cached heightfield, immutable samples, geology profiles, terrain normals and grades)');
