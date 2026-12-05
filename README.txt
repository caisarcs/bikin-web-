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
2. Pastikan index.js dan package.json berada di folder utama.
3. Jalankan npm install, lalu npm start.
4. Buka alamat server, biasanya http://localhost:3000.

URL GAME
- Menu mini-game: /games.html
- Raft: /game/raft/ (multiplayer aktif melalui server Node.js)
- Catur: /game/catur/catur.html
- URL lama /raft.html, /game/raft/raft.html, dan /catur.html tetap diarahkan ke lokasi baru.

CATATAN
Data File & Tugas masih memakai penyimpanan browser (IndexedDB). Hosting statis tidak menjalankan server multiplayer Raft. Jika memakai reverse proxy, aktifkan dukungan WebSocket.
