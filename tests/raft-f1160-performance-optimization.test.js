 'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const forest = fs.readFileSync('game/raft/js/tree-asset-forest.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const html = fs.readFileSync('game/raft/index.html', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

assert.match(forest, /function applyRecord\(record, desiredLod, dirtyMeshes\)/);
assert.match(forest, /if \(dirtyMeshes\) dirtyMeshes\.add\(mesh\)/, 'per-tree writes are collected into a dirty batch');
assert.match(forest, /const dirtyMeshes = new Set\(\)/, 'one dirty set is used per LOD update');
assert.match(forest, /for \(const mesh of dirtyMeshes\) mesh\.instanceMatrix\.needsUpdate = true/, 'GPU instance buffer versions are bumped once per dirty batch');
assert.doesNotMatch(forest, /for \(const list of bucket\.meshes\) for \(const mesh of list\) mesh\.instanceMatrix\.needsUpdate = true/, 'no per-tree full bucket dirty marking remains');
assert.match(forest, /distanceSq = dx \* dx \+ dy \* dy \+ dz \* dz/);
assert.doesNotMatch(forest, /record\._world\.distanceTo\(worldPos\)/, 'asset LOD no longer computes a square root for every tree');
assert.match(raft, /thresholdSq=threshold\*threshold/);
assert.match(raft, /RLOD\.pointVisible\(wx,wy,wz,tree\.h\*1\.3,now\)/, 'tree world position is reused for frustum and distance tests');
assert.doesNotMatch(raft, /RLOD\.objectVisible\(tree\.g,tree\.h\*1\.3,now\)/, 'duplicate object world-position resolution is removed from the tree loop');
assert.doesNotMatch(raft, /Math\.hypot\(worldPositionScratch\.x-C\.position\.x,worldPositionScratch\.y-C\.position\.y,worldPositionScratch\.z-C\.position\.z\)/, 'tree LOD no longer uses per-tree hypot');
assert.match(raft, /recordStage\('treeAssetLod'/);
assert.match(raft, /recordStage\('treeChunkLod'/);
assert.match(raft, /recordStage\('treeShake'/);
assert.match(startup, /tree-asset-forest\.js\?v=f1160-batched-instance-lod/);
assert.match(startup, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/);
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);
assert.match(pkg.scripts.test, /raft-f1160-performance-optimization\.test\.js/);

// Equivalence proof for the squared-distance threshold kernel used by both tree LOD paths.
let seed = 0x12345678;
const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
const rows = Array.from({length: 50000}, () => [rand()*3000-1500, rand()*80-40, rand()*3000-1500]);
const camera = [rand()*200-100, 8, rand()*200-100];
const limits = [58, 260, 520, 1200];
let oldCount = 0, newCount = 0;
for (const [x,y,z] of rows) {
  const d = Math.hypot(x-camera[0], y-camera[1], z-camera[2]);
  const d2 = (x-camera[0])**2 + (y-camera[1])**2 + (z-camera[2])**2;
  for (const limit of limits) {
    assert.equal(d <= limit, d2 <= limit*limit, 'squared distance preserves inclusive LOD boundary semantics');
    oldCount += d <= limit ? 1 : 0;
    newCount += d2 <= limit*limit ? 1 : 0;
  }
}
assert.equal(newCount, oldCount);
console.log('raft-f1160-performance-optimization: PASS — batched GPU instance dirty flags, single tree world-position sample, squared-distance LOD equivalence (200k decisions) and detailed timing stages');
