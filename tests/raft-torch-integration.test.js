'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');

assert.ok(startup.indexOf("'./js/torch-core.js'") < startup.indexOf("'./js/raft.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles'"),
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
