'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const generatorSource = fs.readFileSync(path.join(root, 'game/raft/js/open-world-generator-core.js'), 'utf8');
const facadeSource = fs.readFileSync(path.join(root, 'game/raft/js/island-world-core.js'), 'utf8');
const streamingSource = fs.readFileSync(path.join(root, 'game/raft/js/open-world-streaming-core.js'), 'utf8');
const raftSource = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const IslandWorld = require('../game/raft/js/island-world-core.js');
const Streaming = require('../game/raft/js/open-world-streaming-core.js');

assert.match(generatorSource, /function nearbyInfiniteIslands\(/, 'all procedural archipelago formulas live in the dedicated generator module');
assert.match(generatorSource, /function treeLayout\(/, 'tree population and placement formulas are separated with world generation');
assert.match(generatorSource, /function floraLayout\(/, 'flora and understory population formulas are separated with world generation');
assert.match(generatorSource, /root\.RAFT_OPEN_WORLD_GENERATOR = api/);
assert.match(facadeSource, /root\.RAFT_ISLAND_WORLD = api/, 'legacy world namespace is retained through a compatibility facade');
assert.equal(IslandWorld, globalThis.RAFT_OPEN_WORLD_GENERATOR, 'Node/server callers keep the exact same world API');
const sampleGeneratedId = IslandWorld.nearbyInfiniteIslands(0, 18 * IslandWorld.INFINITE_CELL_SIZE, 30000, 30000)[0];
assert.ok(sampleGeneratedId > 15 && IslandWorld.getIsland(sampleGeneratedId)?.infinite, 'compatibility facade resolves generated islands');
assert.match(streamingSource, /function create\(options = \{\}\)/);
assert.match(streamingSource, /rangeX = Number\.isFinite\(options\.rangeX\) \? Math\.max\(0, options\.rangeX\) : 5200/);
assert.match(streamingSource, /rangeD = Number\.isFinite\(options\.rangeD\) \? Math\.max\(0, options\.rangeD\) : 5800/);
assert.match(streamingSource, /maxKeepDistance = Number\.isFinite\(options\.maxKeepDistance\) \? Math\.max\(100, options\.maxKeepDistance\) : 9000/);
assert.ok(startup.indexOf("'./js/open-world-generator-core.js?v=f1181-terrain-heightfield-geology&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-habitat&f1186=dense-jungle-canopy&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system") < startup.indexOf("'./js/island-world-core.js?v=f1150-modular-open-world'"), 'generator loads before the compatibility facade');
assert.ok(startup.indexOf("'./js/open-world-streaming-core.js?v=f1158-adaptive-stream-budget'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"), 'streaming manager loads before gameplay');
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/, 'auth loader cache key is bumped');
assert.match(raftSource, /openWorldStreaming=window\.RAFT_OPEN_WORLD_STREAMING\?\.create/);
assert.match(raftSource, /const ensureInfiniteIslands=\(\)=>\{const profile=ROE\?\.state\?\.\(\)\.tier/);
assert.match(raftSource, /openWorldStreaming\.setBudget/);
const prewarm = raftSource.split('window.RAFT_VISUAL_ASSETS=Object.freeze(')[1]?.split('});')[0] || '';
assert.match(prewarm, /window\.ISX/);
assert.doesNotMatch(prewarm, /\bIS\.length\b/, 'shader prewarm does not access the other IIFE private IS variable');
assert.match(raftSource, /runtimeIslands=Array\.isArray\(window\.ISX\)\?window\.ISX:\[\]/);

const records = new Map([
  [101, { index:101, infinite:true, x:0, distance:1000 }],
  [102, { index:102, infinite:true, x:100, distance:1100 }],
  [103, { index:103, infinite:true, x:200, distance:1200 }],
  [201, { index:201, infinite:true, x:0, distance:9000 }]
]);
let center = { x:0, d:1000 };
let wanted = [101, 102, 103];
const loaded = [{ index:0, infinite:false }];
const created = [], disposed = [];
const manager = Streaming.create({
  world: {
    DEFAULT_SEED: 77,
    nearbyInfiniteIslands() { return wanted.slice(); },
    getIsland(id) { return records.get(id) || null; }
  },
  getCenter: () => center,
  getLoaded: () => loaded,
  isLoaded: id => loaded.some(item => item.index === id),
  createIsland(id, info) { created.push([id, info]); loaded.push({ index:id, infinite:true }); },
  disposeIsland(id) { const index = loaded.findIndex(item => item.index === id); if (index < 0) return false; loaded.splice(index, 1); disposed.push(id); return true; },
  intervalMs: 850, maxAddPerTick: 1, maxKeepDistance: 5200, maxLoaded: 4
});
assert.equal(manager.update(0).created, 1, 'first update creates one island without a frame spike');
assert.equal(manager.update(100).skipped, true, 'stream updates are throttled');
assert.equal(manager.update(900).created, 1, 'next update advances the queued islands');
assert.equal(manager.queuedCount, 1, 'remaining nearby island stays queued');
wanted = [201]; center = { x:0, d:9000 };
const moved = manager.update(1800);
assert.ok(disposed.includes(101) && disposed.includes(102), 'distant streamed islands are released');
assert.equal(moved.created, 1, 'newly visited region starts streaming');
assert.ok(loaded.some(item => item.index === 201), 'new region island appears in loaded world');
assert.ok(manager.totals.failures === 0, 'scheduler records no callback failures');

assert.ok(packageJson.scripts.test.includes('tests/raft-open-world-modules.test.js'), 'new modular open-world regression runs in npm test');
console.log('raft-open-world-modules: PASS (generator split, compatibility facade, streaming scheduler, shader-prewarm scope regression)');
