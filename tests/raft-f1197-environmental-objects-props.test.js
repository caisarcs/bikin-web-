'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Identity = require('../game/raft/js/world-identity-core.js');
const makeCrypto = () => ({ randomBytes(size) {
  if (size === 16) return Buffer.from('f1197f1197f1197f1197f1197f1197f1', 'hex');
  if (size === 4) return Buffer.from('19f11970', 'hex');
  throw new Error('unexpected random byte request');
} });
const createdAt = 1767300000000;
const fresh = Identity.generatedIdentity(makeCrypto(), createdAt);
assert.equal(fresh.version, 18);
assert.equal(fresh.resourceDistributionVersion, 2);
assert.equal(fresh.environmentalPropsVersion, 2);
assert.equal(Identity.isValidIdentity(fresh), true);

const priorV17 = Identity.normalizeIdentity({ version: 17, id: 'f1196-preserved-world-001', seed: fresh.seed,
  shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2,
  tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2,
  rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2,
  treeInteractionVersion: 2, resourceDistributionVersion: 2, createdAt, source: 'generated' });
assert.equal(priorV17.environmentalPropsVersion, undefined, 'v17 saves are never silently migrated');

function loadWorld(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  const file = require.resolve('../game/raft/js/open-world-generator-core.js');
  delete require.cache[file];
  return require(file);
}

// Existing v17 worlds receive render-only props without changing their persisted identity.
const ExistingV17World = loadWorld(priorV17);
assert.equal(ExistingV17World.ENVIRONMENTAL_PROPS_VERSION, 2);
assert.equal(ExistingV17World.islandIdentity(0).environmentalPropsVersion, 2);
const v17Props = ExistingV17World.environmentalPropsLayout(0);
assert.equal(v17Props.eligible, true);
assert.ok(v17Props.instances.length > 0);
assert.equal(priorV17.environmentalPropsVersion, undefined, 'render-only upgrade does not mutate an existing v17 save identity');
const legacySnapshot = {
  trees: ExistingV17World.treeLayout(0),
  treeGeneration: ExistingV17World.treeGenerationLayout(0),
  structures: ExistingV17World.treeStructureLayout(0),
  rocks: ExistingV17World.rockLayout(0, ExistingV17World.getIsland(0).radius),
  deposits: ExistingV17World.geologyDepositLayout(0),
  plants: ExistingV17World.plantGroundCoverLayout(0)
};
const legacyV16 = Identity.normalizeIdentity({ version: 16, id: 'f1195-legacy-world-0001', seed: fresh.seed,
  shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2,
  tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2,
  rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2,
  createdAt, source: 'generated' });
const LegacyV16World = loadWorld(legacyV16);
assert.equal(LegacyV16World.ENVIRONMENTAL_PROPS_VERSION, 1);
assert.equal(LegacyV16World.environmentalPropsLayout(0).eligible, false, 'v1-v16 keep their original visual profile');

// Fresh v18 records the marker explicitly; all previously existing layouts remain stable.
const World = loadWorld(fresh);
assert.equal(World.ENVIRONMENTAL_PROPS_VERSION, 2);
assert.equal(World.RESOURCE_DISTRIBUTION_VERSION, 2);
assert.equal(World.islandIdentity(0).environmentalPropsVersion, 2);
assert.deepEqual({
  trees: World.treeLayout(0),
  treeGeneration: World.treeGenerationLayout(0),
  structures: World.treeStructureLayout(0),
  rocks: World.rockLayout(0, World.getIsland(0).radius),
  deposits: World.geologyDepositLayout(0),
  plants: World.plantGroundCoverLayout(0)
}, legacySnapshot, 'F11.97 must not move/renumber tree, flora, geology, or resource placement slots');

const islandIndices = Array.from({ length: 16 }, (_, index) => index);
for (let index = 100000; index < 100500 && islandIndices.length < 64; index++) {
  if (World.getIsland(index)) islandIndices.push(index);
}
const families = new Set();
const biomeCounts = Object.create(null);
let checked = 0, totalRows = 0;
for (const index of islandIndices) {
  const first = World.environmentalPropsLayout(index, fresh.seed);
  const second = World.environmentalPropsLayout(index, fresh.seed);
  assert.deepEqual(first, second, `island ${index}: props must be deterministic`);
  assert.equal(first.version, 2);
  assert.equal(first.eligible, true);
  assert.ok(first.instances.length <= 44);
  assert.ok(first.instances.length >= 0);
  assert.equal(first.counts.total, first.instances.length);
  assert.ok(first.counts.total === first.counts.wood + first.counts.shell + first.counts.rubble + first.counts.debris + first.counts.ice + first.counts.stone);
  biomeCounts[first.biome] = (biomeCounts[first.biome] || 0) + first.instances.length;
  for (let slot = 0; slot < first.instances.length; slot++) {
    const row = first.instances[slot];
    checked++;
    assert.equal(row.id, `env-${slot}`);
    assert.equal(row.slot, slot);
    assert.ok(['wood', 'shell', 'rubble', 'debris', 'ice', 'stone'].includes(row.family));
    assert.ok(first.profile.pool.includes(row.family) || first.biome === 'mysterious');
    assert.ok(['string'].includes(typeof row.kind));
    assert.ok([row.x, row.y, row.z, row.yaw, row.scale].every(Number.isFinite));
    assert.equal(row.decorativeOnly, true);
    assert.equal(row.harvestable, false);
    assert.equal(row.collidable, false);
    assert.equal(World.isLand(index, row.x, row.z, fresh.seed), true);
    assert.equal(World.isLake(index, row.x, row.z, fresh.seed), false);
    families.add(row.family);
    totalRows++;
  }
  const coarse = World.environmentalPropsLayout(index, fresh.seed, { coarse: true });
  assert.ok(coarse.instances.length <= 18, `island ${index}: coarse profile obeys the 18-instance cap`);
  assert.deepEqual(coarse, World.environmentalPropsLayout(index, fresh.seed, { coarse: true }));
}
assert.ok(islandIndices.length >= 40, 'test includes catalogue and sparse procedural islands');
assert.ok(checked >= 350, `expected broad prop sample, got ${checked}`);
for (const family of ['wood', 'shell', 'rubble', 'debris', 'ice', 'stone']) assert.ok(families.has(family), `sample should cover ${family}`);
assert.ok(Object.keys(biomeCounts).length >= 7, 'environmental layouts cover multiple biomes');

