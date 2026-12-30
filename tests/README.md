# tests

- `graphics-core.test.js` — tes unit F1 untuk preset, validasi, migrasi, pembatas FPS, dan resolusi adaptif: `node tests/graphics-core.test.js` (124 pemeriksaan).
- `device-profiles.test.js` — tes unit F2 untuk skor kemampuan perangkat, fallback, empat profil, dan migrasi v2/v3/v4→v5 dengan pemulihan render distance: `node tests/device-profiles.test.js`.
- `browser/` — skrip integrasi. Dependensi **tidak** dipasang di proyek; pasang di folder sementara:
  `mkdir /tmp/browser && cd /tmp/browser && npm init -y && npm i puppeteer-core@23 @sparticuz/chromium@131 ws@8`,
  lalu jalankan dengan `NODE_PATH=/tmp/browser/node_modules node tests/browser/<skrip>` (butuh `mkdir -p /tmp/shots`).
  - `f0-test.js` — rute lama/baru, aset, protokol WebSocket multiplayer (2 klien). `HTTP_ONLY=1` = hanya bagian ini. Server Node proyek di `127.0.0.1:3998`.
  - `f1-test.js A|B` — integrasi grafis di browser: A = error vs baseline, semua preset, panel Kustom, penyimpanan, migrasi; B = FPS limit, dispose, multiplayer klien game nyata, adaptif, kebocoran, layar sentuh. Env: `RAFT_URL`, `RAFT_WS`, `SMOKE=1`.
  - `f1-hud.js` — HUD dan panel: overlap dan terpotong pada 5 skenario layar. `f1-test.js` juga memeriksa profil F2 dan migrasi v5.
  - `f1-mini.js` — scene mini r128: pantulan cube, kompilasi shader bump+env+soft shadow, dispose di resource GPU.
- Catatan: Chromium headless memakai SwiftShader (renderer software, 1 core). Hasilnya **bukan** performa GPU. Server statis Python hanya tambahan (baseline dan skenario lokal).

- `raft-island-scope.test.js` — memastikan penebangan pohon dan lookup peti memakai `window.ISX`, serta tidak ada listener mouse kiri yang bentrok.
- `raft-tree-controls.test.js` — memastikan akses senjata antar-scope aman, `H`/tombol 🪓 terpisah untuk menebang, dan `F` tetap menyerang.
- `raft-demolition.test.js` — memastikan Mode Bongkar, refund bahan/isi peti, proteksi fondasi dan proses aktif, referensi mesh saat restore, serta geometri dibersihkan tanpa membuang material bersama.
- `torch-core.test.js` — resep obor, katalog bangunan, dan intensitas malam/siang.
- `raft-torch-integration.test.js` — kontrak integrasi helper, inventaris, crafting, model, pemasangan, restore, dan save.
- `three-fallback.test.js` — sintaks fallback dan dua jalur pemuatan (Three lokal tersedia/tidak tersedia).
- `block-blast-drag-ui.test.js` — kontrak UI 8×8, pointer drag, ghost sesuai ukuran papan, animasi penempatan/clear/combo/rack/skor, dan reduced motion.
- `npm test` menjalankan seluruh tes otomatis yang tersedia.

- `world-state-core.test.js` — signature snapshot dunia mencakup isi peti/proses dan merge snapshot server yang kompatibel dengan payload lama.
- `server-validation-core.test.js` — validasi tipe objek rakit, koordinat, simpanan stasiun, profil pemain, dan nilai batas.
- `persistence-core.test.js` — penggantian JSON atomik, kegagalan write/rename, dan pembersihan file sementara.
- `websocket-frame-core.test.js` — masking wajib, reserved bits, opcode, fragment, control frames, UTF-8, dan batas payload.
- `server-integration.test.js` — start server terisolasi (`RAFT_DATA_DIR` temp), join dua klien, ping/pong, satu chat satu broadcast, validasi W/P, serta flush langsung saat SIGTERM.

- `player-state-core.test.js` — memastikan snapshot profil multiplayer yang dikirim tiap 12 detik/pagehide tersedia, hanya memuat field yang disimpan server, dan tidak berbagi referensi dengan save lokal.


## F6 — Survival core

