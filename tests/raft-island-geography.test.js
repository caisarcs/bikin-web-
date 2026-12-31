'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const World = require('../game/raft/js/open-world-generator-core.js');
const islands = Array.from({ length: 16 }, (_, index) => index);

// F11.55 legacy placement fingerprint: harvesting keys and flora slot coordinates may not shift.
const legacyLayouts = islands.map(index => ({ trees: World.treeLayout(index), flora: World.floraLayout(index).filter(row => row.type !== 'shrub') }));
const legacyHash = crypto.createHash('sha256').update(JSON.stringify(legacyLayouts)).digest('hex');
assert.equal(legacyHash, 'cb13226528cc60f22cc117a2b1e6f2b06d646decec16a2d25e3065da5d9f18bc',
  'F11.56 tree and forage slots remain identical; new shrubs are appended after the legacy flora slots');

for (const index of islands) {
  const flora = World.floraLayout(index);
  const firstShrub = flora.findIndex(row => row.type === 'shrub');
  assert.ok(firstShrub >= 0, `island ${index} should have the new undergrowth layer`);
  assert.ok(flora.slice(firstShrub).every(row => row.type === 'shrub'), `island ${index} shrubs must append after legacy gather slots`);
}

let riverCount = 0, lakeCount = 0, caveCount = 0, patchCount = 0;
for (const index of islands) {
  const island = World.getIsland(index), radius = World.radii()[index];
  const rivers = World.waterwayLayout(index), lakes = World.naturalLakeLayout(index), caves = World.caveLayout(index), patches = World.biomeTransitionLayout(index);
  assert.deepEqual(World.waterwayLayout(index), rivers, `river layout ${index} is deterministic`);
  assert.deepEqual(World.naturalLakeLayout(index), lakes, `natural lake layout ${index} is deterministic`);
  assert.deepEqual(World.caveLayout(index), caves, `cave layout ${index} is deterministic`);
  assert.deepEqual(World.biomeTransitionLayout(index), patches, `biome transitions ${index} are deterministic`);
  riverCount += rivers.length; lakeCount += lakes.length; caveCount += caves.length; patchCount += patches.length;

  for (const river of rivers) {
    assert.ok(river.points.length >= 12 && river.points.length <= 15, `river ${index} has bounded sample count`);
    assert.ok(river.width > radius * .009 && river.width < radius * .023, `river ${index} has bounded width`);
    assert.ok(river.flowSpeed >= .55 && river.flowSpeed <= 1.1, `river ${index} flow is bounded`);
    assert.ok(river.points.every(point => [point.x, point.z, point.width, point.surfaceY, point.t].every(Number.isFinite)
      && World.isLand(index, point.x, point.z)), `river ${index} remains on generated land`);
    assert.ok(Math.hypot(river.mouth.x, river.mouth.z) > Math.hypot(river.source.x, river.source.z), `river ${index} drains toward the coastline`);
    const midpoint = river.points[Math.floor(river.points.length / 2)];
    assert.equal(World.isRiver(index, midpoint.x, midpoint.z), true, `river ${index} can be queried spatially`);
    assert.ok(Math.abs(World.riverSurfaceHeight(index, midpoint.x, midpoint.z) - (World.terrainHeightBase(index, midpoint.x, midpoint.z) + .19)) < .001,
      `river ${index} surface follows the unchanged terrain height`);
  }
  for (const lake of lakes) {
    assert.ok(lake.radius > radius * .03 && lake.radius < radius * .06, `lake ${index} radius is bounded`);
    assert.ok(Number.isFinite(lake.surfaceY) && lake.waterRadius > lake.radius, `lake ${index} has a valid water surface`);
    assert.ok(World.isLand(index, lake.x, lake.z), `lake ${index} does not alter legacy land authority`);
    assert.ok(legacyLayouts[index].trees.every(row => Math.hypot(Math.cos(row.angle)*row.radius-lake.x, Math.sin(row.angle)*row.radius-lake.z) > lake.radius*1.28+2.5),
      `lake ${index} avoids legacy tree slots`);
    assert.ok(Math.abs(World.terrainHeight(index, lake.x, lake.z) + .10 - lake.surfaceY) < .001, `lake ${index} water surface follows the unchanged terrain datum`);
  }
  for (const cave of caves) {
    assert.ok(cave.entranceRadius > radius * .02 && cave.entranceRadius < radius * .05, `cave ${index} entrance is bounded`);
    assert.ok(Number.isFinite(cave.x) && Number.isFinite(cave.z) && Number.isFinite(cave.y) && cave.depth > cave.entranceRadius,
      `cave ${index} has valid entrance geometry`);
    assert.ok(Math.hypot(cave.x, cave.z) < World.coastRadius(index, cave.angle) * .99, `cave ${index} lies on the island face`);
  }
  for (const patch of patches) {
    assert.ok(World.BIOMES[patch.secondary], `biome patch ${index} refers to a known biome`);
    assert.ok(patch.radius > radius * .15 && patch.radius < radius * .35, `biome patch ${index} has bounded radius`);
    assert.ok(patch.strength >= .22 && patch.strength <= .46, `biome patch ${index} blend remains subtle`);
  }
  for (let slot = 0; slot < 32; slot++) {
    const angle = slot / 32 * Math.PI * 2, profile = World.coastProfile(index, angle);
    assert.ok(['cliff','cove','tidal-pool','beach'].includes(profile.type), `coast profile ${index} is classified`);
    assert.ok(profile.cliffScore >= 0 && profile.cliffScore <= 1, `coast profile ${index} has bounded cliff score`);
  }
}
assert.ok(riverCount >= 5, 'archipelago includes multiple generated rivers');
assert.ok(lakeCount >= 3, 'archipelago includes natural inland lakes');
assert.ok(caveCount >= 5, 'archipelago includes cave entrances');
assert.ok(patchCount >= 12, 'archipelago includes local biome transition patches');

const raft = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const boot = fs.readFileSync(path.join(__dirname, '../game/raft/js/startup-auth.js'), 'utf8');
assert.match(raft, /function addRivers\(/, 'river meshes are connected to the island scene');
assert.match(raft, /function addNaturalLakes\(/, 'natural lake meshes are connected to the island scene');
assert.match(raft, /function addCaveEntrances\(/, 'cave entrance meshes are connected to the island scene');
assert.match(raft, /addIslandGeography\(i,g\)/, 'island scene bootstraps generated geography');
assert.match(boot, /open-world-generator-core\.js\?v=f1181-terrain-heightfield-geology/, 'world generator cache key updated');
assert.match(boot, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/, 'raft renderer cache key updated');
console.log(`raft-island-geography: PASS (rivers=${riverCount}, natural lakes=${lakeCount}, cave entrances=${caveCount}, biome patches=${patchCount}; legacy tree/flora slot prefix unchanged; shrubs appended)`);
