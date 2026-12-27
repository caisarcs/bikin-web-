# BAGIAN-2-ITEM-MATERIAL

**Tanggal:** 26 Desember 2026  
**Basis proyek:** `proyek-F11.14-bagian1-selesai.zip`  
**Status:** implementasi dan regresi otomatis selesai; uji visual gameplay di browser/HP fisik belum dilakukan.

## 1. Tujuan dan hasil

Bagian 2 menyatukan katalog item, aturan inventaris, stack, berat, crafting, durability, loot lingkungan, dan validasi item ke satu sumber aturan bersama. Implementasi mempertahankan bentuk inventaris lama dan ID yang sudah dipakai save agar update tidak menghapus barang pemain atau membuat resep lama kehilangan referensi.

Hasil audit dan implementasi: **95 ID item unik**, termasuk **65 ID lama dipertahankan**. Semua item memiliki nama, kategori, ikon, deskripsi, kelangkaan, kualitas dasar, batas stack, dan berat; item yang memang aus juga memiliki nilai durability. Tidak dibuat ID baru bernama `tanah` atau item generik lain yang menduplikasi material lama: tanah tetap memakai `tanahliat`, sedangkan serat memakai `daun`, `tali`, `seratrami`, dan `talikuat`.

## 2. Audit sistem sebelum perubahan

| Sumber lama | Temuan audit | Penanganan Bagian 2 |
|---|---|---|
| `game/raft/js/items.js` | Metadata item tambahan, daftar tanaman, nama/kategori yang belum menjadi katalog penuh. | Diperluas menjadi database item terpusat dan tetap mengekspor API kompatibel `items`, `itemIds`, `get`, `isItem`, dan kategori. |
| `game/raft/js/raft.js` | Inventaris lama berupa object `{id: jumlah}`; nama/ikon, resep, konsumsi, building, dan proses stasiun terletak di beberapa bagian. | Nama UI diturunkan dari katalog. Operasi inventory dan resep umum memakai `ItemSystem`; alur proses stasiun lama tetap dipertahankan. |
| `game/raft/js/mob-loot-core.js` | Loot mob menggunakan tabel drop tersendiri. | Setiap item drop harus terdaftar di katalog terpusat; tabel lama dipertahankan. |
| `game/raft/js/island-world-core.js` | Peti pulau menggunakan reward pool per biome dan seed deterministik. | Reward pool lama dipertahankan, ditambah satu roll konteks lingkungan deterministik. |
| `game/raft/js/npc.js` | Barter pedagang memiliki daftar penawaran dan operasi jumlah sendiri. | Transaksi divalidasi terhadap katalog dan memakai remove/add bersama; penawaran lama tidak dihapus. |
| `game/raft/js/server-validation-core.js` | Snapshot profil dan penyimpanan menerima map item berbentuk jumlah. | Ditambahkan allowlist ID katalog, batas jumlah, dan validasi durability; payload lama tetap diterima bila valid. |
| Save lokal / profil MP | Save lokal versi 3 menyimpan map inventaris; profil MP tidak selalu memiliki durability. | Versi save tetap 3; durability opsional, ID lama tidak diganti. Snapshot MP menyertakan durability hanya jika tersedia. |

## 3. Database item terpusat

Lokasi utama: `game/raft/js/items.js`. Runtime rules: `game/raft/js/item-system-core.js`.

Kategori yang tercatat dalam katalog:

| Kategori | Jumlah | ID |
|---|---:|---|
| material | 7 | `kayu`, `plastik`, `besi`, `daun`, `tali`, `vinegoo`, `talikuat` |
| construction | 8 | `batu`, `paku`, `batabasah`, `batakering`, `baut`, `engsel`, `kaca`, `obor` |
| mineral | 6 | `pasir`, `tanahliat`, `bijihbesi`, `bijihtembaga`, `ingotbesi`, `ingottembaga` |
| technology | 7 | `papanSirkuit`, `baterai`, `bahanbakar`, `penerima`, `antena`, `mesin`, `kemudi` |
| food | 23 | `ikan`, `ikanmatang`, `air`, `kaleng`, `kelapa`, `kentang`, `bit`, `nanas`, `semangka`, `mangga`, `daging`, `madu`, `jusbuah`, `supikan`, `kentangpanggang`, `bitpanggang`, `dagingpanggang`, `kerangbakar`, `pepesikan`, `supkentang`, `nasikelapa`, `saladbuah`, `ikanasap` |
| sea | 3 | `kerang`, `rumputlaut`, `airAsin` |
| rare | 6 | `cangkang`, `kulit`, `bulu`, `wol`, `taring`, `racun` |
| exploration | 3 | `botol`, `cangkir`, `kacamata` |
| decoration | 1 | `bunga` |
| plant | 10 | `seedkentang`, `seedbit`, `seednanas`, `seedsemangka`, `seedmangga`, `seedaloe`, `lidahbuaya`, `seedrami`, `seratrami`, `kompos` |
| trade | 1 | `koin` |
| protection | 6 | `perbanherbal`, `zirah`, `zirahkuat`, `sarung`, `sepatu`, `topi` |
| tool | 14 | `hook`, `jangkar`, `parang`, `tombak`, `kapak`, `kapakbesi`, `tombakbesi`, `busur`, `belati`, `pedang`, `pedangbesi`, `tangan`, `panah`, `panahbesi` |

### Field metadata

- `name`: nama yang ditampilkan.
- `category`: kelompok fungsi item.
- `icon`: ikon/emoji untuk UI dan sprite item yang dibuang.
- `description`: fungsi gameplay item.
- `rarity`: `common`, `uncommon`, atau `rare` pada isi katalog saat ini.
- `quality`: kualitas dasar turunan rarity: `standard`, `refined`, atau `superior`. Belum ada item berkualitas `exceptional`/epic.
- `stack`: jumlah maksimum per stack logis saat dipecah/ditampilkan.
- `weight`: bobot unit untuk perhitungan kapasitas.
- `durability`: hanya ada pada perlengkapan yang memang mengalami aus.
- Flag opsional seperti `equipment` dan `perishable` menandai perilaku item.

