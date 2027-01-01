'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const Biomes = require('../game/raft/js/biome-architecture-core.js');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');
const identityPath = path.join(root, 'game/raft/js/world-identity-core.js');
const startupPath = path.join(root, 'game/raft/js/startup-auth.js');
const htmlPath = path.join(root, 'game/raft/index.html');
const rendererPath = path.join(root, 'game/raft/js/raft.js');
const serverPath = path.join(root, 'index.js');
const authorityPath = path.join(root, 'game/raft/js/raft-world-authority-core.js');
const seed = 0x1930a55a;
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1193a93f1193a93f1193a93f1193a93', 'hex');
  if (size === 4) return Buffer.from('1930a55a', 'hex');
  throw new Error('unexpected random byte request');
} });
const generated = Identity.generatedIdentity(makeCrypto(), 1767400000000);
assert.equal(generated.version, 18, 'fresh worlds use cumulative F11.97 identity v18 with plant metadata');
assert.equal(generated.plantVersion, 2, 'fresh worlds persist plant/ground-cover v2');
assert.equal(Identity.isValidIdentity(generated), true);
assert.equal(Identity.normalizeIdentity(generated).plantVersion, 2);
assert.equal(Identity.isValidIdentity({ ...generated, plantVersion: 1 }), false, 'unsupported plant schema is rejected');
assert.equal(Identity.isValidIdentity({ ...generated, plantVersion: undefined }), false, 'missing plant schema is rejected');
const legacyV14 = { ...generated, version: 14 };
delete legacyV14.plantVersion;
delete legacyV14.treeInteractionVersion;
delete legacyV14.resourceDistributionVersion;
delete legacyV14.environmentalPropsVersion;
assert.equal(Identity.isValidIdentity(legacyV14), true, 'F11.92 identity v14 remains valid');
const legacyV13 = { ...legacyV14, version: 13 };
delete legacyV13.treeVersion;
assert.equal(Identity.isValidIdentity(legacyV13), true, 'F11.91 identity v13 remains valid');

function load(identity) {
  globalThis.RAFT_BIOME_ARCHITECTURE = Biomes;
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}
const legacy = load(legacyV14);
assert.equal(legacy.PLANT_GROUND_COVER_VERSION, 1, 'v14 does not activate new decorative cover');
assert.equal(legacy.plantGroundCoverProfile(0, seed), null);
assert.equal(legacy.plantGroundCoverLayout(0, seed).eligible, false);
assert.equal(legacy.plantGroundCoverSample(0, 0, 0, seed), null);
assert.equal(legacy.MANGROVE_SWAMP_VERSION, 2, 'v14 keeps prior wetland feature active');
assert.equal(legacy.VOLCANIC_VERSION, 2, 'v14 keeps prior volcanic feature active');
assert.equal(legacy.RARE_ISLAND_VERSION, 2, 'v14 keeps prior rare island feature active');
assert.equal(legacy.BIOME_BLEND_VERSION, 2, 'v14 keeps prior ecotone feature active');
assert.equal(legacy.TREE_GENERATION_VERSION, 2, 'v14 keeps prior tree generation active');
const legacyTree = new Map(), legacyFlora = new Map();
for (let index = 0; index < 16; index++) {
  legacyTree.set(index, legacy.treeLayout(index, seed));
  legacyFlora.set(index, legacy.floraLayout(index, seed));
}

const current = load(generated);
for (const key of ['MANGROVE_SWAMP_VERSION', 'VOLCANIC_VERSION', 'RARE_ISLAND_VERSION', 'BIOME_BLEND_VERSION', 'TREE_GENERATION_VERSION', 'PLANT_GROUND_COVER_VERSION']) {
  assert.equal(current[key], 2, `identity v18 retains cumulative ${key}`);
}
assert.equal(current.islandIdentity(0, seed).plantVersion, 2);
assert.equal(current.WORLD_ID, generated.id);

