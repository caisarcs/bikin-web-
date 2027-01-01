'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1196f1196f1196f1196f1196f1196f1', 'hex');
  if (size === 4) return Buffer.from('19f1196f', 'hex');
  throw new Error('unexpected random byte request');
} });
const createdAt = 1767300000000;
const v16 = Identity.normalizeIdentity({ version: 16, id: 'legacy-resource-v16-0001', seed: 0x19f1196f,
  shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2,
  tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2,
  rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2,
  createdAt, source: 'generated' });
assert.equal(v16.resourceDistributionVersion, undefined, 'existing v16 saves do not silently enable resource distribution v2');
const generated = Identity.generatedIdentity(makeCrypto(), createdAt);
assert.equal(generated.version, 18);
assert.equal(generated.resourceDistributionVersion, 2);
assert.equal(generated.environmentalPropsVersion, 2, 'F11.97 adds a separate marker while retaining resource distribution v2');
assert.equal(Identity.isValidIdentity(generated), true);
assert.equal(Identity.isValidIdentity({ ...generated, resourceDistributionVersion: undefined }), false,
  'v18 requires an explicit resource distribution marker');
assert.equal(Identity.isValidIdentity({ ...generated, environmentalPropsVersion: undefined }), false,
  'v18 requires an explicit environmental props marker');

// The runtime installs identity before requiring the procedural generator and resource module.
globalThis.RAFT_WORLD_IDENTITY = generated;
const World = require('../game/raft/js/island-world-core.js');
const Resource = require('../game/raft/js/resource-node-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');
assert.equal(World.RESOURCE_DISTRIBUTION_VERSION, 2);
assert.equal(Resource.DISTRIBUTION_VERSION, 2);
assert.equal(World.islandIdentity(0).resourceDistributionVersion, 2);
assert.equal(Resource.MAX_HITS_REQUIRED, 7);

const rarityCounts = { common: 0, uncommon: 0, rare: 0, epic: 0 };
const itemCounts = Object.create(null);
let checkedNodes = 0;
const islands = [...Array.from({ length: 16 }, (_, i) => i), ...Array.from({ length: 180 }, (_, i) => 100000 + i).filter(island => World.getIsland(island))];
for (const island of islands) {
  const first = Resource.nodeLayout(island);
  assert.deepEqual(Resource.nodeLayout(island), first, `island ${island}: rarity and resource allocation are deterministic`);
  assert.ok(first.length >= 2 && first.length <= 5);
  const deposits = World.geologyDepositLayout(island);
  assert.equal(first.length, deposits.length);
  const profile = Resource.resourceDistributionProfile(island, generated.seed);
  assert.ok(profile && profile.version === 2);
  assert.deepEqual(Resource.resourceDistributionProfile(island, generated.seed), profile);
  for (let slot = 0; slot < first.length; slot++) {
    const node = first[slot], deposit = deposits[slot];
    checkedNodes++;
    assert.equal(node.id, `outcrop-${slot}`, 'persistent outcrop slot IDs stay unchanged');
    assert.equal(node.x, deposit.x, 'resource pass does not move old geology coordinates');
    assert.equal(node.z, deposit.z, 'resource pass does not move old geology coordinates');
    assert.ok(World.isLand(island, node.x, node.z, generated.seed));
    assert.ok(Number.isFinite(node.y));
    assert.equal(node.distributionVersion, 2);
    assert.equal(node.resourceBiome, profile.biome);
    assert.ok(['common', 'uncommon', 'rare', 'epic'].includes(node.rarity));
    assert.ok(Number.isFinite(node.rarityScore) && node.rarityScore >= 0 && node.rarityScore <= 1);
    assert.ok(Inventory.isId(node.itemId), `reward item ${node.itemId} remains in the existing catalogue`);
    assert.ok(node.hitsRequired >= 3 && node.hitsRequired <= 7);
    assert.ok(node.reward.quantity >= 1 && node.reward.quantity <= 5);
    assert.equal(node.reward.itemId, node.itemId);
    rarityCounts[node.rarity]++;
    itemCounts[node.itemId] = (itemCounts[node.itemId] || 0) + 1;
  }
}
assert.ok(checkedNodes >= 400, 'the sample includes catalogue and sparse procedural islands');
assert.ok(rarityCounts.common > 0 && rarityCounts.uncommon > 0 && rarityCounts.rare > 0 && rarityCounts.epic > 0,
  'all four rarity tiers occur across the deterministic world sample');
assert.ok(Object.keys(itemCounts).length >= 4, 'biome affinity distributes nodes across existing mineral/stone items');

// Rare exploration islands receive at least one rare/epic discovery without moving existing node slots.
let rareIslandFound = false;
for (let island = 100000; island < 100180; island++) {
  const rare = World.rareIslandProfile(island, generated.seed);
  if (!rare?.eligible) continue;
  const first = Resource.nodeLayout(island)[0];
  assert.ok(['rare', 'epic'].includes(first.rarity));
  assert.equal(first.rareTheme, rare.theme);
  rareIslandFound = true;
  break;
}
assert.equal(rareIslandFound, true, 'test seed includes an eligible rare exploration island');

// Snapshot validation must use each world's exact hit requirement (legacy max 5, v17 max 7).
const sample = Resource.nodeLayout(0).find(row => row.hitsRequired === 7) || Resource.nodeLayout(0)[0];
const finalState = { [Resource.keyFor(0, sample.id)]: { hits: sample.hitsRequired, depleted: true } };
assert.equal(Resource.validateSnapshot(finalState, generated.seed), true);
assert.equal(Resource.applyHit(finalState, 0, sample.id, generated.seed).ok, false, 'depleted v17 nodes cannot be double-mined');

const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(path.join(root, 'game/raft/js/open-world-generator-core.js'), 'utf8');
assert.match(startup, /identity\.version === 17[\s\S]*identity\.resourceDistributionVersion === 2/);
assert.match(startup, /identity\.version === 18[\s\S]*identity\.environmentalPropsVersion === 2/);
assert.match(startup, /identity\.version >= 17 \? \{ resourceDistributionVersion: 2 \}/);
assert.match(startup, /resource-node-core\.js\?v=f1196-biome-resource-distribution-rarity/);
assert.match(startup, /f1196=resource-distribution-rarity/);
assert.match(html, /f1196=resource-distribution-rarity/);
assert.match(runtime, /serverIdentity\.resourceDistributionVersion\|\|1\).*localIdentity\.resourceDistributionVersion\|\|1/);
assert.match(runtime, /spec\.rarity==='epic'/);
assert.match(runtime, /spec\.rarity\|\|spec\.grade/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*resourceDistributionVersion: 2, environmentalPropsVersion: 2/);
assert.match(generatorSource, /RESOURCE_DISTRIBUTION_VERSION[\s\S]*resourceDistributionVersion/);
console.log(`raft-f1196-resource-distribution-rarity: PASS (${checkedNodes} nodes, ${JSON.stringify(rarityCounts)}, existing item IDs and legacy v16 compatibility)`);