Ringkasan rarity: **46 common, 36 uncommon, dan 13 rare**. Nilai rarity/quality saat ini adalah kelas metadata tetap, bukan roll kualitas acak per instance.

### Daftar lengkap katalog (95 item)

| ID stabil | Nama | Kategori | Ikon | Fungsi | Rarity / quality | Stack | Berat/unit | Durability |
|---|---|---|---|---|---|---:|---:|---:|
| `kayu` | Kayu | material | 🪵 | Kayu hanyut untuk pondasi, alat, bahan bakar, dan struktur rakit. | common / standard | 99 | 1.2 | — |
| `plastik` | Plastik | material | 🧴 | Plastik bekas untuk wadah, pemurni, dan perangkat rakit. | common / standard | 99 | 0.35 | — |
| `besi` | Besi Bekas | material | ⚙️ | Scrap logam untuk paku, komponen, dan peralatan awal. | common / standard | 99 | 1.1 | — |
| `daun` | Daun | material | 🌿 | Daun palem untuk tali, anyaman, dan makanan bungkus. | common / standard | 99 | 0.08 | — |
| `tali` | Tali | material | 🪢 | Anyaman daun sebagai pengikat konstruksi dan perkakas. | common / standard | 99 | 0.25 | — |
| `batu` | Batu | construction | 🪨 | Batu padat untuk konstruksi dan bahan proses. | common / standard | 99 | 1.4 | — |
| `pasir` | Pasir | mineral | 🏖️ | Pasir pantai yang dapat dilebur menjadi kaca. | common / standard | 99 | 0.7 | — |
| `tanahliat` | Tanah Liat | mineral | 🟤 | Tanah liat untuk bata, panci, dan proses kerajinan. | common / standard | 99 | 0.9 | — |
| `paku` | Paku | construction | 📌 | Pengikat untuk bangunan dan stasiun rakit. | common / standard | 99 | 0.08 | — |
| `batabasah` | Bata Basah | construction | 🧱 | Bata tanah liat yang harus dikeringkan di rak pengering. | common / standard | 50 | 1.5 | — |
| `batakering` | Bata Kering | construction | 🧱 | Bata kuat untuk membuat stasiun pemrosesan. | uncommon / refined | 50 | 1.4 | — |
| `baut` | Baut | construction | 🔧 | Komponen mekanis untuk teknologi dan upgrade rakit. | uncommon / refined | 99 | 0.12 | — |
| `engsel` | Engsel | construction | ⚙️ | Komponen bergerak untuk peti dan mesin. | uncommon / refined | 99 | 0.18 | — |
| `bijihbesi` | Bijih Besi | mineral | ⛏️ | Bijih mentah yang dilebur menjadi ingot besi. | uncommon / refined | 99 | 1.3 | — |
| `bijihtembaga` | Bijih Tembaga | mineral | 🟠 | Bijih tembaga untuk komponen elektronik. | uncommon / refined | 99 | 1.25 | — |
| `ingotbesi` | Ingot Besi | mineral | 🔩 | Logam hasil peleburan bijih besi untuk teknologi dan senjata. | uncommon / refined | 99 | 1.1 | — |
| `ingottembaga` | Ingot Tembaga | mineral | 🟠 | Tembaga murni untuk perangkat elektronik. | uncommon / refined | 99 | 1.05 | — |
| `kaca` | Kaca | construction | 🪟 | Hasil peleburan pasir untuk perangkat dan bangunan. | uncommon / refined | 50 | 0.55 | — |
| `papanSirkuit` | Papan Sirkuit | technology | 💾 | Komponen elektronik untuk antena dan mesin kapal. | rare / superior | 20 | 0.25 | — |
| `baterai` | Baterai | technology | 🔋 | Sumber energi untuk perangkat dan penyiram otomatis. | uncommon / refined | 20 | 0.5 | — |
| `vinegoo` | Vine Goo | material | 🧪 | Bahan lengket hasil pengolahan rumput laut untuk teknologi. | uncommon / refined | 50 | 0.3 | — |
| `ikan` | Ikan Mentah | food | 🐟 | Hasil pancingan yang dapat dimakan atau dimasak. | common / standard | 20 | 0.45 | — |
| `ikanmatang` | Ikan Matang | food | 🍖 | Ikan yang telah dimasak untuk memulihkan status. | common / standard | 20 | 0.4 | — |
| `kerang` | Kerang | sea | 🐚 | Hasil pantai untuk kerang bakar atau barter. | common / standard | 50 | 0.12 | — |
| `cangkang` | Cangkang Tebal | rare | 🐚 | Cangkang kuat dari fauna laut untuk barter dan material. | uncommon / refined | 50 | 0.4 | — |
| `rumputlaut` | Rumput Laut | sea | 🌱 | Tanaman laut untuk Vine Goo, kompos, dan bahan bakar. | common / standard | 99 | 0.15 | — |
| `airAsin` | Air Laut | sea | 🌊 | Air mentah yang harus dimurnikan sebelum diminum. | common / standard | 20 | 1 | — |
| `air` | Air Bersih | food | 💧 | Air minum hasil pemurnian untuk memulihkan hidrasi. | common / standard | 20 | 1 | — |
| `botol` | Botol Kosong | exploration | 🍶 | Wadah berulang pakai untuk mengambil dan memurnikan air. | common / standard | 10 | 0.25 | — |
| `cangkir` | Cangkir Kosong | exploration | 🥛 | Wadah kecil berulang pakai untuk mengambil air laut. | common / standard | 10 | 0.12 | — |
| `kaleng` | Makanan Kaleng | food | 🥫 | Ransum tahan lama yang dapat langsung dikonsumsi untuk memulihkan status. | common / standard | 20 | 0.32 | — |
| `kelapa` | Kelapa | food | 🥥 | Buah yang memulihkan kenyang dan hidrasi. | common / standard | 20 | 0.5 | — |
| `bunga` | Bunga | decoration | 🌼 | Bunga hias yang dapat ditukar kepada pedagang; dekorasi tetap memiliki nilai gameplay. | common / standard | 50 | 0.05 | — |
| `seedkentang` | Benih Kentang | plant | 🌱 | Benih untuk menumbuhkan kentang di lahan tanam. | common / standard | 50 | 0.02 | — |
| `seedbit` | Benih Bit | plant | 🌱 | Benih untuk menumbuhkan bit di lahan tanam. | common / standard | 50 | 0.02 | — |
| `seednanas` | Benih Nanas | plant | 🌱 | Benih untuk menumbuhkan nanas di lahan tanam. | uncommon / refined | 30 | 0.03 | — |
| `seedsemangka` | Benih Semangka | plant | 🌱 | Benih untuk menumbuhkan semangka di lahan tanam. | uncommon / refined | 30 | 0.03 | — |
| `seedmangga` | Benih Mangga | plant | 🌱 | Benih untuk menumbuhkan mangga di lahan tanam. | uncommon / refined | 30 | 0.03 | — |
| `seedaloe` | Benih Lidah Buaya | plant | 🌱 | Benih tanaman obat untuk menghasilkan lidah buaya. | uncommon / refined | 30 | 0.03 | — |
| `lidahbuaya` | Lidah Buaya | plant | 🌿 | Tanaman obat untuk membuat perban herbal. | uncommon / refined | 30 | 0.15 | — |
| `seedrami` | Benih Rami | plant | 🌱 | Benih tanaman penghasil serat rami. | uncommon / refined | 30 | 0.03 | — |
| `seratrami` | Serat Rami | plant | 🧵 | Serat kuat untuk tali khusus dan perlengkapan. | uncommon / refined | 50 | 0.08 | — |
| `kompos` | Kompos | plant | 🪴 | Pupuk organik untuk mempercepat pertumbuhan tanaman. | common / standard | 50 | 0.35 | — |
| `kentang` | Kentang | food | 🥔 | Hasil panen yang dapat dimakan atau dipanggang. | common / standard | 20 | 0.25 | — |
| `bit` | Bit | food | 🥬 | Hasil panen yang dapat dimakan atau diolah menjadi sup. | common / standard | 20 | 0.2 | — |
| `nanas` | Nanas | food | 🍍 | Buah tropis untuk makanan dan jus. | common / standard | 20 | 0.45 | — |
| `semangka` | Semangka | food | 🍉 | Buah kaya air untuk makanan dan jus. | common / standard | 10 | 1.1 | — |
| `mangga` | Mangga | food | 🥭 | Buah tropis untuk makanan dan jus. | common / standard | 20 | 0.3 | — |
| `daging` | Daging Mentah | food | 🥩 | Daging hasil berburu untuk dimasak atau diolah menjadi kompos. | common / standard | 20 | 0.6 | — |
| `kulit` | Kulit Hewan | rare | 🟫 | Bahan perlindungan dan barang barter dari fauna pulau. | uncommon / refined | 50 | 0.45 | — |
| `bulu` | Bulu | rare | 🪶 | Bahan ringan untuk membuat anak panah. | common / standard | 50 | 0.03 | — |
| `wol` | Wol | rare | 🧶 | Serat hewan untuk barter dan perlengkapan perlindungan. | rare / superior | 30 | 0.2 | — |
| `taring` | Taring Hewan | rare | 🦷 | Material langka dari fauna untuk barter. | rare / superior | 30 | 0.08 | — |
| `racun` | Kantung Racun | rare | 🧪 | Material berbahaya dari fauna yang bernilai tinggi bagi pedagang. | rare / superior | 20 | 0.12 | — |
| `madu` | Madu | food | 🍯 | Bahan pangan untuk olahan makanan. | uncommon / refined | 20 | 0.25 | — |
| `koin` | Koin Pedagang | trade | 🪙 | Mata uang untuk membeli bahan dan perlengkapan dari pedagang. | uncommon / refined | 999 | 0.01 | — |
| `jusbuah` | Jus Buah | food | 🧃 | Minuman olahan buah untuk memulihkan hidrasi. | uncommon / refined | 10 | 0.45 | — |
| `supikan` | Sup Ikan | food | 🍲 | Hidangan hangat untuk memulihkan banyak status. | uncommon / refined | 10 | 0.65 | — |
| `kentangpanggang` | Kentang Panggang | food | 🥔 | Kentang matang yang lebih mengenyangkan. | common / standard | 20 | 0.25 | — |
| `bitpanggang` | Bit Panggang | food | 🥬 | Bit matang untuk memulihkan status. | common / standard | 20 | 0.2 | — |
| `dagingpanggang` | Daging Panggang | food | 🍖 | Daging matang untuk memulihkan kesehatan dan stamina. | common / standard | 20 | 0.55 | — |
| `kerangbakar` | Kerang Bakar | food | 🐚 | Kerang yang dipanggang untuk makanan praktis. | common / standard | 20 | 0.15 | — |
| `pepesikan` | Pepes Ikan | food | 🍲 | Ikan berbumbu daun untuk memulihkan banyak status. | uncommon / refined | 10 | 0.55 | — |
| `supkentang` | Sup Kentang | food | 🥣 | Sup kentang dan bit untuk kenyang dan hidrasi. | uncommon / refined | 10 | 0.55 | — |
| `nasikelapa` | Nasi Kelapa | food | 🍚 | Hidangan berat untuk memulihkan banyak status. | uncommon / refined | 10 | 0.6 | — |
| `saladbuah` | Salad Buah | food | 🥗 | Campuran buah segar untuk memulihkan status. | common / standard | 10 | 0.4 | — |
| `ikanasap` | Ikan Asap | food | 🍢 | Ikan olahan yang lebih awet untuk perjalanan. | uncommon / refined | 20 | 0.4 | — |
| `perbanherbal` | Perban Herbal | protection | 🩹 | Perlengkapan medis sekali pakai untuk memulihkan kesehatan. | uncommon / refined | 10 | 0.15 | — |
| `talikuat` | Tali Rami Kuat | material | 🪢 | Tali khusus untuk upgrade perlengkapan tingkat lanjut. | rare / superior | 30 | 0.3 | — |
| `hook` | Hook | tool | 🪝 | Kail utama untuk menarik barang hanyut. | common / standard | 1 | 1.1 | — |
| `jangkar` | Hook Besi | tool | 🪝 | Kail upgrade yang menjangkau barang lebih jauh dan menarik lebih cepat. | uncommon / refined | 1 | 1.4 | 180 |
| `parang` | Parang | tool | 🔪 | Senjata cepat untuk pertahanan saat menjelajah. | common / standard | 1 | 1.3 | 120 |
| `tombak` | Tombak | tool | 🔱 | Senjata berjangkauan panjang untuk pertahanan. | common / standard | 1 | 1.6 | 140 |
| `kapak` | Kapak | tool | 🪓 | Perkakas tebang dan senjata dengan pukulan berat. | uncommon / refined | 1 | 1.8 | 160 |
| `kapakbesi` | Kapak Baja | tool | 🪓 | Kapak upgrade untuk menebang dengan lebih efektif. | rare / superior | 1 | 2 | 240 |
| `tombakbesi` | Tombak Besi | tool | 🗡️ | Tombak kuat untuk menghadapi fauna berbahaya. | rare / superior | 1 | 1.9 | 220 |
| `busur` | Busur | tool | 🏹 | Senjata jarak jauh yang menggunakan anak panah. | uncommon / refined | 1 | 1.2 | 160 |
| `belati` | Belati | tool | 🔪 | Senjata ringan dengan serangan cepat. | common / standard | 1 | 0.8 | 110 |
| `pedang` | Pedang Kayu | tool | 🗡️ | Senjata seimbang untuk pertahanan awal. | common / standard | 1 | 1.4 | 120 |
| `pedangbesi` | Pedang Besi | tool | ⚔️ | Senjata kuat untuk pertahanan tingkat lanjut. | rare / superior | 1 | 1.8 | 240 |
| `zirah` | Zirah Rakit | protection | 🛡️ | Perlengkapan pelindung yang mengurangi kerusakan gigitan hiu. | uncommon / refined | 1 | 3 | 220 |
| `zirahkuat` | Zirah Tebal | protection | 🛡️ | Upgrade zirah untuk mengurangi kerusakan fauna lebih besar. | rare / superior | 1 | 3.5 | 320 |
| `sarung` | Sarung Tangan | protection | 🧤 | Membantu mempercepat proses menarik kail. | common / standard | 1 | 0.35 | — |
| `sepatu` | Sepatu Katak | protection | 🩴 | Perlengkapan yang meningkatkan kecepatan berenang. | uncommon / refined | 1 | 0.8 | — |
| `kacamata` | Kacamata Selam | exploration | 🥽 | Perlengkapan untuk membantu eksplorasi bawah air. | uncommon / refined | 1 | 0.3 | — |
| `topi` | Topi Jerami | protection | 👒 | Perlengkapan yang mengurangi laju kebutuhan hidrasi. | common / standard | 1 | 0.2 | — |
| `tangan` | Tangan Kosong | tool | ✊ | Perlengkapan bawaan untuk interaksi saat tidak memegang senjata. | common / standard | 1 | 0 | — |
| `panah` | Anak Panah | tool | 🏹 | Amunisi standar untuk busur. | common / standard | 50 | 0.06 | — |
| `panahbesi` | Panah Baja | tool | 🎯 | Amunisi kuat untuk busur. | uncommon / refined | 50 | 0.08 | — |
| `obor` | Obor | construction | 🔥 | Sumber penerangan yang dapat dipasang di rakit. | common / standard | 10 | 0.8 | — |
| `bahanbakar` | Bahan Bakar | technology | ⛽ | Bahan bakar nabati untuk mengoperasikan mesin kapal. | uncommon / refined | 50 | 0.6 | — |
| `penerima` | Penerima Radio | technology | 📻 | Perangkat untuk menangkap sinyal cerita dari pulau tujuan. | rare / superior | 1 | 2 | — |
| `antena` | Antena Pemandu | technology | 📡 | Perangkat navigasi untuk menemukan pulau cerita berikutnya. | rare / superior | 1 | 2.5 | — |
| `mesin` | Mesin Kapal | technology | ⚙️ | Perangkat penggerak rakit yang menggunakan bahan bakar. | rare / superior | 1 | 8 | — |
| `kemudi` | Roda Kemudi | technology | 🧭 | Perangkat untuk mengatur dan menjaga arah pelayaran. | rare / superior | 1 | 3 | — |

