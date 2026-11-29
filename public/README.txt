LIQUID GLASS PORTFOLIO

CARA PAKAI
1. Ekstrak folder ini.
2. Buka index.html di browser.
3. Edit content.js untuk mengganti nama, deskripsi, project, skill, email, dan link sosial media.
4. Edit style.css kalau ingin mengubah warna atau tampilan.
5. Struktur halaman ada di index.html. Interaksi/animasi ada di script.js.

FILE
- index.html  : struktur halaman website
- style.css   : seluruh styling, tema liquid glass, responsive design, dan animasi
- content.js  : semua teks dan data portofolio yang paling sering diedit
- script.js   : interaksi menu, animasi reveal, kartu project, dan efek pointer

CATATAN
- Tidak butuh framework atau proses build.
- Google Fonts digunakan untuk tipografi; jika offline, website memakai font sistem sebagai cadangan.
- Ganti URL contoh GitHub, Instagram, LinkedIn, dan email di content.js.

SERVER NODE.JS (SITUS + MULTIPLAYER RAFT)
1. Pasang Node.js (versi 18 ke atas).
2. Di folder ini jalankan: npm install
3. Jalankan server: npm start
4. Buka http://localhost:3000 (atau IP/domain servermu).
5. Port bisa diganti: PORT=8080 npm start. Batas pemain Raft: MAX_PLAYERS=8.
- Multiplayer Raft aktif otomatis kalau halaman dibuka lewat server ini.
- Kalau dipasang di belakang Nginx, aktifkan proxy WebSocket (header Upgrade dan Connection).
- server.js dan package.json tidak bisa diunduh dari browser.
- Membuka index.html langsung dari folder tetap bisa, tapi Raft jalan tanpa multiplayer.
