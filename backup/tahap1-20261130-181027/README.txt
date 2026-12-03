KIOSPANEL - NODE.JS STARTER

Struktur:
- index.js: server Node.js/Express
- package.json: dependency Express
- public/: file website HTML/CSS/JS

Pengaturan panel:
MAIN_FILE = index.js
NODE_PACKAGES = (kosong)
UNNODE_PACKAGES = (kosong)

Cara menjalankan:
1. Upload/ekstrak seluruh isi ZIP ke folder /home/container.
2. Pastikan index.js dan package.json berada langsung di /home/container.
3. Set MAIN_FILE menjadi index.js.
4. Jalankan server; panel akan menjalankan npm install dari package.json.

Catatan:
Ini mengaktifkan website statis melalui Node.js. Fitur tugas di file.html dari versi asal
masih memakai penyimpanan browser (IndexedDB), belum tersimpan di server dan belum
memiliki login server. Login dan penyimpanan server perlu ditambahkan sebagai tahap berikutnya.
