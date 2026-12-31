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

const seed = 0x39a51f27;
const createdAt = 1760000000000;
const v1Id = { version: 1, id: 'legacy-beach-world-0001', seed, createdAt, source: 'generated' };
const v2Id = { version: 2, id: 'f1180-beach-world-0001', seed, shapeVersion: 2, createdAt, source: 'generated' };
const v3Id = { version: 3, id: 'f1181-beach-world-0001', seed, shapeVersion: 2, terrainVersion: 2, createdAt, source: 'generated' };
const v4Id = { version: 4, id: 'f1182-beach-world-0001', seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, createdAt, source: 'generated' };
function load(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

assert.equal(Identity.isValidIdentity(v1Id), true);
assert.equal(Identity.isValidIdentity(v2Id), true);
assert.equal(Identity.isValidIdentity(v3Id), true);
assert.equal(Identity.isValidIdentity(v4Id), true);
assert.equal(Identity.normalizeIdentity(v3Id).coastVersion, undefined, 'F11.81 saved worlds keep the legacy coast profile');
const generated = Identity.generatedIdentity({ randomBytes(size) {
  return Buffer.from(size === 16 ? '1234567890abcdef1234567890abcdef' : '39a51f27', 'hex');
} }, createdAt);
assert.equal(generated.version, 16, 'new worlds preserve prior biome features and add F11.94 cumulative tree-interaction schema');
assert.equal(generated.jungleVersion, 2);
assert.equal(generated.mountainVersion, 2);
assert.equal(generated.shapeVersion, 2);
assert.equal(generated.terrainVersion, 2);
assert.equal(generated.coastVersion, 2);
assert.equal(generated.geologyVersion, 2);
assert.equal(generated.biomeVersion, 2);
assert.equal(generated.tropicalVersion, 2);
assert.equal(Identity.isValidIdentity(generated), true);
assert.equal(Identity.isValidIdentity({ ...v4Id, coastVersion: 1 }), false, 'unsupported coast schema is rejected');

const legacy = load(v1Id);
const shape2 = load(v2Id);
const terrain2 = load(v3Id);
const beachWorld = load(v4Id);
assert.equal(legacy.COAST_VERSION, 1);
assert.equal(shape2.COAST_VERSION, 1);
assert.equal(terrain2.TERRAIN_VERSION, 2);
assert.equal(terrain2.COAST_VERSION, 1, 'F11.81 saved worlds do not activate new beach shaping');
assert.equal(beachWorld.SHAPE_VERSION, 2);
assert.equal(beachWorld.TERRAIN_VERSION, 2);
assert.equal(beachWorld.COAST_VERSION, 2);
assert.equal(beachWorld.BEACH_VERSION, 2);
assert.equal(beachWorld.islandIdentity(0).coastVersion, 2);

const priorTerrainGolden = [[0, 0, 1], [14, 18, 4.523], [-38, 22, 55.039], [71, -35, 61.348], [112, 54, 107.794], [20, 90, 76.511], [-100, -55, 32.63]];
for (const [x, z, expected] of priorTerrainGolden) {
  assert.equal(terrain2.terrainHeight(0, x, z), expected, 'F11.81 terrain samples remain unchanged on v3 identities');
}

const profile = beachWorld.beachProfile(0, .37, seed);
assert.ok(profile && ['cliff', 'pebble', 'mudflat', 'black-sand', 'coral-sand', 'golden-sand', 'cove-sand', 'tidal-pool'].includes(profile.shoreType));
assert.ok(Number.isFinite(profile.sandWidth) && profile.sandWidth >= 0);
assert.ok(Number.isFinite(profile.shelfWidth) && profile.shelfWidth > 0);
assert.deepEqual(profile, beachWorld.beachProfile(0, .37, seed), 'beach profile remains deterministic');

const layout = beachWorld.beachLayout(0, seed, 96);
assert.equal(layout.segments, 96);
assert.equal(layout.rows.length, 96);
assert.equal(layout.coastVersion, 2);
assert.equal(Object.values(layout.counts).reduce((a, b) => a + b, 0), 96);
assert.strictEqual(layout, beachWorld.beachLayout(0, seed, 96), 'beach layouts are cached');
assert.equal(beachWorld.beachLayout(-1, seed), null);
assert.equal(beachWorld.beachLayout(0, seed, 1).segments, 32, 'layout resolution has a lower bound');
assert.equal(beachWorld.beachLayout(0, seed, 999).segments, 192, 'layout resolution has an upper bound');

let sandyAngle = null, sandyProfile = null;
for (let slot = 0; slot < 720; slot++) {
  const angle = slot / 720 * Math.PI * 2, candidate = beachWorld.beachProfile(0, angle, seed);
  if (candidate.shoreType !== 'cliff' && candidate.sandWidth > 3) { sandyAngle = angle; sandyProfile = candidate; break; }
}
assert.ok(Number.isFinite(sandyAngle), 'fixture island provides at least one sandy/pebble coastal segment');
const edge = beachWorld.coastRadius(0, sandyAngle, seed) * .985;
const atWet = beachWorld.beachSample(0, Math.cos(sandyAngle) * (edge - .25), Math.sin(sandyAngle) * (edge - .25), seed);
const atDry = beachWorld.beachSample(0, Math.cos(sandyAngle) * (edge - (sandyProfile.wetSandWidth + sandyProfile.sandWidth) * .64), Math.sin(sandyAngle) * (edge - (sandyProfile.wetSandWidth + sandyProfile.sandWidth) * .64), seed);
const atDune = beachWorld.beachSample(0, Math.cos(sandyAngle) * (edge - sandyProfile.sandWidth - sandyProfile.duneWidth * .45), Math.sin(sandyAngle) * (edge - sandyProfile.sandWidth - sandyProfile.duneWidth * .45), seed);
const atShelf = beachWorld.beachSample(0, Math.cos(sandyAngle) * (edge + sandyProfile.shelfWidth * .45), Math.sin(sandyAngle) * (edge + sandyProfile.shelfWidth * .45), seed);
assert.equal(atWet.zone, 'wet-sand');
assert.ok(['dry-sand', 'dune'].includes(atDry.zone));
assert.ok(['dune', 'inland'].includes(atDune.zone));
assert.ok(['shallow-shelf', 'tidal-shelf'].includes(atShelf.zone));
assert.equal(atWet.coastVersion, 2);
assert.equal(beachWorld.beachSample(0, NaN, 0, seed), null);
assert.ok(beachWorld.beachProfile(0, NaN, seed).sandWidth === 0, 'invalid angles return a neutral safe profile');

const field = beachWorld.terrainHeightfield(0, seed, 41);
assert.equal(field.coastVersion, 2);
assert.equal(field.terrainVersion, 2);
assert.ok(field.heights.every(Number.isFinite));
assert.ok(beachWorld.terrainSample(0, Math.cos(sandyAngle) * (edge - .25), Math.sin(sandyAngle) * (edge - .25), seed).beach,
  'terrain samples expose the same beach classification used by rendering');
const innerX = Math.cos(sandyAngle) * (edge - (sandyProfile.sandWidth + sandyProfile.duneWidth) * 1.8);
const innerZ = Math.sin(sandyAngle) * (edge - (sandyProfile.sandWidth + sandyProfile.duneWidth) * 1.8);
assert.equal(beachWorld.terrainHeight(0, innerX, innerZ, seed), terrain2.terrainHeight(0, innerX, innerZ, seed),
  'beach shaping does not alter inland height samples outside the beach band');

const source = fs.readFileSync(generatorPath, 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
assert.match(identitySource, /version: 16, id, seed, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 5 && identity\.shapeVersion === 2 && identity\.terrainVersion === 2 && identity\.coastVersion === 2 && identity\.geologyVersion === 2/);
assert.match(startup, /f1182=coastline-beach-formation/);
assert.match(html, /f1182=coastline-beach-formation/);
assert.match(renderer, /function makeIslandBeachBand/);
assert.match(renderer, /raftBeachSurface/);
assert.match(renderer, /raftBeachCoastVersion/);
assert.match(source, /function terrainHeightV3Raw/);
assert.match(source, /function beachProfile/);
assert.match(source, /function beachSample/);
assert.match(source, /function beachLayout/);
console.log('raft-f1182-coastline-beach-formation: PASS (identity v4, v1/v2/v3 compatibility, deterministic beach profiles/layout, wet/dry sand zones, tidal shelf, coastal terrain ramp, renderer integration)');
