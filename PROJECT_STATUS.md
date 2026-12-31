# RAFT SURVIVAL — MASTER PROJECT STATUS

**Pembaruan terakhir:** F11.94.2 — Climate Scope & Hook Rope Attachment Hotfix  
**Tanggal:** 31 Desember 2026  
**Status proyek:** Rilis terbaru F11.94.2 adalah hotfix incremental di atas F11.94.1 untuk memperbaiki scope sampler climate transition dan sambungan tali kail ke model tangan pemain. World identity v16, harvesting server-authoritative lima hit, chunk tuning, save `{hits,cut}`, koordinat, slot panen, item/reward ID, dan otoritas server tetap dipertahankan; dunia v1–v15 tetap kompatibel tanpa migrasi paksa. Tahap roadmap formal berikutnya tetap F11.95 — Resource Node System.

> **FILE CATATAN TUNGGAL.** File ini adalah satu-satunya file Markdown baru yang dipakai sebagai pelacak status utama proyek. Semua status selesai, belum selesai, sedang dikerjakan, temuan audit, keputusan teknis, dan pekerjaan tersisa harus diperbarui di file ini. Jangan membuat file `.md` status/laporan/roadmap baru pada rilis berikutnya. Dokumentasi `.md` lama yang sudah ada di proyek tetap dipertahankan, tidak dihapus atau dipindah.

---

## 1. Aturan permanen pengerjaan

1. Lanjutkan secara inkremental dari ZIP rilis terakhir. Jangan mengganti proyek dengan rebuild/replacement.
2. Jangan menghapus file, aset, fitur, modul, dependensi, konfigurasi, data, save, atau backup lama. File yang tidak berubah tetap harus ada di ZIP lengkap.
3. Setiap ZIP rilis harus menyertakan seluruh proyek, termasuk `node_modules/`, `data/`, `backup/`, semua halaman non-Raft, aset, file lama, file baru, dan file yang diubah.
4. Jangan menimpa save dunia aktif/server dengan data paket yang lebih lama. Periksa dan pertahankan data runtime yang lebih baru.
5. Renderer tetap Three.js r128. Jangan mengganti ke Babylon.js.
6. Target kompatibilitas mencakup perangkat GPU Mali-G615 MC2 dan perangkat kelas rendah. FPS, stabilitas, dan penggunaan baterai diprioritaskan tanpa menghilangkan kualitas visual secara sembarangan.
7. Jangan memakai layanan/fitur berbayar atau mengeluarkan biaya/kredit tambahan tanpa persetujuan eksplisit. Kredit TinyFish yang sudah diizinkan hanya untuk QA/pengembangan Raft.
8. Catat cakupan verifikasi dengan jujur. Tes otomatis bukan bukti visual browser, multiplayer lintas perangkat, FPS fisik, suhu, atau baterai.
9. Untuk setiap rilis berikutnya, perbarui bagian status di file ini; jangan membuat file `.md` baru untuk catatan rilis.

## 2. Baseline dan rilis terakhir

### Baseline sebelum audit

- **Rilis:** F11.77 — Cave Immersion & Mining Polish.
- **Arsip sumber:** `raft-survival-F11.77-cave-immersion-mining-polish-full.zip`.
- **SHA-256:** `b3c8b3144066faf6241d1eff2824ea822a51df9f88af285f2e6bc961020ff91f`.
- **Isi:** 1.072 file sebelum F11.78.
- **Fitur:** fondasi ruang gua bawah tanah dan vein mining, shaft/landing tangga, bentuk stalaktit/stalagmit, palet gua, HUD target ore/progress, cooldown mining client/server, serta sistem mining server-authoritative.
- **Batas verifikasi F11.77:** tidak ada klaim inspeksi visual browser langsung, benchmark fisik Mali-G615, atau uji visual model kail/tali kapal.

### F11.78 — Island System Audit

- **Status tahap:** SELESAI.
- **Tujuan:** memeriksa sistem dunia/pulau yang sudah ada, menemukan jalur runtime aktif, membedakan sistem aktif dari aset/kerangka yang belum tersambung, dan menetapkan baseline roadmap berikutnya.
- **Perubahan runtime:** tidak ada perubahan kode gameplay pada tahap audit ini. Tahap ini hanya menambahkan file pelacak proyek tunggal ini.
- **Hasil audit:** generator pulau prosedural, streaming, geografi, vegetation, fauna, village layout dasar, cave/mining, persistence dan optimasi sudah memiliki fondasi nyata. Sebagian masih perlu dikembangkan agar sesuai target visual dan gameplay akhir.
- **Validasi:** 35 tes regresi terkait pulau/open-world/vegetasi/fauna/village/cave lulus; pemeriksaan sintaks 74 file JavaScript di `game/raft/js/` lulus; tidak ada kegagalan pada dua kelompok pemeriksaan tersebut.
- **Batas validasi:** belum dilakukan browser visual QA, pengukuran FPS/GPU pada Infinix/Mali fisik, tes suhu/baterai, atau pengujian multiplayer lintas perangkat.
- **Langkah berikutnya:** F11.79 — World Seed & Island Identity.

### F11.79 — World Seed & Island Identity

- **Status tahap:** SELESAI.
- **Baseline:** ZIP lengkap F11.78, SHA-256 `6d119718d918c9e08c7c8f656e9ecd21d868e06bfa56e6857a8332b520e7022c`.
- **Identitas dunia baru:** save template kosong mendapat ID dunia acak 128-bit (32 digit heksadesimal) dan seed 32-bit dari `crypto.randomBytes`; nilai disimpan dalam field additive `worldIdentity` pada `data/world.json`.
- **Persistensi awal:** identitas baru/migrasi ditulis atomik saat startup, sehingga restart sebelum pemain melakukan aksi tidak menghasilkan seed baru.
- **Kompatibilitas save lama:** save non-kosong yang belum memiliki identitas mendapat ID `legacy-default-5a17f8` dengan seed lama `0x5a17f8`; layout pulau, posisi, biome, dan namespace harvest lama tetap pada generator lama.
- **Validasi identitas:** identitas tersimpan divalidasi ketat; data identitas rusak membuat server berhenti dengan pesan error dan tidak menimpa save.
- **Integrasi server/client:** server memasang identitas sebelum memuat generator; endpoint login-only `/api/raft/world/identity` mengirim identitas tanpa cache; bootstrap browser mengambilnya sebelum mengevaluasi generator; welcome WebSocket dan koreksi world membawa identitas yang sama.
- **Identitas pulau:** `islandIdentity(index, seed)` menyediakan ID komposit stabil world/island, world ID, seed turunan deterministik, biome, generation version, dan world layer tanpa mengubah ID pulau lama.
- **Cache:** token startup, generator, dan `raft.js` diperbarui agar perubahan runtime tidak memakai skrip lama dari cache.
- **Pengujian:** tes identitas baru/migrasi/validasi, server HTTP+WebSocket, persistensi saat boot dan restart, serta regresi seed generator dijalankan; pemeriksaan sintaks dan 123 tes proyek dijalankan dalam kelompok/batch.
- **Batas validasi:** satu eksekusi penuh `npm test` melewati batas waktu runner; tiap tes terdaftar dijalankan dan lulus dalam kelompok terpisah. Belum dilakukan browser visual QA, uji lintas perangkat secara fisik, atau benchmark FPS/termal/baterai Mali-G615.
- **File:** dua file JavaScript baru (`world-identity-core.js` dan tesnya); `PROJECT_STATUS.md` diperbarui. Tidak ada file Markdown baru selain tracker yang sudah ada.
- **Preservasi:** seluruh 1.073 file dari F11.78 tetap ada; 0 file hilang; 47 file lama diubah; 2 file JavaScript baru; 0 file Markdown baru. `data/`, `backup/`, `node_modules/`, dan `public/` diverifikasi byte-identik dengan baseline.
- **Arsip lengkap:** `raft-survival-F11.79-world-seed-island-identity-full.zip`; seluruh isi proyek lama tetap disertakan, termasuk dependensi dan halaman non-Raft.
- **Langkah berikutnya:** F11.80 — Island Shape Generation.

### F11.80 — Island Shape Generation

- **Status tahap:** SELESAI.
- **Baseline:** ZIP lengkap F11.79, SHA-256 `03df19a24a2c8c87bb46820cf6d60bd11e11e750009f1640eef4c668fbecd27b`.
- **World identity v2:** dunia baru dibuat dengan `version: 2` dan `shapeVersion: 2`; identitas F11.79/legacy version 1 tetap memakai generator bentuk v1. Seed dan ID dunia tidak berubah.
- **Landform pesisir:** bentuk v2 menghasilkan 2–3 teluk dan 2–4 tanjung deterministik dari seed, dengan jumlah teluk tambahan untuk formasi crescent. Variasi harmonik pantai menambah detail tanpa memakai ulang random stream penempatan vegetasi/resource.
- **Kontur:** API `coastlineLayout(index, seed, requestedSegments)` mengembalikan titik kontur, fitur, perimeter, dan estimasi area; jumlah sampel dibatasi 32–256. Cache geometri dan area dibatasi agar query dunia terbuka tidak tumbuh tanpa batas.
- **Runtime mesh:** renderer memakai resolusi kontur lebih tinggi untuk pulau v2; resolusi v1 tetap dipertahankan untuk save lama. Jalur coarse/mobile tetap memiliki batas segmen/ring tersendiri.
- **Aturan gameplay:** `isLand`/shoreline authority tetap menjadi acuan darat-air. Estimasi luas memakai sampling kontur v2 yang dikalibrasi terhadap batas darat, sehingga aturan ukuran pulau/kelayakan settlement lebih konsisten dengan geometri yang tampak.
- **Cache:** token cache bootstrap, generator, dan runtime diperbarui ke F11.80 agar browser tidak memakai JavaScript rilis lama.
- **Pengujian khusus:** tes F11.80 membuktikan determinisme v2, migrasi/kompatibilitas v1, batas kontur, aturan darat-air, dan integrasi LOD. Tes settlement F11.65 memeriksa 60 pulau dalam 10 seed; tes F11.64 memeriksa 12 pulau besar/giant. Integrasi server, auth gate, Block Blast persistence, geografi, streaming, dan render budget lulus.
- **Pengujian umum:** 124 skrip tes proyek dijalankan dan lulus dalam batch terpisah. Setelah penyesuaian terakhir pada resolusi mesh dan regex regresi, tes terkait F11.80, identity, settlement, large-island, startup auth, server integration, Block Blast server, geography, open-world streaming, dan render budget dijalankan ulang dan lulus. 252 file JavaScript diperiksa dengan `node --check`, semuanya lulus. Satu eksekusi gabungan tes melewati batas waktu saat tes server; tes server yang sama lulus ketika dijalankan sendiri.
- **Preservasi:** seluruh file baseline F11.79 dipertahankan tanpa penghapusan; tepat satu file JavaScript tes baru ditambahkan (`tests/raft-f1180-island-shape-generation.test.js`). Tidak ada file Markdown baru. Isi `data/`, `backup/`, `node_modules/`, dan `public/` dipertahankan byte-identik. `PROJECT_STATUS.md` yang sudah ada diperbarui sebagai satu-satunya catatan status.
- **Batas validasi:** belum dilakukan browser visual QA, screenshot visual, benchmark langsung pada Mali-G615, uji FPS/termal/baterai, atau multiplayer lintas perangkat fisik.
- **Langkah berikutnya:** F11.81 — Terrain Heightmap & Geological Foundation.

### F11.81 — Terrain Heightmap & Geological Foundation

- **Status tahap:** SELESAI.
- **Baseline:** ZIP lengkap F11.80 — `raft-survival-F11.80-island-shape-generation-full.zip`; SHA-256 `f0f6ee880777f22bd4e65a6640cdcebc71e2ba456a5e1beff464edb7fa5cccd3`.
- **Skema identitas:** dunia baru mulai F11.81 menggunakan `version: 3`, `shapeVersion: 2`, `terrainVersion: 2`. Identitas F11.80 version 2 tetap valid, tidak ditulis ulang, dan tetap memakai terrain point-sampled lama; identity version 1/legacy juga tidak berubah.
- **Heightfield deterministik:** generator menyediakan `terrainHeightfield(index, seed, resolution)` dengan grid ganjil yang dibatasi 17–97, default 41×41, rentang elevasi, koordinat extent/spacing, land mask, serta cache berkapasitas terbatas. Sampling bilinear dilakukan melalui `sampleTerrainHeightfield()`.
- **Integrasi gameplay:** `terrainHeight()` dan `terrainHeightBase()` memakai heightfield untuk dunia v3 baru; posisi terrain mesh, flora/pohon, fauna, cache, struktur dan sistem lain tetap mengambil ketinggian dari facade yang sama. Permukaan danau cerita Menara Radio tetap mempertahankan elevasi airnya.
- **Fondasi geologi:** `geologyProfile()` memberi empat strata konseptual (`topsoil`, `subsoil`, `weathered`, `bedrock`) berdasarkan landform/bioma, termasuk material, warna, hardness, dan mineral hints. `geologySample()` memilih material berdasar kedalaman; profil ini belum memberi drop ore atau mengubah sistem mining.
- **Analisis medan:** `terrainSample()` menyediakan elevasi, normal ternormalisasi, slope, grade, dan lapisan geologi yang terekspos. Renderer menggunakan data ini untuk tint vertex lereng/batuan pada terrain v3.
- **Optimasi:** terrain v2 menggunakan satu biome-aware noise sample per titik elevasi, cache field maksimum 10, dan grid default 41×41. Benchmark lokal runner saat membangun 8 field katalog mencatat sekitar 313 ms; ini bukan angka perangkat HP/Mali dan bukan benchmark FPS.
- **Cache:** query bootstrap, generator, dan renderer utama diperbarui ke token F11.81 supaya browser tidak menggunakan kode rilis lama.
- **Pengujian khusus:** `tests/raft-f1181-terrain-heightfield-geology.test.js` menguji identity v3, kompatibilitas v1/v2, golden height F11.80, cache/immutability field, mask darat/laut, level air danau, strata, hardness, normal, grade, renderer tint, serta fuzz 80 pasangan pulau/seed pada 23.120 sel heightfield.
- **Pengujian regresi:** seluruh 125 skrip tes terdaftar dijalankan dan lulus dalam batch; `tests/server-integration.test.js` dijalankan terpisah dan lulus. Ini termasuk startup auth untuk identity v3, Block Blast server, geografi, open-world streaming, ecosystem/settlement, multiplayer, kapal, mining/cave F11.76–F11.77, dan optimasi Mali. 253 file JavaScript diperiksa `node --check`, semuanya lulus.
- **Preservasi:** semua 1.076 file baseline F11.80 dipertahankan, 0 file hilang, 49 file baseline dimodifikasi, dan tepat 1 file JavaScript baru ditambahkan (`tests/raft-f1181-terrain-heightfield-geology.test.js`). ZIP hasil berisi 1.077 file. Tidak ada file Markdown baru; hanya `PROJECT_STATUS.md` ini yang diperbarui. `data/` (4), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik.
- **Batas validasi:** belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik pada Mali-G615, pengukuran termal/baterai, atau multiplayer lintas perangkat fisik.
- **Langkah berikutnya:** F11.82 — Coastline & Beach Formation (selesai; lihat catatan F11.82).

### F11.82 — Coastline & Beach Formation

