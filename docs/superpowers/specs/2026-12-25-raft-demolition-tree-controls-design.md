# Desain: Mode Bongkar dan Perbaikan Kontrol Tebang Pohon

## Tujuan
Memperbaiki kontrol tebang pohon yang saat ini bentrok dengan serangan, menambahkan cara aman membongkar bangunan rakit, menjaga penyimpanan, dan mengemas ulang proyek lengkap tanpa data pemain uji.

## Temuan akar masalah
- Fungsi `chop()` berada di IIFE yang berbeda dari deklarasi lokal `owned()` dan `cur`; pemanggilan bebas tersebut tidak dapat mengakses scope senjata.
- Kode F3 memakai `KeyF` untuk menebang, padahal IIFE multiplayer juga memakai `KeyF` untuk menyerang. Tombol mobile `#ma` juga sudah dipakai untuk serang, lalu ditambahkan listener tebang.
- Bangunan props/fence/floor belum menyimpan referensi mesh secara konsisten pada saat pasang dan restore. Tanpa referensi itu, penghapusan aman dan pembersihan record tidak dapat dilakukan.
- Fondasi sel rakit disimpan terpisah dari props; fondasi awal tidak boleh ikut terhapus.

## Keputusan desain
1. `F` tetap menyerang. `H` dipakai untuk menebang pohon. HP mendapat tombol kapak terpisah; tombol `#ma` tetap serang.
2. Mode Bongkar merupakan toggle eksplisit di panel Bangun dan bisa diaktif/nonaktifkan dengan `X`. Mengaktifkan mode ini tidak langsung menghapus apa pun.
3. Pemain mengarahkan titik tengah layar ke objek yang dipasang dalam jarak dekat lalu menekan tombol aksi. Hanya props, pagar/tembok/jendela/pintu, dan lantai atas yang dapat dibongkar. Sel dasar/fondasi rakit dilindungi.
4. Material bangunan dikembalikan sesuai resep build. Obor dikembalikan sebagai 1 item obor. Isi peti dikembalikan ke inventaris sebelum peti dihapus. Bangunan dengan proses/pertumbuhan aktif tidak dapat dibongkar agar progres tidak hilang.
5. Referensi mesh hanya runtime; `saveData()` tetap menyimpan data JSON yang sudah ada. Restore mengisi referensi runtime kembali. Perubahan arrays/sets yang sudah dipakai multiplayer menjadi sumber sinkronisasi.
6. Paket lengkap menyertakan seluruh source, halaman, Catur, aset, backup, tes, `node_modules` yang cocok dengan lockfile, dan template `data/` kosong. Akun/data uji tidak disertakan.

## Batasan
- Tidak mengubah halaman non-Raft atau logika game Catur.
- Tidak mengubah versi Three.js atau menambah dependency runtime baru.
- Pengujian browser visual/Android GPU hanya boleh diklaim jika benar-benar dijalankan pada browser/perangkat tersebut.
