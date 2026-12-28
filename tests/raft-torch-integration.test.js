'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const html = fs.readFileSync('game/raft/index.html', 'utf8');

const torchAt = html.indexOf('./js/torch-core.js?v=f1130-recipe-init-order');
const recipesAt = html.indexOf('./js/item-recipes-core.js?v=f1130-recipe-init-order');
const raftAt = html.indexOf('./js/raft.js?v=f1156-world-space-hook-rope-ocean-glint-honey-deck');
assert.ok(torchAt >= 0 && recipesAt > torchAt && raftAt > recipesAt,
  'torch-core harus dimuat sebelum item-recipes-core dan kedua helper sebelum raft.js');
assert.equal((html.match(/torch-core\.js/g) || []).length, 1,
  'torch-core harus dimuat tepat satu kali di browser');

// Reproduce the exact browser-global initialisation sequence in one realm.
const browserContext = { window: {} };
for (const file of [
  'game/raft/js/items.js',
  'game/raft/js/item-system-core.js',
  'game/raft/js/torch-core.js',
  'game/raft/js/item-recipes-core.js'
]) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), browserContext, { filename: file });
}
assert.equal(browserContext.window.RAFT_ITEM_RECIPES.find('obor').id, 'obor',
  'katalog resep browser harus terinisialisasi, termasuk resep obor');
assert.deepEqual({ ...browserContext.window.RAFT_ITEM_SYSTEM.recipes().obor.cost }, { kayu: 3, daun: 2, plastik: 1 },
  'resep obor harus terdaftar ke ItemSystem sebelum gameplay');
assert.match(raft, /obor\s*:/, 'inventaris/nama item mencakup obor');
assert.match(raft, /RAFT_TORCH\.recipe\.cost/, 'resep Crafting memakai metadata helper');
assert.match(raft, /dryRackM,torchM\]/, 'model obor terdaftar sebagai model bangunan');
assert.match(raft, /B\.push\(RAFT_TORCH\.building\)/, 'obor terdaftar di katalog bangunan');
assert.match(raft, /BI\.push\('obor'\)/, 'id bangunan sejajar dengan katalog model');
assert.match(raft, /p\.light\s*=\s*o\.userData\.torchLight/, 'PointLight diikat saat pemasangan dan restore');
assert.match(raft, /RAFT_TORCH\.lightIntensity\(tod\)/, 'cahaya mengikuti waktu dalam game');
assert.match(raft, /props:props\.map\(p=>\(\{[^}]*t:p\.t/s, 'tipe bangunan ikut tersimpan');

console.log('raft-torch-integration: browser dependency order + recipe registration + torch integration PASS');