- **Status tahap:** SELESAI.
- **Baseline:** ZIP lengkap F11.81 — `raft-survival-F11.81-terrain-heightmap-geological-foundation-full.zip`; SHA-256 `8daa2ac7beea4d3056a4e37f0900f4caae23bf792c4a615de1ebce581570aafd`.
- **World identity v4:** dunia baru dibuat dengan `version: 4`, `shapeVersion: 2`, `terrainVersion: 2`, dan `coastVersion: 2`. Validasi server dan bootstrap browser menerima skema v4; identitas F11.79 v1, F11.80 v2, dan F11.81 v3 tetap valid dan tidak dimigrasikan paksa.
- **Coast/beach versioning:** hanya identity v4 mengaktifkan `COAST_VERSION`/`BEACH_VERSION` 2. Identity v1–v3 tetap pada coastal sampler lama. Versi coastline dipisahkan dari versi terrain agar save F11.81 tidak berubah elevasi/garis pantainya ketika dibuka pada rilis ini.
- **Beach profile:** `beachProfile(index, angle, seed)` menghasilkan profil pantai deterministik—cliff, mudflat, black-sand, pebble, coral-sand, tidal-pool, cove-sand, atau golden-sand—dengan lebar pasir, pasir basah, dune, dan shelf serta warna material. Pemilihan profil menggunakan salt terpisah dan cache berbatas.
- **Beach zones:** `beachSample(index, x, z, seed)` mengklasifikasikan wet-sand, dry-sand, dune, inland, shallow-shelf, tidal-shelf, nearshore, offshore, cliff-edge, dan deep-water. `beachLayout(index, seed, requestedSegments)` mengekspor layout sampling dengan jumlah segmen dibatasi 32–192.
- **Terrain/shoreline:** dunia identity v4 memakai `terrainHeightV3Raw()` untuk transisi coastal ramp yang lebih halus pada pertemuan darat-laut; perubahan ini tidak diterapkan pada identity v1–v3. Metadata heightfield mencatat coast version.
- **Renderer:** `raft.js` menambahkan tint vertex pasir basah/kering, dune dan cliff-edge serta satu beach-band mesh per pulau dengan geometri terbatas. Shelf dangkal mendapat transisi visual yang lebih lembut; profil cliff tetap mempertahankan tebing. `raftTerrainFoundation` mencatat `coastVersion`.
- **Sinkronisasi dan cache:** identitas WebSocket membandingkan `coastVersion`; cache token bootstrap, generator, dan runtime ditambahkan suffix F11.82 untuk mencegah kode lama dipakai browser.
- **Pengujian khusus:** `tests/raft-f1182-coastline-beach-formation.test.js` memeriksa identity v4, kompatibilitas v1/v2/v3, golden terrain F11.81, determinisme profil/layout, zona pasir basah/kering/dune/shelf, coastal ramp, integrasi renderer, input invalid, dan cache. Tes identity, F11.81 heightfield, startup auth, server integration, island geography, serta render budget dijalankan ulang dan lulus.
- **Pengujian umum:** seluruh 126 skrip tes terdaftar pada `package.json` dijalankan dan lulus dalam batch terpisah. Tes server integration lulus ketika dijalankan sendiri. Pemeriksaan `node --check` untuk 254 file JavaScript lulus, 0 error.
- **Preservasi:** seluruh 1.077 file baseline F11.81 dipertahankan; 0 file hilang; 37 file lama berubah (36 file kode/tes/konfigurasi dan tracker `PROJECT_STATUS.md`); tepat 1 file JavaScript baru ditambahkan (`tests/raft-f1182-coastline-beach-formation.test.js`). ZIP berisi 1.078 file. Tidak ada file Markdown baru dan tidak ada file Markdown lama yang berubah selain tracker ini (tracker diperbarui untuk rilis). `data/` (4), `backup/` (115), `node_modules/` (566), dan `public/` (12) byte-identik dengan baseline.
- **Batas validasi:** belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik pada Mali-G615, pengukuran termal/baterai, atau multiplayer lintas perangkat fisik. Sistem pasang-surut fisik, interaksi mengumpulkan sedimen, dan efek air terhadap pemain masih merupakan backlog, bukan bagian yang sudah aktif.
- **Langkah berikutnya:** F11.83 — Island Geological Layers.

### F11.83 — Island Geological Layers

- **Status tahap:** SELESAI.
- **Baseline:** ZIP lengkap F11.82 — `raft-survival-F11.82-coastline-beach-formation-full.zip`; SHA-256 `0eafdee604c6bc79743b9820fe776ea5a4ebc693f8775f46451d8c5de045f596`.
- **World identity v5:** dunia baru memakai `version: 5`, `shapeVersion: 2`, `terrainVersion: 2`, `coastVersion: 2`, dan `geologyVersion: 2`. Save identity v1–v4 tetap valid dan tidak dimigrasikan paksa.
- **Stratigrafi:** `geologyProfile()` menyediakan enam strata berurutan: humus, subsoil, saprolite, weathered-rock, parent-rock, dan bedrock. Setiap strata memiliki rentang kedalaman, hardness, porosity, material, warna, dan properti paparan.
- **Formasi geologi:** profil per pulau menambah metadata formasi batuan dan structural orientation yang deterministik berdasarkan seed serta landform.
- **Prospek mineral:** `geologyDepositLayout()` menghasilkan 2–5 zona prospek mineral terikat seed per pulau. `geologyPotential()` memvalidasi koordinat darat dan kedalaman serta menghasilkan concentration/host-rock metadata. Cache layout dibatasi.
- **Sampel geologi:** `geologySample()` mengembalikan strata, indeks lapisan, kedalaman, hardness, porosity, warna, formasi, exposure, dan versi skema. Jalur hot terrain/render dapat melewati pemindaian zona mineral agar biaya sampling tidak membesar.
- **Renderer/terrain:** tint geologi lereng dan permukaan batu memakai data paparan strata; metadata `raftTerrainFoundation` membawa versi geologi. Tinggi terrain, profil coastline, dan beach layout pada identity v5 tetap sama dengan golden F11.82 agar geologi tidak menggeser kontur atau elevasi.
- **Batas gameplay:** zona mineral pada tahap ini adalah metadata prospek geologi, bukan node mining baru. Reward, loot, durability, inventory transaction, dan otoritas server mining tidak diubah; integrasi spasial strata/mineral ke mining akan dilakukan melalui tahap resource/mining tersendiri setelah tes server-authoritative.
- **Sinkronisasi/cache:** startup-auth dan bootstrap menerima identity v5 dan membandingkan `geologyVersion`; token cache generator/renderer/bootstrap memakai suffix F11.83.
- **Pengujian khusus:** `tests/raft-f1183-island-geological-layers.test.js` memeriksa identity v1–v5, strata enam lapis, kedalaman/format sampel, stabilitas zona mineral, penempatan zona di daratan, cache, golden terrain/coast F11.82, renderer, dan bahwa mining reward transaction tidak berubah.
- **Pengujian umum:** seluruh 127 skrip tes terdaftar pada `package.json` lulus setidaknya sekali dalam batch. `server-integration.test.js` mengalami timeout pada satu batch gabungan tetapi lulus ketika dijalankan sendiri. Enam tes fokus dijalankan ulang dan lulus. Pemeriksaan `node --check` untuk 219 file JavaScript proyek di luar vendor/backup lulus.
- **Fuzz geologi:** 80 kombinasi pulau/seed menghasilkan 272 zona prospek dan 272 sampel geologi valid; semua zona berada di daratan dan sampel mempertahankan `geologyVersion: 2`.
- **Preservasi:** seluruh 1.078 file baseline F11.82 dipertahankan; 0 file hilang; tepat 1 file JavaScript baru ditambahkan (`tests/raft-f1183-island-geological-layers.test.js`). 38 file lama diperbarui termasuk `PROJECT_STATUS.md`; tidak ada file Markdown baru. `data/` (4), `backup/` (115), `node_modules/` (566), dan `public/` (12) byte-identik dengan baseline. ZIP akhir berisi 1.079 file.
- **Batas validasi:** belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik pada Mali-G615, pengukuran termal/baterai, atau multiplayer lintas perangkat fisik.
- **Langkah berikutnya:** F11.84 — Biome Architecture.

### Riwayat rilis terdekat yang sudah selesai

- **F11.75 — Mali GPU Optimization & Benchmark Instrumentation:** profil konservatif Mali, adaptive resolution berbasis GPU time, dan instrumentasi benchmark/diagnostik.
- **F11.75.1 — Vessel Scope Fix:** memperbaiki scope helper koordinat kapal yang menyebabkan `ReferenceError`.
- **F11.75.2 — Runtime Cache-Bust & Hook/Vessel Recovery:** memperbarui token cache untuk mencegah runtime mengambil `raft.js` lama.
- **F11.76 — Underground Caves & Mining:** fondasi masuk/keluar gua, vein mineral, tool pickaxe, dan validasi mining di server.
- **F11.77 — Cave Immersion & Mining Polish:** penyempurnaan visual gua, akses ladder/landing, mining HUD, dan cooldown.
- **F11.78 — Island System Audit:** audit sistem pulau dan pembuatan pelacak status utama ini.
- **F11.79 — World Seed & Island Identity:** seed per-save, identity migration legacy, bootstrap client/server, dan identitas pulau deterministik.
- **F11.80 — Island Shape Generation:** bentuk pantai v2 dengan teluk/tanjung deterministik untuk dunia baru, kontur terukur dan mesh LOD; save lama tetap memakai bentuk v1.
- **F11.81 — Terrain Heightmap & Geological Foundation:** heightfield, elevasi/normal/slope, dan strata geologi metadata untuk identity v3.
- **F11.82 — Coastline & Beach Formation:** material/pola pantai deterministik, zona wet/dry sand, dune, shelf dan integrasi mesh/terrain untuk identity v4.
- **F11.83 — Island Geological Layers:** identity v5, enam strata geologi, formasi batuan, sampel kedalaman dan prospek mineral deterministik; tetap metadata tanpa mengubah transaksi mining.
- **F11.84 — Biome Architecture:** identity v6, sembilan profil bioma terstruktur, deterministic climate/soil/water/vegetation/fauna/resource/weather/settlement fields, blending dan integrasi density/tint hanya untuk dunia baru.
- **F11.85 — Tropical Island Biome:** identity v7 dengan habitat coastal-palm, fruit-grove, rainforest-core, sunlit-clearing, dan understory tropis.
- **F11.86 — Dense Jungle Biome:** identity v8 dengan layered canopy, liana, buttress roots, ground cover, sun gaps, dan anggaran coarse/normal.
- **F11.87 — Mountain & Rocky Biome:** identity v9 dengan ridge/range, puncak, pass, scree, boulder, outcrop, alpine ground cover, dan relief pada heightfield.

---

## 3. Peta kondisi sistem (diperbarui sampai F11.91)

Keterangan status:
- **AKTIF** — kode sudah tersambung pada jalur runtime utama dan memiliki tes/regresi terkait.
- **DASAR/PARSIAL** — fondasi atau sebagian perilaku sudah ada, tetapi belum memenuhi target akhir.
- **BELUM AKTIF** — aset/modul tersedia tetapi tidak terhubung pada jalur runtime utama, atau sistem target belum ditemukan.

### 3.1 Dunia, seed, dan identitas pulau

- **AKTIF:** `game/raft/js/open-world-generator-core.js` menyediakan generator deterministik, koordinat sel signed X/Z, identitas pulau, seed turunan, klasifikasi ukuran, dan query pulau sekitar.
- **AKTIF:** ID pulau lama dan namespace ID dunia prosedural dipisahkan untuk menjaga kompatibilitas ID/harvest lama.
- **AKTIF (F11.79):** seed generator default mengikuti identitas per-save yang di-resolve server sebelum modul generator dimuat. Save baru memakai seed acak 32-bit yang disimpan bersama ID dunia unik.
- **AKTIF (F11.79):** save lama non-kosong tanpa identitas dimigrasikan ke identitas legacy dengan seed `0x5a17f8`, sehingga generator lama tidak menggeser layout, posisi pulau, atau slot harvest.
- **AKTIF (F11.79):** `islandIdentity(index, seed)` membentuk identitas komposit yang deterministik untuk island/world tanpa mengubah numeric island ID legacy.
- **AKTIF (F11.80):** identitas dunia yang dibuat pada F11.80 memakai `version: 2` dan `shapeVersion: 2`; versi 1 dari F11.79/legacy tetap memilih geometri v1.
- **AKTIF (F11.81):** dunia baru saat itu memakai identity `version: 3`, `shapeVersion: 2`, dan `terrainVersion: 2`; save v1/v2 tidak dimigrasikan otomatis.
- **AKTIF (F11.82):** dunia baru saat itu memakai identity `version: 4`, `shapeVersion: 2`, `terrainVersion: 2`, dan `coastVersion: 2`; save v1–v3 tidak dimigrasikan otomatis.
- **AKTIF (F11.83):** dunia baru memakai identity `version: 5`, `shapeVersion: 2`, `terrainVersion: 2`, `coastVersion: 2`, dan `geologyVersion: 2`; startup-auth memvalidasi skema v5 sebelum generator/runtime berjalan.
- **AKTIF (F11.84):** dunia baru memakai identity `version: 6` dengan `shapeVersion: 2`, `terrainVersion: 2`, `coastVersion: 2`, `geologyVersion: 2`, dan `biomeVersion: 2`; identity v1–v5 dipertahankan dan tidak dimigrasikan paksa.
- **AKTIF (F11.85):** identity v7 menambahkan `tropicalVersion: 2` dengan habitat tropis deterministik; v1–v6 tidak menerima konten tropis baru.
- **AKTIF (F11.86):** identity v8 menambahkan `jungleVersion: 2` dengan kanopi/understory hutan lebat; v1–v7 tetap memakai layout lama.
- **AKTIF (F11.87):** identity v9 menambahkan `mountainVersion: 2` dan relief ridge/puncak pada heightfield; v1–v8 tetap kompatibel.
- **AKTIF (F11.88):** identity v10 menambahkan `swampVersion: 2` untuk wetland mangrove; v1–v9 tidak menerima wetland baru dan tetap kompatibel.
- **AKTIF (F11.89):** identity v11 menambahkan `volcanoVersion: 2`; hanya landform vulkanik seed-locked menerima relief/lingkungan vulkanik. v1–v10 tetap valid.
- **AKTIF (F11.90):** identity v12 menambahkan `rareVersion: 2`; pulau rare hanya dipilih dari pulau eksplorasi yang memenuhi syarat, bukan delapan pulau cerita, bukan urban/vulkanik. v1–v11 tetap valid.
- **AKTIF (F11.91):** identity v13 menambahkan `biomeBlendVersion: 2`; bootstrap dan WebSocket memvalidasi marker kumulatif. v1–v12 tetap valid dan tetap memakai jalur transisi lama.

### 3.2 Bentuk pulau, terrain, pantai, dan geografi

- **AKTIF:** terdapat 8 landform (`volcanic`, `crescent`, `ridge`, `mesa`, `karst`, `atoll`, `jagged`, `lowland`).
- **AKTIF:** runtime membuat permukaan terrain dan tebing melalui mesh prosedural radial di `game/raft/js/raft.js` dengan height sampling, warna vertex, tekstur PBR, serta variasi geografi.
- **AKTIF:** generator menyediakan coast profile, puncak/ridge, air terjun, sungai prosedural, danau alami, transisi bioma, serta entrance gua.
- **AKTIF (F11.87):** relief pegunungan v2 memperkaya heightfield dunia v9+ tanpa menggeser indeks/posisi X/Z slot pohon lama.
- **AKTIF (F11.88):** `terrainSample()` menambahkan metadata wetland v2 pada identity v10; tinggi terrain, kontur pantai, dan geologi v9 tetap dipertahankan. Wetland belum menjalankan simulasi pasang/sedimen fisik.
- **AKTIF (F11.89):** volcanic relief menambahkan kaldera, crater rim, basalt flank, dan ash slope hanya pada identity v11+ untuk island landform `volcanic`; tree slot lama tetap terikat pada heightfield pra-vulkanik dan `groundY` visual mengikuti terrain baru.
- **AKTIF (F11.90):** rare island overlay menambah landmark/biome sample tanpa mengubah heightfield, kontur, tree slots, atau terrain probes identity v11.
- **AKTIF (F11.91):** ecotone tidak mengubah terrain heightfield, pantai, atau elevasi. Transisi terrain/material dilakukan melalui sampling surface tint dan palet lokal, bukan modifikasi geometri/elevasi.
- **AKTIF (F11.80, dunia baru v2):** profil bentuk pesisir deterministik menghasilkan teluk dan tanjung berdasarkan seed, ditambah harmonik kontur berskala kecil. `coastlineLayout()` menyediakan kontur sampel 32–256 titik, perimeter, fitur dan estimasi luas. Cache dibatasi.
- **AKTIF (F11.80):** mesh pulau shape v2 menggunakan segment/ring LOD yang ditingkatkan; identitas shape v1 tetap mempertahankan geometri sebelumnya.
- **AKTIF (F11.81, dunia baru v3):** `terrainHeightfield()` menghasilkan grid elevasi deterministik terikat seed, dengan mask darat/laut, rentang ketinggian, ukuran grid ganjil terbatas, dan cache berbatas. `terrainHeight()`/`terrainHeightBase()` memakai heightfield ini untuk gameplay serta mesh, sehingga pohon, fauna, struktur, dan kontur renderer membaca elevasi yang sama.
- **AKTIF (F11.81):** `terrainSample()` menghasilkan elevasi, normal permukaan, slope/grade (`flat`, `rolling`, `steep`, `cliff`) dan sampel geologi. Renderer memberi tint vertex berdasarkan lapisan geologi yang terekspos pada lereng.
- **AKTIF (F11.81, identity v3/v4):** profil geologi legacy empat strata tetap dipertahankan tanpa perubahan untuk save lama.
- **AKTIF (F11.83, identity v5):** `geologyProfile()` dan `geologySample()` menyediakan enam strata—humus, subsoil, saprolite, weathered rock, parent rock, bedrock—dengan kedalaman, material, warna, hardness, porosity, exposure, formasi dan orientasi struktur. `geologyDepositLayout()`/`geologyPotential()` menyediakan metadata 2–5 zona prospek mineral seed-bound per pulau. Ini belum mengubah node mining, loot, atau reward.
- **KOMPATIBILITAS:** identity v1 (F11.79/legacy) dan v2 (F11.80) tetap memakai terrain sampler lama; identity v3–v5 menggunakan terrain heightfield v2. Identity v4/v5 memakai coast/beach v2; hanya identity v5 mengaktifkan geology v2. Tidak ada migrasi paksa.
- **AKTIF (F11.82, identity v4):** `beachProfile()`, `beachSample()`, dan `beachLayout()` menghasilkan profil pasir/kerikil/lumpur/pasir hitam/karang/tidal pool/cove/cliff, zona wet-sand/dry-sand/dune, shelf dangkal, dan sampling pesisir berbatas. Coastal terrain ramp dan beach-band mesh terhubung ke renderer.
- **KOMPATIBILITAS:** identity v1/v2/v3 tetap memakai coastal sampler lama; identity v4+ memakai coast/beach v2. Identity v1–v4 memakai schema geologi legacy; identity v5+ memakai enam strata geologi v2. Identity v1–v5 tetap menggunakan arsitektur bioma legacy dan tidak menerapkan density/tint biome v2.
- **DASAR/PARSIAL:** pasang-surut fisik, sediment accumulation/harvesting, perubahan pantai akibat cuaca/arus, interaksi berenang/berjalan di surf, dan respons ekosistem pesisir belum tuntas.
- **DASAR/PARSIAL:** strata dan prospek mineral identity v5 masih metadata geologi. Penambangan spasial per strata, node mineral yang mengikuti host-rock, distribusi mineral yang memengaruhi loot/reward, dan persistensi depletion belum diintegrasikan.

