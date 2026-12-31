'use strict';
const assert = require('node:assert/strict');
const Streaming = require('../game/raft/js/open-world-streaming-core.js');

const records = new Map();
for (let id = 0; id < 12; id++) records.set(id, { id, x: id * 10, distance: id * 12, infinite: true });
const loaded = [];
const world = {
  DEFAULT_SEED: 99,
  nearbyInfiniteIslands() { return Array.from(records.keys()); },
  getIsland(id) { return records.get(id) || null; }
};
const controller = Streaming.create({
  world,
  getCenter: () => ({ x: 0, d: 0 }),
  getLoaded: () => loaded,
  isLoaded: id => loaded.some(row => row.index === id),
  createIsland(id, info) { loaded.push({ index: id, infinite: true, info }); },
  disposeIsland(id) { const at = loaded.findIndex(row => row.index === id); if (at < 0) return false; loaded.splice(at, 1); return true; },
  intervalMs: 850,
  maxLoaded: 40,
  maxAddPerTick: 1
});
assert.deepEqual(controller.budgetState(), { intervalMs: 850, maxLoaded: 40, maxAddPerTick: 1 });
const first = controller.update(1000);
assert.equal(first.created, 1, 'streamer preserves the one-island creation budget');
assert.equal(loaded.length, 1);
assert.equal(controller.update(1100).skipped, true, 'adaptive interval throttles repeat scans');
const updated = controller.setBudget({ intervalMs: 1250, maxLoaded: 28, maxAddPerTick: 2 });
assert.deepEqual(updated, { intervalMs: 1250, maxLoaded: 28, maxAddPerTick: 2 });
assert.equal(controller.update(2000).skipped, true, 'larger budget interval prevents a scan before its new cadence');
const second = controller.update(2300);
assert.equal(second.created, 2, 'the streaming manager obeys the new bounded add budget');
assert.equal(loaded.length, 3);
const clamped = controller.setBudget({ intervalMs: 10, maxLoaded: 1000, maxAddPerTick: 10 });
assert.deepEqual(clamped, { intervalMs: 250, maxLoaded: 64, maxAddPerTick: 3 }, 'runtime budget clamps untrusted numeric inputs');
console.log('raft-streaming-budget: PASS (adaptive cadence, bounded island creation, loaded cap and input clamps)');
