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
const assetRoot = path.join(root, 'game/raft/assets/tree-library');
const assetCatalog = JSON.parse(fs.readFileSync(path.join(assetRoot, 'metadata/catalog.json'), 'utf8'));
const assetFiles = new Map(assetCatalog.assets.map(row => [row.name, row.file]));
const createdAt = 1767400000000;
const seed = 0x12345678;
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1192a90f1192a90f1192a90f1192a90', 'hex');
  if (size === 4) return Buffer.from('12345678', 'hex');
  throw new Error('unexpected random byte request');
} });

const generated = Identity.generatedIdentity(makeCrypto(), createdAt);
assert.equal(generated.version, 18, 'fresh worlds activate the cumulative F11.97 identity v18');
assert.equal(generated.treeVersion, 2, 'fresh worlds store tree-generation version 2');
assert.equal(Identity.isValidIdentity(generated), true);
assert.equal(Identity.normalizeIdentity(generated).treeVersion, 2);
assert.equal(Identity.isValidIdentity({ ...generated, treeVersion: 1 }), false, 'unsupported tree generation schema is rejected');
assert.equal(Identity.isValidIdentity({ ...generated, treeVersion: undefined }), false, 'missing tree version is rejected');

const legacyV14 = { ...generated, version: 14 };
delete legacyV14.plantVersion;
delete legacyV14.treeInteractionVersion;
delete legacyV14.resourceDistributionVersion;
delete legacyV14.environmentalPropsVersion;
assert.equal(Identity.isValidIdentity(legacyV14), true, 'F11.92 identity v14 remains valid');
const legacyV13 = { ...legacyV14, version: 13 };
delete legacyV13.treeVersion;
assert.equal(Identity.isValidIdentity(legacyV13), true, 'F11.91 identity v13 remains valid');
assert.equal(Identity.normalizeIdentity(legacyV13).treeVersion, undefined, 'v13 is not silently migrated');

function load(identity) {
  globalThis.RAFT_BIOME_ARCHITECTURE = Biomes;
  globalThis.RAFT_WORLD_IDENTITY = identity;
  delete require.cache[require.resolve(generatorPath)];
  return require(generatorPath);
}

const legacy14 = load(legacyV14);
assert.equal(legacy14.TREE_GENERATION_VERSION, 2, 'v14 retains F11.92 tree generation');
assert.equal(legacy14.PLANT_GROUND_COVER_VERSION, 1, 'v14 does not activate F11.93 plants');
const legacy = load(legacyV13);
assert.equal(legacy.TREE_GENERATION_VERSION, 1, 'v13 keeps the original tree generator');
assert.deepEqual(legacy.treeGenerationLayout(0, seed), [], 'legacy tree metadata is not injected');
assert.equal(legacy.treeGrowthProfile(0, 0, seed), null, 'legacy worlds have no additive growth metadata');
assert.equal(legacy.treeStructureLayout(0, seed).eligible, false, 'legacy worlds do not add root/epiphyte geometry');

const current = load(generated);
assert.equal(current.TREE_GENERATION_VERSION, 2, 'v14 activates tree generation v2');
assert.equal(current.islandIdentity(0, seed).treeVersion, 2, 'island identity carries tree generation version');
assert.equal(current.WORLD_ID, generated.id);

