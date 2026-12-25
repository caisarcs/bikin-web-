KIOSPANEL - NODE.JS STARTER

STRUKTUR UTAMA
- index.js: server Node.js/Express dan multiplayer Raft
- package.json: dependency Express dan perintah npm start
- public/: halaman website utama, dokumentasi, File & Tugas, dan menu mini-game
- public/assets/: CSS, JavaScript bersama, dan gambar website
- game/: seluruh mini-game, berada di luar public/
  - game/raft/: index.html, css/, js/, assets/, dan shaders/
  - game/catur/: catur.html, catur.css, dan catur.js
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
- URL lama /raft.html, /game/raft/raft.html, dan /catur.html tetap diarahkan ke lokasi baru.

CATATAN
- Paket F5 menyertakan node_modules, folder data/, checkpoint F5, seluruh halaman website, game Raft dan Catur, aset, serta tes.
- Data File & Tugas masih memakai penyimpanan browser (IndexedDB). Hosting statis tidak menjalankan server multiplayer Raft. Jika memakai reverse proxy, aktifkan dukungan WebSocket.
- Data pemain dan dunia pada data/ akan terisi saat server dipakai. Cadangkan folder data/ sebelum memperbarui proyek; jangan mengganti data aktif dengan template kosong. Untuk lokasi data lain, set environment `RAFT_DATA_DIR` ke folder yang dapat ditulis.
- F5 memperbaiki sinkronisasi state dinamis rakit, membuat payload profil pemain yang sebelumnya tidak terdefinisi, menambah validasi payload, memperketat parser WebSocket, dan menulis simpanan JSON secara atomik. Detailnya ada di PROGRESS.md dan tests/README.md.
- Kontrol Raft F4 dan perubahan stabilisasi F5 ada di game/raft/README.md dan PROGRESS.md.
- Checkpoint dan rollback F5: `bash backup/f5-20261225-stabilization-baseline/rollback-f5.sh`.
