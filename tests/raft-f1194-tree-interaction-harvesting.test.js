'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const TreeInteraction = require('../game/raft/js/tree-interaction-core.js');
const TreeShake = require('../game/raft/js/tree-shake-core.js');
const THREE = require('../game/raft/assets/vendor/three.r128.min.js');
const Items = require('../game/raft/js/items.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');

const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1194a94f1194a94f1194a94f1194a94', 'hex');
  if (size === 4) return Buffer.from('1194a94f', 'hex');
  throw new Error('unexpected random byte request');
} });
const identity = Identity.generatedIdentity(makeCrypto(), 1767401000000);
assert.equal(identity.version, 18, 'fresh worlds use cumulative F11.97 identity v18 with tree-interaction metadata');
assert.equal(identity.treeInteractionVersion, 2);
assert.equal(Identity.isValidIdentity(identity), true);
const legacyV15 = { ...identity, version: 15 };
delete legacyV15.treeInteractionVersion;
delete legacyV15.resourceDistributionVersion;
delete legacyV15.environmentalPropsVersion;
assert.equal(Identity.isValidIdentity(legacyV15), true, 'F11.93 save remains valid without forced migration');
assert.equal(Identity.normalizeIdentity(legacyV15).treeInteractionVersion, undefined);
assert.equal(Identity.isValidIdentity({ ...identity, treeInteractionVersion: 1 }), false);

const profileFamilies = ['coconut','banyan','mango','banana','bamboo','mangrove','hardwood','conifer','generic'];
for (const family of profileFamilies) {
  const profile = TreeInteraction.profileFor({ treeFamily: family, growthStage: 'mature', scale: 1, fruiting: true }, identity);
  assert.ok(profile && profile.version === 2, `profile exists for ${family}`);
  assert.equal(profile.hitsRequired, 5);
  assert.ok(profile.barkResistance > 0);
  assert.ok(profile.shakeStrength > 0);
  assert.ok(profile.woodBonus >= 0 && profile.woodBonus <= 2);
  if (!['coconut','mango'].includes(family)) assert.equal(profile.fruitItemId, null, `${family} cannot mint an unrelated fruit item`);
}
assert.equal(TreeInteraction.profileFor({ treeFamily: 'mango' }, legacyV15), null, 'legacy worlds keep their previous tree-interaction model');
assert.equal(TreeInteraction.damageStage(0), 'intact');
assert.equal(TreeInteraction.damageStage(1), 'scored');
assert.equal(TreeInteraction.damageStage(4), 'severed');
assert.equal(TreeInteraction.damageStage(5), 'falling');

const harvestTree = { treeFamily: 'hardwood', growthStage: 'old-growth', scale: 1.8, fruiting: false };
const rewardsA = TreeInteraction.rewardFor(harvestTree, { identity, seed: identity.seed, island: 3, slot: 17, hit: 5 });
const rewardsB = TreeInteraction.rewardFor(harvestTree, { identity, seed: identity.seed, island: 3, slot: 17, hit: 5 });
assert.deepEqual(rewardsA, rewardsB, 'server reward roll is deterministic for world seed/island/slot/hit');
assert.equal(rewardsA.kayu, 6, 'old-growth hardwood applies a bounded wood bonus on the final hit');
assert.ok(Object.keys(rewardsA).every(id => Object.prototype.hasOwnProperty.call(Items.items, id)), 'every interaction reward maps to an existing item ID');
const otherRewards = TreeInteraction.rewardFor(harvestTree, { identity, seed: identity.seed, island: 3, slot: 18, hit: 5 });
assert.notDeepEqual(TreeInteraction.fallMotion(identity.seed, 3, 17, harvestTree, identity), null);
assert.deepEqual(TreeInteraction.fallMotion(identity.seed, 3, 17, harvestTree, identity),
  TreeInteraction.fallMotion(identity.seed, 3, 17, harvestTree, identity), 'fall presentation direction is deterministic');
assert.equal(TreeInteraction.fallMotion(identity.seed, 3, 17, harvestTree, legacyV15), null);
assert.equal(TreeInteraction.cooldownMs('kapak'), 560);
assert.equal(TreeInteraction.cooldownMs('kapakbesi'), 460);
assert.equal(TreeInteraction.cooldownRemaining(1000, 1200, 'kapak'), 360);
assert.equal(TreeInteraction.cooldownRemaining(1000, 1600, 'kapak'), 0);
assert.equal(TreeInteraction.cooldownRemaining(0, 1600, 'kapak'), 0);