const speciesSeen = new Set(), habitatSeen = new Set();
let total = 0, totalCoarse = 0, sampled = 0, baseTreeSlots = 0, baseFloraSlots = 0;
const layouts = new Map();
for (let index = 0; index < 16; index++) {
  const trees = current.treeLayout(index, seed), flora = current.floraLayout(index, seed);
  assert.deepEqual(trees, legacyTree.get(index), `legacy tree slot layout unchanged for island ${index}`);
  assert.deepEqual(flora, legacyFlora.get(index), `legacy harvestable flora layout unchanged for island ${index}`);
  baseTreeSlots += trees.length; baseFloraSlots += flora.length;
  const profile = current.plantGroundCoverProfile(index, seed);
  const normal = current.plantGroundCoverLayout(index, seed, { coarse: false });
  const coarse = current.plantGroundCoverLayout(index, seed, { coarse: true });
  assert.ok(profile && Object.isFrozen(profile));
  assert.ok(Array.isArray(profile.species) && profile.species.length >= 3);
  assert.equal(normal.eligible, true);
  assert.equal(normal.biome, profile.biome);
  assert.ok(Object.isFrozen(normal) && Object.isFrozen(normal.instances));
  assert.deepEqual(normal, current.plantGroundCoverLayout(index, seed, { coarse: false }), 'normal layout deterministic');
  assert.deepEqual(coarse, current.plantGroundCoverLayout(index, seed, { coarse: true }), 'coarse layout deterministic');
  assert.ok(normal.instances.length <= 172, 'normal layout stays within per-island cap');
  assert.ok(coarse.instances.length <= 58, 'coarse layout stays within per-island cap');
  assert.ok(coarse.instances.length <= normal.instances.length, 'coarse count cannot exceed normal count');
  assert.equal(normal.budget.coarse, false); assert.equal(coarse.budget.coarse, true);
  assert.equal(normal.budget.generated, normal.instances.length);
  assert.equal(coarse.budget.generated, coarse.instances.length);
  assert.equal(normal.counts.total, normal.instances.length);
  assert.equal(coarse.counts.total, coarse.instances.length);
  layouts.set(index, normal);
  total += normal.instances.length; totalCoarse += coarse.instances.length;
  for (const row of normal.instances) {
    assert.ok(Object.isFrozen(row));
    assert.equal(row.harvestable, false, 'ground cover is never harvestable');
    assert.equal(row.decorativeOnly, true, 'ground cover is decorative only');
    assert.ok(Number.isFinite(row.x) && Number.isFinite(row.y) && Number.isFinite(row.z));
    assert.ok(Number.isFinite(row.scale) && row.scale > 0);
    assert.ok(Number.isInteger(row.tint));
    assert.ok(current.isLand(index, row.x, row.z, seed) && !current.isLake(index, row.x, row.z, seed), 'placement stays on dry land');
    assert.ok(['grass','fern','flowers','moss','scrub'].includes(row.family));
    speciesSeen.add(row.species); habitatSeen.add(row.habitat);
    const sample = current.plantGroundCoverSample(index, row.x, row.z, seed);
    assert.ok(sample && sample.decorativeOnly && sample.harvestable === false);
    assert.ok(sample.speciesPool.includes(row.species), 'layout species must come from local sample pool');
    sampled++;
  }
}
assert.ok(total > 0 && totalCoarse > 0);
assert.ok(speciesSeen.size >= 4, `multiple plant species represented: ${[...speciesSeen].join(', ')}`);
assert.ok(habitatSeen.size >= 2, `multiple local habitats represented: ${[...habitatSeen].join(', ')}`);
assert.ok(baseTreeSlots > 0 && baseFloraSlots > 0);

const otherSeed = load(generated).plantGroundCoverLayout(0, seed ^ 0x9e3779b9, { coarse: false });
assert.notDeepEqual(otherSeed.instances, layouts.get(0).instances, 'different world seeds can change decorative distribution');
const invalid = current.plantGroundCoverSample(0, Number.NaN, 0, seed);
assert.equal(invalid, null, 'invalid coordinates are rejected');

const identitySource = fs.readFileSync(identityPath, 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const server = fs.readFileSync(serverPath, 'utf8');
const authority = fs.readFileSync(authorityPath, 'utf8');
const pkg = require(path.join(root, 'package.json'));
assert.match(identitySource, /IDENTITY_KEYS_V15/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 16[\s\S]*identity\.plantVersion === 2/);
assert.match(startup, /plantVersion: 2/);
assert.match(generatorSource, /const PLANT_GROUND_COVER_VERSION[\s\S]*configuredIdentity\.plantVersion === 2/);
assert.match(generatorSource, /function plantGroundCoverProfile\(/);
assert.match(generatorSource, /function plantGroundCoverSample\(/);
assert.match(generatorSource, /function plantGroundCoverLayout\(/);
assert.match(renderer, /plantGroundCoverLayout\?\./);
assert.match(renderer, /RAFT_PLANT_GROUND_COVER_DIAGNOSTICS/);
assert.match(renderer, /raftPlantGroundCover/);
assert.match(renderer, /plantVersion/);
assert.match(server, /globalThis\.RAFT_WORLD_IDENTITY = worldIdentity/);
assert.doesNotMatch(server, /plantGroundCoverLayout/);
assert.doesNotMatch(authority, /plantGroundCoverLayout|plantGroundCoverSample/);
assert.match(server, /tree \? IslandWorld\.treeLayout\(islandId\) : IslandWorld\.floraLayout\(islandId\)/);
assert.match(authority, /IslandWorld\.treeLayout\(request\.island, seed\)/);
assert.match(html, /f1192=tree-generation-system&f1193=plants-grass-ground-cover/);
assert.ok(pkg.scripts.test.includes('raft-f1193-plants-grass-ground-cover.test.js'), 'F11.93 test is registered');
console.log(`raft-f1193-plants-grass-ground-cover: PASS (${total} decorative instances, ${totalCoarse} coarse instances, ${speciesSeen.size} species, ${habitatSeen.size} habitats, ${sampled} land-valid samples, ${baseTreeSlots} stable tree slots, ${baseFloraSlots} stable flora slots)`);
