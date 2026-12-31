KIOSPANEL - NODE.JS STARTER

STRUKTUR UTAMA
- index.js: server Node.js/Express dan multiplayer Raft
- package.json: dependency Express dan perintah npm start
- public/: halaman website utama, dokumentasi, File & Tugas, dan menu mini-game
- public/assets/: CSS, JavaScript bersama, dan gambar website
- game/: seluruh mini-game, berada di luar public/
  - game/raft/: index.html, css/, js/, assets/, dan shaders/
  - game/catur/: catur.html, catur.css, dan catur.js
  - game/block-blast/: index.html, style.css, game.js, dan engine.js (papan 8×8 + leaderboard server-side)
- data/: data pemain dan dunia Raft

CARA MENJALANKAN
1. Ekstrak seluruh isi ZIP ke folder proyek.
2. Pastikan index.js, package.json, dan folder node_modules berada di folder utama.
3. Jalankan npm start. (Jika dependency tidak tersedia, jalankan npm install terlebih dahulu.)
4. Buka alamat server, biasanya http://localhost:3000.

URL GAME
- Menu mini-game: /games.html
- Raft: /game/raft/ (multiplayer aktif melalui server Node.js)
- Catur: /game/catur/catur.html
- Block Blast: /game/block-blast/ (leaderboard total skor disimpan server-side di data/block-blast-leaderboard.json)
- URL lama /raft.html, /game/raft/raft.html, dan /catur.html tetap diarahkan ke lokasi baru.

CATATAN
- Paket full-preserved menyertakan node_modules, template data/, checkpoint F5–F8, seluruh halaman website, game Raft, Catur, dan Block Blast, aset, serta tes.
- Data File & Tugas masih memakai penyimpanan browser (IndexedDB). Hosting statis tidak menjalankan server multiplayer Raft. Jika memakai reverse proxy, aktifkan dukungan WebSocket.
- Data pemain dan dunia pada data/ akan terisi saat server dipakai. Cadangkan folder data/ sebelum memperbarui proyek; jangan mengganti data aktif dengan template kosong. Untuk lokasi data lain, set environment `RAFT_DATA_DIR` ke folder yang dapat ditulis.
- F5–F7 memperkuat sinkronisasi, validasi multiplayer, otoritas host dan keamanan WebSocket. F8 menambahkan 8 pulau eksplorasi, bioma, posisi pohon deterministik, 48 peti perbekalan dengan klaim server, serta persistence penemuan pulau/pohon. Detail ada di PROGRESS.md dan tests/README.md.
- Catatan kontrol dan fitur Raft ada di game/raft/README.md, game/raft/F8-WORLD-EXPLORATION.md, dan PROGRESS.md.
- Checkpoint F5–F8 tersedia di folder `backup/`. Rollback F8 (khusus source, bukan data runtime): `bash backup/f8-20261225-world-baseline/rollback-f8.sh`. Cadangkan `data/` sebelum mengganti versi.

- Block Blast memakai server Node.js untuk membuat sesi permainan, memvalidasi langkah, menghitung skor, dan menyimpan leaderboard global. Skor ditulis pada setiap langkah berhasil. Animasi penempatan, clear, combo, rack, dan hasil memakai CSS tanpa dependency tambahan.


F11.7 Raft Render Fix: jika bayangan berkedip atau layar sempat hitam, rilis ini memuat perbaikan shadow follow/texel snapping dan pemulihan render target saat capture refleksi. Pixel ratio mobile maksimum 1.75x, batas FPS default mobile 60, dan refleksi cubemap aktif di preset Medium. Refleksi bukan SSR.

F11.8 NAVIGASI RAFT:
- Setelah menemukan catatan di Menara Radio (pulau cerita pertama), peta navigasi terbuka. Tombol Peta tersedia di layar; desktop juga bisa memakai M. Peta menampilkan 16 pulau dan penanda lokasi pemain.
- Layar memberi dorongan kecepatan. Roda Kemudi atau modul Rakit Kedua membuka kontrol belok kiri/kanan, lurus ke tujuan, dan kembali ke haluan tengah. Saat panel kemudi terbuka gunakan A/D atau tombol panah; HP memakai tombol di panel.
- Rakit Kedua adalah platform apung tambahan yang menyatu dengan rakit utama, memiliki layar dan kemudi kecil; bukan kapal otonom yang dapat dilepas.
- Ikon vektor khusus ditambahkan pada item bangunan Atap, Balkon, Furnitur, Mesin Kapal, Workshop, Penyiram Otomatis, Gudang Panen, Roda Kemudi, dan Rakit Kedua.

F11.9 — PERAHU KECIL & TOMBOL PETA:
- Tipe bangunan 31 kini menjadi Perahu Kecil yang dapat dinaiki dan dikemudikan, bukan lagi modul Rakit Kedua yang menyatu dengan rakit utama. Save F11.8 tetap kompatibel dan dimuat sebagai perahu level 1.
- Kendali: WASD / joystick sentuh untuk maju, mundur, dan belok; E atau tombol layar untuk turun. Kamera menggunakan sudut orang ketiga ketika berkendara.
- Upgrade: Level 2 membutuhkan 20 Kayu, 12 Besi Bekas, 8 Ingot Logam, 6 Baut. Level 3 membutuhkan 16 Ingot Logam, 10 Baut, 8 Papan Sirkuit, 12 Besi Bekas. Resep lengkap dan syarat riset tersedia di game.
- Mesin level 3 memakai Bahan Bakar; 2 unit memberikan 150 detik operasi.
- Tombol Peta kini berada di baris keempat toolbar kanan-atas; pintasan M tetap tersedia setelah peta dibuka di Menara Radio.


F11.75 — OPTIMISASI GPU MOBILE & BENCHMARK RAFT:
- Profil Mali-G615 diterapkan hanya bila renderer WebGL mengungkap identitasnya; bila disembunyikan, sistem memakai capability budget umum. Profil Mali menjaga native DPR, shadow 512, refleksi level 1, dan pembaruan refleksi lebih jarang.
- Resolusi adaptif dapat memakai timer GPU asynchronous untuk membedakan tekanan GPU dari bottleneck CPU. Tanpa timer query, fallback FPS sebelumnya tetap aktif.
- Benchmark manual tersedia melalui window.RAFT_PERFORMANCE_DIAGNOSTICS: startBenchmark(15000, 'nama-skenario'), stopBenchmark(), dan snapshot(). Hasil berisi frame-time/FPS, CPU/render/GPU time, draw calls, triangles, jumlah resource renderer, dan stage timing. Tidak mengukur suhu, baterai, atau RAM sistem. Lihat F11.75-MALI-GPU-OPTIMIZATION.md.
