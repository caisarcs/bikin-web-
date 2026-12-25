# Desain F3 — Obor dan perbaikan interaksi dunia Raft

## Tujuan
Menambahkan obor yang dibuat lewat Crafting, dipasang sebagai bangunan rakit, memberi cahaya hangat terutama malam hari, dan tetap ada setelah save/load. Sekaligus memperbaiki bug penggunaan daftar pulau pada penebangan pohon dan pembukaan peti.

## Pengalaman pemain
- Resep obor: 3 kayu + 2 daun + 1 plastik.
- Hasil crafting berupa satu item `obor` di inventaris.
- Mode Bangun memiliki entri Obor; memasangnya mengonsumsi satu item `obor`.
- Obor menampilkan api kecil dan cahaya PointLight warna hangat tanpa shadow map.
- Posisi dan tipe bangunan ikut mekanisme save/load bangunan saat ini.
- Menebang pohon memakai tombol `F` atau tombol ⚔️ di layar sentuh; klik mouse utama tidak ikut memicu tebang agar tidak bentrok dengan kail/aksi membangun.
- Pembukaan peti membaca daftar pulau yang diekspor sebagai `window.ISX`.

## Pendekatan dan pilihan
1. Obor sebagai bangunan yang dapat ditempatkan: dipilih karena cocok dengan sistem B/BI/MK, props, dan save/load yang sudah ada.
2. Obor sebagai efek dekorasi tanpa objek bangunan: ditolak karena posisi dan persistensi perlu sistem terpisah.
3. Obor sebagai item yang hanya dipegang: ditolak karena tidak menerangi rakit setelah dilepas.

## Batasan
Tidak menambah framework atau dependency. Pertahankan Three.js r128, URL halaman, server, multiplayer, seluruh halaman non-Raft, dan Catur. PointLight tidak memakai bayangan agar biaya render lebih rendah. Uji perangkat Android/GPU nyata hanya boleh diklaim bila benar-benar dilakukan.
