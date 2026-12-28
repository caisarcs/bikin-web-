# F11.16 — Perbaikan berenang, model fauna, dan kontrol sentuh

Tanggal: 27 Desember 2026  
Basis: `proyek-F11.15-raft-fauna-full.zip`

## Bug berenang

Sebelumnya posisi vertikal pemain ditarik ke target tetap dekat permukaan; arah kamera ke bawah tidak mengubah ketinggian pemain. Kontrol baru memakai `swim-control-core.js` untuk menyimpan kedalaman pemain relatif ke permukaan gelombang. `Space`/tombol panah atas menaikkan pemain, `Ctrl`/tombol panah bawah menambah kedalaman, dan tanpa input pemain mempertahankan kedalaman saat ini. Batas kedalaman 22 unit; naik aktif dapat membawa pemain sedikit di atas permukaan.

## Kontrol mobile

Joystick virtual muncul di lokasi sentuh kiri, stik bergerak dalam radius tetap, dan input gerak dipisahkan dari gesture lihat pada sentuhan kedua. Pointer capture dan handler pointer-up/cancel/lost-capture menghindari input yang tertahan. Tombol naik/lompat dan menyelam dipisah agar sumbu vertikal tidak bergantung pada arah kamera. Saat fokus hilang atau menu dibuka, input sentuh/keyboard dilepas.

## Fauna

Model hiu yang sudah detail tetap dipakai. Penambahan visual ringan pada sirip, garis sisi, insang dan area kepala. Ikan generik diperpanjang pada sumbu arah maju dan ekor dipindah ke belakang. Moray mendapat tubuh tabung melengkung, lumba-lumba memakai siluet streamline dan fluke, pari memakai sayap lebar pipih, gurita memakai delapan lengan melengkung dan suction cups.

## Cara kontrol

- PC: WASD bergerak, Space naik/lompat, Ctrl menyelam.
- Mobile: analog kiri bergerak, sentuhan kanan menggeser kamera, tombol panah atas naik/lompat, panah bawah menyelam, tombol aksi tetap untuk interaksi.

## Pengujian dan batas

`npm test` seluruh suite lulus. Helper kedalaman, event multi-touch dan struktur model memiliki tes regresi. HTTP smoke lokal untuk halaman Raft lulus. Screenshot Chromium headless tidak selesai dalam batas waktu, jadi tampilan tidak diverifikasi secara visual. Perlu uji sentuhan dan GPU di HP nyata sebelum menyimpulkan kualitas kontrol atau FPS.