// Exercise the exact Three.js r128 primitives used by the runtime's low-poly instanced batches.
const THREE = require('../game/raft/assets/vendor/three.r128.min.js');
const geometryByFamily = {
  wood: new THREE.CylinderGeometry(.14, .18, 1, 6),
  shell: new THREE.DodecahedronGeometry(.42, 0),
  rubble: new THREE.DodecahedronGeometry(.42, 0),
  debris: new THREE.BoxGeometry(1, 1, 1),
  ice: new THREE.IcosahedronGeometry(.48, 0),
  stone: new THREE.DodecahedronGeometry(.48, 0)
};
geometryByFamily.wood.rotateZ(Math.PI / 2);
const renderMaterials = Object.fromEntries(Object.keys(geometryByFamily).map(family => [family,
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: family === 'ice' ? .28 : .94, flatShading: true })]));
const allRows = islandIndices.flatMap(index => World.environmentalPropsLayout(index, fresh.seed).instances);
for (const family of families) {
  const rows = allRows.filter(row => row.family === family);
  const mesh = new THREE.InstancedMesh(geometryByFamily[family], renderMaterials[family], rows.length);
  const dummy = new THREE.Object3D();
  rows.forEach((row, slot) => {
    dummy.position.set(row.x, row.y + .12, row.z);
    dummy.rotation.set(row.tiltX || 0, row.yaw || 0, row.tiltZ || 0);
    dummy.scale.set(row.scaleX || row.length, row.scaleY || row.thickness, row.scaleZ || row.width);
    dummy.updateMatrix();
    mesh.setMatrixAt(slot, dummy.matrix);
    mesh.setColorAt(slot, new THREE.Color(row.tint));
  });
  mesh.instanceMatrix.needsUpdate = true;
  assert.equal(mesh.count, rows.length);
  assert.ok(mesh.instanceColor && mesh.instanceColor.count === rows.length, `${family}: r128 instance colors are supported`);
}

const seedAlt = (fresh.seed + 1) >>> 0;
assert.notDeepEqual(World.environmentalPropsLayout(0, fresh.seed).instances,
  World.environmentalPropsLayout(0, seedAlt).instances, 'a different seed changes the environmental prop layout');

const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const identitySource = fs.readFileSync(path.join(root, 'game/raft/js/world-identity-core.js'), 'utf8');
const generatorSource = fs.readFileSync(path.join(root, 'game/raft/js/open-world-generator-core.js'), 'utf8');
assert.match(startup, /identity\.version === 18[\s\S]*identity\.environmentalPropsVersion === 2/);
assert.match(startup, /identity\.version === 17[\s\S]*identity\.resourceDistributionVersion === 2/);
assert.match(startup, /identity\.version >= 18 \? \{ environmentalPropsVersion: 2 \}/);
assert.match(startup, /f1197=environmental-objects-props&f1198=ambient-events/);
assert.match(html, /f1197=environmental-objects-props&f1198=ambient-events/);
assert.match(runtime, /environmentalPropsVersion\|\|1/);
assert.match(runtime, /environmentalPropsLayout\?\.\(k,undefined,\{coarse:COARSE\}\)/);
assert.match(runtime, /raftEnvironmentalPropsVersion=environmentalProps\.version/);
assert.match(runtime, /RAFT_ENVIRONMENTAL_PROPS_DIAGNOSTICS/);
assert.match(identitySource, /version: 18, id, seed[\s\S]*environmentalPropsVersion: 2/);
assert.match(generatorSource, /ENVIRONMENTAL_PROPS_VERSION[\s\S]*environmentalPropsVersion/);
assert.match(generatorSource, /configuredIdentity\.version >= 17/);

console.log(`raft-f1197-environmental-objects-props: PASS (${checked} props across ${islandIndices.length} islands, ${totalRows} placements, families=${[...families].join(',')})`);