// Fall animation is client presentation only; the server has already committed cut=true.
{
  const group = new THREE.Group();
  const base = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), .18);
  group.quaternion.copy(base);
  const tree = { g: group, baseQuaternion: base.clone(), sh: .35 };
  const motion = TreeInteraction.fallMotion(identity.seed, 3, 17, harvestTree, identity);
  assert.equal(TreeShake.startFall(tree, motion), true);
  assert.equal(tree.falling, true);
  assert.equal(TreeShake.updateOne(tree, .12), true);
  assert.ok(group.quaternion.angleTo(base) > .01, 'tree pivot leans during the fall');
  let active = true;
  for (let i = 0; i < 40 && active; i++) active = TreeShake.updateOne(tree, .08);
  assert.equal(active, false, 'fall animation completes within the bounded duration');
  assert.equal(tree.fallCompleted, true);
  assert.equal(tree.falling, false);
  assert.equal(group.visible, false, 'fallen canopy is hidden after presentation completes');
  assert.ok(group.quaternion.length() > .999 && group.quaternion.length() < 1.001);
}
assert.equal(TreeShake.startFall(null, {}), false, 'invalid targets are rejected');

// Verify the authoritative hit ledger and identity-gated v16 response data.
globalThis.RAFT_WORLD_IDENTITY = identity;
globalThis.RAFT_BIOME_ARCHITECTURE = require('../game/raft/js/biome-architecture-core.js');
for (const modulePath of ['../game/raft/js/open-world-generator-core.js','../game/raft/js/island-world-core.js','../game/raft/js/raft-world-authority-core.js']) {
  delete require.cache[require.resolve(modulePath)];
}
const IslandWorld = require('../game/raft/js/island-world-core.js');
const Authority = require('../game/raft/js/raft-world-authority-core.js');
assert.equal(IslandWorld.TREE_GENERATION_VERSION, 2);
const island = 0, seed = identity.seed;
const baseTree = IslandWorld.treeLayout(island, seed)[0];
const position = { x: Math.cos(baseTree.angle) * baseTree.radius, z: Math.sin(baseTree.angle) * baseTree.radius };
const meta = IslandWorld.treeGenerationLayout(island, seed)[0];
assert.ok(meta && meta.treeFamily && meta.growthStage, 'server reads the deterministic tree family metadata from the existing slot');
let inventory = Inventory.fromLegacy({ kapak: 1, kayu: 0, daun: 0, kelapa: 0, mangga: 0 }, {}, {
  createId: (() => { let id = 0; return () => `f1194_instance_${String(++id).padStart(4, '0')}`; })()
});
let harvestedTrees = {};
const updates = [];
for (let hit = 1; hit <= 5; hit++) {
  const result = Authority.applyTreeChop(harvestedTrees, inventory,
    { island, slot: 0, weapon: 'kapak' }, { identity, seed, position, capacity: 5000 });
  assert.equal(result.ok, true, `authoritative hit ${hit} succeeds`);
  inventory = result.inventoryState;
  harvestedTrees = result.harvestedTrees;
  updates.push(result.treeUpdate);
  assert.equal(result.treeUpdate.hits, hit);
  assert.equal(result.treeUpdate.interactionVersion, 2);
  assert.equal(result.treeUpdate.damageStage, TreeInteraction.damageStage(hit));
  assert.equal(result.treeUpdate.cut, hit === 5);
}
assert.equal(harvestedTrees['0:0'].hits, 5);
assert.equal(harvestedTrees['0:0'].cut, true);
assert.ok(updates[0].impactStrength > 0);
assert.ok(updates[4].fallMotion && Number.isFinite(updates[4].fallMotion.duration), 'final server update carries deterministic fall presentation');
assert.ok(Object.keys(Items.items).includes('kapak'));
assert.equal(inventory.slots.find(slot => slot.id === 'kapak').durability, Items.items.kapak.durability - 5);
assert.ok(Object.keys(updates[4]).includes('fallMotion'));
assert.equal(Authority.applyTreeChop(harvestedTrees, inventory, { island, slot: 0, weapon: 'kapak' },
  { identity, seed, position, capacity: 5000 }).ok, false, 'a cut tree cannot be harvested twice');