### 3.3 Aset model pulau

- **DASAR/PARSIAL:** arsip memiliki dua model pulau GLB di `game/raft/assets/islands/` beserta lisensi aset.
- **BELUM AKTIF:** `game/raft/js/island-model-loader.js` tidak ditemukan di urutan pemuatan `game/raft/js/startup-auth.js` dan tidak ditemukan pemanggil runtime `RAFT_GLTF_ISLAND_LOADER` di luar definisi loader.
- **BELUM AKTIF:** `game/raft/js/island-model-heightmaps.js` tersedia, tetapi tidak ditemukan pemuatannya dari HTML/bootstrap. Generator juga secara eksplisit menyebut heightmap GLB lama tetap dibundel tetapi tidak lagi dimuat runtime.
- **Dampak:** terrain aktif saat ini berasal dari mesh prosedural, bukan loader GLB/heightmap tersebut. Aset dan tes loader tetap harus dipertahankan; integrasi ulang harus diputuskan dan diuji secara sengaja pada tahap terrain/model berikutnya.

### 3.4 Bioma dan ekosistem vegetasi

- **AKTIF:** ada 11 profil bioma data: `tropical`, `rocky`, `mangrove`, `coral`, `lush`, `cold`, `wreck`, `urban`, `oasis`, `volcanic`, dan `mysterious`.
- **AKTIF (F11.91, identity v13):** `biomeBlendLayout()` membangun 2–4 patch ecotone deterministik per pulau yang kompatibel; `biomeBlendSample()` memakai sampling lattice 6-unit dan cache berbatas untuk memadukan climate, surface palette, soil, vegetation, dan weather. Delapan profil sekunder digunakan sebagai pasangan transisi yang kompatibel; rare/volcanic overlay tetap menghormati base biome.
- **AKTIF (F11.91):** `blendProfiles()` menggabungkan record profil secara immutable. `biomeFieldSample()` mengembalikan hasil campuran untuk tint terrain/material dan pemilihan tipe flora dari pool yang sudah ada tanpa mengonsumsi random stream, menggeser slot, atau membuat item/reward ID baru. Atmosfer memakai fog/wind lokal yang disampling berkala; populasi fauna tersimpan tidak dipindahkan.
- **KOMPATIBILITAS (F11.91):** identitas v1–v12 tetap memakai transisi legacy; hanya identity v13 mengaktifkan ecotone v2. Tree slots, flora coordinate/count/scale/yaw, dan terrain sample dibandingkan terhadap v12 serta tetap identik. Tipe flora boleh dipilih dari pool existing secara deterministik pada ecotone.
- **KOMPATIBILITAS KUMULATIF:** v1–v13 tetap membawa generator fitur sesuai marker schema masing-masing; v13 mengaktifkan seluruh feature marker v2 secara bersamaan. Jangan menyalin atau mempromosikan marker fitur ke save lama secara manual.
- **AKTIF (F11.84, identity v6):** `game/raft/js/biome-architecture-core.js` menyediakan profil immutable untuk iklim, terrain/relief, soil, water, surface palette, vegetation layers/density, fauna habitat suitability, resource affinity, weather tendencies, dan settlement style.
- **AKTIF (F11.84):** `sampleBiome()`, `getProfile()`, dan `blendSamples()` menyediakan field mikroklimat deterministik (temperature, moisture, rainfall, wetness, fertility, salinity, porosity, water retention, canopy/understory/grass density, wind exposure, freshwater/river potential). `biomeFieldSample()` memakai sampling terkuantisasi 6-unit dan cache terbatas 512 entri serta memadukan transisi bioma lama.
- **AKTIF (F11.84):** `biomeArchitectureProfile()` menghubungkan profil dengan `ecosystemProfile()`; density pohon/shrub/flora hanya diskalakan pada identity v6. Renderer menggunakan sampel bioma untuk tint vertex/soil.
- **AKTIF:** library pohon GLB, metadata spesies, tekstur bark/foliage, chunking, LOD, harvesting, dan save state pohon sudah tersedia.
- **AKTIF (F11.89–F11.90):** profil volcanic dan mysterious sudah tersedia sebagai profil ke-10 dan ke-11; konten visual/geologi utamanya tetap dibatasi sesuai eligible landform dan rare exploration islands.

### 3.5 Fauna dan AI ekosistem

- **AKTIF:** database spesies, profil habitat/diet/predator/prey, populasi pulau, server simulation, hunger/foraging, flee/hunt/predation, reproduksi, respawn, sinkronisasi, dan penyimpanan populasi sudah tersedia.
- **DASAR/PARSIAL:** ekosistem dasar sudah berjalan, tetapi perilaku lingkungan yang lebih kaya, siklus populasi lintas bioma, variasi spesies per pulau langka, dan interaksi dengan struktur/vegetasi belum tuntas.

### 3.6 Gua dan pertambangan

- **AKTIF:** cave entrance dapat dihasilkan pada pulau yang memenuhi syarat; F11.76–F11.77 menambahkan ruang gua, mineral, mining progress, pickaxe durability/tool validation, cooldown, dan persistence/sync mining.
- **DASAR/PARSIAL:** layout sekarang membatasi cave count menjadi 0, 1, atau kadang 2 per pulau. Setiap cave memakai satu ruang tetap berbentuk ruang tunggal, dengan lima posisi vein mineral.
- **BELUM TUNTAS:** jaringan cabang terowongan, beberapa ruang yang saling terhubung, ruang kristal khusus, danau bawah tanah, variasi geologi tambang, dan progres eksplorasi dungeon belum dibangun.

### 3.7 Struktur, desa, dan NPC

- **AKTIF:** generator membuat layout settlement/ruins deterministik; settlement hanya eligible pada pulau ukuran Large/Giant. Runtime merender bangunan sederhana, plaza, jalur, reruntuhan, dan collider.
- **AKTIF:** `village-simulation-core.js` menghasilkan rutinitas waktu untuk peran scout/gatherer/builder; server mengirim snapshot rutinitas kepada client.
- **DASAR/PARSIAL:** struktur rumah dan NPC ambient masih sederhana/low-poly dan rutin NPC belum setara simulasi desa yang hidup dengan kegiatan, pekerjaan, kebutuhan, interaksi, dan perkembangan yang persisten.
- **BELUM TUNTAS:** generator khusus kemah penyintas, kompleks reruntuhan/temple yang bervariasi, dan rangkaian aktivitas desa yang lebih lengkap belum ditemukan sebagai sistem utuh.

### 3.8 Cuaca, air, pencahayaan, dan optimasi

- **AKTIF:** modul atmosphere/lighting, sky shader, rain particles, world time, tree wind, waterfall, river/lake surfaces, streaming pulau, chunk vegetation, render LOD, diagnostics, dan profil konservatif Mali tersedia.
- **DASAR/PARSIAL:** sungai/danau/air terjun saat ini terutama berupa geometri visual; interaksi fisik arus, pasang-surut, sedimentasi, dan respons ekosistem terhadap cuaca belum tuntas.
- **DASAR/PARSIAL:** streaming dan render budgeting sudah ada, tetapi seluruh konten Island System baru perlu melewati profiling ulang pada perangkat sasaran. Nilai budget bukan hasil benchmark FPS fisik.

### 3.9 Multiplayer dan persistence

- **AKTIF:** server menyimpan state dunia, fauna, loot, cache, mining progress, dan state gameplay tertentu; otoritas mining dan beberapa transaksi sudah divalidasi server.
- **AKTIF (F11.79):** seed dan world ID ditambahkan secara additive ke `world.json`, ditulis atomik saat startup/migrasi, dikirim oleh endpoint autentikasi dan WebSocket, serta dipulihkan identik setelah restart.
- **AKTIF (F11.79):** bootstrap browser menunggu identitas server sebelum memuat generator, dan klien menolak welcome WebSocket bila identitas dunia tidak cocok.
- **BELUM TUNTAS:** persistence fitur pulau baru, distribusi sumber daya, cave network, population/NPC lanjutan, serta lifecycle save lintas sistem tetap harus diuji pada tahap berikutnya.

---

## 4. Roadmap Island System — status 40 tahap (diperbarui sampai F11.91)

Status per 31 Desember 2026. Fondasi yang sudah ditemukan tidak otomatis berarti tahap roadmap selesai; setiap tahap baru dinyatakan selesai setelah implementasi, integrasi, pengujian, pemeriksaan preservasi, dan ZIP rilis tervalidasi.

### A. Fondasi generator dunia

- [x] **F11.78 — Island System Audit:** audit baseline, modul, jalur runtime, gap dan roadmap selesai.
- [x] **F11.79 — World Seed & Island Identity:** seed acak 32-bit + world ID unik tersimpan pada save baru; legacy save memakai seed F8 yang sama; seed diterapkan sebelum generator browser/server dimuat; tes HTTP/WebSocket/restart lulus.
- [x] **F11.80 — Island Shape Generation:** kontur v2 berbasis seed, teluk/tanjung, sampling perimeter/area, cache berbatas, serta LOD renderer terintegrasi untuk dunia baru; save v1 tetap kompatibel.
- [x] **F11.81 — Terrain Heightmap & Geological Foundation:** heightfield deterministik v2, sampling elevasi/normal/slope, empat strata geologi metadata, tint lereng pada renderer dan kompatibilitas identity v1/v2/v3 selesai. Integrasi mining strata spasial tetap backlog lanjutan.
- [x] **F11.82 — Coastline & Beach Formation:** profil pantai deterministik, pasir/kerikil/lumpur/pasir hitam/karang/tidal pool, zona wet/dry sand, dune, shelf dangkal, coastal ramp dan beach-band renderer aktif untuk identity v4; pasang-surut/interaksi pesisir tetap backlog lanjutan.
- [x] **F11.83 — Island Geological Layers:** identity v5, enam strata ber-depth range, formasi batuan, geology samples dan 2–5 prospek mineral deterministik per pulau selesai; integrasi ke mining/reward tetap backlog terpisah.

### B. Sistem bioma

- [x] **F11.84 — Biome Architecture:** identity v6 dan sembilan profil bioma immutable dengan iklim, terrain, tanah, air, vegetasi, fauna, resource affinity, cuaca, dan gaya pemukiman; deterministic field sampling, blending, cache terbatas, serta integrasi ecosystem/renderer selesai. Konten unik masing-masing bioma dikerjakan pada F11.85–F11.91.
- [x] **F11.85 — Tropical Island Biome:** habitat coastal-palm, fruit-grove, rainforest-core, sunlit-clearing, pohon kelapa/mangga/pisang/beringin, dan understory tropis deterministik selesai; interaksi/regrowth dan visual QA perangkat tetap backlog lanjutan.
- [x] **F11.86 — Dense Jungle Biome:** layered canopy, liana, buttress roots, ground cover, sun gaps, dan anggaran coarse/normal untuk dunia v8 selesai; pengukuran visual/perangkat fisik tetap backlog QA.
- [x] **F11.87 — Mountain & Rocky Biome:** identity v9 dengan mountainVersion v2, ridge/range deterministik, puncak dan pass, scree, batu besar/outcrop, alpine ground cover, relief pada heightfield, tint renderer, cache berbatas, serta anggaran coarse/normal; v1–v8 tetap kompatibel dan slot pohon lama tetap stabil.
- [x] **F11.88 — Mangrove & Swamp Biome:** identity v10 dengan kanal pasang, kolam payau, mudflat, root fans, pneumatophores, reeds, marsh plants, fallen logs, sampling kelembapan/salinitas/kedalaman, cache terbatas, dan coarse budget; simulasi pasang-surut/sedimentasi serta interaksi pemain belum termasuk.
- [x] **F11.89 — Volcanic Island Biome:** identity v11, profil bioma volcanic ke-10, relief kaldera/basalt/ash, lava ribbons, fumaroles, thermal metadata dan prospek mineral dekoratif selesai; mining/reward masih tidak disentuh.
- [x] **F11.90 — Mysterious & Rare Island Biome:** identity v12, profil mysterious ke-11, pemilihan pulau rare/mythic seed-locked, empat tema dan landmark dekoratif selesai; delapan pulau cerita serta pulau urban/vulkanik dikecualikan.
- [x] **F11.91 — Biome Blending & Transition:** identity v13, ecotone deterministik, blending profil bioma, palet tanah/batuan/pasir, kelembapan, vegetasi, dan cuaca lokal selesai untuk dunia baru; fauna tetap menggunakan habitat suitability dasar dan belum memiliki simulasi perpindahan populasi lintas zona.

### C. Vegetasi dan sumber daya

- [~] **F11.92 — Tree Generation System:** pohon prosedural, variasi spesies, GLB assets dan chunk/LOD sudah aktif; ekspansi jenis dan kecocokan tiap bioma masih terbuka.
- [~] **F11.93 — Plants, Grass & Ground Cover:** flora, rumput, shrubs dan scatter sudah ada; variasi dan interaksi ekologi belum lengkap.
- [~] **F11.94 — Tree Interaction & Harvesting:** tebang/harvest dan state server sudah ada; perilaku tumbang, regrowth, dan detail interaksi lanjutan belum tuntas.
- [~] **F11.95 — Resource Node System:** resource/vein dasar dan cave ores ada; node permukaan dan geologi spesifik bioma perlu ditingkatkan.
- [~] **F11.96 — Resource Distribution & Rarity:** distribusi berbasis bioma dan reward dasar tersedia; rarity tier/pulau langka dan balance dunia belum tuntas.
- [~] **F11.97 — Environmental Objects & Props:** props, cache, air terjun, ruins, dan struktur dasar tersedia; variasi lingkungan lengkap belum tuntas.

### D. Fauna dan ekosistem

- [~] **F11.98 — Wildlife Foundation:** database, habitat dan populasi sudah tersedia; cakupan habitat/perilaku perlu diperluas.
- [~] **F11.99 — Passive Wildlife:** fauna pasif ada; ragam perilaku/animasi/interaksi perlu ditingkatkan.
- [~] **F12.00 — Neutral Wildlife:** spesies netral ada; AI/interaksi kontekstual perlu ditingkatkan.
- [~] **F12.01 — Predator Wildlife:** predator dan relasi prey/predator server sudah ada; variasi berburu dan perilaku ekosistem masih perlu disempurnakan.
- [~] **F12.02 — Wildlife AI:** roam, flee, hunt, feed, group steering dan schedule dasar ada; AI lingkungan yang lebih kaya belum tuntas.
- [~] **F12.03 — Ecosystem & Population:** hunger, predation, breeding, respawn dan persistence tersedia; dinamika populasi/lingkungan penuh belum selesai.

### E. Sistem bawah tanah

- [~] **F12.04 — Cave Network Generation:** cave entrance dan 0–2 cave layout ada; jaringan bercabang/ruang terhubung belum ada.
- [~] **F12.05 — Cave Environment:** ruang, shaft/ladder, batuan, kristal dan lighting sederhana sudah ada; variasi ruang, danau bawah tanah, dan biome gua belum lengkap.
- [~] **F12.06 — Advanced Mining:** mining server-authoritative, vein, tool durability dan cooldown sudah ada; jenis mineral, node dan progression lebih luas belum tuntas.
- [~] **F12.07 — Underground Exploration:** masuk/keluar gua dan eksplorasi ruang dasar aktif; peta jaringan, cabang, loot/ancaman dan progression dungeon belum tuntas.

### F. Struktur dan pemukiman

