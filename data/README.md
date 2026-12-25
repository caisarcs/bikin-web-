# Data runtime

Folder ini berisi template awal untuk server multiplayer.

- `players.json`: akun/profil multiplayer. Arsip rilis ini sengaja memulai dari objek kosong `{}`.
- `world.json`: data dunia/rakit bersama. Arsip rilis ini memulai dari skema versi 1 dengan `w` dan `s` bernilai `null`.

Server `index.js` akan membaca dan memperbarui kedua file ini saat digunakan. Setelah server mulai dipakai, file tersebut menjadi data aktif. Buat salinan cadangan sebelum memindahkan atau memperbarui proyek; jangan menimpa file runtime yang sudah berisi akun atau dunia pemain dengan template kosong.