- `survival-core.test.js` (24 checks) checks status normalization, old-save defaults, food effects, hunger/thirst damage, HP recovery, stamina drain/recovery, and fainting.
- `raft-survival-integration.test.js` (19 checks) checks browser script order, the fourth HUD bar, hold-to-sprint control, timed meat cooking, and save/server compatibility contracts.
- `server-validation-core.test.js` (24 checks) accepts legacy profiles with `hp/f/w` and new profiles with optional `s`, while rejecting out-of-range stamina.


## F8 — World & exploration

- `island-world-core.test.js` — deterministic 16-entry legacy campaign catalogue plus coordinate-driven generated islands, biome terrain, and stable tree layouts.
- `multiplayer-security-core.test.js` — validates both legacy campaign island radii and generated island coordinates/travel distance, including server-side island admission.
- `server-integration.test.js` — checks the 48-cache state in multiplayer welcome, server-side cache proximity/reward/one-time claim, broadcast to a second player, discovery restricted to the island currently occupied, and persistence through immediate shutdown.
- `npm test` includes the F8 checks and the existing F0–F7 regression suite.

## F11.8 — Navigasi, peta, rakit kedua, dan kemudi

- `navigation-core.test.js` — helper navigasi murni: batas haluan, belok kiri/kanan, luruskan ke pulau tujuan, dan posisi marker peta.
- `raft-navigation.test.js` — integrasi tombol/panel peta, hadiah peta setelah Menara Radio, simpan/muat course, kendali layar sentuh dan keyboard, sinkronisasi host, validasi tipe rakit kedua, serta ikon bangunan pada palu.

## Bagian 1 — Audit & stabilisasi F11.14
- `persistence-core.test.js` — pembacaan JSON valid/missing/corrupt, fallback hanya untuk ENOENT, error izin, atomic write, cleanup, dan penolakan nama file traversal.
- `server-data-integrity.test.js` — proses server harus berhenti aman untuk lima kasus save rusak/tidak valid dan mempertahankan byte file asli.
- `raft-global-scope.test.js` — memastikan helper kanvas `rim`, `sil`, dan `sg` dideklarasikan lokal, bukan implicit globals.
- `server-integration.test.js` — tambahan Bagian 1: request HTTP terkompresi Brotli ditolak HTTP 415 sebelum parser JSON; selebihnya menjalankan regresi HTTP/WebSocket dan multiplayer.

## Bagian 2 — Item, material, loot, dan crafting
- `item-system-core.test.js` — integritas metadata 95 item, ID legacy, kategori, kelangkaan/kualitas dasar, stack split, kapasitas berat, pickup/drop, transfer peti, crafting, durability, loot lingkungan deterministik, dan normalisasi inventaris save lama.
- `server-validation-core.test.js` — tambahan Bagian 2: ID item tak dikenal ditolak pada inventaris, perlengkapan, hotbar, peti, dan hasil proses; durability tervalidasi.
- `player-state-core.test.js` — tambahan Bagian 2: durability opsional ikut tersinkron tanpa mengubah kontrak profil/save lama.
- `npc-trade-core.test.js` — tambahan penawaran barter bunga, madu, dan wol; seluruh hadiah tetap melalui validasi item katalog.
- `raft-interaction-ui.test.js` — tambahan Bagian 2: sprite drop item, penyimpanan ID/kuantitas, restore, dan pickup kembali dengan kail.

## F11.19 — Awan cuaca dan shader preloader
- `raft-weather-clouds.test.js` — memastikan cabang awan low-cost dan desktop membaca cloud coverage, hujan, kabut, dan angin; semua profil cuaca lama tetap tersedia dan source GLSL bebas interpolasi JS.
- `raft-shader-preloader.test.js` — menguji markup dan urutan script loading, penggunaan `WebGLRenderer.compile` r128, pemeriksaan diagnosa, render pemanasan, penundaan loop utama, serta kegagalan dan retry.

## F11.49 — Procedural Infinite Open-World Archipelago

- `infinite-archipelago.test.js` — verifies stable coordinate-paired island IDs, broad safe-integer world bounds, deterministic climate/terrain/tree/rock/flora/understory generation, 260-island sample coverage, harvestable slots, and multiplayer authority on generated islands.
- `raft-infinite-open-world.test.js` — verifies nearby-only island streaming, foliage attach/detach, stable ID lookup, free-sailing transition after the campaign, and dynamic harvest persistence/validation wiring.
- `navigation-core.test.js`, `raft-navigation.test.js`, and `raft-five-island-phase.test.js` also cover expanded exploration bounds while preserving the original campaign spine.