## 4. Inventaris, stack, berat, split, dan transfer

Semua operasi bersama ada di `item-system-core.js`:

- `validItemMap`: hanya menerima object biasa, ID katalog yang terdaftar, integer non-negatif, hingga 1.000.000 per ID, maksimum 80 key termasuk key bernilai nol untuk kompatibilitas save lama.
- `add` / `pickup`: menambahkan item, melaporkan jumlah diterima dan overflow; pickup menerapkan batas berat tas.
- `remove` / `consume`: mengurangi item dan mempertahankan key dengan jumlah nol agar bentuk map lama tidak berubah.
- `maxStack` / `splitQuantity`: menggunakan limit katalog; contoh 130 kayu menjadi stack logis 99 + 31.
- `split` / `drop`: mengurangi kuantitas dan menghasilkan payload item yang terpisah.
- `transfer`: pemindahan sebagian/penuh dengan pembatas kapasitas berat dan batas jenis item peti.

**Model kompatibilitas:** inventaris pemain tetap map agregat `itemId => jumlah`, bukan array slot per-item. Batas stack dipakai saat menghitung pecahan stack dan operasi transfer; game belum menyimpan setiap tumpukan sebagai objek slot independen. Dengan model map ini, tidak ada pemecahan save atau konversi slot yang bisa merusak data lama.

