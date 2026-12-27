# FIX — AI Hiu Halus, Loot Laut Mengalir, dan Bayangan Pulau

Tanggal: 27 Desember 2026  
Basis: `proyek-F11.14-hotfix-hiu-kail-item-hanyut.zip`  
Checkpoint sebelum patch: `backup/f11-20261227-shark-ocean-shadow-baseline/`

## Temuan dan perbaikan

### 1. Hiu bergerak tersentak
- Sebelumnya server memilih target terdekat setiap tick 100 ms, mengganti arah segera, dan langsung mengatur kecepatan posisi. Perubahan kecil jarak antar pemain dapat mengganti sasaran berulang kali.
- `game/raft/js/shark-motion-core.js` menambahkan pemilihan target yang stabil (hysteresis), akselerasi bertahap, dan perputaran arah bertahap. Server mempertahankan UID target dan memakai kecepatan aktual, bukan teleportasi posisi. Mode single-player juga memakai akselerasi/turn yang sama.
- Klien multiplayer menerima snapshot `SH` setiap 250 ms dan menginterpolasi koordinat/sudut ke target server. Animasi rahang/serangan juga memakai blend supaya tidak berkedip cepat.

### 2. Loot laut sedikit, dekat, dan tidak hanyut
- Sebelumnya multiplayer hanya mengizinkan kurang dari 30 drop, muncul satu roll tiap 7–12 detik pada radius 6–10 meter, dan posisi drop tidak pernah digerakkan server.
- Batas lingkungan laut sekarang 64 drop aktif. Spawn dilakukan setiap 3,5–5,7 detik, maksimal tiga draw lingkungan per peristiwa, dan lokasi disebar 18–46 meter dari pemain di laut.
- Drop terapung menyimpan `vx`/`vz`. `ItemDrops.driftFloating()` menggerakkan posisi di server dengan arus utama dan variasi arus kecil. Snapshot posisi/kecepatan dikirim sebagai pesan `IDM`; klien memprediksi arus dan mengoreksi posisi secara halus. Loot lama yang telah hanyut lebih dari 120 meter dari semua pemain aktif dibersihkan setelah 45 detik, lalu klien menerima pesan `IX`, sehingga cap 64 item dapat terisi ulang.
- Loot lokal/offline ditambah menjadi 32 item awal, cap 48, area sebaran lebih lebar dan vektor hanyut berbeda per item. Batas pembersihan item lokal ikut diperlebar agar item tidak hilang terlalu dekat.
- Drop darat tetap memakai pembatas pulau; loot laut tetap bisa ditarik kail lewat aturan jangkauan yang telah ada.

### 3. Bayangan pemain, pohon, dan pulau
- Helper mesh pembentuk pulau tidak mengaktifkan `castShadow`/`receiveShadow`, sehingga tanah dan pohon pulau tidak ikut sistem bayangan meski shadow map aktif. Mesh pulau kini melempar sekaligus menerima bayangan.
- Batang dan daun pohon serta flora juga mengaktifkan cast/receive shadow.
- Karena pemain memakai kamera orang pertama dan tidak mempunyai mesh tubuh visual, dibuat mannequin shadow-caster yang tidak dirender ke warna layar tetapi memiliki depth material khusus. Caster mengikuti posisi/yaw pemain dan aktif saat berpijak pada rakit maupun pulau; disembunyikan ketika berenang atau mengendarai perahu.
- Refresh shadow map pada perangkat coarse sedikit ditingkatkan; pusat kamera bayangan mengikuti pemain dan arah matahari.

## File berubah
- `index.js`
- `game/raft/index.html`
- `game/raft/js/raft.js`
- `game/raft/js/item-drop-core.js`
- `game/raft/js/shark-motion-core.js` (baru)
- `package.json`
- `tests/item-drop-core.test.js`
- `tests/shark-motion-core.test.js` (baru)
- `tests/raft-world-visual-regression.test.js` (baru)
- `PROGRESS.md`, `Catatan/README.md`, catatan perbaikan ini

## Pengujian
- PASS `node --check` untuk `index.js`, `raft.js`, `item-drop-core.js`, `shark-motion-core.js`.
- PASS `tests/shark-motion-core.test.js`: hysteresis target, akselerasi, arah halus, interpolasi jaringan.
- PASS `tests/item-drop-core.test.js`: velocity persisted, hanyut server, save validity, hook range, single claim, expiry.
- PASS `tests/shark-target-core.test.js`.
- PASS `tests/raft-world-visual-regression.test.js`: jalur server/klien, kepadatan loot, shadow caster, mesh pulau/pohon/flora.
- PASS `tests/server-integration.test.js` dan `tests/raft-multiplayer-connection.test.js`.
- PASS seluruh `npm test` proyek.

## Batas verifikasi
- Browser Chromium headless dicoba pada server lokal terisolasi, tetapi proses tidak selesai dan GPU/GL process gagal inisialisasi di lingkungan sandbox. Tidak ada klaim screenshot atau verifikasi visual langsung.
- Android/HP dan multiplayer di perangkat nyata belum diuji. Model bayangan dan tampilan loot perlu dicek pada perangkat pengguna; shadow caster pemain bersifat mesh bayangan tak terlihat, bukan model badan ketiga orang.
- Graphify dipakai untuk menavigasi area kode, tetapi indeksnya berumur sekitar 11 hari sehingga bukan bukti keadaan source terkini. Context7 dipakai untuk referensi Three.js; sumber dokumentasinya mengembalikan r160, bukan r128, sehingga tidak digunakan untuk mengasumsikan API baru; implementasi hanya memakai API dasar r128 yang telah ada pada proyek.