const stageSet = new Set(), familySet = new Set();
let totalTrees = 0, assetRows = 0, rootCount = 0, epiphyteCount = 0, comparedSlots = 0;
const legacyTreeGoldens = new Map();
for (let index = 0; index < 16; index++) legacyTreeGoldens.set(index, legacy.treeLayout(index, seed));
for (let index = 0; index < 16; index++) {
  const baseRows = legacyTreeGoldens.get(index);
  const currentBaseRows = current.treeLayout(index, seed);
  assert.deepEqual(currentBaseRows, baseRows, `v14 must preserve every existing tree slot on island ${index}`);
  const generatedRows = current.treeGenerationLayout(index, seed);
  assert.equal(generatedRows.length, baseRows.length, `tree generation metadata must be one-to-one on island ${index}`);
  assert.ok(Object.isFrozen(generatedRows), 'generated layout array is immutable');
  totalTrees += generatedRows.length;
  comparedSlots += baseRows.length;

  for (let slot = 0; slot < generatedRows.length; slot++) {
    const row = generatedRows[slot], base = baseRows[slot];
    assert.ok(Object.isFrozen(row), 'every enriched tree row is immutable');
    assert.equal(row.treeVersion, 2);
    for (const key of ['angle', 'radius', 'groundY', 'height', 'scale', 'species', 'assetName']) {
      if (key === 'assetName') continue; // Asset variation is intentionally additive; the original row remains separately available.
      assert.equal(row[key], base[key], `${key} remains stable for tree slot ${index}:${slot}`);
    }
    assert.ok(['juvenile', 'young', 'mature', 'old-growth'].includes(row.growthStage));
    assert.ok(['emergent', 'upper', 'lower'].includes(row.canopyLayer));
    assert.ok(Number.isFinite(row.leafDensity) && row.leafDensity >= .25 && row.leafDensity <= 1);
    assert.ok(Number.isFinite(row.windResistance) && row.windResistance >= 0 && row.windResistance <= 1);
    assert.equal(typeof row.fruiting, 'boolean');
    assert.ok(row.treeFamily && row.treeSpecies && row.crownStyle && row.rootStyle && row.barkStyle);
    familySet.add(row.treeFamily);
    stageSet.add(row.growthStage);
    if (row.assetName) {
      assetRows++;
      assert.ok(assetFiles.has(row.assetName), `selected GLB asset is present in the shipped catalog: ${row.assetName}`);
      assert.ok(fs.existsSync(path.join(assetRoot, assetFiles.get(row.assetName))), `selected GLB file exists: ${row.assetName}`);
    }
  }

  if (generatedRows.length) {
    const profile = current.treeSpeciesProfile(generatedRows[0], current.getIsland(index, seed).biome);
    assert.ok(profile && Object.isFrozen(profile));
    const growth = current.treeGrowthProfile(index, 0, seed);
    assert.ok(growth && growth.family === generatedRows[0].treeFamily);
  }

  const normal = current.treeStructureLayout(index, seed, { coarse: false });
  const coarse = current.treeStructureLayout(index, seed, { coarse: true });
  assert.deepEqual(normal, current.treeStructureLayout(index, seed, { coarse: false }), 'structure layout is deterministic');
  assert.ok(normal.eligible && coarse.eligible);
  assert.ok(normal.roots.length <= 42 && normal.epiphytes.length <= 12, 'normal detail budget is bounded');
  assert.ok(coarse.roots.length <= 12 && coarse.epiphytes.length <= 3, 'coarse detail budget is bounded');
  assert.ok(coarse.roots.length <= normal.roots.length && coarse.epiphytes.length <= normal.epiphytes.length,
    'coarse mode cannot exceed normal detail counts');
  for (const row of normal.roots) {
    assert.ok(Number.isFinite(row.x) && Number.isFinite(row.y) && Number.isFinite(row.z));
    assert.ok(current.isLand(index, row.x, row.z, seed) && !current.isLake(index, row.x, row.z, seed), 'structural roots stay on valid land');
    assert.ok(['aerial-buttress', 'stilt-root', 'surface-flare', 'fibrous-fan'].includes(row.style));
  }
  for (const row of normal.epiphytes) {
    assert.ok(Number.isFinite(row.x) && Number.isFinite(row.y) && Number.isFinite(row.z));
    assert.ok(current.isLand(index, row.x, row.z, seed) && !current.isLake(index, row.x, row.z, seed), 'epiphytes stay attached over valid land');
  }
  rootCount += normal.roots.length;
  epiphyteCount += normal.epiphytes.length;
}
assert.ok(totalTrees > 0 && comparedSlots === totalTrees);
assert.ok(assetRows > 0, 'the existing GLB catalogue is used for tree variants');
assert.ok(familySet.size >= 5, `multiple tree families are represented: ${[...familySet].join(', ')}`);
assert.ok(stageSet.size === 4, 'all four growth stages appear in the fixture matrix');
assert.ok(rootCount > 0, 'decorative structural roots are generated');
assert.ok(epiphyteCount > 0, 'banyan epiphytes are generated');

const identitySource = fs.readFileSync(identityPath, 'utf8');
const generatorSource = fs.readFileSync(generatorPath, 'utf8');
const startup = fs.readFileSync(startupPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const renderer = fs.readFileSync(rendererPath, 'utf8');
const server = fs.readFileSync(serverPath, 'utf8');
const pkg = require(path.join(root, 'package.json'));
assert.match(identitySource, /IDENTITY_KEYS_V15/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 16[\s\S]*identity\.treeVersion === 2[\s\S]*identity\.plantVersion === 2/);
assert.match(startup, /treeVersion: 2[\s\S]*plantVersion: 2/);
assert.match(generatorSource, /const TREE_GENERATION_VERSION[\s\S]*configuredIdentity\.treeVersion === 2/);
assert.match(generatorSource, /function treeGenerationLayout\(/);
assert.match(generatorSource, /function treeSpeciesProfile\(/);
assert.match(generatorSource, /function treeGrowthProfile\(/);
assert.match(generatorSource, /function treeStructureLayout\(/);
assert.match(renderer, /treeGenerationLayout\?\./);
assert.match(renderer, /treeStructureLayout\?\./);
assert.match(renderer, /RAFT_TREE_GENERATION_DIAGNOSTICS/);
assert.match(renderer, /serverIdentity\.treeVersion/);
assert.match(server, /globalThis\.RAFT_WORLD_IDENTITY = worldIdentity/);
// The authoritative server must keep resolving harvest slots from the legacy base layout.
// Species/growth decoration is a client/render-only layer and must never re-key rewards.
assert.match(server, /tree \? IslandWorld\.treeLayout\(islandId\) : IslandWorld\.floraLayout\(islandId\)/);
const authoritySource = fs.readFileSync(path.join(root, 'game/raft/js/raft-world-authority-core.js'), 'utf8');
assert.match(authoritySource, /IslandWorld\.treeLayout\(request\.island, seed\)/);
assert.doesNotMatch(server, /treeGenerationLayout/);
assert.match(authoritySource, /IslandWorld\.treeGenerationLayout\(request\.island, seed\)\[request\.slot\]/, 'F11.94 may read family metadata only after the legacy base slot is resolved');
assert.match(authoritySource, /TreeInteraction\.profileFor\(treeMeta \|\| spec, identity\)/, 'tree metadata is used only for identity-v16 interaction profiling');
assert.match(html, /f1192=tree-generation-system&f1193=plants-grass-ground-cover/);
assert.ok(pkg.scripts.test.includes('raft-f1192-tree-generation-system.test.js'), 'F11.92 test is registered in npm test');

console.log(`raft-f1192-tree-generation-system: PASS (${totalTrees} tree slots, ${familySet.size} families, ${stageSet.size} growth stages, ${assetRows} GLB variants, ${rootCount} roots, ${epiphyteCount} epiphytes, ${comparedSlots} legacy slots unchanged)`);