- [~] **F12.08 — Procedural Structures:** bangunan settlement dan ruins dasar sudah dihasilkan; variasi arsitektur/struktur kompleks belum tuntas.
- [ ] **F12.09 — Shipwreck & Survivor Camps:** belum ditemukan generator sistematis untuk shipwreck procedural dan kemah penyintas; landmark cerita yang sudah ada bukan pengganti sistem ini.
- [~] **F12.10 — Villages & Settlements:** rumah, plaza, jalan dan collider dasar ada; desa lengkap dengan fasilitas/layanan dan perkembangan belum tuntas.
- [~] **F12.11 — NPC & Village Activities:** ambient villagers dan rutinitas peran dasar tersinkron tersedia; interaksi/pekerjaan/aktivitas persisten belum tuntas.

### G. Lingkungan dinamis

- [~] **F12.12 — Island Weather System:** sky/cloud/rain dan atmosphere module tersedia; cuaca per-bioma dan dampak gameplay belum lengkap.
- [~] **F12.13 — Dynamic Vegetation & Water Interaction:** tree wind, sungai, danau dan air terjun visual ada; reaksi fisik/ekologi belum tuntas.
- [~] **F12.14 — Island Lighting & Atmosphere:** atmosphere/lighting dan perubahan waktu tersedia; penyempurnaan per-bioma dan optimasi visual masih perlu dilakukan.

### H. Integrasi, multiplayer, optimasi, dan QA

- [~] **F12.15 — Island Persistence & Multiplayer:** world ID/seed dasar sudah persisten dan tersinkron; fitur pulau baru, state ecology/cave/NPC yang lebih luas, dan migrasi save lintas fitur masih perlu integrasi penuh.
- [~] **F12.16 — World Streaming & GPU Optimization:** streaming, chunk/LOD, Mali budgets dan diagnostics tersedia; perlu profiling ulang setelah seluruh konten baru ditambahkan.
- [ ] **F12.17 — Complete Island System Integration & QA:** integrasi final, visual QA browser, uji multiplayer dan validasi perangkat belum dilakukan.

**Arti simbol:** `[x]` selesai; `[~]` fondasi ada tetapi tahap belum selesai; `[ ]` belum dikerjakan.

---

## 5. Pekerjaan terbuka dan risiko yang harus diperhatikan

1. **Seed/save identity dan versi fitur kumulatif:** identity v1–v13 mencakup shape/terrain/coast/geology/biome/tropical/jungle/mountain/swamp/volcano/rare/biomeBlend. Jangan memaksa save lama naik versi; v1–v12 harus mempertahankan generator, bioma/transisi legacy, ID pulau, posisi, harvest keys, terrain/coast sampling, serta data world masing-masing. Identity v13 wajib membawa semua feature marker yang cocok.
2. **GLB/heightmap integration decision:** loader dan heightmap lama belum aktif. Audit visual/teknis harus menentukan apakah aset tersebut aman dan layak diaktifkan kembali atau hanya dipertahankan sebagai aset legacy. Jangan mengaktifkan tanpa tes transform, skala, collision, terrain sample, dan performa.
3. **Biome transition gaps:** ecotone v2 F11.91 hanya aktif pada identity v13. Dunia v1–v12 tetap menggunakan transisi legacy. Fauna population migration, perubahan resource/depletion antar zona, dan transisi gameplay fisik lintas bioma masih backlog; jangan menganggap blending visual/metadata sebagai simulasi ekosistem penuh.
4. **Cave scope:** cave saat ini ruang tunggal, bukan jaringan gua bercabang. Perlu desain ID stabil, save, collision, streaming, dan multiplayer sebelum membuat jaringan.
5. **Village depth:** bangunan/NPC sekarang fondasi visual/schedule. Hindari menyatakan desa sudah lengkap.
6. **Visual and device validation:** semua klaim kualitas akhir harus didukung screenshot/browser QA dan/atau benchmark perangkat nyata. Tes kode saja tidak membuktikan tampilan akhir atau FPS.
7. **Save integrity:** world seed, procedural structures, resource nodes, caves, population dan NPC baru harus menjaga kompatibilitas save lama serta otoritas server.

## 6. Checklist wajib sebelum menandai tahap/rilis selesai

- [ ] Perubahan dibuat di atas baseline ZIP terakhir, bukan proyek pengganti.
- [ ] Hanya file yang diperlukan yang diubah/ditambahkan; tidak ada penghapusan file lama.
- [ ] Semua data, save, backup, `node_modules/`, halaman non-Raft, dan aset lama tetap ada.
- [ ] Tidak ada file `.md` baru selain pembaruan file `PROJECT_STATUS.md` ini.
- [ ] JavaScript syntax checks lulus untuk file yang relevan.
- [ ] Tes regresi yang relevan dijalankan; hasil dan batasannya dicatat di file ini.
- [ ] Jalur browser/runtime diperiksa ketika perubahan menyentuh integrasi visual atau pemuatan modul.
- [ ] Integrasi server-authoritative/multiplayer diuji ketika perubahan menyentuh state bersama.
- [ ] Data save lama dan namespace ID lama tetap kompatibel.
- [ ] Audit preservasi: semua file baseline ada, file lama tidak hilang, file baru/diubah terdaftar.
- [ ] ZIP lengkap berhasil dibuka dan diuji CRC; SHA-256 dihitung dan dicatat.
- [ ] Klaim benchmark perangkat nyata hanya dibuat bila benar-benar diukur pada perangkat tersebut.
- [ ] Status tahap roadmap pada bagian 4 diperbarui di file ini.

---

## 7. Catatan F11.78 — detail pemeriksaan

**Sumber kode utama yang diaudit:**

- `game/raft/js/open-world-generator-core.js`
- `game/raft/js/island-world-core.js`
- `game/raft/js/open-world-streaming-core.js`
- `game/raft/js/foliage-core.js`
- `game/raft/js/forest-ecosystem-core.js`
- `game/raft/js/fauna-database.js`
- `game/raft/js/fauna-population-core.js`
- `game/raft/js/fauna-ecosystem-core.js`
- `game/raft/js/village-simulation-core.js`
- `game/raft/js/cave-mining-core.js`
- `game/raft/js/raft.js`
- `game/raft/js/startup-auth.js`
- `index.js`

**Pengujian yang dijalankan:**

- Pemeriksaan sintaks: 74 file JavaScript di `game/raft/js/`; 74 lulus, 0 gagal.
- Batch regresi: 35 tes terkait `island-model-loader`, island model assets, island world/generation, geography, settlements, forest/trees, fauna/ecosystem, village/NPC, world authority, cave mining dan cave immersion; 35 lulus, 0 gagal.
- Ini adalah pemeriksaan otomatis. Tidak ada klaim uji browser visual, uji perangkat Mali-G615 langsung, atau multiplayer lintas perangkat pada F11.78.

**Output F11.78:** hanya file pelacak `PROJECT_STATUS.md` baru ini yang ditambahkan ke proyek. Kode runtime, save, dependensi, aset, dan konfigurasi tidak diubah.


## 8. Catatan F11.79 — implementasi dan verifikasi

**File kode yang ditambahkan/diubah:**

- Baru: `game/raft/js/world-identity-core.js` — validasi, pembuatan, dan migrasi identitas dunia.
- Baru: `tests/world-identity-core.test.js` — pengujian unit seed dan identitas pulau.
- Diubah: `index.js` — resolve identity sebelum generator dimuat, persistensi atomik saat startup, endpoint autentikasi, dan paket WebSocket.
- Diubah: `game/raft/js/open-world-generator-core.js` — default seed dan world identity terikat pada konfigurasi save; API identitas pulau deterministik.
- Diubah: `game/raft/js/startup-auth.js` — fetch identitas server sebelum semua modul game, token cache startup/generator/runtime diperbarui.
- Diubah: `game/raft/js/raft.js` — pemeriksaan konsistensi world identity pada welcome WebSocket.
- Diubah: `game/raft/index.html`, `package.json`, dan tes regresi yang memeriksa urutan/cache module.
- `PROJECT_STATUS.md` adalah satu-satunya file Markdown status yang diperbarui; tidak ada file `.md` baru yang dibuat pada F11.79.

**Kontrak identitas:**

- Format tersimpan: `{ version: 1, id, seed, createdAt, source }` pada `worldIdentity`.
- Dunia baru: `id` berasal dari 16 byte acak dan `seed` dari 4 byte acak kriptografis.
- Save lama non-kosong tanpa identity: `id = legacy-default-5a17f8`, `seed = 0x5a17f8`, `source = legacy-default`. Ini menjaga generator F8 lama agar koordinat/layout dan slot harvest tetap kompatibel.
- Identitas tersimpan yang malformed ditolak; server tidak menggantinya dengan seed baru.
- Server menyimpan field identitas secara atomik ketika memulai/migrasikan save, lalu semua klien terautentikasi menerima identitas yang sama melalui endpoint HTTP dan WebSocket.

**Pengujian:**

- `node tests/world-identity-core.test.js` — lulus.
- `node tests/server-integration.test.js` — lulus; mencakup seed yang tersimpan saat startup sebelum aksi pemain, identitas HTTP/WebSocket yang sama, persistence, dan pemulihan identitas setelah restart.
- 215 file JavaScript diperiksa sintaksnya — lulus.
- 123 perintah tes pada rangkaian proyek dijalankan dan lulus secara individual atau dalam batch terpisah, termasuk generator pulau, geography, ecology, settlement, cave, Mali profiles, vessel/multiplayer integration, F11.76 dan F11.77. Eksekusi tunggal rangkaian `npm test` melewati batas waktu runner; karena itu hasil dirangkum dari batch terpisah, bukan klaim satu proses penuh selesai.
- Pemeriksaan visual browser, multiplayer lintas perangkat fisik, benchmark Mali-G615, FPS, suhu dan baterai tidak dilakukan.

**Hasil preservasi:** seluruh 1.073 file baseline F11.78 dipertahankan tanpa ada yang hilang. Sebanyak 47 file lama diperbarui dan tepat dua file JavaScript baru ditambahkan. Tidak ada file `.md` baru. Isi `data/` (4 file), `backup/` (115 file), `node_modules/` (566 file), dan `public/` (12 file) diverifikasi byte-identik terhadap arsip sumber. ZIP rilis lengkap berhasil dibuat; tes CRC dan checksum SHA-256 diverifikasi pada artefak akhir.


## 9. Catatan F11.80 — implementasi dan verifikasi

**File kode yang ditambahkan/diubah:**

- Baru: `tests/raft-f1180-island-shape-generation.test.js` — determinisme kontur, teluk/tanjung, v1/v2, shoreline authority, serta LOD integration.
- Diubah: `game/raft/js/world-identity-core.js` — identitas dunia baru dapat memakai versi 2 dengan `shapeVersion: 2`; identitas v1 tetap valid.
- Diubah: `game/raft/js/open-world-generator-core.js` — `SHAPE_VERSION`, fitur teluk/tanjung deterministik, `coastlineLayout`, penghitungan area kontur v2 dan cache terbatas.
- Diubah: `game/raft/js/startup-auth.js`, `game/raft/index.html`, dan `game/raft/js/raft.js` — bootstrap identitas sebelum generator, cache-bust F11.80, resolusi mesh bentuk v2, dan pemeriksaan identitas multiplayer.
- Diubah: `package.json` dan tes regresi terkait identitas, startup, server, geografi, island shape, settlement, dan render.
- Semua laporan status/perkembangan F11.80 ditambahkan ke file `PROJECT_STATUS.md` ini; tidak dibuat file `.md` baru.

**Kontrak versi bentuk:**

- Dunia yang dibuat mulai F11.80 memakai identitas `{ version: 2, id, seed, shapeVersion: 2, createdAt, source }`.
- Save F11.79 yang sudah berisi identity version 1 tidak dimigrasikan paksa ke bentuk v2. Save itu tetap memakai coast/terrain shape v1.
- Save legacy tanpa identity tetap menggunakan identitas legacy dan seed `0x5a17f8`; ID numeric, seed, dan namespace harvest lama tidak diganti.
- Fitur teluk/tanjung mengambil random dari salt khusus, sehingga penempatan legacy tree/flora/resource tidak mengonsumsi ulang random stream lama.

**Pengujian yang dijalankan:**

- `node tests/raft-f1180-island-shape-generation.test.js` — lulus.
- `node tests/world-identity-core.test.js` — lulus.
- `node tests/raft-f1165-settlement-clearance.test.js` — lulus pada 60 pulau/10 seed, clearance pohon/flora dan validasi panen server.
- `node tests/raft-f1164-large-procedural-islands.test.js` — lulus pada 12 pulau besar/giant.
- `node tests/raft-startup-auth-gate.test.js`, `node tests/server-integration.test.js`, `node tests/block-blast-server.test.js`, `node tests/raft-island-geography.test.js`, `node tests/raft-infinite-open-world.test.js`, dan `node tests/raft-open-world-render-budget.test.js` — lulus.
- 124 skrip tes terdaftar pada rangkaian proyek telah dijalankan dan lulus dalam batch terpisah. Setelah perubahan akhir pada ekspresi LOD/tes, seluruh tes yang terdampak dijalankan ulang dan lulus. Tes server integrasi yang memakan waktu lulus ketika dieksekusi secara mandiri; satu invocation gabungan kehabisan batas waktu ketika sampai di tes server.
- 252 file JavaScript — `node --check` lulus, 0 error.
- Belum dilakukan browser visual QA, screenshot visual, benchmark GPU/FPS fisik di Mali-G615, pengukuran suhu/baterai, atau multiplayer lintas perangkat fisik.

**Preservasi dan arsip:** seluruh file baseline F11.79 harus tetap ada; tidak ada file lama yang dihapus. Tepat satu file JavaScript tes baru ditambahkan. `data/`, `backup/`, `node_modules/`, dan `public/` diverifikasi byte-identik dengan baseline. `PROJECT_STATUS.md` ini menjadi satu-satunya Markdown status yang diperbarui; tidak ada file Markdown baru. ZIP akhir mencakup seluruh proyek dan diverifikasi CRC serta SHA-256 sebelum dirilis.


## 10. Catatan F11.84 — implementasi dan verifikasi

**File kode yang ditambahkan/diubah:**

- Baru: `game/raft/js/biome-architecture-core.js` — profil sembilan bioma, field iklim/mikro-lingkungan, blending, dan API sampling deterministik.
- Baru: `tests/raft-f1184-biome-architecture.test.js` — uji profil, identitas, determinisme, density, field sampling, serta integrasi renderer/runtime.
- Diubah: `game/raft/js/world-identity-core.js` — dunia baru menggunakan identity v6 dengan `biomeVersion: 2`; skema v1–v5 tetap valid.
- Diubah: `game/raft/js/startup-auth.js`, `game/raft/index.html` — modul biome dimuat sebelum generator dan token cache F11.84 ditambahkan.
- Diubah: `game/raft/js/open-world-generator-core.js` — `BIOME_VERSION`, `biomeArchitectureProfile()`, `biomeFieldSample()`, integrasi `ecosystemProfile()`, serta density vegetasi khusus identity v6 dengan cache field maksimal 512 entri.
- Diubah: `game/raft/js/raft.js` — tint terrain/soil berdasarkan biome field dan metadata profil pada `raftTerrainFoundation`.
- Diubah: `package.json` dan tes regresi identitas/cache/render/ecosystem yang mengunci kontrak bootstrap terbaru.
- Tidak ada file Markdown baru. Seluruh catatan tahap ini berada di `PROJECT_STATUS.md` yang sama.

**Kontrak identity dan kompatibilitas:**

- Dunia baru mulai F11.84 menggunakan `version: 6`, `shapeVersion: 2`, `terrainVersion: 2`, `coastVersion: 2`, `geologyVersion: 2`, dan `biomeVersion: 2`.
- Identity v1–v5 tetap diterima dan tidak dimigrasikan paksa. Save tersebut mempertahankan formula flora, density, dan pemilihan biome legacy.
- Untuk identity v6, sampling biome terikat seed dan lokasi; field menggunakan grid kuantisasi 6-unit untuk stabilitas dan cache berbatas 512 entri.
- **Status historis pada F11.84:** sembilan profil yang tersedia ketika itu adalah `tropical`, `rocky`, `mangrove`, `coral`, `lush`, `cold`, `wreck`, `urban`, dan `oasis`. Profil `volcanic` serta `mysterious` ditambahkan kemudian pada F11.89 dan F11.90.
- Vegetasi dan terrain tint v2 hanya memakai profil biome pada identity v6. Jalur v1–v5 mempertahankan formula lama. Reward, mining authority, persisted fauna population, dan transaksi gameplay server tidak diubah oleh F11.84.

**Pengujian yang dijalankan:**

