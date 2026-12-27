# Hotfix — kepadatan loot dan client-side visibility culling

Tanggal: 27 Desember 2026

## Ringkasan

Hotfix ini menggantikan konfigurasi populasi loot pada `FIX-HIU-ITEM-LAUT-SHADOW-PULAU.md` yang sebelumnya menaikkan jumlah item terlalu tinggi. Simulasi, posisi, umur, klaim pickup, dan penyimpanan item tetap menjadi otoritas server; tiap klien hanya menerima subset drop di area minatnya dan hanya menggambar item yang berada dalam frustum kamera serta jarak render.

## Kepadatan loot yang baru

- Loot laut multiplayer dibatasi maksimal **18 drop terapung aktif** untuk seluruh dunia/server, bukan 64.
- Spawn laut menjadi satu draw per kejadian, dengan interval sekitar **9–13,5 detik**.
- Titik spawn tersebar sekitar 22–42 unit dari pemain laut yang dipilih.
- Mode lokal/offline memulai dengan **12 item**, batas aktif lokal **18 item**, dan respawn sekitar **7,5–12,5 detik**.
- Item tetap bergerak mengikuti arus; pengurangan populasi tidak menonaktifkan drift.

## Sinkronisasi per klien

- Modul baru `game/raft/js/item-drop-visibility-core.js` memilih drop yang berada di radius 82 unit dan membatasi snapshot hingga 48 drop terdekat per klien.
- Drop darat dibatasi pada pulau yang sama. Koordinat lokal pulau tidak dibandingkan dengan koordinat laut dunia, mencegah objek yang salah muncul di pulau berbeda.
- Event drop langsung hanya dikirim kepada pemain yang berada dalam area minat. Snapshot `DS` dikirim berkala untuk mengirim item baru, memperbarui arus, dan menghapus representasi lokal saat drop keluar dari area minat.
- State drop di `world.itemDrops` tetap utuh di server; hilangnya mesh dari klien bukan penghapusan item dunia.
- Paket join membawa snapshot terbatas, bukan seluruh daftar global.

## Render culling pada klien

- Setiap 100 ms klien memperbarui frustum dari kamera.
- Drop hanya ditampilkan jika sphere objek memotong frustum kamera dan berada dalam jarak horizontal render: 58 unit pada perangkat coarse/mobile dan 82 unit pada desktop.
- Item yang sedang ditarik kail atau sedang menunggu transaksi pickup tetap terlihat agar animasi/interaksi tidak terputus.
- Culling hanya mengubah `Object3D.visible`; tidak menghapus objek server, mengubah ID, mengubah posisi authoritative, atau mengubah validasi pickup.

## Bug protokol yang diperbaiki

Snapshot gerak sebelumnya menggunakan tipe pesan `IDM` (tiga karakter), sedangkan parser server menolak tipe pesan yang panjangnya lebih dari dua karakter. Snapshot itu tidak dapat diproses. Sekarang menggunakan `DS` (dua karakter), sehingga pesan lolos parser dan klien menerima posisi/kecepatan arus terbaru.

## Pengujian

- `tests/item-drop-visibility-core.test.js`: radius, batas 48 drop, isolasi pulau, dan filter koordinat laut.
- `tests/raft-world-visual-regression.test.js`: batas populasi, satu draw, snapshot DS, frustum culling, jarak render, dan rekonsiliasi klien.
- `tests/server-integration.test.js`: drop hanya dikirim ke klien di area yang benar; saat reconnect drop jauh tidak ikut paket join dan kembali dikirim melalui snapshot ketika klien melaporkan lokasi dekat.
- `node --check` pada file server dan klien.
- `npm test`: seluruh suite proyek **PASS**.

## Batas verifikasi

Belum ada uji visual langsung pada browser interaktif, GPU Android/HP, atau beberapa perangkat nyata. Jarak/culling diuji lewat tes kode dan integrasi protokol, bukan pengukuran frame time pada perangkat.
