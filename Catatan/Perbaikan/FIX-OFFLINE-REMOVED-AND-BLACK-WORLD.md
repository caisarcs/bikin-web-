# Hotfix — mode offline dinonaktifkan dan diagnostik dunia hitam

Tanggal: 27 Desember 2026
Basis: `proyek-F11.14-item-render-visibility.zip`

## Permintaan

- Memperbaiki tampilan dunia 3D hitam sementara HUD masih berjalan.
- Menonaktifkan jalur bermain offline/single-player; Raft hanya dapat dimainkan melalui server multiplayer.

## Perubahan

### Renderer dan shader

- Membetulkan `smoothstep` shader langit yang memakai edge terbalik (`.45, -.05`). GLSL menyatakan hasil `smoothstep` tidak terdefinisi ketika `edge0 >= edge1`; sekarang menggunakan `1.0 - smoothstep(-0.05, 0.45, y)`. Perubahan diterapkan pada shader umum dan shader coarse/mobile.
- Render loop diisolasi per tahap: simulasi, pembaruan shadow, WebGL render, dan pascaproses. Error di simulasi tidak lagi otomatis melewati `R.render`, sehingga layar tidak langsung berhenti menggambar tanpa pesan.
- Menambahkan diagnostik ringan untuk error frame, error WebGL, dan event `webglcontextlost` / `webglcontextrestored`. Ketika WebGL gagal, UI menunjukkan tahap dan pesan error alih-alih diam-diam menampilkan layar kosong.
- Mengatur clear color biru laut sebagai latar cadangan bila objek scene gagal dirender.

### Online-only

- `RAFT_REQUIRE_ONLINE=true` ditetapkan sebelum seluruh script game berjalan.
- Server menyuntikkan `RAFT_REQUIRE_ONLINE=true` dan `MP=1`.
- Membuka file HTML/hosting statis tanpa parameter multiplayer diblokir dengan pesan bahwa server diperlukan.
- `startGame()` menolak memulai sesi tanpa WebSocket multiplayer aktif.
- Status `joined` ditetapkan sebelum memulai pemain yang diterima server agar pemeriksaan online tidak menolak join yang sah.
- Jika koneksi putus, simulasi dijeda dan overlay koneksi ditampilkan; reconnect yang berhasil menyinkronkan ulang sesi dan membuka overlay.
- Data LocalStorage tetap dipakai sebagai cache/snapshot sementara untuk kompatibilitas join dan pemulihan UI, bukan sebagai mode bermain offline.

## Plugin / referensi

- Graphify dipakai untuk menelusuri alur `raft.js`, render loop, serta jalur server `index.js`. Indeks Graphify berumur sekitar 11 hari, sehingga keputusan akhir diperiksa terhadap ZIP lokal terbaru.
- Context7 dipakai untuk mencari dokumentasi Three.js, tetapi hasil yang dikembalikan adalah r160, bukan r128. Tidak ada API r160 yang disalin ke proyek r128.

## Pengujian

- Tes baru `tests/raft-online-only-render-fix.test.js` memeriksa pemblokiran offline, syarat server aktif, pause/reconnect, urutan edge shader, diagnostik render dan WebGL context.
- `node --check` untuk file JavaScript yang diubah.
- `npm test` menjalankan seluruh suite proyek.
- Validasi ZIP dan daftar file lama dilakukan setelah packaging.

## Batas verifikasi

Tes otomatis tidak membuktikan bahwa hasil render terlihat sempurna di Android. Browser interaktif pada lingkungan kerja ini tidak dapat menavigasi ke file lokal atau localhost karena kebijakan lingkungan, sehingga tampilan akhir pada Mali-G615 dan perangkat nyata masih perlu diuji.

## Deployment

Jalankan melalui server Node.js, bukan membuka `game/raft/index.html` sebagai file atau hosting statis. Pertahankan folder save server `data/` saat memperbarui proyek.
