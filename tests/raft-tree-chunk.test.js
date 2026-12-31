'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const foliage = require('../game/raft/js/foliage-core.js');
const world = require('../game/raft/js/island-world-core.js');

for (let island = 0; island < 16; island++) {
  const layout = world.treeLayout(island);
  const chunks = foliage.createTreeChunks(layout, 48);
  const slots = chunks.flatMap(chunk => chunk.slots).sort((a, b) => a - b);
  assert.deepEqual(slots, layout.map((_, index) => index), `island ${island}: every tree slot appears exactly once`);
  assert.ok(chunks.every(chunk => chunk.radius >= Math.SQRT2 * 24), `island ${island}: conservative chunk bound`);
  assert.ok(chunks.every(chunk => chunk.placements.every(place => Number.isFinite(place.localX) && Number.isFinite(place.localZ))), `island ${island}: finite chunk-local positions`);
  assert.deepEqual(foliage.createTreeChunks(layout, 48), chunks, `island ${island}: deterministic chunk layout`);
}
const empty = foliage.createTreeChunks([], 48);
assert.deepEqual(empty, []);
const layout = [{ angle: 0, radius: 10, height: 8 }, { angle: Math.PI, radius: 10, height: 12 }];
const split = foliage.createTreeChunks(layout, 16);
assert.equal(split.reduce((sum, chunk) => sum + chunk.slots.length, 0), 2);
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
assert.match(raft, /placementBySlot=new Map\(\)/);
assert.match(raft, /TREE_CHUNK_STATES/);
assert.match(raft, /inRange=dx\*dx\+dy\*dy\+dz\*dz<=range\*range/);
assert.match(raft, /RLOD\.pointVisible\(cx,cy\+5,cz,state\.radius\+16,now\)/);
assert.match(raft, /if\(!inFrustum\)\{culledChunks\+\+;continue\}/);
assert.match(raft, /chunk\.group\.add\(mesh\)/);
assert.match(raft, /chunk\.trees\.push\(tree\)/);
console.log('raft-tree-chunk: PASS (deterministic slots, conservative bounds, chunk culling, harvest identity preserved)');