- `tests/raft-f1184-biome-architecture.test.js` — lulus; memeriksa sembilan profil immutable, deterministic climate field, normalization/blending, identity v1–v6, integrasi ecosystem, cache field, density opt-in v6, formula legacy, serta terrain/coast/geology golden compatibility.
- 128 skrip tes unik yang terdaftar di `package.json` telah dijalankan dan lulus dalam batch terpisah atau individual. Beberapa batch gabungan mencapai batas waktu runner; tes server integrasi utama lulus ketika dijalankan sendiri.
- Regresi yang relevan dijalankan termasuk world identity, shape/terrain/coast/geology, visual upgrade, renderer/PBR, startup/auth, server integration, Block Blast persistence, forest/ecosystem/fauna, settlement, streaming/render budget, Mali guardrails, vessel dan session recovery.
- Pemeriksaan `node --check` pada 221 file JavaScript proyek di luar `node_modules/` dan `backup/` lulus, tanpa syntax error.
- Belum dilakukan browser visual QA/screenshot, benchmark fisik GPU/FPS Mali-G615, pengukuran termal/baterai, atau multiplayer lintas perangkat fisik.

**Preservasi dan arsip:**

- Seluruh 1.079 file baseline F11.83 dipertahankan; 0 file hilang.
- Tepat 2 file JavaScript baru ditambahkan (`biome-architecture-core.js` dan tes F11.84); 38 file baseline dimodifikasi sebelum pembaruan tracker ini.
- Tidak ada Markdown baru. `PROJECT_STATUS.md` tetap satu-satunya tracker dan menjadi satu dari 39 file baseline yang berubah pada arsip akhir.
- Audit akhir: 1.079 file baseline dipertahankan, 0 file hilang, 2 file JavaScript ditambahkan, 39 file lama berubah, dan total arsip menjadi 1.081 file.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) byte-identik dengan baseline F11.83.
- Arsip lengkap `raft-survival-F11.84-biome-architecture-full.zip` dibuat, lolos CRC/unzip test, dan file checksum SHA-256 disertakan di samping ZIP.

**Langkah berikutnya:** F11.85 — Tropical Island Biome.

## 11. Catatan F11.85 — Tropical Island Biome

**Status:** selesai secara otomatis dan regresi kode. Belum menjalani visual QA browser atau validasi perangkat fisik.

**File implementasi:**

- Diubah: `game/raft/js/world-identity-core.js` — menambahkan schema identity v7 dengan `tropicalVersion: 2`; identity v1–v6 tetap diterima dan tidak dinormalisasi paksa ke konten tropis baru.
- Diubah: `game/raft/js/startup-auth.js` dan `game/raft/index.html` — validasi/bootstrap identitas v7 dan cache-busting token F11.85.
- Diubah: `game/raft/js/open-world-generator-core.js` — `TROPICAL_VERSION`, `tropicalHabitatLayout()`, empat zona habitat deterministik, pemilihan asset pohon dari katalog GLB yang sudah ada, generator tree khusus dunia v7, dan `tropicalUnderstoryLayout()` dengan cache terbatas.
- Diubah: `game/raft/js/raft.js` — variasi visual understory `pandanus`, `beach-vine`, `seagrape`, dan `bromeliad`; metadata habitat pada pohon; diagnostics read-only; pemeriksaan `tropicalVersion` pada welcome WebSocket. Slot tetap menggunakan tipe flora/reward existing sehingga tidak menambah item ID atau mengubah reward authority.
- Baru: `tests/raft-f1185-tropical-island-biome.test.js` — regresi identitas v1–v7, determinisme habitat/tree/flora, validitas aset GLB, anggaran understory, renderer, startup, dan kompatibilitas lama.
- Diubah: `package.json` — tes F11.85 didaftarkan sebagai tes ke-129 pada skrip `npm test`.
- Diubah: tes startup/cache/identity dan regresi runtime yang mengunci URL cache sebelumnya supaya menguji token F11.85.
- `PROJECT_STATUS.md` ini tetap satu-satunya tracker Markdown; tidak ada file `.md` baru.

**Konten tropis v2 (identity v7):**

- `coastal-palm`: sabuk pohon kelapa pesisir.
- `fruit-grove`: kebun buah dengan variasi mangga dan pisang.
- `rainforest-core`: kumpulan pohon besar/berkanopi lebat, termasuk beringin.
- `sunlit-clearing`: bukaan vegetasi dengan pohon muda.
- Understory: pandanus, beach-vine, seagrape, dan bromeliad. Variasi dekoratif tetap memakai tipe flora yang telah dikenal oleh sistem harvest (`fern`, `grass`, `shrub`, `flower`) agar item ID, reward, dan transaksi server tidak berubah.
- Model pohon hanya menggunakan asset GLB yang sudah tersedia pada katalog; tidak ada asset berkas baru.
- Layout diturunkan dari seed dan island ID, cache memiliki batas, serta jumlah understory dibatasi 10–38 slot per pulau.
- Dunia v1–v6 mempertahankan tree/flora layout lama. `BIOME_VERSION` v2 pada identity v6 tetap aktif, namun `TROPICAL_VERSION` tetap v1; konten habitat tropis F11.85 hanya aktif pada identity v7 dengan `tropicalVersion: 2`.
- Tidak mengubah reward panen, item ID, durability, populasi fauna tersimpan, atau kewenangan transaksi gameplay server.

**Pengujian:**

- `tests/raft-f1185-tropical-island-biome.test.js` — lulus; fixture tropical island menghasilkan 1.123 pohon sesuai target dan 19 slot understory pada anggaran yang ditetapkan.
- `world-identity-core`, F11.80–F11.84, startup/auth, shader preloader, Block Blast server, server integration, open-world modules, tree asset forest, forest ecosystem, island geography, render/streaming budgets, fauna, vessel, session recovery, F11.75–F11.77 dan seluruh tes lain yang terdaftar — lulus.
- Total 129 skrip tes unik yang didaftarkan pada `package.json` dijalankan dan lulus dalam batch terpisah. Batch gabungan awal sempat mencapai batas waktu tool; tes yang tersisa dipisah dan semuanya lulus. Ini bukan klaim bahwa satu invocation penuh `npm test` selesai dalam satu proses.
- 222 file JavaScript proyek di luar `node_modules/`, `backup/`, dan `.git` melewati `node --check`; pemeriksaan tambahan pada seluruh 436 file `.js` yang ditemukan di arsip kerja (termasuk direktori dependensi/backup) juga lulus.
- Uji deterministik lintas 24 kombinasi seed/island tropical: 24/24 menghasilkan layout habitat, cakupan seluruh empat zona pohon, dan 10–38 slot understory; seluruh asset/type dan koordinat yang diperiksa valid. Rata-rata 1.234 pohon per fixture; waktu maksimum pengukuran lokal 421 ms pada satu fixture, bukan benchmark perangkat.
- Belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik Mali-G615, pengujian suhu/baterai, atau multiplayer lintas perangkat fisik.

**Preservasi dan rilis:**

- Semua 1.081 file baseline F11.84 dipertahankan; 0 file hilang.
- Tepat satu file baru: `tests/raft-f1185-tropical-island-biome.test.js`.
- 39 file baseline dimodifikasi (kode, bootstrap, tes, package script); setelah tracker diperbarui, `PROJECT_STATUS.md` juga termasuk perubahan tersebut. Tidak ada Markdown baru.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik dengan baseline F11.84.
- Arsip akhir harus berisi 1.082 file regular: 1.081 baseline + satu tes baru. SHA-256 dan CRC diperiksa pada arsip final sebelum dibagikan.

**Tahap berikutnya:** F11.86 — Dense Jungle Biome.

---

## F11.86 — Dense Jungle Biome

**Status: SELESAI — dibangun incremental dari F11.85.**

**World identity dan kompatibilitas:**

- Dunia baru menggunakan identity v8 dengan `jungleVersion: 2`; konten hutan lebat hanya aktif pada identity v8 yang juga mempertahankan `tropicalVersion: 2` dan arsitektur bioma v2.
- Identity v1–v7 tetap diterima dan menggunakan generator/layout lama. Tidak ada migrasi paksa untuk save yang sudah ada.
- Bioma `lush` memperoleh kanopi hutan lebat; zona `rainforest-core` pada bioma `tropical` dapat menggunakan lapisan hutan yang sama.
- Tree-slot lama tetap menjadi prefix yang tidak berubah. Penambahan kepadatan pohon hanya diterapkan pada dunia v8: target pohon `lush` +8% dan `tropical` +4%, tanpa menggeser slot pohon baseline.

**Konten dan implementasi:**

- Menambahkan `denseJungleLayout()` pada `game/raft/js/open-world-generator-core.js` dengan determinisme seed/island, cache terbatas, pemeriksaan area darat/lereng, serta anggaran kualitas normal/coarse.
- Lapisan hutan terdiri dari patch kanopi, band emergent/upper/lower, liana yang terikat pada pohon host, akar banir, ground cover (giant fern, heliconia, leaf litter, mushroom), dan sun-gap.
- Liana menggunakan material wind yang sudah ada; renderer menggunakan instancing dan geometri/material bersama untuk mengendalikan draw call dan alokasi.
- Vegetasi tambahan bersifat render-only. Tidak menambahkan harvest slot, item/reward ID, durability, loot, atau mengubah transaksi panen server-authoritative.
- Menambahkan `RAFT_DENSE_JUNGLE_DIAGNOSTICS` read-only dan pemeriksaan `jungleVersion` pada sinkronisasi identitas WebSocket.
- Cache-busting diperbarui untuk bootstrap, generator, dan renderer.

**Pengujian dan batas verifikasi:**

- Tes khusus `tests/raft-f1186-dense-jungle-biome.test.js` lulus: identity v8 opt-in, kompatibilitas v1–v7, determinisme, kelayakan bioma, batas layout coarse/normal, validitas posisi/host tree, prefix slot pohon lama, render wiring, dan preservasi reward/harvest mapping.
- Total 130 skrip tes unik yang terdaftar pada `package.json` dijalankan dan lulus dalam batch atau secara individual. Satu invocation gabungan `npm test` mencapai batas waktu 300 detik ketika proses sampai pada tes server integration; tes server integration yang panjang kemudian lulus saat dijalankan sendiri. Jadi hasil ini bukan klaim bahwa satu invocation penuh `npm test` selesai dalam satu proses.
- 223 file JavaScript proyek di luar `node_modules/`, `backup/`, dan `.git` lulus `node --check`; pemeriksaan tambahan pada 436 file `.js` yang ditemukan, termasuk dependensi dan backup, juga lulus.
- Uji deterministik 12 seed atas daftar pulau menghasilkan 36 layout hutan lebat yang memenuhi validasi: 291 patch kanopi, 732 liana, 1.068 akar banir, 1.378 ground-cover instance, dan 166 sun-gap. Semua nilai numerik/posisi yang diuji valid. Waktu layout maksimum sekitar 338 ms pada runner lokal; ini bukan benchmark perangkat.
- Setelah perubahan renderer terakhir, tes F11.86, visual-regression, startup/auth, serta pemeriksaan sintaks renderer dijalankan ulang dan lulus.
- Belum dilakukan inspeksi visual browser/screenshot, benchmark fisik Mali-G615, pengukuran FPS/suhu/baterai, ataupun multiplayer lintas perangkat fisik.

**Preservasi dan rilis:**

- Semua 1.082 file baseline F11.85 dipertahankan; 0 file baseline hilang.
- Tepat satu file baru: `tests/raft-f1186-dense-jungle-biome.test.js`.
- 40 file baseline kode/tes/konfigurasi dimodifikasi; setelah tracker ini diperbarui, total file baseline yang berubah menjadi 41 termasuk `PROJECT_STATUS.md`.
- Tidak ada Markdown baru. `PROJECT_STATUS.md` ini tetap satu-satunya tracker status proyek.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) dipertahankan byte-identik dengan F11.85.
- Arsip final harus berisi 1.083 file regular (1.082 baseline + satu tes baru); verifikasi CRC dan SHA-256 dilakukan pada ZIP final sebelum rilis.

**Tahap berikutnya:** F11.88 — Mangrove & Swamp Biome.

---

## F11.87 — Mountain & Rocky Biome

**Status: SELESAI — dibangun secara incremental dari F11.86.**

**World identity dan kompatibilitas:**

- Dunia baru menggunakan world identity v9 dengan `mountainVersion: 2`, tetap membawa `shapeVersion: 2`, `terrainVersion: 2`, `coastVersion: 2`, `geologyVersion: 2`, `biomeVersion: 2`, `tropicalVersion: 2`, dan `jungleVersion: 2`.
- Identity v1–v8 tetap valid dan tidak dinormalisasi paksa ke v9. `MOUNTAIN_VERSION` tetap v1/tidak aktif untuk save lama; relief pegunungan baru hanya diterapkan pada dunia v9.
- Terrain heightfield/cache key ikut menyertakan versi gunung sehingga cache terrain v1–v8 tidak tercampur dengan hasil v9.
- Tree-slot lama mempertahankan indeks, sudut, radius, spesies, aset, skala, dan posisi X/Z. Nilai `groundY` pada dunia v9 dapat berubah sesuai relief pegunungan baru; ini adalah penyesuaian ketinggian terrain, bukan pergeseran slot panen.

**Konten dan implementasi:**

- Menambahkan `mountainProfile()`, `mountainLayout()`, `mountainReliefAt()`, dan `mountainSample()` pada `game/raft/js/open-world-generator-core.js`.
- Target mencakup bioma `rocky` dan `cold`, serta landform rugged yang sesuai (`ridge`, `jagged`, `mesa`, `volcanic`). Profil menentukan gaya rocky-highland/alpine/volcanic-ridge, jenis batuan, elevasi, ruggedness, erosion, vegetation line, dan palet material.
- Layout deterministik berisi mountain ridges/ranges, peaks, saddles/passes, scree fields, decorative boulders, rock outcrops, dan alpine/cliff ground cover. Semua koordinat diperiksa tetap berada di daratan; nilai numerik divalidasi finite.
- Relief ridge dan puncak diintegrasikan ke terrain heightfield v2 hanya saat `mountainVersion: 2`. Sampel mountain mengklasifikasikan permukaan exposed-rock/high-rock/scree-slope/montane-soil serta alpine-scrub/montane-grass/foothill-scrub.
- Renderer menggunakan InstancedMesh batu yang sudah ada untuk boulder/outcrop dekoratif serta instancing foliage untuk alpine ground cover. Tint vertex terrain memakai palette batu/lereng. Jalur ini tidak menambahkan node mining, harvest slot, item ID, reward, durability, loot, ataupun perubahan transaksi server-authoritative.
- `RAFT_MOUNTAIN_DIAGNOSTICS` read-only ditambahkan. Startup-auth, HTML bootstrap cache-busting, dan WebSocket welcome identity handshake memeriksa `mountainVersion`.
- Layout/cache memiliki batas; opsi `coarse` menurunkan jumlah boulder, outcrop, dan ground cover untuk anggaran perangkat lebih rendah.

**Pengujian dan batas verifikasi:**

- Tes khusus `tests/raft-f1187-mountain-rocky-biome.test.js` lulus: identity v9 opt-in, kompatibilitas v1–v8, determinisme/cache, kelayakan rocky/rugged, peak/ridge/pass/scree/rock placement, finite terrain sampling, mountain heightfield, coarse budgets, startup/renderer wiring, serta verifikasi mapping reward lama.
- Seluruh 131 skrip tes unik yang didaftarkan pada `package.json` lulus saat dijalankan dalam batch atau secara individual. Salah satu batch runner mencapai batas waktunya setelah 28 dari 30 tes; dua tes terakhir dijalankan terpisah dan lulus. Ini bukan klaim bahwa satu invocation penuh `npm test` selesai dalam satu proses.
- 224 file JavaScript proyek di luar `node_modules/`, `backup/`, dan `.git` lulus `node --check`; pemeriksaan tambahan terhadap seluruh 437 file `.js` di arsip kerja termasuk dependensi dan backup juga lulus.
- Uji deterministik 6 seed × 24 indeks pulau menghasilkan 55 layout eligible, 272 peaks, dan 1.444 boulders; semua posisi yang diuji berada di daratan dan sampel elevasi finite. Maksimum heightfield yang terlihat pada fixture pengujian adalah 212.35 world units; ini data fixture lokal, bukan pengukuran dunia live atau perangkat.
- Tes F11.86 diperbarui agar membandingkan identitas/posisi slot pohon stabil, tetapi tidak mengharuskan `groundY` identik saat terrain v9 memang memiliki relief baru. Tes tersebut lulus bersama tes F11.87 dan seluruh regresi lain.
- Belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, ataupun multiplayer lintas perangkat fisik.

**Preservasi dan rilis:**

- Semua 1.083 file baseline F11.86 dipertahankan; 0 file baseline hilang.
- Tepat satu file baru ditambahkan: `tests/raft-f1187-mountain-rocky-biome.test.js`.
- 41 file baseline kode/bootstrap/tes/konfigurasi dimodifikasi, ditambah `PROJECT_STATUS.md` sebagai satu-satunya Markdown yang diubah (42 file baseline berubah total). Tidak ada file Markdown baru.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik dengan baseline F11.86.
- Arsip akhir `raft-survival-F11.87-mountain-rocky-biome-full.zip` berisi 1.084 file regular (1.083 baseline + satu tes baru), lolos CRC/unzip test; checksum SHA-256 disediakan pada file `.zip.sha256` pendamping.

