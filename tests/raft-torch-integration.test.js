'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');

assert.ok(startup.indexOf("'./js/torch-core.js'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"),
  'helper obor dimuat sebelum gameplay Raft');
assert.match(raft, /obor\s*:/, 'inventaris/nama item mencakup obor');
assert.match(raft, /RAFT_TORCH\.recipe\.cost/, 'resep Crafting memakai metadata helper');
assert.match(raft, /dryRackM,torchM\]/, 'model obor terdaftar sebagai model bangunan');
assert.match(raft, /B\.push\(RAFT_TORCH\.building\)/, 'obor terdaftar di katalog bangunan');
assert.match(raft, /BI\.push\('obor'\)/, 'id bangunan sejajar dengan katalog model');
assert.match(raft, /p\.light\s*=\s*o\.userData\.torchLight/, 'PointLight diikat saat pemasangan dan restore');
assert.match(raft, /RAFT_TORCH\.lightIntensity\(tod\)/, 'cahaya mengikuti waktu dalam game');
assert.match(raft, /props:props\.map\(p=>\(\{[^}]*t:p\.t/s, 'tipe bangunan ikut tersimpan');

console.log('raft-torch-integration: 9 pemeriksaan lulus');
