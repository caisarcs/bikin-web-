'use strict';
// Reproducible deterministic layout/batching comparison; this is not a GPU/FPS benchmark.
const foliage = require('../game/raft/js/foliage-core.js');
const world = require('../game/raft/js/island-world-core.js');
const sizes = [80, 96, 104, 112, 120, 128];

for (const size of sizes) {
  let trees = 0, chunks = 0, estimatedBatchMeshes = 0, weightedRadius = 0, maxTreesPerChunk = 0;
  const occupancy = [];
  for (let island = 0; island < 16; island++) {
    const layout = world.treeLayout(island);
    for (const chunk of foliage.createTreeChunks(layout, size)) {
      const count = chunk.slots.length;
      const species = new Set(chunk.slots.map(slot => layout[slot].species || 'palm'));
      trees += count; chunks++; occupancy.push(count);
      estimatedBatchMeshes += species.size * 5;
      weightedRadius += chunk.radius * count;
      maxTreesPerChunk = Math.max(maxTreesPerChunk, count);
    }
  }
  occupancy.sort((a, b) => a - b);
  const p95 = occupancy[Math.min(occupancy.length - 1, Math.floor(occupancy.length * .95))] || 0;
  process.stdout.write(JSON.stringify({
    chunkSize: size,
    trees,
    chunks,
    averageTreesPerChunk: Number((trees / Math.max(1, chunks)).toFixed(2)),
    p95TreesPerChunk: p95,
    maxTreesPerChunk,
    estimatedInstancedBatchMeshes: estimatedBatchMeshes,
    treeWeightedAverageChunkRadius: Number((weightedRadius / Math.max(1, trees)).toFixed(2))
  }) + '\n');
}