Batas yang dipakai saat ini:

- Kapasitas berat default tas: **250 unit berat**.
- Batas jumlah per ID: **1.000.000** untuk mencegah overflow.
- Peti: **20 jenis item aktif**; key lama bernilai nol tidak dihitung sebagai slot aktif.
- UI peti menyediakan simpan semua, simpan setengah, ambil semua, ambil setengah, dan ambil stack per item. Transfer parsial tetap dimungkinkan saat berat tas hampir penuh.

### Drop dan pickup di dunia

Tombol **Buang** sekarang mengurangi inventaris melalui `ItemSystem.drop`, membuat sprite terapung memakai ikon item, dan memasukkan item ke entitas dunia. Item bisa ditarik kembali dengan kail seperti loot terapung; jaring otomatis juga dapat mengambil item tersebut. ID dan kuantitas item buangan ikut ditulis di save lokal dan dibangun ulang saat load. Loot terapung lama tetap memakai jalur tabel `IT` yang sudah ada.

## 5. Crafting, pemrosesan, dan durability

- Daftar resep umum `RC` didaftarkan ke registry `ItemSystem.registerRecipes` (**38 resep**, termasuk resep obor dan resep/perlengkapan tambahan). Resep divalidasi: ID resep, item keluaran, semua bahan, kuantitas, dan batas jumlah harus sah.
- `ItemSystem.craft` mengecek bahan, status unlock, kecocokan stasiun, kepemilikan item unik, dan berat output. Crafting gagal mengembalikan inventaris sumber tanpa mengurangi bahan.
- Sistem proses yang telah ada seperti peleburan (`SMELT_RECIPES`), memasak (`POT_RECIPES`), pengeringan bata, serta pertumbuhan/panen tanaman tetap memakai proses waktunya sendiri agar save dan perilaku stasiun lama tidak berubah. Input/output itemnya tetap terikat dengan ID katalog.
- Perbaikan bug integrasi crafting: event tombol sekarang mengirim `stationReady: stationOk` secara eksplisit. Sebelumnya properti shorthand yang dipakai tidak cocok dengan nama variabel status stasiun.

