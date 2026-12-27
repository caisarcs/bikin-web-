# F10 — Kapal, Bangunan Kompleks, Workshop, dan Pertanian Otomatis

## Implementasi

- Menambah model dan resep Atap, Balkon, Furnitur, Mesin Kapal, Workshop Upgrade, Penyiram Otomatis, Gudang Panen, dan Roda Kemudi.
- Mesin Kapal memakai Bahan Bakar yang dibuat lewat crafting. Mesin menambah kecepatan pelayaran selama bahan bakar tersedia; bahan bakar dan status mesin ikut tersimpan di world snapshot.
- Roda Kemudi menjadi komponen fisik yang dapat dibangun dan mengaktifkan bonus kendali/kecepatan yang sudah dipakai sistem pelayaran.
- Workshop menyediakan upgrade perlengkapan yang tervalidasi berdasarkan bahan dan status kepemilikan.
- Penyiram menyimpan hingga 100 unit air. Air bersih mengisi tangki; lahan dalam radius 9 meter tumbuh 2× lebih cepat dan mengonsumsi air secara bertahap.
- Gudang Panen otomatis menerima hasil panen dari lahan dalam jarak 10 meter.
- Save lama tetap kompatibel: properti baru yang tidak ada di save lama memakai nilai default.
- Server validator mengizinkan tipe bangunan baru, memvalidasi kapasitas tangki dan bahan bakar, serta tetap membatasi data snapshot.

## Uji

- `node --check` untuk sumber JavaScript.
- `npm test` menjalankan seluruh suite F0–F10, termasuk validasi tipe baru, status mesin, tangki penyiram, dan penyimpanan hasil panen.

## Batas verifikasi

- Pengujian dilakukan melalui Node.js dan test otomatis. Belum ada sesi browser 3D langsung, perangkat Android, multiplayer lintas perangkat, atau deployment langsung ke KiosPanel pada build ini.
- Model Atap/Balkon/Furnitur merupakan geometri awal gameplay; animasi pintu/furnitur interaktif dan simulasi kemudi fisik yang mengubah orientasi rakit masih dapat disempurnakan pada tahap berikutnya.
- Mesin dan sprinkler sudah memiliki loop bahan bakar/air; otoritas inventaris pemain multiplayer masih mengikuti arsitektur snapshot yang ada, jadi jangan menganggap ini sebagai anti-cheat inventaris penuh.
