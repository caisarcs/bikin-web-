# Perbaikan hiu, kail, dan item hanyut

Tanggal: 27 Desember 2026

## 1. Hiu tidak lagi menargetkan pemain yang berdiri di atas rakit

- Klien mengirim status `safeSurface` bersama snapshot posisi multiplayer.
- Status aman dihitung dari pijakan fisik di sel lantai/rakit, bukan hanya dari koordinat atau klaim pemain.
- Server tetap memverifikasi koordinat pemain berada di dalam salah satu sel rakit yang benar-benar tersimpan pada world state.
- Pemain yang berada di air atau di luar sel rakit tetap dapat menjadi target hiu.
- Status aman juga berlaku saat pemain melompat selama masih berada di atas proyeksi sel rakit; mengemudikan perahu tidak dianggap sebagai berdiri di atas rakit.

## 2. Pickup menggunakan kail

- Request pickup dari kail kini menyertakan `pickupMethod: "hook"`.
- Server menerapkan jangkauan 34 unit untuk kail biasa dan 48 unit untuk Hook Besi, sesuai batas lemparan kail di klien.
- Loot yang benar-benar mengapung di laut dapat ditarik melewati batas indeks pulau selama masih dalam jangkauan kail dan batas vertikal.
- Drop darat tetap dibatasi pada pulau asal dan pickup biasa tetap memakai jangkauan dekat.
- Klaim tetap atomik dan satu kali; jika server menolak request, status item dilepas kembali agar bisa dicoba lagi.

## 3. Tampilan item hanyut

- Item laut memakai model 3D berbentuk batu, kantong, rumput laut, bijih, bunga, dan buah; bukan sprite emoji datar.
- Flag `floating` sekarang benar-benar disimpan di entitas drop, dipertahankan pada update, dan ikut dalam save/load.
- Item yang mengapung mengikuti tinggi gelombang, rotasi yaw, dan kemiringan permukaan air.
- Memperbaiki model buah: mesh buah sebelumnya dibuat tetapi tidak dimasukkan ke grup Three.js, sehingga hanya bagian daun yang terlihat.

## 4. Pengujian

- `tests/shark-target-core.test.js`: perlindungan sel rakit, pemain di air, koordinat di luar rakit, dan klaim status aman palsu.
- `tests/item-drop-core.test.js`: jangkauan kail, batas vertikal, loot terapung lintas batas pulau, serta drop darat yang tetap dibatasi ke pulau asal.
- `tests/raft-interaction-ui.test.js`: request metode kail, pengiriman status pijakan, model 3D, dan persistensi flag hanyut.
- Seluruh suite `npm test` lulus pada build ini.

## 5. Batas verifikasi

Tes otomatis dan integrasi server lulus. Perlu pengujian manual di browser/Android dan multiplayer nyata untuk memastikan rasa kontrol kail, visual objek pada berbagai kualitas grafis, serta perilaku hiu pada konfigurasi rakit pemain yang berbeda.