12 item memiliki durability metadata:

| Item | Durability maksimum |
|---|---:|
| Hook Besi (`jangkar`) | 180 |
| Parang (`parang`) | 120 |
| Tombak (`tombak`) | 140 |
| Kapak (`kapak`) | 160 |
| Kapak Baja (`kapakbesi`) | 240 |
| Tombak Besi (`tombakbesi`) | 220 |
| Busur (`busur`) | 160 |
| Belati (`belati`) | 110 |
| Pedang Kayu (`pedang`) | 120 |
| Pedang Besi (`pedangbesi`) | 240 |
| Zirah Rakit (`zirah`) | 220 |
| Zirah Tebal (`zirahkuat`) | 320 |

Durability terpakai pada penggunaan yang relevan: senjata saat hit berhasil, busur saat menembak, kapak saat menebang pohon, hook upgrade saat dilempar, dan zirah saat menerima serangan mob. Saat nilai mencapai nol, perlengkapan dinonaktifkan dan pemain diberi notifikasi. Peralatan pasif yang tidak mempunyai perilaku aus tidak diberi durability buatan.

## 6. Loot berdasarkan lingkungan dan mob

Tabel loot lingkungan berada di `ItemSystem.ENVIRONMENT_LOOT`:

| Lingkungan | Tema loot |
|---|---|
| `ocean` | kayu, plastik, daun, tali, botol, kaleng |
| `tropical` | kelapa, daun, buah tropis, benih aloe, bunga |
| `rocky` | batu, pasir, tanah liat, bijih besi/tembaga, kerang |
| `reef` | rumput laut, kerang, pasir, batu, cangkang, bunga |
| `mangrove` | kayu, daun, rumput laut, tanah liat, benih rami, kelapa |
| `lush` | buah, bunga, benih tanaman, madu |
| `cold` | batu, bijih, bulu, kulit, wol |
| `wreck` | besi, plastik, kayu, tali, baut, engsel, koin |
| `urban` | besi, baut, engsel, ingot, papan sirkuit, baterai, koin |
| `oasis` | kelapa, air, buah, bunga |

`rollEnvironment` menggunakan bobot probabilitas, rentang kuantitas, jumlah draw yang dibatasi, dan RNG yang dapat diinjeksi untuk tes deterministik. Reward peti biome lama tidak dihapus; setiap reward cache mendapat satu tambahan roll sesuai konteks biome (mis. coral diarahkan ke reef). Pembaruan tidak mengganti loot pool dunia yang sudah ada.

`mob-loot-core.js` mempertahankan tabel drop mob lama tetapi mengabaikan ID yang tidak terdaftar. Loot dari pulau, peti, mob, barang hanyut, pohon, panen, dan perdagangan semuanya berujung pada ID dalam katalog yang sama.

## 7. Integrasi lintas sistem

| Sistem | Integrasi |
|---|---|
| Inventaris & HUD | Nama/ikon/metadata dari katalog; berat total ditampilkan terhadap kapasitas tas. |
| Crafting | Registry resep terpusat untuk resep umum; resep lama yang terkait proses/stasiun tetap diproses sesuai alur waktunya. |
| Peti & gudang panen | Transfer menggunakan helper bersama; tas dibatasi berat, peti 20 jenis item aktif. |
| Pedagang | Transaksi memakai validasi ID, `remove` dan `add`; penawaran lama dipertahankan dan ada barter bunga, madu, wol. |
| Loot mob | Drop ID harus terdaftar di katalog. |
| Peti pulau | Reward lama tetap deterministik ditambah 1 loot kontekstual. |
| Item dunia | Barang buangan dapat dipungut dengan kail/jaring; penyimpanan lokal memuat ID dan kuantitasnya. |
| Save lokal | Format tetap `version: 3`; inventaris lama dinormalisasi tanpa mengubah ID. Durability bersifat field tambahan opsional. |
| Multiplayer | ID dan jumlah item, gear, hotbar, progres proses, storage peti, dan durability divalidasi server. Snapshot profil hanya menambahkan durability bila tersedia. |
| Kematian | Payload drop hanya menerima ID katalog yang terdaftar. |

