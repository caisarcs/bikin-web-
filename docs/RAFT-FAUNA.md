# BAGIAN 3 — Sistem Mob dan Fauna Raft

Status: sistem dasar sejak F11.15; perilaku ekologi aktif dikembangkan pada F11.56.

## Cakupan

Bagian ini menambahkan katalog fauna modular untuk seluruh tipe habitat pulau dan laut. Server tetap menjadi sumber kebenaran untuk spawn, AI, HP, damage, kematian, loot, reproduksi, dan save. Klien hanya membuat model 3D dan menginterpolasi snapshot mob yang dikirim server.

| Kelompok | Implementasi |
|---|---|
| Fauna darat | Mamalia, reptil, hewan kecil; dipilih dari bioma pulau |
| Fauna laut/permukaan | Lumba-lumba dan fauna permukaan; tinggi spawn di atas garis air |
| Fauna bawah laut | Ikan karang, ikan badut, pari, gurita, moray, lobster; tinggi spawn negatif |
| Fauna udara | Nuri, camar, frigatebird, kelelawar; tinggi spawn di udara |
| Jinak/domestik | Ditandai `domestic`; contoh kambing dan ayam |
| Liar dan predator | Tag perilaku dan damage; AI server memilih menghindar, pasif, menyerang, seruduk, venom, atau heavy |
| Langka dan endemik | Bobot rarity dan pembatas indeks pulau; Kepiting Kristal serta Penguin Kutub dibatasi pulau tertentu |
| Nokturnal | Aktivasi AI mengikuti siklus malam; aktivitas senja/fajar juga tersedia |
| Reproduksi | Pasangan dewasa, sex, umur matang, cooldown, dan batas populasi per spesies |
| Populasi | Spawn awal deterministik, kelompok, batas per pulau, snapshot dan pemulihan save |

## Modul

- `game/raft/js/fauna-database.js`: sumber data spesies tunggal untuk server, klien, loot, dokumentasi dan tes. Spesies baru ditambah sebagai record di `SPECIES`; `BIOME_POOLS` dibentuk otomatis dari `habitat` dan `biomes`.
- `game/raft/js/fauna-population-core.js`: spawn deterministik, record mob, validasi snapshot, restore/save, perhitungan populasi, breeding dan respawn; menyimpan kondisi lapar dan cooldown ekologi.
- `game/raft/js/fauna-ecosystem-core.js`: profil diet untuk seluruh spesies, daftar predator/mangsa, pemilihan target, deteksi ancaman, kohesi kelompok, pemisahan jarak, dan siklus lapar/makan.
- `game/raft/js/mob-loot-core.js`: adapter loot. Tabel loot dibaca langsung dari record spesies, sehingga penambahan spesies tidak memerlukan tabel kedua.
- `index.js`: simulasi server authoritative. Jadwal aktivitas, pergerakan, damage, kematian, respawn, reproduksi, penyimpanan dan snapshot multiplayer berjalan di server.
- `game/raft/js/raft.js`: model 3D modular berdasarkan `family`, label spesies, bar HP dan interpolasi posisi termasuk sumbu Y.
- `tests/fauna-database.test.js`, `tests/fauna-population.test.js`, `tests/fauna-integration.test.js`, `tests/fauna-ecosystem-core.test.js`, `tests/fauna-ecosystem-integration.test.js`: verifikasi katalog, migrasi save, rantai makanan, kawanan, dan integrasi.

## Menambah spesies

Tambahkan satu objek di `SPECIES` dengan ID stabil dan unik. Isian pokok:

`id`, `n`, `e`, `hp`, `d`, `sp`, `aggro`, `reach`, `cd`, `style`, `flee` bila diperlukan, `c`, `sc`, `family`, `accent`, `habitat`, `height` opsional, `biomes`, `food`, `activity`, `rarity`, `group`, `maxPopulation`, `loot`.

Untuk spesies yang berkembang biak, isi juga `breedable: true`, `maturityMs`, dan `breedingCooldownMs`. Untuk hewan jinak gunakan `domestic: true`. Untuk endemik gunakan `islandIndexes` (indeks array mulai dari nol). `globalEntity: true` menandai entitas global khusus dan mengeluarkannya dari spawn pulau otomatis.

`habitat` harus salah satu dari `land`, `shore`, `surface`, `underwater`, atau `air`. `family` harus salah satu keluarga model yang dikenali. Spesies yang memakai keluarga model lama cukup ditambahkan di database; keluarga model yang benar-benar baru juga memerlukan cabang renderer baru di `raft.js`. Data spesies dan nested field dikunci agar tidak berubah saat runtime. `BIOME_POOLS` otomatis menyaring spesies berdasarkan `habitat` dan `biomes`; tidak perlu mengedit daftar spawn kedua.

Loot memakai ID item yang sudah dikenal oleh `item-system-core.js`. `chance` opsional bernilai 0–1; tanpa `chance`, loot selalu dijatuhkan. Pastikan jumlah `min`/`max` masuk akal dan lolos tes.

## Perilaku dan waktu

`style` adalah pola AI server, antara lain `passive`, `shy`, `skittish`, `charge`, `venom`, `heavy`, dan `predator`. `activity` menerima `day`, `night`, `dawn-dusk`, atau `always`. Waktu klien divalidasi pada server sebelum dipakai untuk memilih jadwal lokal pulau; jika tidak ada pemain, populasi memakai jam fauna server.

