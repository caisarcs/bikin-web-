'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const foliage = require('../game/raft/js/foliage-core.js');
const world = require('../game/raft/js/island-world-core.js');

assert.equal(foliage.treeChunkSize(false), 120, 'desktop uses the tuned 120-unit chunk');
assert.equal(foliage.treeChunkSize(true), 128, 'coarse/touch devices retain the 128-unit chunk');
assert.deepEqual(foliage.TREE_CHUNK_SIZE, { desktop: 120, coarse: 128 });

function collect(size) {
  let trees = 0, chunks = 0, estimatedBatchMeshes = 0, maxTreesPerChunk = 0;
  const occupancies = [];
  for (let island = 0; island < 16; island++) {
    const layout = world.treeLayout(island);
    const groups = foliage.createTreeChunks(layout, size);
    const slots = groups.flatMap(group => group.slots).sort((a, b) => a - b);
    assert.deepEqual(slots, layout.map((_, index) => index), `size ${size}, island ${island}: every harvest slot appears once`);
    assert.deepEqual(foliage.createTreeChunks(layout, size), groups, `size ${size}, island ${island}: deterministic buckets`);
    for (const group of groups) {
      assert.equal(group.size, size, 'chunk exposes its configured world-space size');
      assert.ok(group.radius >= Math.SQRT2 * size * .5, 'chunk sphere covers its square footprint');
      assert.ok(group.placements.every(place => Number.isFinite(place.localX) && Number.isFinite(place.localZ)), 'chunk-local coordinates remain finite');
      const species = new Set(group.slots.map(slot => layout[slot].species || 'palm'));
      estimatedBatchMeshes += species.size * 5;
      occupancies.push(group.slots.length);
      maxTreesPerChunk = Math.max(maxTreesPerChunk, group.slots.length);
    }
    trees += layout.length;
    chunks += groups.length;
  }
  occupancies.sort((a, b) => a - b);
  return { trees, chunks, estimatedBatchMeshes, maxTreesPerChunk, p95TreesPerChunk: occupancies[Math.min(occupancies.length - 1, Math.floor(occupancies.length * .95))] || 0 };
}

const baseline = collect(112);
const desktop = collect(foliage.treeChunkSize(false));
const coarse = collect(foliage.treeChunkSize(true));
assert.equal(desktop.trees, baseline.trees, 'desktop tuning preserves all generated tree slots');
assert.ok(desktop.chunks < baseline.chunks, 'desktop tuning reduces chunk group count');
assert.ok(desktop.estimatedBatchMeshes < baseline.estimatedBatchMeshes, 'desktop tuning reduces expected instanced batch objects');
assert.equal(coarse.trees, baseline.trees, 'coarse policy preserves all generated tree slots');
assert.ok(coarse.chunks < desktop.chunks, 'coarse policy uses fewer, larger chunk groups');

const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
assert.match(raft, /FOLIAGE\.treeChunkSize\(COARSE\)/, 'runtime selects the deterministic device-class chunk profile');
assert.match(raft, /treeChunkSize:FOLIAGE\.treeChunkSize\(COARSE\)/, 'runtime diagnostics expose the selected chunk size');
assert.match(startup, /f1194\.1=tree-chunk-render-tuning/, 'updated main runtime cache key prevents stale chunk sizes');

console.log('raft-f1194.1-tree-chunk-render-tuning: PASS', JSON.stringify({ baseline112: baseline, desktop120: desktop, coarse128: coarse }));