// Legacy v15 rewards and update payload remain on the exact old path (including injected RNG).
const beforeLegacy = { ...identity, version: 15 };
delete beforeLegacy.treeInteractionVersion;
delete beforeLegacy.resourceDistributionVersion;
delete beforeLegacy.environmentalPropsVersion;
let legacyInventory = Inventory.fromLegacy({ kapak: 1 }, {}, { createId: () => 'f1194_legacy_axe' });
const legacyResult = Authority.applyTreeChop({}, legacyInventory, { island, slot: 1, weapon: 'kapak' },
  { identity: beforeLegacy, seed, position: (() => { const row = IslandWorld.treeLayout(island, seed)[1]; return { x: Math.cos(row.angle) * row.radius, z: Math.sin(row.angle) * row.radius }; })(), random: () => .99, capacity: 5000 });
assert.equal(legacyResult.ok, true);
assert.equal(legacyResult.treeUpdate.interactionVersion, undefined, 'legacy update does not opt into new interaction metadata');
assert.equal(legacyResult.treeUpdate.fallMotion, undefined);
assert.deepEqual(legacyResult.reward, { kayu: 1 }, 'legacy hit-one reward randomization is unchanged');

// Renderer and bootstrap are wired without changing the harvest state schema.
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const renderer = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const authoritySource = fs.readFileSync(path.join(root, 'game/raft/js/raft-world-authority-core.js'), 'utf8');
const shakeSource = fs.readFileSync(path.join(root, 'game/raft/js/tree-shake-core.js'), 'utf8');
const packageJson = require(path.join(root, 'package.json'));
assert.match(identitySource, /IDENTITY_KEYS_V16/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*treeInteractionVersion: 2/);
assert.match(startup, /identity\.version === 16[\s\S]*identity\.treeInteractionVersion === 2/);
assert.ok(startup.indexOf("'./js/tree-interaction-core.js?v=f1194-tree-interaction'") < startup.indexOf("'./js/tree-shake-core.js'")
  && startup.indexOf("'./js/tree-shake-core.js'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime"), 'interaction and shake cores load before the game renderer');
assert.match(html, /f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system/);
assert.match(renderer, /function addTreeStump\(tree\)/);
assert.match(renderer, /function updateTreeDamageMarks\(tree,hits\)/);
assert.match(renderer, /treeShakeCore\?\.startFall\(t,update\.fallMotion\)/);
assert.match(renderer, /if\(tree\.fallCompleted\)\{tree\.fallCompleted=false;addTreeStump\(tree\)\}/);
assert.match(renderer, /applyHit\(m\.island,m\.slot,m\.hits,m\.cut,m\)/);
assert.match(renderer, /lastChopRequestAt/);
assert.match(authoritySource, /TreeInteraction\.rewardFor/);
assert.match(authoritySource, /TreeInteraction\.fallMotion/);
assert.match(server, /TreeInteraction\.cooldownRemaining/);
assert.match(server, /treeChopCooldowns\.get\(c\.uid\)/, 'cooldown is associated with account UID rather than a replaceable socket');
assert.match(server, /treeChopCooldowns\.set\(c\.uid, now\)/);
assert.match(server, /identity: world\.worldIdentity/);
assert.match(server, /t: 'TH', \.\.\.result\.treeUpdate/);
assert.match(shakeSource, /function startFall\(/);
assert.match(shakeSource, /tree\.fallCompleted = true/);
assert.match(authoritySource, /harvestedTrees: \{ \.\.\.\(harvestedTrees \|\| \{\}\), \[key\]: \{ hits: nextHits, cut \} \}/,
  'persisted harvest format remains the existing {hits,cut} schema');
assert.ok(packageJson.scripts.test.includes('raft-f1194-tree-interaction-harvesting.test.js'), 'new test is registered in npm test');

console.log(`raft-f1194-tree-interaction-harvesting: PASS (${profileFamilies.length} profiles, 5 authoritative hits, v15 compatibility, deterministic rewards/fall, stump+damage presentation, cooldown)~`);