`food` tetap menjadi metadata bahan makanan spesies. F11.56 menambahkan profil diet operasional di `fauna-ecosystem-core.js`: predator memilih spesies mangsa yang valid, satwa yang menjadi target akan menghindar dari predator aktif, dan spesies pemakan tumbuhan/buah/alga mencari titik jelajah pendek untuk makan. Kondisi lapar bertambah selama simulasi aktif dan turun saat berhasil makan. Hewan satu `groupId` bergerak dengan kohesi dan separation agar kawanan, burung, dan ikan tidak bergerak sepenuhnya sendiri-sendiri. Penjinakan pemain, kandang, serta produksi ternak otomatis masih belum termasuk.

## Spawn, pengelompokan dan batas

Spawn awal dibuat deterministik dari urutan pulau, radius, bioma dan seed. Setiap spesies non-global yang mempunyai pulau dengan bioma cocok mendapat minimal satu populasi awal; spesies endemik tetap terkunci pada pulau yang didaftarkan. Beberapa bioma laut mendapat shoal kedua untuk memperkaya variasi. Sembilan ID lama (`crab`, `boar`, `scorp`, `bear`, `goat`, `deer`, `turtle`, `parrot`, `snake`) dipertahankan, termasuk urutan, titik home dan elevasi awal. Spawn tambahan dipilih dari bioma dan habitat yang valid. Record dalam satu pack berbagi `groupId`; hewan tunggal dapat memiliki ukuran kelompok 1.

Seed rilis awal menghasilkan 322 satwa pada 16 pulau dan mencakup seluruh 27 spesies lokal (hiu global tetap memakai sistem hiu lama). Batas default: 28 record per pulau, 448 total record. `maxPopulation` menahan jumlah spesies per pulau, termasuk hewan mati yang masih menunggu respawn. Mob yang mati tetap berada pada populasi dan hidup kembali setelah jeda server dua menit. Predator dapat memburu daftar mangsa yang ditentukan per spesies; satwa mangsa menghindar, dan predasi tidak menjatuhkan loot pemain. Kondisi lapar disimpan per mob, sedangkan spesies yang dapat mencari pakan memulihkan kondisi lapar ketika mencapai waypoint jelajah. Hewan dengan `groupId` sama mendapatkan steering kohesi dan separation. Klien membersihkan kelompok model ketika berpindah pulau atau kehilangan snapshot selama lebih dari 2,5 detik; data populasi server tetap tersimpan.

## Save dan kompatibilitas

World lama tanpa properti `fauna` tetap bisa dibuka. Server akan membuat populasi awal deterministik tanpa mengubah ID/item/save pemain lama, kemudian menyimpan `fauna: { v, clock, islands }` dalam `data/world.json`. Snapshot yang sudah ada divalidasi ketat; bila rusak atau mengandung spesies/ID tidak dikenal, server berhenti dengan pesan error dan tidak menimpa save. Restore mempertahankan record mob, posisi home, HP, jadwal, umur, sex, cooldown dan kelompok.

Skema world utama tetap `SCHEMA = 2`; data fauna memiliki versi internal `v = 1`. Field `hunger` dan `ecoCd` bersifat opsional saat validasi agar save F11.55 tetap terbaca. Saat restore, keduanya diisi default (`0.15` dan `0`) bila belum tersedia; snapshot berikutnya menyimpannya. Tidak diperlukan kenaikan versi world atau perubahan format pesan WebSocket.

## Multiplayer

Server menyimulasikan mob dan mengirim pesan `M` kepada klien yang berada di pulau yang sama. Array mob mempertahankan enam elemen lama (`id`, `type`, `x`, `z`, `hp`, `rotationY`) dan menambahkan elemen ketujuh `y`. Klien lama yang mengabaikan elemen tambahan tidak mengubah pemahaman enam kolom awal; klien baru memakai `y` untuk satwa udara, permukaan dan bawah air. Loot dari kematian tetap diputuskan server melalui `MobLoot.roll`.

## Tes

- `node tests/fauna-database.test.js`
- `node tests/fauna-population.test.js`
- `node tests/fauna-integration.test.js`
- `node tests/fauna-ecosystem-core.test.js`
- `node tests/fauna-ecosystem-integration.test.js`
- `node tests/mob-loot-core.test.js`
- `node tests/mob-ai-integration.test.js`
- `npm test` menjalankan rangkaian tes proyek lengkap.

Tes mencakup spesies lama, validitas field, pool habitat/bioma, jadwal siang-malam, tabel loot, spawn deterministik, batas populasi, kelompok, tinggi habitat, save/restore, data rusak, breeding dan cooldown, respawn, integrasi server, sinkronisasi multiplayer dan despawn model klien.

## Batasan rilis

Model 3D tetap menggunakan geometri Three.js prosedural yang telah ada; F11.56 tidak menambah aset atau spesies. Waypoint makan adalah simulasi perilaku lingkungan, bukan node tanaman yang dapat habis atau tumbuh ulang. Belum ada migrasi musiman antarpulau, kompetisi sumber daya persisten, penjinakan pemain, kandang, atau hasil ternak otomatis. Simulasi fauna tetap dorman di pulau tanpa pemain di dekatnya untuk menghemat CPU.
