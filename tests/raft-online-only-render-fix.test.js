'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

assert.match(html, /window\.RAFT_REQUIRE_ONLINE=true/, 'halaman Raft harus mendeklarasikan mode online wajib sebelum script game');
assert.match(server, /window\.RAFT_REQUIRE_ONLINE=true;window\.MP=1/, 'server harus menyuntikkan penanda online wajib dan multiplayer');
assert.match(raft, /Mode Offline Dinonaktifkan/, 'akses HTML statis harus diblokir dengan informasi yang jelas');
assert.match(raft, /function startGame\(\)\{wasInWater=false;swimDepth=\.45;dive=0;if\(window\.RAFT_REQUIRE_ONLINE&&!\(/, 'startGame harus mereset status renang lalu menolak sesi tanpa koneksi server aktif');
assert.match(raft, /enteringWorld=true;joined=true;worldLoading\.show[\s\S]*if\(!startGameDeferred\(\)\)throw[\s\S]*if\(!await loadGameProgressive\(d,/, 'server session harus authoritative dan entry/load berlangsung progresif sebelum pemain masuk');
assert.match(raft, /joined=false;paused=true;menu=true/, 'simulasi harus dijeda saat koneksi server putus');
assert.match(raft, /if\(started\)\{joined=true;paused=false;menu=false;ov\.remove\(\)/, 'reconnect berhasil harus membuka overlay dan melanjutkan sesi');
assert.doesNotMatch(raft, /smoothstep\(\.45,-\.05,s\.y\)/, 'shader tidak boleh memakai smoothstep dengan edge terbalik');
assert.match(raft, /1\.-smoothstep\(-\.05,\.45,s\.y\)/, 'transisi warna langit harus menggunakan edge berurutan');
assert.match(raft, /catch\(e\)\{reportRaftFrameError\('simulation',e\)\}/, 'error simulasi tidak boleh menghentikan render loop');
assert.match(raft, /catch\(e\)\{reportRaftFrameError\('Babylon native render',e\)\}/, 'error diagnostik harus mengikuti backend Babylon native');
assert.match(raft, /webglcontextlost/, 'konteks WebGL yang hilang harus dideteksi');
assert.match(raft, /webglcontextrestored/, 'pemulihan konteks WebGL harus memaksa material diperbarui');

assert.match(raft, /shark\.userData\.attackBlend=/, 'blend serangan hiu harus tersimpan pada userData dalam scope simulasi');
assert.doesNotMatch(raft, /let sharkAttackBlend=0/, 'deklarasi blend hiu yang berada di scope terpisah tidak boleh dipakai');
assert.match(server, /radius = 10 \+ Math\.random\(\) \* 16/, 'loot laut harus muncul pada radius yang lebih dekat agar terlihat dari rakit');
assert.match(pkg.scripts.test, /raft-online-only-render-fix\.test\.js/, 'tes baru harus terhubung ke npm test');
console.log('raft-online-only-render-fix: offline entry blocked, online session gate, disconnect pause/reconnect, shader edge order and render diagnostics PASS');
