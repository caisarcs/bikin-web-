'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const startupCacheKey = 'f1181-terrain-heightfield-geology&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events';
const raftCacheKey = 'f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events';

assert.match(html, new RegExp(`startup-auth\\.js\\?v=${startupCacheKey}`),
  'HTML entrypoint must request the updated startup loader');
assert.match(startup, new RegExp(`raft\\.js\\?v=${raftCacheKey}`),
  'startup loader must request the patched raft runtime');
assert.doesNotMatch(startup, /raft\.js\?v=f1175-mali-gpu-optimization/,
  'the stale F11.75 raft.js cache key must not remain in the loader');
assert.match(raft, /globalThis\.vesselLocalToWorldPoint\s*=\s*function\s+vesselLocalToWorldPoint/,
  'vessel coordinate helper must be visible from the outer classic-script scope');
assert.match(raft, /function\s+drawRope\s*\(/,
  'the existing hook-rope renderer must remain present');
assert.match(raft, /function\s+hookStep\s*\(/,
  'the existing hook simulation must remain present');
assert.match(raft, /hookStep\(dt,tm\)/,
  'the main simulation loop must continue updating the hook');

console.log('raft-f1175-2-cache-busting: 7 pemeriksaan lulus');