**Tahap berikutnya:** F11.88 — Mangrove & Swamp Biome.


## F11.88 — Mangrove & Swamp Biome

**Status: SELESAI — dibangun secara incremental dari F11.87.**

**World identity dan kompatibilitas:**

- Dunia baru memakai world identity v10 dengan `swampVersion: 2`, mempertahankan seluruh penanda sebelumnya: `shapeVersion: 2`, `terrainVersion: 2`, `coastVersion: 2`, `geologyVersion: 2`, `biomeVersion: 2`, `tropicalVersion: 2`, `jungleVersion: 2`, dan `mountainVersion: 2`.
- Identity v1–v9 tetap valid dan tidak dinormalisasi paksa. `MANGROVE_SWAMP_VERSION` hanya aktif v2 untuk identity v10; save v1–v9 menggunakan layout wetland kosong/tidak aktif.
- `MOUNTAIN_VERSION` menggunakan pemeriksaan versi `>= 9` dengan seluruh penanda mountain v2 yang diperlukan, sehingga relief mountain dari v9 tetap aktif pada dunia v10. Terrain heightfield, relief gunung, beach/coast geometry, strata geologi, dan tree slot lama tidak diganti oleh wetland.
- `terrainSample()` menambahkan metadata `.wetland` hanya untuk identity v10; elevasi dasar tetap sama terhadap aturan terrain v9.

**Konten dan implementasi:**

- Menambahkan `mangroveWetlandProfile(index, seed)`, `mangroveWetlandLayout(index, seed, { coarse })`, dan `wetlandSample(index, x, z, seed)` di `game/raft/js/open-world-generator-core.js`.
- Layout khusus biome mangrove mencakup kanal pasang melengkung, kolam payau, mudflat, root fans, pneumatophores, reeds, marsh plants, dan fallen logs. Layout berbasis seed/island, memeriksa koordinat daratan, hasil numerik finite, memakai cache terbatas, dan menyediakan budget coarse.
- `wetlandSample()` mengklasifikasikan zona (`tidal-mudflat`, `upper-mudflat`, `brackish-pool`, `tidal-channel`, `mangrove-grove`, `mudflat-fringe`) beserta substrate, moisture, salinity, dan water-depth metadata.
- Renderer `game/raft/js/raft.js` menambahkan render-only tidal channel ribbons, pool/mudflat surfaces, root fans, pneumatophores, reeds, marsh plants, dan fallen logs; instancing dan geometri/material bersama dipakai untuk membatasi draw calls. `RAFT_WETLAND_DIAGNOSTICS` bersifat read-only.
- Startup-auth, bootstrap HTML, generator/renderer cache-busting, dan WebSocket world-identity handshake diperbarui untuk memvalidasi `swampVersion`.
- Wetland belum mensimulasikan pasang-surut/water flow fisik, sediment accumulation, perubahan terrain karena lumpur, atau interaksi gerak/berenang pemain. Tidak ada harvest slot baru, item/reward ID, loot, durability, atau perubahan transaksi server-authoritative.

**Pengujian dan batas verifikasi:**

- Tes khusus `tests/raft-f1188-mangrove-swamp-biome.test.js` lulus: identity v10 opt-in, validasi v1–v9, deterministic/cache layout, bioma eligibility, land-valid placement, channel/pool/mudflat/root/pneumatophore/reed/marsh/log budgets, wetland sample, coarse counts, terrain metadata, preserved tree-slot prefix, renderer wiring, dan reward map yang tetap sama.
- Seluruh 132 skrip tes unik yang terdaftar pada `package.json` dijalankan dan lulus dalam batch atau secara individual. Ekspektasi 30 tes lama untuk URL `raft.js`/bootstrap diperbarui agar mengenali cache token F11.88; cache-busting runtime tidak dibatalkan. Tes server integration lulus ketika dijalankan sendiri. Ini bukan klaim bahwa satu invocation gabungan `npm test` selesai dalam satu proses tanpa batas waktu runner.
- 225 file JavaScript proyek di luar `node_modules/`, `backup/`, dan `.git` lulus `node --check`; pemeriksaan tambahan terhadap seluruh 438 file `.js` yang ditemukan, termasuk dependensi dan backup, juga lulus.
- Fixture deterministik mencakup dua pulau mangrove dan menghasilkan 10 tidal channels, 11 pools, 208 pneumatophores, dan 108 marsh plants. Semua channel/decoration coordinate yang diperiksa finite dan tetap berada di daratan; coarse budget tidak melebihi normal budget. Angka ini hasil fixture tes lokal, bukan klaim distribusi semua pulau live.
- Tes v1–v9 serta F11.81–F11.87 dijalankan kembali; world identity, startup/auth, Block Blast server, integrasi server, visual wiring, dan render budget lulus.
- Belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, ataupun multiplayer lintas perangkat fisik.

**Preservasi dan rilis:**

- Semua 1.084 file baseline F11.87 dipertahankan; 0 file hilang.
- Tepat satu file baru ditambahkan: `tests/raft-f1188-mangrove-swamp-biome.test.js`.
- Sebanyak 42 file baseline kode/bootstrap/tes/konfigurasi dimodifikasi; `PROJECT_STATUS.md` yang sudah ada juga diperbarui sebagai satu-satunya Markdown yang berubah (43 baseline files berubah total). Tidak ada Markdown baru.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik dengan baseline F11.87.
- Arsip final harus berisi 1.085 file regular (1.084 baseline + satu tes baru), lolos tes CRC/unzip; checksum SHA-256 disediakan pada file `.zip.sha256` pendamping.

**Tahap berikutnya:** F11.89 — Volcanic Island Biome.

## F11.89 — Volcanic Island Biome

**Status: SELESAI — dikembangkan secara incremental dari F11.88.**

### World identity dan kompatibilitas

- Dunia baru menggunakan world identity v11 dengan `volcanoVersion: 2`, mempertahankan `shapeVersion`, `terrainVersion`, `coastVersion`, `geologyVersion`, `biomeVersion`, `tropicalVersion`, `jungleVersion`, `mountainVersion`, dan `swampVersion` pada versi 2.
- Identity v1–v10 tetap valid dan tidak dimigrasikan paksa. Penanda fitur baru wajib konsisten: identity v11 yang kehilangan atau memiliki versi fitur yang salah akan ditolak.
- Vulkanisme memakai identitas landform seed-locked (`shape.form === 'volcanic'`). Hanya pulau dengan landform tersebut yang menerima overlay lingkungan vulkanik; pulau lain mempertahankan bioma dasarnya.
- Terrain v1–v10 tidak berubah. Relief kaldera dan lereng vulkanik hanya masuk ke heightfield identity v11. Cache key terrain memuat versi vulkanik agar data lama tidak tercampur.
- F11.88 mangrove/swamp v2 dan semua sistem terdahulu tetap aktif pada identity v11.

### Konten dan implementasi

- Menambahkan `volcanicProfile()`, `volcanicReliefAt()`, `volcanicLayout()`, dan `volcanicSample()` pada `game/raft/js/open-world-generator-core.js`.
- Landform mencakup kaldera dengan lantai/rim, lereng vulkanik, aliran lava dekoratif, fumarole/vent, bidang abu, singkapan obsidian, kolom basalt, dan zona termal.
- Profil batuan membedakan basalt, cooled basalt, obsidian, volcanic ash, pumice, dan material terkait.
- Sampel permukaan mengklasifikasikan caldera floor, crater rim, basalt flank, ash slope, dan volcanic coast serta memberikan metadata thermal index/activity/mineral hints.
- Zona prospek mineral deterministik mencatat sulfur, obsidian, pumice, copper ore, dan iron ore sebagai metadata. Zona ini **belum** menjadi node mining atau reward; mining, loot, durability, item ID, dan transaksi server-authoritative tidak diubah.
- Arsitektur bioma menambahkan profil `volcanic` sebagai profil ke-10 tanpa mengubah sembilan ID bioma sebelumnya. Pulau vulkanik yang memenuhi syarat memperoleh `environmentBiome: 'volcanic'`, profil vegetasi/fauna/resource/weather/settlement yang sesuai, dan gaya pemukiman `volcanic-outpost`; `baseBiome` tetap disimpan.
- Renderer memakai geometri/material bersama serta instancing untuk lava ribbon, vents/smoke, ash, obsidian, dan kolom basalt. Ada coarse budget, cache terbatas, `RAFT_VOLCANIC_DIAGNOSTICS` read-only, WebSocket identity validation, serta cache-busting F11.89.
- Untuk pulau landform vulkanik dengan base biome lush, canopy eligibility hutan menggunakan profil bioma dasarnya. Ini mencegah overlay vulkanik menghapus konten hutan F11.86; relief/visual vulkanik tetap aktif. Prefix slot panen pohon dan koordinat X/Z tetap stabil; groundY menyesuaikan heightfield v11.

### Pengujian dan batas verifikasi

- Tes khusus `tests/raft-f1189-volcanic-island-biome.test.js` lulus: identity v11 opt-in dan strict flags, kompatibilitas v1–v10, profil lingkungan vulkanik, determinisme/cache, penempatan darat, nilai finite, crater relief, layout coarse, metadata mineral, dan wiring renderer/identity.
- Uji fixture mencakup 16 volcanic layouts, 40 lava paths, 109 fumaroles, dan 53 mineral prospect zones. Angka tersebut berasal dari fixture deterministik, bukan klaim semua pulau live.
- Seluruh 133 skrip tes unik yang terdaftar di `package.json` lulus ketika dijalankan dalam batch atau secara individual. Batch gabungan tertentu mencapai batas waktu runner; tes yang belum selesai dipisah dan dijalankan sendiri. Satu tes F11.86 sempat menangkap regresi canopy pada pulau lush yang mendapat overlay vulkanik; jalur kelayakan hutan diperbaiki dan tes F11.86 kembali lulus. Ini bukan klaim bahwa satu invocation penuh `npm test` selesai tanpa batas waktu dalam satu proses.
- Tes tahap F11.80–F11.89, identity, startup/auth, Block Blast server, integrasi server, generator pulau, hutan, fauna, kapal/multiplayer, Mali guardrails, dan render budget lulus sesuai batch/isolasi yang dijalankan.
- 439 file JavaScript yang ditemukan di arsip kerja melewati `node --check`; tidak ditemukan syntax failure.
- Cross-seed probe tambahan membandingkan tree slot v10/v11 pada delapan seed di semua pulau berlandform volcanic dan menemukan nol perbedaan pada slot lama. Tree slot tetap menggunakan heightfield pra-vulkanik untuk validasi penempatan; groundY visual mengikuti terrain terbaru.
- Belum dilakukan visual QA browser/screenshot, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, atau multiplayer lintas perangkat fisik. Tidak ada klaim sertifikasi Mali atau performa perangkat.

### Preservasi dan rilis

- Semua 1.085 file baseline F11.88 dipertahankan; 0 file hilang.
- Tepat satu file baru ditambahkan: `tests/raft-f1189-volcanic-island-biome.test.js`.
- 44 file baseline kode/bootstrap/tes/konfigurasi dimodifikasi; `PROJECT_STATUS.md` yang sudah ada juga diperbarui sebagai satu-satunya Markdown yang berubah (45 file baseline berubah total). Tidak ada file Markdown baru.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) byte-identik dengan baseline F11.88.
- Arsip akhir berisi 1.086 file regular (1.085 baseline + satu tes baru), seluruh entri unik, dan lolos `unzip -t`/CRC; checksum SHA-256 terverifikasi serta disertakan di file `.zip.sha256` pendamping.

**Tahap berikutnya:** F11.90 — Mysterious & Rare Island Biome.


## F11.90 — Mysterious & Rare Island Biome

**Status: SELESAI — dikembangkan secara incremental dari F11.89.**

### World identity dan kompatibilitas

- Dunia baru menggunakan identity v12 dengan `rareVersion: 2`, mempertahankan seluruh penanda v2 kumulatif dari shape, terrain, coast, geology, biome, tropical, jungle, mountain, swamp, dan volcano.
- Identity v1–v11 tetap valid dan tidak dimigrasikan paksa. `rareVersion` hanya valid pada schema v12; identity v12 menolak penanda kumulatif yang hilang atau tidak cocok.
- Delapan pulau cerita (`STORY.length`) tidak menerima rare overlay. Pulau langka hanya dipilih dari pulau eksplorasi, dan pulau dengan landform vulkanik maupun biome urban dikecualikan agar identitas vulkanik/urban tetap jelas.
- Overlay rare tidak mengubah heightfield, landform, coastline, geology, tree slot/harvest keys, loot, reward, durability, item ID, fauna population tersimpan, atau transaksi server-authoritative.
- World identity WebSocket membandingkan `rareVersion`; bootstrap mengvalidasi schema v12 dan memasang `rareVersion` sebelum generator dimuat. Cache-busting startup, generator, dan renderer diperbarui ke F11.90.

### Arsitektur bioma dan konten langka

- Arsitektur bioma menambahkan profil immutable ke-11 bernama `mysterious`, tanpa mengubah atau mengurutkan ulang sepuluh ID terdahulu. Profil memiliki data iklim, relief, tanah, air, palet permukaan, vegetasi, habitat fauna, resource affinities, weather, dan settlement.
- `rareIslandProfile(index, seed)` menentukan kelayakan secara deterministik dari seed; target peluang sekitar 11,5% pada pulau eksplorasi non-vulkanik dan non-urban. Kategori rarity adalah `rare` atau `mythic`; nilai mythic lebih jarang. Tema yang tersedia: `ancient-sanctuary`, `crystal-garden`, `mist-hollow`, dan `luminous-grotto`.
- `rareIslandLayout(index, seed, { coarse })` menyediakan layout render-only: monoliths, crystal clusters, mist pools, stone arches, luminous plants, dan relic sites. Penempatan divalidasi agar tetap berada di daratan dan tidak menimpa danau. Layout normal/coarse deterministik dan memakai cache terbatas.
- `rareIslandSample(index, x, z, seed)` mengklasifikasikan `relic-court`, `crystal-basin`, `mist-hollow`, `ancient-grove`, dan `shrouded-fringe`, dengan metadata fog density, luminous strength, rarity/theme, serta resource hints.
- `biomeArchitectureProfile()`, `biomeFieldSample()`, `ecosystemProfile()`, dan `islandIdentity()` menggunakan profil mysterious ketika overlay rare aktif. Volcanic profile tetap memiliki prioritas atas rare overlay.
- Renderer menggunakan geometri/material bersama dan InstancedMesh untuk monolith kuno, kristal bercahaya, stone arches, mist pools, luminous plants, serta relic markers. Tersedia `RAFT_RARE_ISLAND_DIAGNOSTICS` read-only. Konten ini dekoratif/metadata; tidak ada prompt interaksi, loot table, item reward, mining node, atau transaksi panen baru.

### Pengujian dan batas verifikasi

- Tes khusus `tests/raft-f1190-mysterious-rare-island-biome.test.js` lulus: identity v12 strict opt-in dan v11 compatibility, penambahan profil mysterious tanpa perubahan sepuluh ID lama, eksklusi pulau cerita/vulkanik/urban, determinisme seed/theme/layout, empat tema, rare/mythic categories, land/lake/finite placement, normal/coarse budgets, sampling metadata, ecosystem/biome wiring, renderer diagnostics, WebSocket identity checks, dan cache-busting.
- Fixture lintas seed menemukan 17 pulau rare, mencakup empat tema, 102 monoliths, 526 individual crystal shards, dan 340 luminous plants. Perbandingan 84 tree-slot layouts dan 420 terrain probes antara identity v11 dan v12 menemukan nol perbedaan pada posisi/slot pohon maupun elevasi terrain.
- Seluruh 134 skrip tes unik yang terdaftar di `package.json` dijalankan dan lulus dalam batch atau secara individual. Satu batch gabungan mencapai batas waktu runner ketika masuk ke tes pemulihan sesi; tes `raft-f1173-session-recovery-integration` dijalankan terpisah dan lulus. Ini bukan klaim bahwa satu invocation penuh `npm test` selesai dalam satu proses tanpa batas waktu.
- 227 file JavaScript proyek di luar `node_modules/`, `backup/`, dan `.git` lulus `node --check`; pemeriksaan tambahan mencakup seluruh 440 file `.js` termasuk dependensi/backup dan semuanya lulus.
- Tes tahap F11.80–F11.90, startup/auth, server integration, Block Blast restart/persistensi, ecology/fauna, vessel/multiplayer, Mali guardrails, streaming dan render-budget lulus sesuai batch/isolasi yang dijalankan.
- Belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, ataupun multiplayer lintas perangkat fisik. Tidak ada klaim performa perangkat atau validasi visual browser langsung.