## 8. Kompatibilitas dan keamanan data

- Seluruh **65 ID lama** dipertahankan persis; tidak ada rename dan tidak diperlukan migrasi ID.
- Save lama versi 1, 2, dan 3 tetap diterima oleh loader yang sudah ada. Inventaris dibersihkan melalui `normaliseLegacyInventory`: item valid dan jumlah aman dipertahankan, ID tak dikenal/jumlah rusak dibuang dari map yang dimuat.
- Save baru tetap versi 3. Field `durability` bersifat opsional, sehingga save lama yang belum memilikinya tidak gagal dimuat.
- ID tidak dikenal, key prototipe, jumlah negatif/non-integer/terlalu besar, durability untuk item yang tidak aus, serta storage dengan lebih dari 20 jenis item aktif ditolak validator.
- **Batas multiplayer yang masih tersisa:** validasi server memeriksa bentuk dan allowlist item, tetapi snapshot inventaris/gear masih berasal dari klien. Server belum membuktikan setiap perubahan jumlah lewat transaksi pickup/crafting/panen/loot yang otoritatif satu per satu. Ini risiko lama yang perlu ditangani di tahap server-authoritative inventory; Bagian 2 tidak mengklaimnya telah selesai.

## 9. Pengujian

Diperluas:

- `tests/item-system-core.test.js`: 95 item, 65 ID lama, ID unik, metadata, batas stack, hitung berat, kapasitas, invalid ID, pickup, split, drop, transfer peti, crafting sukses/gagal/terkunci/overflow, durability, loot deterministik, dan normalisasi inventaris save lama.
- `tests/server-validation-core.test.js`: 36 pemeriksaan; ID ilegal ditolak pada inventaris/gear/hotbar/peti/progres proses serta durability.
- `tests/player-state-core.test.js`: 10 pemeriksaan; durability opsional pada snapshot multiplayer dan field lama tetap terjaga.
- `tests/npc-trade-core.test.js`: 22 pemeriksaan; barter lama dan penawaran bunga/madu/wol.
- `tests/raft-interaction-ui.test.js`: kontrak UI peti, tombol E, sprite drop, serialisasi/restorasi item drop, dan jalur pickup kail.
- `tests/README.md`: dokumentasi cakupan test Bagian 2.

**Hasil terakhir:** seluruh `npm test` proyek lulus setelah integrasi; tes terarah Bagian 2 dan pemeriksaan sintaks JavaScript terkait juga lulus. Tidak ada suite lama yang dinonaktifkan.

## 10. Batas verifikasi

- Uji otomatis Node, kontrak integrasi, validator server, persistence helper, dan pemeriksaan source berhasil.
- Uji visual interaktif aktual di browser dan Android/HP belum dilakukan dalam sesi ini. Karena itu, tampilan sprite drop, rasa tarik kail pada item buangan, serta balancing beban/kelangkaan di gameplay belum dinyatakan tervalidasi secara visual.
- Batas stack saat ini adalah metadata/operasi pemecahan; inventaris tetap berupa map agregat. Model slot terpisah, durability per salinan item bila pemain menyimpan beberapa alat yang sama, dan transaksi inventaris multiplayer yang sepenuhnya server-authoritative merupakan pekerjaan tahap lanjutan.

---

## Addendum B2.1–B2.4 — Inventaris instance dan transaksi server (26 Desember 2026)

Addendum ini **memperbarui/menggantikan batasan lama pada bagian 7–10** untuk jalur yang sudah dipindahkan ke ledger server. Bagian-bagian proses gameplay yang belum dipindahkan tetap tercatat sebagai batasan dan tidak dinyatakan selesai.

### B2.1 — Inventaris slot dan instance

- Modul baru `game/raft/js/item-inventory-core.js` menyediakan model inventaris `version: 1` dengan `revision` dan array `slots`.
- Setiap slot memiliki `uid` unik, `id`, `quantity`, dan `quality`. Item bertumpuk dipisahkan sesuai batas stack dan kualitas. Item berdurability menjadi instance tunggal (`quantity: 1`) sehingga setiap perkakas memiliki `uid` serta nilai durability sendiri.
- Operasi inti mencakup migrasi map lama, konversi balik ke map untuk UI/save kompatibel, hitung jumlah/berat, add/remove, split, transfer, damage instance, validasi UID duplikat, validasi batas stack, dan kapasitas.
- Server menyimpan `inventoryState` pada profil pemain; `me.inventory` tetap dipertahankan sebagai proyeksi map lama. Dengan begitu save lama tidak perlu mengganti nama ID dan konsumen UI lama masih menerima format jumlah per-ID.
- Batas inventaris saat ini maksimal 512 slot dan kapasitas berat default 250. Kualitas dipisahkan saat stacking. Perkakas/armor yang memiliki durability dibuat sebagai instance tersendiri.

### B2.2 — Ledger item server-authoritative

- Modul baru `game/raft/js/item-transaction-core.js` menerapkan transaksi dengan `requestId`, `baseRevision`, aksi allowlist, validasi ID, dan revision yang bertambah hanya setelah mutasi sukses.
- Aksi transaksi yang disediakan: `craft`, `drop`, `consume`, `pickup`, `trade`, `damage`; pemberian umum (`grant`) ditolak kecuali konteks pemanggil server secara eksplisit mengizinkannya.
- Server menyimpan ledger per pemain. Pesan snapshot profil `P` tidak lagi menimpa jumlah inventaris sesudah impor awal save lama; snapshot berikutnya diproyeksikan ke ledger dan gear disaring terhadap item yang benar-benar dimiliki.
- Klien mengirim satu transaksi pada satu waktu melalui antrean serial, memakai revision terkini, jeda 190 ms untuk memenuhi rate limit server, dan request ID stabil saat koneksi terputus. Server menyimpan riwayat idempotensi terbatas di memori (maksimal 128 request terakhir per ledger); revision lama ditolak.
- Server memvalidasi jarak dan keberadaan untuk pickup/drop fisik, kedekatan pedagang untuk barter, resep/stasiun crafting, kepemilikan item dan durability saat serangan mob. Reward peti pulau, loot mob, dan peti kematian ditambahkan langsung ke ledger server.
- Konsumsi online hanya menerapkan efek makanan setelah server mengonfirmasi pengurangan item. Serangan mob yang berhasil memproses durability senjata pada server; untuk busur, server memeriksa jenis dan jumlah amunisi yang dimiliki sebelum mengizinkan serangan.

