'use strict';
const assert = require('node:assert/strict');
const WORLD = require('../game/raft/js/world-state-core.js');
const fs = require('node:fs');
const path = require('node:path');
const raftSource = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const raftHtml = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');
const startup = fs.readFileSync(path.join(__dirname, '../game/raft/js/startup-auth.js'), 'utf8');

const base = {
  cells: ['0,0'], floors: ['0,0'], decks: [], fences: [],
  props: [{ t: 13, k: '0,0', x: 0, z: 0, storage: { kayu: 2 } }],
  rg: { antena: 1 }
};
const signature = WORLD.signature(base);
assert.notEqual(WORLD.signature({ ...base, props: [{ ...base.props[0], storage: { kayu: 3 } }] }), signature,
  'perubahan isi peti harus mengubah signature');
assert.notEqual(WORLD.signature({ ...base, decks: [{ k: '0,0', level: 2 }] }), signature, 'perubahan dek tingkat dua harus mengubah signature');
assert.notEqual(WORLD.signature({ ...base, props: [{ ...base.props[0], level: 1 }] }), signature, 'level bangunan harus mengubah signature');
assert.notEqual(WORLD.signature({ ...base, props: [{ ...base.props[0], cook: { out: 'air', remaining: 15 } }] }), signature,
  'perubahan proses stasiun harus mengubah signature');
assert.equal(WORLD.signature(base), WORLD.signature({
  rg: { antena: 1 }, props: [{ z: 0, x: 0, k: '0,0', storage: { kayu: 2 }, t: 13 }],
  fences: [], floors: ['0,0'], decks: [], cells: ['0,0']
}), 'perbedaan urutan key objek tidak boleh mengubah signature');

const existing = [{ t: 13, k: '0,0', x: 0, z: 0, storage: { kayu: 8 }, cook: { out: 'air', remaining: 10 } }];
const incoming = [{ t: 13, k: '0,0', x: 0, z: 0, storage: { kayu: 1 }, cook: null }];
const merged = WORLD.mergeMissingProps(incoming, existing);
assert.deepEqual(merged[0].storage, { kayu: 1 }, 'snapshot server harus menang untuk isi peti yang dikirim');
assert.equal(merged[0].cook, null, 'nilai null eksplisit dari server harus tetap menang');
const legacy = WORLD.mergeMissingProps([{ t: 13, k: '0,0', x: 0, z: 0 }], existing);
assert.deepEqual(legacy[0].storage, { kayu: 8 }, 'legacy snapshot boleh memakai data lokal hanya bila field hilang');
assert.deepEqual(legacy[0].cook, { out: 'air', remaining: 10 });
assert.equal(Object.hasOwn(incoming[0], 'job'), false, 'input tidak dimutasi');
assert.equal(Object.hasOwn(merged[0], 'job'), false, 'field yang tidak diketahui tidak ditambahkan');
assert.equal(existing[0].storage.kayu, 8, 'data existing tidak dimutasi');
assert.deepEqual(WORLD.mergeMissingProps([], existing), []);
const engineMerged = WORLD.mergeMissingProps([{ t: 26, x: 1, z: 0 }], [{ t: 26, x: 1, z: 0, fuel: 123 }]);
assert.equal(engineMerged[0].fuel, 123, 'legacy snapshot keeps server-owned engine fuel only when the incoming field is absent');
assert.match(raftSource, /const hs=\(\)=>\{const w=wsn\(\);w\.props=\(w\.props\|\|\[\]\)\.map\(p=>\{const q=\{\.\.\.p\};for\(const key of \['storage','crop','job','dryJob','cook','tank','fuel'\]\)delete q\[key\];return q\}\);return RAFT_WORLD_STATE\.signature\(w\)\}/, 'hash snapshot mengecualikan timer dan state item yang dikuasai server agar tidak memicu broadcast rakit berulang');
assert.match(raftSource, /w\.props=RAFT_WORLD_STATE\.mergeMissingProps\(w\.props\|\|\[\],props\)/, 'snapshot remote diperlakukan sebagai sumber utama');
assert.doesNotMatch(raftSource, /if\(o\[k\]!==undefined\)p\[k\]=o\[k\]/, 'state lokal lama tidak menimpa state server');
assert.match(raftHtml, /startup-auth\.js/, 'bootstrap auth mengendalikan urutan modul');
const moduleOrder = Array.from(startup.matchAll(/[\"'](\.\/js\/[^\"']+|\.\/assets\/vendor\/[^\"']+|\.\/shaders\/[^\"']+)[\"']/g), m => m[1]);
assert.ok(moduleOrder.indexOf('./js/world-state-core.js') < moduleOrder.indexOf('./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'), 'helper dimuat sebelum gameplay');

assert.match(raftSource, /decks:\[\.\.\.decks\]/, 'save dunia menyimpan dek lantai dua');
assert.match(raftSource, /level:p\.level\|\|0/, 'save dunia menyimpan level bangunan');
console.log('world-state-core: 17 pemeriksaan lulus');