### Preservasi dan rilis

- Semua 1.086 file baseline F11.89 dipertahankan; 0 file hilang.
- Tepat satu file baru ditambahkan: `tests/raft-f1190-mysterious-rare-island-biome.test.js`.
- Sebanyak 44 file baseline kode/bootstrap/tes/konfigurasi dimodifikasi; `PROJECT_STATUS.md` yang sudah ada diperbarui sebagai satu-satunya Markdown yang berubah (45 baseline file berubah total). Tidak ada Markdown baru.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik dengan baseline F11.89.
- **Arsip lengkap:** `raft-survival-F11.90-mysterious-rare-island-biome-full.zip` berisi 1.087 file regular (1.086 baseline + satu tes baru), lolos `unzip -t`/CRC; SHA-256 final disertakan pada file `.zip.sha256` pendamping.

**Tahap berikutnya:** F11.91 — Biome Blending & Transition.


## F11.91 — Biome Blending & Transition

**Status: SELESAI — dikembangkan secara incremental dari F11.90.**

### World identity dan kompatibilitas

- Dunia baru memakai world identity v13 dengan `biomeBlendVersion: 2`, ditambah seluruh feature marker cumulatif shape/terrain/coast/geology/biome/tropical/jungle/mountain/swamp/volcano/rare pada versi 2.
- Identity v1–v12 tetap valid, tidak dimigrasikan paksa, dan mempertahankan jalur transisi legacy. Bootstrap serta WebSocket memvalidasi identitas v13 dan marker blend agar campuran schema/feature version tidak diterima diam-diam.
- Ecotone tidak mengubah heightfield, elevation, landform, coastline, geological strata, posisi X/Z/slot harvest tree, koordinat/count/scale/yaw flora, item/reward IDs, durability, persisted fauna population, maupun transaksi server-authoritative.
- Sistem rare dan volcanic tetap menjadi environmental overlay yang menghormati base biome. Fitur blend tidak menghilangkan jungle canopy pada base lush yang mendapat overlay volcanic.

### Arsitektur dan konten transisi

- `game/raft/js/biome-architecture-core.js` menambahkan `blendProfiles(primaryBiome, secondaryBiome, weight)` untuk menggabungkan climate, terrain/relief metadata, soil, water, vegetation, fauna suitability, resource affinity, weather, settlement, dan surface palette. Hasil profil immutable.
- `game/raft/js/open-world-generator-core.js` menambahkan `biomeBlendLayout(index, seed, { coarse })`, `biomeBlendSample(index, x, z, seed)`, dan `BIOME_BLEND_VERSION`. Delapan pasangan/target secondary biome yang kompatibel dapat menghasilkan ecotone seed-bound; setiap pulau memperoleh 2–4 patch deterministik pada fixture normal.
- Ecotone patch memakai bentuk elips yang di-warp secara organik, memiliki batas strength/weight, sampling grid 6-unit, cache layout/sample berbatas, dan coarse budget. Zona transisi menggabungkan palet tanah/batuan/pasir, kelembapan, surface tint, vegetasi, serta cuaca lokal.
- `biomeFieldSample()` memakai hasil blending hanya pada identity v13. Pemilihan tipe flora pada ecotone memakai pool flora yang sudah ada dan hash deterministik, tidak memakai random stream baru sehingga jumlah/koordinat/scale/yaw slot flora tetap terjaga.
- Renderer `game/raft/js/raft.js` memakai tint permukaan campuran, sampling cuaca ecotone berkala untuk fog atmosfer dan wind pohon, diagnostics `RAFT_BIOME_TRANSITION_DIAGNOSTICS`, serta cache-busting F11.91. Three.js r128 dipertahankan.

### Pengujian dan batas verifikasi

- Tes baru `tests/raft-f1191-biome-blending-transition.test.js` lulus: identity v13 strict opt-in, kompatibilitas v1–v12, profil immutable, delapan secondary biome, determinisme, normal/coarse budgets, land-valid placement, blended climate/surface/soil/vegetation/weather, dan wiring renderer/diagnostics.
- Matriks 12 seed × 16 pulau menghasilkan 192 kombinasi layout, 549 patch ecotone, dan 549 sampel campuran. Delapan target bioma sekunder muncul dalam matriks tersebut. Angka fixture ini bukan jaminan setiap pulau live mendapat semua jenis transisi.
- Golden comparison v12/v13 pada 192 kasus membandingkan layout pohon dan flora serta terrain: posisi tree slot, koordinat dan jumlah slot flora, scale/yaw, dan terrain samples tetap identik; pilihan tipe flora ecotone hanya mengambil jenis dari pool existing.
- Seluruh 135 skrip tes unik yang terdaftar di `package.json` lulus dalam batch atau eksekusi individual. Satu invocation `npm test` mencapai batas waktu runner ketika sampai ke tes server integration; `server-integration.test.js` dijalankan sendiri dan lulus. Tes tersisa dijalankan dalam batch terpisah. Dua tes legacy (`render-lod-core` dan `raft-tree-asset-forest`) diperbarui pada ekspektasi formula fog agar menerima variabel `localFog` yang menggabungkan cuaca global dan ecotone; keduanya kemudian lulus. Tidak ada klaim bahwa satu invocation gabungan seluruh tes selesai dalam satu proses.
- 228 file JavaScript proyek di luar `node_modules/`, `backup/`, dan `.git` lulus `node --check`; pemeriksaan juga mencakup seluruh 442 file `.js` termasuk dependensi/backup, tanpa syntax error.
- Tes relevan F11.80–F11.91, identity, startup/auth, render LOD, hutan, bioma, wetland, volcanic/rare overlays, server integration, Block Blast, fauna, vessel/multiplayer, Mali guardrails, streaming dan render budget lulus sesuai batch/isolasi yang dijalankan.
- Belum dilakukan browser visual QA/screenshot, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, ataupun multiplayer lintas perangkat fisik. Tidak ada klaim performa perangkat atau validasi tampilan browser langsung.

### Preservasi dan rilis

- Semua 1.087 file baseline F11.90 dipertahankan; 0 file hilang.
- Tepat satu file baru ditambahkan: `tests/raft-f1191-biome-blending-transition.test.js`.
- Sebanyak 47 file baseline kode/bootstrap/tes/konfigurasi dimodifikasi dan `PROJECT_STATUS.md` yang sudah ada ikut diperbarui (48 file baseline berubah total). Tidak ada file Markdown baru.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik dengan baseline F11.90.
- **Arsip lengkap:** `raft-survival-F11.91-biome-blending-transition-full.zip` berisi 1.088 file regular (1.087 baseline + satu tes baru), seluruh entri dipertahankan/unik, lolos `unzip -t`/CRC; SHA-256 final disertakan pada file `.zip.sha256` pendamping.

**Tahap berikutnya:** F11.92 — Tree Generation System.


## F11.92 — Tree Generation System

**Status: SELESAI — dikembangkan secara incremental dari F11.91.**

### World identity dan kompatibilitas

- Dunia baru menggunakan world identity v14 dengan `treeVersion: 2` serta seluruh feature marker kumulatif shape, terrain, coast, geology, biome, tropical, jungle, mountain, swamp, volcano, rare, dan biome blending pada versi 2.
- Identity v1–v13 tetap valid dan tidak dimigrasikan paksa. Bootstrap dan WebSocket memvalidasi marker `treeVersion`; identity v14 dengan marker hilang atau tidak cocok ditolak.
- `treeLayout()` lama tetap menjadi sumber dasar dan tidak diubah. `treeGenerationLayout()` adalah lapisan metadata tambahan untuk v14; panjang, urutan, slot, angle, radius, groundY, height, scale, species, serta key panen dasarnya dipertahankan.
- Server tetap memvalidasi `harvestedTrees` melalui `IslandWorld.treeLayout(islandId)` dan transaksi world-authority tetap memakai slot layout dasar. Server tidak memakai `treeGenerationLayout()`; variasi spesies/tahap pertumbuhan dan struktur dekoratif hanya untuk render/client.
- Foliage chunk mapping tetap menerima layout dasar sehingga kunci `island:slot`, hasil panen, reward, durability, loot, item ID, dan otoritas transaksi server tidak berubah. Ground tree positions tidak bergeser pada v14.

### Spesies, pertumbuhan, dan struktur pohon

- `game/raft/js/open-world-generator-core.js` menambahkan sembilan family profil: coconut, banyan, mango, banana, bamboo, mangrove, hardwood, conifer, dan generic. Metadata family mencakup spesies, crown/root/bark style, leaf density, wind resistance, fruit type, serta epiphyte affinity.
- Tiap slot memperoleh tahap pertumbuhan deterministik: `juvenile`, `young`, `mature`, atau `old-growth`, tanpa menambah atau menghapus slot panen. `chooseTreeAssetVariant()` hanya memilih dari varian GLB yang sudah ada di katalog aset; tidak ada model atau dependency eksternal baru.
- API tambahan: `treeAssetFamily()`, `treeAssetGrowthStage()`, `chooseTreeAssetVariant()`, `treeSpeciesProfile()`, `treeGenerationLayout()`, `treeGrowthProfile()`, dan `treeStructureLayout()`.
- Struktur dekoratif mencakup akar banir/aerial roots, stilt roots, surface flares, fibrous fans, dan epiphytes. Penempatan deterministik, finite, land-valid, menghindari danau, serta menggunakan bounded cache.
- Batas normal per pulau: maksimal 42 root dan 12 epiphyte; coarse: maksimal 12 root dan 3 epiphyte. Renderer memakai geometri bersama dan InstancedMesh; `RAFT_TREE_GENERATION_DIAGNOSTICS` bersifat read-only.
- `TREE_ASSET_FOREST` menerima metadata spesies/varian untuk visual GLB, tetapi pemetaan slot dan foliage chunks tetap memakai layout dasar. Cache-busting serta validasi identity runtime diperbarui ke F11.92. Three.js r128 dipertahankan.

### Pengujian dan batas verifikasi

- Tes khusus `tests/raft-f1192-tree-generation-system.test.js` terdaftar pada `package.json` dan lulus: identity v14 opt-in serta strict flags, kompatibilitas v1–v13, determinisme metadata, sembilan family, empat growth stage, validitas asset GLB katalog dan file model, profil immutable, struktur root/epiphyte, land/lake/finite checks, cache/coarse budgets, wiring renderer/bootstrap, dan server-authoritative tree slot mapping.
- Fixture utama pada 16 pulau menghasilkan 12.908 tree slots, delapan family yang terwakili, empat growth stages, 12.347 pilihan GLB valid, 537 roots, dan 36 epiphytes. Seluruh 12.908 legacy slots tetap sama antara identity v13 dan v14.
- Fuzz tambahan pada 8 seed × 16 pulau (128 layout) mempertahankan 104.729 legacy tree slots tanpa perubahan; layout menghasilkan 4.535 roots dan 288 epiphytes, seluruhnya finite dan land-valid. Normal/coarse caps serta determinisme diuji pada setiap layout.
- Seluruh 136 skrip tes unik yang terdaftar pada `package.json` lulus ketika dijalankan dalam batch atau secara individual. Beberapa batch gabungan mencapai batas waktu runner; tes berat (server integration, vessel server integration, dan session recovery) dipisahkan dan lulus sendiri. Tes vessel server integration yang mencetak PASS sempat mempertahankan socket aktif; sesudah pemeriksaan handle dan pengulangan terinstrumentasi, proses berakhir dengan exit code 0. Ini bukan klaim bahwa satu invocation penuh `npm test` selesai dalam satu proses tanpa batas waktu.
- Seluruh 442 file JavaScript di arsip kerja, termasuk dependency dan backup, lulus `node --check`. Tes fokus akhir untuk world identity, startup-auth, tree asset forest, server integration, dan F11.92 tree generation semuanya lulus.
- Belum dilakukan visual QA browser/screenshot, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, atau multiplayer lintas perangkat fisik. Tidak ada klaim pengujian visual/performa perangkat.

### Preservasi dan rilis

- Semua 1.088 file baseline F11.91 dipertahankan; 0 file hilang.
- Tepat satu file baru ditambahkan: `tests/raft-f1192-tree-generation-system.test.js`.
- Sebanyak 47 file baseline kode/bootstrap/tes/konfigurasi dimodifikasi; `PROJECT_STATUS.md` yang sudah ada ikut diperbarui sebagai satu-satunya Markdown yang berubah (48 file baseline berubah total). Tidak ada file Markdown baru.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik dengan baseline F11.91.
- **Arsip lengkap:** `raft-survival-F11.92-tree-generation-system-full.zip` berisi 1.089 file regular (1.088 baseline + satu tes baru), tanpa entri hilang atau duplikat, dan lolos pemeriksaan CRC serta perbandingan isi terhadap folder sumber; SHA-256 final disertakan pada file `.zip.sha256` pendamping.

**Tahap berikutnya:** F11.93 — Plants, Grass & Ground Cover.

---

## F11.93 — Plants, Grass & Ground Cover

**Status: SELESAI — dibangun incremental dari F11.92.**

### Identitas dunia dan kompatibilitas

- F11.93 memperkenalkan world identity **v15** dengan marker `plantVersion: 2`. Validasi identity bersifat ketat: marker harus bernilai 2, semua marker kumulatif v2 sebelumnya wajib lengkap, dan identitas campuran/korup ditolak.
- Identity v1–v14 tetap diterima tanpa migrasi paksa. Dunia v1–v14 tidak mengaktifkan dekorasi F11.93; dunia v15 mempertahankan wetland v2, volcanic v2, rare-island v2, biome blending v2, dan tree generation v2 secara kumulatif.
- Perbaikan kumulatif pada flag `MANGROVE_SWAMP_VERSION`, `VOLCANIC_VERSION`, `RARE_ISLAND_VERSION`, dan `BIOME_BLEND_VERSION`: seluruh fitur versi terdahulu tetap aktif pada identity baru, bukan berhenti di daftar versi eksplisit sebelumnya.
- Bootstrap `startup-auth.js` menerima dan memvalidasi identity v15, memasang `plantVersion` sebelum generator dimuat, dan cache-busting pada `index.html`, `startup-auth.js`, `open-world-generator-core.js`, serta `raft.js` diperbarui ke F11.93. Client memeriksa marker `plantVersion` terhadap snapshot server sebelum bergabung.

### Sistem spesies, habitat, dan sampling

- `game/raft/js/open-world-generator-core.js` menambahkan profil spesies dan ground cover dekoratif berdasarkan bioma/lingkungan: tropical, lush, mangrove, coral, rocky, cold, wreck, urban, oasis, volcanic, dan mysterious.
- Jenis vegetasi baru meliputi grass-tuft, fern-clump, wildflower, coastal-vine, leaf-litter, broadleaf-clump, moss-carpet, reed-clump, wetland-fern, marsh-broadleaf, salt-grass, rock-lichen, dry-scrub, succulent, alpine-tuft, low-shrub, dry-litter, crack-grass, ash-grass, basalt-lichen, luminous-moss, dan ancient-fern.
- API baru: `plantGroundCoverProfile(index, seed)`, `plantGroundCoverSample(index, x, z, seed)`, dan `plantGroundCoverLayout(index, seed, options)`. Profil/sampel memperhitungkan iklim, kelembapan, kesuburan, retensi air, salinitas, soil/topsoil, lereng, paparan angin, pesisir/pasir basah, wetland, pegunungan, geologi vulkanik, misteri/rare-island, serta habitat ecotone yang relevan.
- Penempatan memakai seed salt independen `0xF1193A93`, deterministik, finite, memeriksa land/lake, menghindari clearance pemukiman procedural, dan memakai cache terbatas. Normal cap maksimal 172 dekorasi/pulau; coarse cap maksimal 58. Cache profil/sampel/layout dibatasi.
- Semua instance ditandai `decorativeOnly: true` dan `harvestable: false`. Dekorasi ini tidak menambah `floraLayout()`, slot panen, item IDs, reward, durability, loot, atau transaksi server-authoritative. Layout pohon dan flora lama tidak diubah.

### Renderer dan optimasi

- `game/raft/js/raft.js` menambahkan batch InstancedMesh untuk lima keluarga render: grass/reeds, fern/broadleaf, flower, moss/litter, dan scrub/succulent. Mesh memakai geometri bersama, tint per-instance, frustum bounds, dan wind material amplitudo ringan.
- Ground cover bersifat render-only; tidak memiliki collision, interaksi panen, atau slot gameplay. Diagnostics baru `RAFT_PLANT_GROUND_COVER_DIAGNOSTICS` menyediakan versi, profil, jumlah layout, anggaran, dan sampling lingkungan.
- Mode coarse mengurangi jumlah instance. Dekorasi menghindari clearance desa procedural. Three.js r128 tetap digunakan; tidak ada dependency eksternal/berbayar baru.

### Pengujian dan batas verifikasi

