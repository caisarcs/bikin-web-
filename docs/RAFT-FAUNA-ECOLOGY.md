# F11.56 — Ekologi dan Perilaku Satwa

## Tujuan

Mengaktifkan perilaku ekologi pada katalog fauna yang sudah ada. Rilis ini tidak menggandakan sistem mob, tidak menambahkan spesies baru, dan tidak mengubah ID sembilan mob lama. Server tetap menjadi satu-satunya pihak yang memutuskan perburuan, kondisi lapar, gerak kawanan, kematian, breeding, dan respawn.

## Profil diet

| Diet | Spesies | Mekanik aktif |
|---|---|---|
| Herbivora | goat, deer, turtle, rabbit | Jelajah pakan alami dan pemulihan lapar |
| Frugivora | parrot, fruitbat | Jelajah pakan alami; aktivitas tetap mengikuti jadwal |
| Insektivora | iguana | Jelajah pakan alami |
| Planktivora | reef_fish, clownfish | Jelajah pakan alami bawah air |
| Omnivora | crab, boar, bear, monkey, chicken, rat, lobster | Jelajah pakan; beberapa spesies juga berburu |
| Karnivora | scorp, snake, octopus, moray | Berburu mangsa sesuai relasi |
| Piscivora | seagull, frigatebird, dolphin, seal, penguin | Berburu ikan sesuai relasi |
| Benthivora | stingray | Mencari kepiting dan lobster |
| Scavenger | crystal_crab | Jelajah pakan alami |
| Predator global | shark | Tetap memakai sistem hiu global yang sudah ada |

## Relasi predator dan mangsa

- Boar → rabbit.
- Scorpion → rat, chicken, rabbit.
- Bear → deer, goat, rabbit, seal.
- Snake → rat, chicken, rabbit.
- Seagull / frigatebird / dolphin / seal / penguin → reef_fish, clownfish.
- Stingray → crab, lobster.
- Octopus → crab, lobster, reef_fish, clownfish.
- Moray → reef_fish, clownfish, octopus, lobster.

Relasi ini didefinisikan dalam `fauna-ecosystem-core.js`; validasi memastikan setiap prey ID ada di katalog. Hiu tetap global dan tidak dimasukkan ke loop predasi pulau ini.

## Siklus simulasi

- Hunger bertambah sesuai waktu simulasi aktif, dengan satu skala penuh selama 240 detik.
- Pada ambang lapar, predator dapat memilih mangsa terdekat dalam radius 12 unit. Mangsa mendeteksi predator lapar dan menghindar dalam radius 10 unit.
- Gigitan predator dilakukan server dengan cooldown; mangsa mati masuk ke timer respawn 120 detik. Perburuan satwa tidak membuat loot atau reward pemain.
- Spesies dengan `forage` mencari waypoint jelajah yang lebih dekat, lalu memulihkan hunger saat sampai.
- Individu satu `groupId` menerima steering kohesi ke pusat kelompok dan separation untuk mengurangi tumpukan. Perilaku ini meliputi kawanan mamalia, burung, dan shoal ikan.
- Reproduksi ditahan bila induk atau pasangan memiliki hunger di atas 0.82.

## Save dan kompatibilitas

Field baru `hunger` (0–1) dan `ecoCd` (timestamp) disimpan dalam setiap record fauna. Keduanya opsional pada validator agar snapshot F11.55 tetap valid. Restore memberi nilai awal 0.15 dan 0; versi fauna tetap `v = 1`, world schema tetap 2, dan array WebSocket `M` tidak berubah.

## Optimasi dan batasan

Simulasi hanya berjalan pada pulau yang memiliki pemain aktif, sesuai optimasi sebelumnya. Jumlah fauna per pulau tetap dibatasi 40. Tidak ada dependency baru, mesh baru, texture baru, atau render pass tambahan.

Waypoint makan belum mengonsumsi node tanaman/alga yang persisten. Migrasi musiman, rantai sumber daya yang dapat habis, penyakit, penjinakan pemain, kandang dan hasil ternak otomatis masih backlog terpisah. Pengujian otomatis tidak menggantikan uji visual browser atau benchmark GPU fisik.