### B2.3 — Integrasi loot, crafting, drop, pickup

- Crafting umum dari UI online memakai transaksi server; server mengurangi bahan dan menambah output secara atomik dalam ledger. Mode offline tetap menggunakan jalur lokal yang lama.
- Drop inventaris yang diminta pemain dibuat menjadi entitas dunia server dengan ID drop. Pickup memakai ID drop server, validasi kedekatan/kadaluarsa, batas kapasitas, dan klaim satu kali; status drop disiarkan ke pemain lain serta disimpan ke `world.itemDrops`.
- Barter online diproses terhadap katalog penawaran server. Loot cache pulau dan loot mob yang berhasil diberikan mengubah ledger dan revision server. Jika inventaris penuh pada sebagian jalur loot, item dapat dijatuhkan ke dunia sesuai implementasi jalur tersebut.
- Jalur drop/pickup fisik server disimpan dan dipulihkan melalui file dunia; item buangan lokal/offline tetap kompatibel dengan mekanisme save lama.

### B2.4 — Pengujian multiplayer, persistence, dan anti-duplikasi

- `tests/item-inventory-core.test.js`: migrasi legacy, instance unik, stack dan split, kualitas, berat/kapasitas, durability per instance, transfer, serta validasi UID/ID/stack.
- `tests/item-transaction-core.test.js`: craft, perubahan revision, replay request ID, revision kedaluwarsa, validasi resep/stasiun, drop/pickup satu kali, grant tak tepercaya ditolak, konsumsi, dan durability instance.
- `tests/item-drop-core.test.js`: lokasi, jarak, pemecahan jumlah drop, pickup tunggal, expiry, dan ID tidak sah.
- `tests/server-integration.test.js`: dua klien WebSocket, ledger server, crafting satu kali, snapshot inventaris palsu ditolak, drop/pickup, pickup ganda ditolak, save/restart, request lama pascarestart ditolak karena revision kedaluwarsa, ledger peti kematian, sinkronisasi multiplayer, dan durability senjata pada hit yang berhasil.
- Perintah `npm test` menjalankan seluruh suite proyek; hasil setelah perubahan B2.1–B2.4: **PASS seluruh rangkaian**. `node tests/server-integration.test.js` dan pemeriksaan sintaks `node --check` untuk file server, klien, serta tes integrasi juga PASS.

### Batas yang masih terbuka — jangan klaim 100%

Transaksi server-authoritative sudah mencakup jalur penting di atas, tetapi belum semua sumber/pemakaian item di gameplay lama memakai ledger. Masih ada jalur lokal atau snapshot dunia yang perlu dipindahkan/ditinjau, antara lain: loot sampah laut lama dan pickup sumber daya non-drop-server, tebang pohon dan panen, penanaman serta proses stasiun (smelting/cooking/drying), transfer inventaris peti/gudang, pembangunan/pembongkaran dan refund material, serta beberapa interaksi hewan/lingkungan. Jalur-jalur itu belum terbukti anti-duplikasi penuh pada multiplayer.

Riwayat idempotensi request disimpan di memori dan dibatasi 128 request, bukan sebagai journal permanen per transaksi. Revision inventaris persisten memberi perlindungan untuk request lama dengan revision lama setelah restart; uji ini tidak sama dengan pengujian penetrasi eksternal menyeluruh. Uji gameplay visual browser/Android/HP, dua perangkat nyata, beban serentak multi-pemain, dan audit keamanan eksternal **belum dilakukan**.

**Status addendum:** B2.1 dan jalur inti B2.2–B2.4 telah diimplementasikan dan lulus tes otomatis/integrasi yang tercantum. Bagian 2 **belum 100% tuntas** sampai semua jalur mutasi lokal dipindahkan/diamankan dan pengujian gameplay/perangkat nyata diselesaikan.

---

## Addendum B2.5 — Otoritas server untuk dunia, panen, proses, konstruksi, loot, dan hewan (26 Desember 2026)

Addendum ini adalah status terkini dan **menggantikan daftar jalur belum dipindahkan pada addendum B2.1–B2.4**. Semua aksi berikut kini memiliki jalur online server-authoritative. Mode offline tetap memakai mekanisme lokal yang kompatibel.

### Panen pohon dan tumbuhan
- Tebang pohon memakai aksi transaksi `chopTree`. Server memvalidasi pulau, slot pohon deterministik, jarak posisi pemain, kepemilikan kapak, jumlah hit, kapasitas inventaris, hadiah, dan durability instance kapak.
- Panen tumbuhan memakai `gatherFlora`. Server memvalidasi pulau, slot tumbuhan, jarak, status sudah dipanen, tabel hadiah berdasarkan jenis tumbuhan, dan kapasitas inventaris.
- Status pohon/tumbuhan tersimpan pada `world.json`, dikirim saat pemain join, dan disinkronkan ke klien melalui `TH`/`FU`. Permintaan panen ulang ditolak.

### Memasak, peleburan, pengeringan, dan pemurnian
- Memulai proses grill/panci/juicer, smelting, pengeringan bata, dan pemurnian air memakai `startStation`; bahan hanya dipotong pada ledger server.
- Timer proses dan pertumbuhan tanaman berjalan di `WorldAuthority.advanceWorld()` pada server. Klien online tidak menjalankan pemberian hasil proses lokal.
- Klaim hasil memakai `collectProcess`; server memastikan timer selesai dan hanya pemilik proses yang boleh mengambil hasil. Tanaman menyimpan `ownerUid` yang sama untuk pupuk/panen.
- Stasiun dengan proses aktif tidak dapat dibongkar sebelum selesai.

