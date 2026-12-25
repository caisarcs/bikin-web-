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
- Paket F8 menyertakan node_modules, template data/, checkpoint F5–F8, seluruh halaman website, game Raft dan Catur, aset, serta tes.
- Data File & Tugas masih memakai penyimpanan browser (IndexedDB). Hosting statis tidak menjalankan server multiplayer Raft. Jika memakai reverse proxy, aktifkan dukungan WebSocket.
- Data pemain dan dunia pada data/ akan terisi saat server dipakai. Cadangkan folder data/ sebelum memperbarui proyek; jangan mengganti data aktif dengan template kosong. Untuk lokasi data lain, set environment `RAFT_DATA_DIR` ke folder yang dapat ditulis.
- F5–F7 memperkuat sinkronisasi, validasi multiplayer, otoritas host dan keamanan WebSocket. F8 menambahkan 8 pulau eksplorasi, bioma, posisi pohon deterministik, 48 peti perbekalan dengan klaim server, serta persistence penemuan pulau/pohon. Detail ada di PROGRESS.md dan tests/README.md.
- Catatan kontrol dan fitur Raft ada di game/raft/README.md, game/raft/F8-WORLD-EXPLORATION.md, dan PROGRESS.md.
- Checkpoint F5–F8 tersedia di folder `backup/`. Rollback F8 (khusus source, bukan data runtime): `bash backup/f8-20261225-world-baseline/rollback-f8.sh`. Cadangkan `data/` sebelum mengganti versi.
