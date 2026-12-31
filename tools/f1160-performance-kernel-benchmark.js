'use strict';
// Reproducible CPU microbenchmark for the distance-threshold kernel used by tree LOD.
// This does not measure renderer/GPU time or whole-game FPS.
const { performance } = require('node:perf_hooks');
const assert = require('node:assert/strict');
let seed = 0x12345678;
const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
const POINT_COUNT = 30000, PASSES = 4;
const points = Array.from({ length: POINT_COUNT }, () => [random() * 3000 - 1500, random() * 80 - 40, random() * 3000 - 1500]);
const camera = [38, 8, -24];
const ranges = [58, 260, 520, 1200], rangeSq = ranges.map(value => value * value);
function oldKernel() {
  let count = 0;
  for (let pass = 0; pass < PASSES; pass++) for (const p of points) {
    const distance = Math.hypot(p[0] - camera[0], p[1] - camera[1], p[2] - camera[2]);
    for (const limit of ranges) if (distance <= limit) count++;
  }
  return count;
}
function optimizedKernel() {
  let count = 0;
  for (let pass = 0; pass < PASSES; pass++) for (const p of points) {
    const dx = p[0] - camera[0], dy = p[1] - camera[1], dz = p[2] - camera[2];
    const distanceSq = dx * dx + dy * dy + dz * dz;
    for (const limitSq of rangeSq) if (distanceSq <= limitSq) count++;
  }
  return count;
}
oldKernel(); optimizedKernel();
const oldTimes = [], optimizedTimes = [];
let checksum = 0;
for (let sample = 0; sample < 5; sample++) {
  let start = performance.now(); const oldValue = oldKernel(); oldTimes.push(performance.now() - start);
  start = performance.now(); const optimizedValue = optimizedKernel(); optimizedTimes.push(performance.now() - start);
  assert.equal(optimizedValue, oldValue, 'optimized kernel must preserve threshold decisions');
  checksum = optimizedValue;
}
const median = values => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];
const oldMedian = median(oldTimes), optimizedMedian = median(optimizedTimes);
const treeRecords = 2000, uniqueLodMeshes = 12;
console.log(JSON.stringify({
  benchmark: 'distance-kernel-only', node: process.version, pointCount: POINT_COUNT, passes: PASSES,
  thresholds: ranges.length, decisions: POINT_COUNT * PASSES * ranges.length,
  medianMs: { hypot: +oldMedian.toFixed(3), squared: +optimizedMedian.toFixed(3) },
  speedup: +(oldMedian / optimizedMedian).toFixed(2), checksum,
  instanceBufferDirtyMarks: {
    treeRecords, uniqueLodMeshes,
    oldNeedsUpdateAssignments: treeRecords * uniqueLodMeshes,
    newNeedsUpdateAssignments: uniqueLodMeshes,
    reductionFactor: treeRecords
  },
  caveat: 'CPU microbenchmark and deterministic setter-call accounting only; not rendered FPS or GPU timing.'
}, null, 2));
