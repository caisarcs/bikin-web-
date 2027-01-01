'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const PLAYER = require('../game/raft/js/player-state-core.js');
const VALIDATION = require('../game/raft/js/server-validation-core.js');
const source = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const html = fs.readFileSync('game/raft/index.html', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');

const save = {
  version: 3, savedAt: 123, difficulty: 'Normal',
  inventory: { kayu: 5, plastik: 2 }, gear: { kapak: true }, researched: { kayu: true },
  status: { hp: 90, f: 70, w: 80, venom: 3 }, hotbar: ['hook', 'kapak', null, null, null], selected: 1,
  player: { x: 1, y: 2, z: 3 }, time: { tm: 10 }, cells: ['0,0'], props: []
};
const projected = PLAYER.snapshot(save);
assert.deepEqual(projected, {
  inventory: { kayu: 5, plastik: 2 }, gear: { kapak: true }, researched: { kayu: true },
  status: { hp: 90, f: 70, w: 80 }, hotbar: ['hook', 'kapak', null, null, null], selected: 1, difficulty: 'Normal'
}, 'snapshot profil hanya mengirim bidang yang disimpan server');
const wornSave = { ...save, durability: { kapak: 120 } };
const wornProfile = PLAYER.snapshot(wornSave);
assert.deepEqual(wornProfile.durability, { kapak: 120 }, 'durability alat ikut tersinkron saat ada di save baru');
assert.equal(VALIDATION.isPlayerState(wornProfile), true, 'profil dengan durability diterima server');
assert.equal(VALIDATION.isPlayerState(projected), true, 'hasil proyeksi diterima validator server');
assert.deepEqual(projected.status, { hp: 90, f: 70, w: 80 }, 'efek racun lokal tidak merusak sinkronisasi status HP multiplayer');
projected.inventory.kayu = 999;
assert.equal(save.inventory.kayu, 5, 'snapshot tidak berbagi referensi dengan save lokal');
assert.equal(PLAYER.snapshot(null), null, 'input kosong ditolak dengan null');
assert.match(source, /const\s+pers\s*=\s*\(\)\s*=>\s*RAFT_PLAYER_STATE\.snapshot\(saveData\(\)\)/,
  'klien menyediakan fungsi pers yang dipakai timer dan pagehide');
assert.match(source, /send\(\{t:'P',me:pers\(\)\}\)/,
  'profil dikirim pada jalur penyimpanan periodik');
assert.match(html, /startup-auth\.js/, 'gerbang autentikasi memulai urutan modul game');
const moduleOrder = Array.from(startup.matchAll(/['"](\.\/js\/[^'"]+|\.\/assets\/vendor\/[^'"]+|\.\/shaders\/[^'"]+)['"]/g), m => m[1]);
assert.ok(moduleOrder.indexOf('./js/player-state-core.js') < moduleOrder.indexOf('./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'),
  'helper profil dimuat sebelum kode gameplay');
console.log('player-state-core: 10 pemeriksaan lulus');