### Transfer peti dan gudang
- Transfer masuk/keluar memakai transaksi atomik `storageTransfer` yang menyentuh ledger inventaris dan state peti/gudang pada operasi yang sama.
- Server memvalidasi jenis objek, ID item, jumlah, batas 20 jenis item aktif, jumlah tersimpan, ketersediaan inventaris, kapasitas berat, dan jarak interaksi.
- Kegagalan validasi tidak mengubah inventaris maupun storage. Transfer bersaing memakai revision ledger, sehingga permintaan stale/replay tidak dapat menggandakan isi.

### Konstruksi, pembongkaran, dan refund
- Snapshot rakit yang diubah hanya diterapkan setelah host menyetujui; biaya dibebankan ke ledger pemain pengusul, bukan pemain yang sekadar menyampaikan persetujuan.
- `WorldAuthority.buildDelta()` menghitung biaya dari perbedaan struktur server-sebelumnya dan snapshot baru. Penghapusan struktur menghasilkan refund terhitung di server; isi peti/gudang yang dibongkar juga dikembalikan ke inventaris.
- Pondasi utama tidak dapat dihapus. Bangunan dengan tanaman/proses aktif tidak dapat dibongkar. Kapasitas inventaris dicek sebelum refund diterapkan.
- State dinamis pada bangunan yang sudah ada selalu berasal dari snapshot server. Bangunan baru dibersihkan dari storage/crop/job/cook/tank/fuel yang dikirim klien; peti baru selalu kosong dan penyiram baru mulai dengan tangki kosong.
- Snapshot dengan ID struktur duplikat, tipe tak dikenal, revisi dunia stale, atau biaya yang tidak mampu dibayar ditolak/dikoreksi.

### Loot lingkungan dan interaksi hewan
- Loot hanyut/ocean loot dibuat oleh server dari tabel `rollEnvironment('ocean')`, lalu menjadi world drop ber-ID yang dapat diambil satu kali melalui transaksi pickup.
- Loot peti pulau tetap ditentukan generator server dan termasuk loot kontekstual biome. Tebang pohon serta panen flora menghasilkan item dari server ledger; loot mob ditentukan `MobLoot.roll()` di server.
- Serangan mob memvalidasi pulau, jarak, cooldown, senjata yang benar-benar dimiliki, amunisi busur, damage, durability, kematian mob, dan hadiah loot pada server.
- Serangan hiu (`target: shark`) memvalidasi posisi pemain di air, jarak, arah hadap, senjata, amunisi, cooldown, durability, damage, status mati/respawn, serta reward/drops. Posisi, HP, flee/bite/dead state hiu disimulasikan dan disiarkan oleh server.
- Hadiah yang tidak muat dalam inventaris pada jalur mob/hiu dapat dijatuhkan sebagai entitas dunia server dengan klaim satu kali.

### Persistensi dan perlindungan replay
- `world.json` menyimpan item drop fisik, status panen pohon/flora, state hiu, state rakit, dan state eksplorasi. `players.json` menyimpan `inventoryState` instance/revision dan receipt request ID.
- Receipt idempotensi terakhir (maksimal 128 per pemain) dipersistenkan bersama profil, lalu dimuat ulang setelah restart. Request ID yang sudah tercatat tidak mengeksekusi mutasi lagi. Revision ledger juga membuat request dengan revision lama ditolak.
- Snapshot `P` berikutnya tidak dapat mengganti inventaris, gear yang tidak dimiliki, atau riset yang telah tersimpan di profil server. Impor pertama format profil lama tetap menjadi jalur migrasi kompatibilitas; data awal itu harus diperlakukan sebagai trusted legacy import.

### Tes dan hasil
- `tests/raft-world-authority-core.test.js` sekarang masuk perintah `npm test`, mencakup pemotongan bahan, crop ownership/timer, proses stasiun, peti, konstruksi/refund, bangunan baru dengan state palsu, timer penyiram, panen flora/pohon, serta validasi ID struktur duplikat.
- `tests/server-integration.test.js` menguji dua klien WebSocket, transaksi peti/stasiun/panen, gerak pulau realistis, klaim panen ulang, snapshot inventaris palsu, crafting replay, drop/pickup satu kali, restart/receipt, combat mob, dan serangan hiu dengan damage klien palsu.
- `tests/world-state-core.test.js` diperbarui untuk memastikan signature sinkronisasi rakit mengabaikan timer/state dinamis yang dimiliki server, agar tick tanaman/stasiun tidak memicu broadcast snapshot rakit penuh berulang.
- **PASS:** `npm test` seluruh suite proyek, termasuk `server-integration` dan `raft-world-authority-core`. `node --check` pada `index.js`, modul otoritas/transaksi, dan tes integrasi juga PASS.

### Batas verifikasi yang masih berlaku
- Impor pertama snapshot rakit/profil legacy masih dipertahankan untuk kompatibilitas save lama; data awal itu merupakan batas kepercayaan migrasi. Setelah world/profile server terbentuk, perubahan normal harus melewati aturan server di atas.
- Riwayat receipt idempotensi dibatasi 128 ID terakhir per pemain, bukan event journal tanpa batas. Save/restart dan replay dalam cakupan tes telah diuji, tetapi bukan audit penetrasi eksternal.
- Pengujian otomatis/integrasi berjalan pada Node di lingkungan kerja. Pengujian visual gameplay interaktif, Android/perangkat nyata, banyak pemain pada jaringan nyata, beban server jangka panjang, dan audit keamanan eksternal belum dilakukan.

**Status B2.5:** seluruh lima kelompok pekerjaan yang diminta telah memiliki implementasi server-authoritative dan lulus tes otomatis/integrasi. **Status BAGIAN 2: implementasi dan regresi kode selesai untuk cakupan yang diaudit; jangan disebut 100% terverifikasi sebelum uji browser/Android/perangkat nyata dan audit multiplayer eksternal dilakukan.**
