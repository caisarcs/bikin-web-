'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const generatorPath = path.join(root, 'game/raft/js/open-world-generator-core.js');

function loadWorldIdentity(identity) {
  globalThis.RAFT_WORLD_IDENTITY = identity;
  const resolved = require.resolve(generatorPath);
  delete require.cache[resolved];
  return require(resolved);
}

const seed = 0x1234abcd;
const v1 = loadWorldIdentity({ version: 1, id: 'legacy-shape-world-0001', seed,
  createdAt: 1760000000000, source: 'generated' });
assert.equal(v1.SHAPE_VERSION, 1, 'F11.79 saved worlds remain on their original coastline generator');
const legacyShape = v1.islandShape(0, seed);
assert.equal(legacyShape.coastFeatures.length, 0, 'legacy shape profile has no new coastline features');
const legacyRadius = v1.coastRadius(0, 1.2345, seed);

const v2 = loadWorldIdentity({ version: 2, id: 'shape-v2-world-0001', seed, shapeVersion: 2,
  createdAt: 1760000000000, source: 'generated' });
assert.equal(v2.SHAPE_VERSION, 2, 'fresh F11.80 worlds opt into coastline generation v2');
assert.equal(v2.DEFAULT_SEED, seed, 'shape generation does not replace the stored world seed');
assert.equal(v2.getIsland(0, seed).id, v1.getIsland(0, seed).id, 'island IDs are stable between shape versions');
assert.equal(v2.getIsland(0, seed).distance, v1.getIsland(0, seed).distance, 'island world placement is stable between shape versions');
const shape = v2.islandShape(0, seed);
assert.equal(shape.shapeVersion, 2);
assert.ok(shape.coastFeatures.length >= 4 && shape.coastFeatures.length <= 8, 'new island shape includes deterministic coves and headlands');
assert.ok(shape.coastFeatures.some(feature => feature.type === 'cove'));
assert.ok(shape.coastFeatures.some(feature => feature.type === 'headland'));
assert.notEqual(v2.coastRadius(0, 1.2345, seed), legacyRadius, 'v2 introduces a distinct coast contour while v1 remains unchanged');

let largeIndex = null;
for (let cellZ = -36; cellZ <= 36 && largeIndex === null; cellZ++) {
  for (let cellX = -36; cellX <= 36 && largeIndex === null; cellX++) {
    const largeId = v2.pairLargeWorldCell(cellX, cellZ), largeIsland = largeId == null ? null : v2.getIsland(largeId, seed);
    if (largeIsland?.worldLayer === 'large-procedural') largeIndex = largeId;
  }
}
assert.ok(largeIndex !== null, 'sample seed generates a large procedural island');
for (const index of [0, 3, 7, 15, largeIndex]) {
  const island = v2.getIsland(index, seed);
  assert.ok(island, `island ${index} exists`);
  const profile = v2.islandShape(index, seed);
  assert.equal(profile.shapeVersion, 2, 'all islands use the saved world shape version');
  const first = v2.coastlineLayout(index, seed, 128);
  const second = v2.coastlineLayout(index, seed, 128);
  assert.deepEqual(first, second, 'coastline samples remain deterministic and cached');
  assert.equal(first.points.length, 128);
  assert.ok(first.perimeter > island.radius * 3.0 && first.perimeter < island.radius * 9.5, 'shoreline perimeter stays within geometric bounds');
  assert.ok(first.minRadius >= island.radius * .59 && first.maxRadius <= island.radius * 1.02, 'coastline remains within the bounded island envelope');
  assert.ok(first.landAreaEstimate > island.radius * island.radius * .8, 'island land area remains positive and usable');
  for (let slot = 0; slot < 128; slot++) {
    const angle = slot / 128 * Math.PI * 2;
    const coast = v2.coastRadius(index, angle, seed);
    assert.ok(Number.isFinite(coast) && coast >= island.radius * .60 && coast <= island.radius * 1.035);
    const landEdge = coast * .984;
    assert.equal(v2.isLand(index, Math.cos(angle) * landEdge, Math.sin(angle) * landEdge, seed), true,
      'inner contour samples remain land');
    const seaEdge = coast * .987;
    assert.equal(v2.isLand(index, Math.cos(angle) * seaEdge, Math.sin(angle) * seaEdge, seed), false,
      'outer contour samples remain water');
  }
  const identity = v2.islandIdentity(index, seed);
  assert.equal(identity.shapeVersion, 2, 'island identity communicates the active shape version');
  assert.equal(identity.generationVersion, Math.max(island.generationVersion || 1, 2));
}

const runtime = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
assert.match(runtime, /const shapeV2=IWC\.SHAPE_VERSION>=2/,
  'terrain mesh increases coastline sampling only for shape-v2 worlds');
assert.match(startup, /identity\.version === 2[\s\S]*identity\.shapeVersion === 2/,
  'browser bootstrap validates v2 identity before loading world modules');
assert.match(startup, /f1181-terrain-heightfield-geology/);
assert.match(startup, /f1181-terrain-heightfield-geology-runtime/);
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);

console.log('raft-f1181-terrain-heightfield-geology: PASS (v1 save compatibility, v2 world identity, deterministic bays/headlands, bounded contour samples, shoreline land authority, runtime LOD sampling)');
