'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const World = require('../game/raft/js/open-world-generator-core.js');
const Forest = require('../game/raft/js/forest-ecosystem-core.js');

assert.equal(Object.keys(Forest.PROFILES).length, 9, 'every supported biome receives an ecology profile');
assert.equal(Forest.layout(-1).counts.ferns, 0, 'invalid island IDs return safe empty layouts');
assert.equal(Forest.layout(Number.MAX_SAFE_INTEGER).counts.saplings, 0, 'unknown procedural islands return safe empty layouts');

const ids = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15];
for (const id of ids) {
  const island = World.getIsland(id);
  const beforeTrees = World.treeLayout(id);
  const beforeFlora = World.floraLayout(id);
  const layout = Forest.layout(id);
  const repeated = Forest.layout(id);
  const coarse = Forest.layout(id, { coarse: true });
  assert.deepEqual(layout, repeated, `island ${id}: forest ecology must be deterministic`);
  assert.equal(layout.biome, island.biome);
  assert.ok(layout.zones.length >= 1 && layout.zones.length <= 18);
  assert.ok(layout.ferns.length <= 360 && layout.saplings.length <= 120 && layout.roots.length <= 100, 'vegetation counts must stay bounded');
  assert.ok(coarse.ferns.length <= layout.ferns.length && coarse.saplings.length <= layout.saplings.length && coarse.roots.length <= layout.roots.length,
    'coarse-device ecology must not exceed the full population');
  for (const point of [...layout.ferns, ...layout.saplings, ...layout.roots]) {
    assert.ok(World.isLand(id, point.x, point.z), `island ${id}: decorative vegetation must stay on land`);
    assert.ok(Number.isFinite(point.y) && Math.abs(point.y - (World.terrainHeight(id, point.x, point.z) + .035)) < .002,
      `island ${id}: decorative vegetation follows procedural terrain height`);
    assert.ok(['dense', 'medium', 'open'].includes(point.zone));
  }
  assert.deepEqual(World.treeLayout(id), beforeTrees, 'forest layer generation cannot change authoritative tree slots');
  assert.deepEqual(World.floraLayout(id), beforeFlora, 'forest layer generation cannot change gatherable flora slots');
  assert.ok(layout.canopyBands.emergent + layout.canopyBands.canopy + layout.canopyBands.subcanopy === beforeTrees.length,
    'vertical canopy band diagnostics must account for every original tree');
}

const mangrove = Forest.layout(3);
assert.ok(mangrove.roots.length >= 20, 'mangrove ecology should include visible pneumatophore root accents');
assert.ok(mangrove.ferns.some(row => row.type === 'mangrove' || row.type === 'fern'));
const lush = Forest.layout(2);
assert.ok(lush.ferns.length >= 150 && lush.saplings.length >= 30, 'lush islands should have layered understory and saplings');
assert.ok(lush.zones.some(row => row.kind === 'dense') && lush.zones.some(row => row.kind === 'open'), 'forest zone layouts need canopy-density variation');
assert.notDeepEqual(Forest.layout(2, { seed: World.DEFAULT_SEED + 1 }), lush, 'changing world seed should change ecology placement');

const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
assert.ok(startup.indexOf("'./js/forest-ecosystem-core.js?v=f1154-layered-forest-ecosystem'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"),
  'forest ecology core must load before the main game renderer');
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/, 'browser bootstrap cache must be refreshed');
assert.match(raft, /FOREST_ECOSYSTEM\?\.layout\?\.\(k,\{coarse:COARSE\}\)/, 'island renderer must attach deterministic ecology');
assert.match(raft, /raftForestLayer='understory'/);
assert.match(raft, /raftForestLayer='sapling'/);
assert.match(raft, /raftForestLayer='mangrove-roots'/);
assert.match(raft, /RAFT_FOREST_ECOSYSTEM_DIAGNOSTICS/);
console.log('PASS — F11.54 biome ecology, deterministic forest zones, emergent/canopy/subcanopy diagnostics, fern understory, saplings, mangrove roots, coarse-device budgets, terrain placement, cache busting and harvest-slot preservation.');