- Tes baru `tests/raft-f1193-plants-grass-ground-cover.test.js` terdaftar di `package.json`. Tes memvalidasi identity v15/v14, seluruh flag kumulatif, opt-in v15 dan kompatibilitas v1–v14, profil spesies, sampling finite, determinisme, daratan/lake validity, budget normal/coarse, prefix tree/flora stability, wiring renderer/bootstrap, dan ketiadaan ground-cover API pada transaksi server-authoritative.
- Fixture F11.93 pada 16 pulau menghasilkan **2.479** instance dekoratif normal, **884** instance coarse, **19** spesies, **14** habitat, dan 2.479 sampel daratan valid. Tidak ada instance yang dapat dipanen.
- Fuzz tambahan 4 seed × 16 pulau (64 kombinasi) membandingkan identity v14 dan v15: **50.403** slot pohon, **13.931** slot flora, dan 64 sampel elevasi terrain tetap identik. Sistem menghasilkan 10.137 instance ground cover normal dan 3.579 coarse; 22 jenis spesies dan 18 habitat terwakili. Semua koordinat ground cover finite, land-valid, bukan lake, dan non-harvestable.
- Seluruh **137** skrip tes yang terdaftar pada `package.json` lulus ketika dijalankan dalam batch atau individual. Beberapa batch mencapai batas waktu runner dan tes berat (termasuk `server-integration`) dipisahkan; `server-integration` lulus saat dijalankan sendiri. Ini bukan klaim bahwa satu invocation penuh `npm test` selesai dalam satu proses.
- Seluruh **443** file JavaScript dalam arsip kerja, termasuk dependensi dan backup, lulus `node --check`.
- Belum dilakukan visual QA browser/screenshot, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, atau multiplayer lintas perangkat fisik. Angka sampling/perhitungan adalah hasil fixture lokal, bukan benchmark perangkat.

### Preservasi dan rilis

- Semua **1.089** file baseline F11.92 dipertahankan; 0 file hilang.
- Tepat satu file baru ditambahkan: `tests/raft-f1193-plants-grass-ground-cover.test.js`.
- Sebanyak **47** file baseline kode/bootstrap/test/konfigurasi berubah; `PROJECT_STATUS.md` yang sudah ada ikut diperbarui sehingga total 48 file baseline berubah. Tidak ada Markdown baru, file Markdown lain tidak diubah.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) diverifikasi byte-identik dengan baseline F11.92.
- **Arsip lengkap:** `raft-survival-F11.93-plants-grass-ground-cover-full.zip` berisi semua file baseline ditambah satu tes baru; CRC, jumlah entri, dan SHA-256 diperiksa setelah pengemasan.

**Tahap berikutnya:** F11.95 — Resource Node System.

---

## F11.94 — Tree Interaction & Harvesting

**Status: SELESAI — dibangun incremental dari F11.93.**

### Identitas dunia dan kompatibilitas

- F11.94 memperkenalkan world identity **v16** dengan marker `treeInteractionVersion: 2`. Validasi identity bersifat ketat dan memerlukan seluruh marker kumulatif sebelumnya sampai v16; identitas campuran atau rusak ditolak.
- Identity v1–v15 tetap diterima tanpa migrasi paksa. Dunia lama mempertahankan perilaku penebangan sebelumnya; interaksi lima hit hanya aktif pada identity v16.
- Bootstrap server/client memeriksa marker `treeInteractionVersion` sebelum bergabung. Cache-busting startup, generator, dan `raft.js` diperbarui ke F11.94.

### Server-authoritative tree interaction

- Modul baru `game/raft/js/tree-interaction-core.js` menyediakan profil interaksi berdasarkan sembilan family pohon (coconut, banyan, mango, banana, bamboo, mangrove, hardwood, conifer, generic) dan tahap pertumbuhan (juvenile, young, mature, old-growth).
- Dunia v16 menggunakan lima hit tervalidasi untuk menebang satu pohon. Server tetap menentukan pulau/slot target, jangkauan, alat, durability, kapasitas inventori, state hit, state cut, dampak, dan arah/durasi tumbang. Klien tidak dapat memutuskan reward atau status akhir pohon.
- Setiap hit menghasilkan metadata dampak dan tahap kerusakan batang. Hit final menghasilkan `fallMotion` deterministik dari seed dunia serta identitas pulau/slot; klien hanya mempresentasikan animasi berdasarkan data server.
- Reward menggunakan ID item yang sudah tersedia. Kayu diberikan melalui transaksi panen server; bonus daun/buah dibatasi dan deterministik berdasarkan family/pertumbuhan. Tidak ada item ID, loot table, durability tool, atau schema reward baru.
- Format state pohon yang disimpan tetap additive/kompatibel `{hits,cut}`. Kunci panen tetap menggunakan pulau dan slot pohon dasar.
- Cooldown server v16: kapak 560 ms dan kapak besi 460 ms. Cooldown dilacak per account UID di server, bukan hanya per socket, sehingga reconnect tidak menghapus jeda aksi. Map cooldown memiliki pruning dan batas ukuran; cooldown bukan progres save dan tidak diklaim persisten setelah server restart.
- Server membroadcast hasil hit melalui event `TH`. Client memperlihatkan bekas tebas, impact, tumbang, dan tunggul; tunggul dipulihkan dari state pohon yang sudah tersimpan ketika sinkronisasi/hydration.

### Renderer dan integrasi

- `tree-shake-core.js` menambahkan animasi tumbang dengan durasi/rotasi terbatas dan flag penyelesaian, sambil mempertahankan perilaku shake legacy.
- `raft.js` menambahkan bekas kerusakan batang, animasi tumbang dan stump dekoratif yang mengikuti status server. Pohon tidak dihapus secara optimistik sebelum event server final diterima.
- Metadata `treeGenerationLayout()` dari F11.92 hanya digunakan untuk profil visual family/pertumbuhan; koordinat, slot, dan harvest key tetap bersumber dari `treeLayout()` lama. Server authority tidak menggunakan layout dekorasi untuk menentukan slot panen.
- Three.js r128, aset GLB existing, dan sistem chunk/render yang sudah ada tetap dipakai; tidak ada dependency eksternal baru.

### Pengujian dan batas verifikasi

- Tes baru `tests/raft-f1194-tree-interaction-harvesting.test.js` terdaftar di `package.json`. Tes mencakup identity v16 dan kompatibilitas v15, sembilan family, tahap kerusakan, reward/fall deterministik, animasi Three.js r128, cooldown, lima hit server-authoritative, pemeliharaan state `{hits,cut}`, reward legacy v15, sinkronisasi renderer/stump/damage, dan cooldown lintas reconnect.
- Seluruh **138** skrip tes unik yang terdaftar pada `package.json` lulus ketika dijalankan dalam batch atau secara individual. Tes berat `server-integration` dijalankan tersendiri dan lulus, termasuk panen pohon/flora, validasi server, anti-replay setelah restart, dan persistensi multiplayer. Ini bukan klaim bahwa satu invocation gabungan `npm test` selesai dalam satu proses.
- Seluruh **445** file JavaScript dalam arsip kerja, termasuk dependency dan backup, lulus `node --check`.
- Tes fokus akhir untuk F11.94, world identity, startup-auth, tree-shake, dan server integration dijalankan ulang dan lulus.
- Belum dilakukan visual QA browser/screenshot, animasi tumbang manual di browser, benchmark FPS/GPU fisik Mali-G615, pengukuran suhu/baterai, atau multiplayer lintas perangkat fisik. Animasi dan sinkronisasi diverifikasi lewat tes otomatis dan integrasi server, bukan klaim QA visual/perangkat fisik.

### Preservasi dan rilis

- Semua **1.090** file baseline F11.93 dipertahankan tanpa penghapusan.
- Tepat dua file baru ditambahkan: `game/raft/js/tree-interaction-core.js` dan `tests/raft-f1194-tree-interaction-harvesting.test.js`.
- Sebanyak **52** file baseline kode/bootstrap/tes/konfigurasi dimodifikasi; `PROJECT_STATUS.md` yang sudah ada ikut diperbarui sehingga total 53 file baseline berubah. Tidak ada file Markdown baru atau file Markdown lama yang dihapus.
- `data/` (4 file), `backup/` (115), `node_modules/` (566), dan `public/` (12) dipertahankan byte-identik dengan baseline F11.93.
- **Arsip lengkap:** `raft-survival-F11.94-tree-interaction-harvesting-full.zip` berisi seluruh baseline F11.93, dua file baru, dan semua perubahan F11.94; CRC, jumlah entri, perbandingan byte, serta SHA-256 diperiksa setelah pengemasan.


## F11.94.1 — Tree Chunk Render Tuning

- **Status tahap:** SELESAI sebagai hotfix incremental di atas F11.94; tidak menggantikan milestone roadmap F11.95.
- **Baseline:** `raft-survival-F11.94-tree-interaction-harvesting-full.zip`; SHA-256 `0df2fdb758b5c55e11a2a6a3cf0c8864ab6556133da185f765c02917ab6e6398`.
- **Kebijakan ukuran chunk runtime:** desktop memakai ukuran 120 unit (sebelumnya 112); perangkat coarse/touch tetap memakai 128 unit. Nilai default `createTreeChunks(layout)` yang dipakai test/consumer lama tidak diubah.
- **Diagnostik:** `RAFT_WORLD_RENDER_STATS` sekarang mempublikasikan `treeChunkSize` dan jumlah tree aktif selain total/visible/culled chunks, per-tree checks/changes, dan interval LOD.
- **Cache:** key `raft.js` diperbarui dengan `f1194.1=tree-chunk-render-tuning`; referensi startup-auth, halaman Raft, serta ekspektasi urutan modul pada tes diperbarui.
- **Benchmark layout deterministik:** 16 pulau katalog menghasilkan 12.064 slot pohon. Ukuran 112 menghasilkan 468 chunk dan 4.720 objek batch InstancedMesh terestimasi; ukuran desktop 120 menghasilkan 423 chunk dan 4.220 batch mesh terestimasi (turun 9,6% dan 10,6%); ukuran coarse 128 menghasilkan 384 chunk dan 3.850 batch mesh terestimasi. P95 occupancy berturut-turut 96, 103, dan 114 pohon per chunk. Hitungan batch merupakan analisis konstruksi objek dari layout dan bukan pengukuran draw call GPU/FPS.
- **Preservasi gameplay:** semua slot pohon tetap muncul tepat satu kali pada setiap variasi; posisi world X/Z tetap berasal dari `treeLayout()`; key `island:slot`, harvest, regrowth state, damage, stump, reward, multiplayer, dan save tidak berubah. Tidak ada dependency baru.
- **File tambahan:** `tests/raft-f1194-1-tree-chunk-render-tuning.test.js` dan `tools/f1194-1-tree-chunk-benchmark.js`. Semua catatan rilis tetap digabungkan ke file status tunggal ini; tidak ada file Markdown baru.
- **Tes:** seluruh 139 skrip yang terdaftar di `package.json` lulus bila dijalankan individual; tes `server-integration.test.js` lulus pada eksekusi terpisah. Satu pemanggilan gabungan `npm test` mencapai batas waktu 300 detik saat menjalankan server integration sehingga tidak diklaim lulus sebagai satu proses. Pemeriksaan sintaks `node --check` lulus untuk 270 file JavaScript di luar `node_modules/`.
- **Smoke test lokal:** `/game/raft/`, `raft.js` dengan cache key F11.94.1, dan `foliage-core.js` merespons HTTP 200 pada server lokal dengan direktori data sementara.
- **Batas verifikasi:** belum ada browser visual QA/screenshot interaktif, GPU timer capture aktual, benchmark FPS fisik Mali-G615 MC2, pengukuran suhu/baterai, atau multiplayer perangkat fisik. Ukuran 120 dipilih sebagai kompromi hitungan chunk/batch dari katalog; tuning final pada perangkat nyata tetap perlu diverifikasi.
- **Langkah berikutnya:** F11.95 — Resource Node System, sesuai roadmap formal.

**Tahap berikutnya:** F11.95 — Resource Node System.

## F11.94.2 — Climate Scope & Hook Rope Attachment Hotfix

- **Status tahap:** SELESAI sebagai hotfix incremental di atas F11.94.1; milestone roadmap formal berikutnya tetap F11.95 — Resource Node System.
- **Baseline:** `raft-survival-F11.94.1-tree-chunk-render-tuning-full.zip`; SHA-256 `9a4259dbde8944a6da817276fd0d0748c59d9a536b86fd17ebc2dcac5eebc4b4`.
- **Root cause climate:** `sampleLocalBiomeTransitionClimate()` dideklarasikan di dalam IIFE navigasi/cerita, sedangkan loop simulasi cuaca di lingkup luar memanggil identifier privat tersebut secara langsung. Saat `step()` berjalan, browser melempar `ReferenceError` dan bagian pembaruan cuaca/atmosfer pada tick itu terhenti.
- **Perbaikan climate:** IIFE pemilik fungsi sekarang memublikasikan API sempit `window.RAFT_BIOME_TRANSITION_CLIMATE.sample`; loop simulasi memanggil API tersebut secara optional dan menggunakan `null` saat modul tidak tersedia. Fungsi tetap mempertahankan pemilihan pulau terdekat, sampling biome field, serta interval cache 0,8 detik. Tidak ada perubahan identity, seed, climate field, atau save.
- **Root cause rope/viewmodel:** endpoint tali sebelumnya diambil dari koordinat telapak bagian dalam, bukan anchor yang jelas pada area genggaman jari. Hook dan endpoint juga dihitung melalui jalur transformasi yang kurang eksplisit.
- **Perbaikan rope:** ditambahkan `raftHookRopeHandAnchor` sebagai `Object3D` anak model tangan, pada area ujung jari. `hookStep()` mengambil posisi world anchor setelah `camera.updateMatrixWorld(true)` setiap tick; penempatan hook ketika dipegang menggunakan anchor yang sama; garis tali berakhir pada eye/loop hook (local Y 0,29). Segmen silinder overlap 6% untuk mengurangi celah visual akibat batas antarsegmen.
- **Visibilitas tangan:** geometri tangan/pra-lengan yang sebelumnya disembunyikan tetap tersembunyi saat tidak memegang kail. Geometri tersebut ditampilkan ketika kail dipilih atau masih aktif/terlempar, sehingga titik awal tali benar-benar berimpit dengan model tangan; kembali disembunyikan setelah kail tidak aktif dan item lain dipilih.
- **Cache:** `raft.js` runtime key dan bootstrap halaman Raft diperbarui ke `f1194.2=climate-rope-hotfix`, sehingga browser tidak memakai salinan F11.94.1 yang masih memiliki pemanggilan climate lintas-scope.
- **Regresi baru:** `tests/raft-f1194-2-climate-rope-hotfix.test.js` menguji pemanggilan API climate lintas-IIFE, sampling climate dan cache cadence, posisi/transformasi anchor menggunakan Three.js r128, pemunculan model tangan saat kail aktif, keterhubungan hook/rope, serta cache key baru. Tes didaftarkan pada `npm test`.
- **Pengujian:** seluruh **140** skrip yang terdaftar lulus ketika dijalankan individual/berkelompok. Dua tes berat, `server-integration.test.js` dan `raft-f1171-server-integration.test.js`, dijalankan terpisah dan keduanya lulus. Pemanggilan gabungan `npm test` tidak menyelesaikan seluruh rantai dalam jendela 300 detik; tidak diklaim lulus sebagai satu proses. Pemeriksaan sintaks `node --check` lulus untuk **271** file JavaScript di luar `node_modules/`.
- **Smoke test:** server lokal dengan direktori data sementara berhasil menyajikan `/game/raft/`, `raft.js` dengan cache key F11.94.2, dan `startup-auth.js` (HTTP 200). Server dihentikan setelah pemeriksaan; data proyek tidak dipakai/ditimpa.
- **Preservasi:** seluruh **1.094** file baseline F11.94.1 tetap ada; tidak ada file hilang. Satu file JavaScript tes baru ditambahkan. `data/`, `backup/`, `node_modules/`, `public/`, dan `package-lock.json` byte-identik dengan baseline. Tidak ada dependency baru, save/world schema baru, perubahan protokol multiplayer, atau file Markdown status kedua.
- **Batas verifikasi:** belum dilakukan visual QA browser interaktif atau pengujian fisik tali pada perangkat Android/Mali-G615 MC2. Tes geometri/transformasi dan wiring tidak membuktikan persepsi visual akhir pada layar perangkat. Runtime pengujian tersedia Node v22.16.0, lebih rendah dari batas minimum package (`^22.23.4 || ^24.22.1 || ^26.12.1`); ulangi pemeriksaan rilis pada runtime yang didukung.
- **Arsip lengkap:** `raft-survival-F11.94.2-climate-and-hook-rope-hotfix-full.zip`; SHA-256 dicatat setelah pengemasan dan verifikasi CRC.
- **Langkah berikutnya:** F11.95 — Resource Node System.

**Tahap berikutnya:** F11.95 — Resource Node System.
