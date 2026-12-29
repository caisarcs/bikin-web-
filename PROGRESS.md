# PROGRESS — Raft Survival / KiosPanel

Diperbarui: 2026-12-27 · Basis kerja terakhir: `proyek-F11.15-raft-fauna-full.zip` (unggahan pengguna). Semua hasil Bagian 1 diverifikasi pada salinan ekstrak; save runtime pengguna tidak disertakan dan tidak diubah.

## 1. Status ringkas terkini

| Area | Status per 26 Desember 2026 |
|---|---|
| F0–F3 | Selesai; tes dan catatan historis berada pada bagian di bawah. Browser/GPU fisik memiliki batas pengujian yang dicatat. |
| F4–F5 | Selesai pada source F11.14; audit stabilisasi F5 dan server persistence tersedia. |
| F6–F8 | Sistem survival, keamanan multiplayer dasar, eksplorasi 16 pulau, peti server-side, dan migrasi save memiliki implementasi serta tes otomatis. |
| F10–F11.16 | Berisi integrasi gameplay, mob/fauna, navigasi/perahu, optimasi, fullscreen, kontrol kedalaman berenang, model fauna, dan kontrol sentuh sesuai catatan di bawah. |
| **Bagian 1 — Audit & stabilisasi** | **SELESAI untuk temuan yang aman diperbaiki dalam lingkup ini.** Tes otomatis penuh lulus. Risiko inventaris multiplayer yang masih mempercayai snapshot klien tetap terbuka dan ditandai sebagai blocker untuk pekerjaan otoritas inventaris berikutnya. |
| Browser visual / perangkat nyata | NOT TESTED pada sesi ini; jangan menyimpulkan FPS, kualitas GPU, atau kelancaran Android dari tes Node. |

Paket kerja Bagian 1 mempertahankan seluruh file F11.14, termasuk `node_modules/`, `data/`, backup historis, aset, halaman non-Raft, serta game Catur dan Block Blast. Rincian patch dan batas verifikasi ada di `BAGIAN-1-AUDIT-STABILISASI.md`.

## 2. Perubahan F1

Hash (12 char) artefak final: `raft.js` efb2c46e719c · `graphics.js` d1c119f22b16 · `graphics-core.js` 0a119588ebd6 · `index.html` bdf84be000d1 · `tests/graphics-core.test.js` f6e91ffb6fd6.

- BARU: `game/raft/js/graphics-core.js` (logika murni), `game/raft/js/graphics.js` (penghubung renderer, efek, panel), `tests/graphics-core.test.js`, `tests/README.md`, `tests/browser/*` (skrip uji), `backup/f1-20261205-162030/`.
- DIUBAH: `game/raft/js/raft.js` (blok grafis lama dan "patch 2" yang mati dihapus; loop memakai `gate/frame/idle`; `shadowsOn()` menggantikan `castShadow` paksa; `STN` Set menggantikan array literal per frame; `disposeTree` saat pemain keluar; posisi tombol ⚙/🎙), `game/raft/index.html` (dua tag script), `game/raft/README.md`.
- TIDAK diubah: `game/raft/js/*` lain, `catur/`, `public/*`, `data/`, `package*.json`, versi Three.js (r128).

Perilaku:
- Pengaturan aktif: resolusi (batas pixel ratio 0,5–2,5), resolusi adaptif (kini untuk semua preset), shadow 0–4 (mati, 512, 1024, 2048 lembut, 4096 lembut), eksposur, warna sinematik 0–2, refleksi 0–2, bloom 0–2, motion blur, lens flare, relief permukaan. Global terpisah: batas FPS (bebas/30/45/60/90/120). Preset: Very Low, Low, Medium, High, Extreme, Kustom.
- Opsi A (keputusan pengguna): efek lama diaktifkan sesuai tabel preset (High/Extreme) untuk pertama kalinya; implementasinya masih sederhana dan diganti di F4.
- Migrasi: `rakit_gfx` (indeks 0–5) dan `rakit_k2` → `rakit_gfx2` `{v:2,...}`; kunci lama tidak dihapus.
- Perbaikan nyata: (1) `castShadow` di `step()` selalu menimpa preset sehingga Very Low/Low tetap bershadow di siang hari; kini mengikuti `shadowsOn()`. (2) ⚙ menimpa tombol Jeda dan 🎙 menimpa tombol `tpT`; kini ⚙/🎙 di baris 2 HUD. (3) Avatar pemain keluar kini di-dispose. (4) Pageerror `drw is not defined` hilang.
- Tidak ada VSync di mana pun. Shader dalam `.js` (belum ada shader baru; `shaders/README.md` menjelaskan konvensi).

## 2.1 Perubahan F2 — deteksi perangkat dan profil

- Menambahkan profil **Auto / Manual / Performance / Quality** pada panel grafis.
- Auto memakai sinyal yang tersedia: `navigator.deviceMemory`, `navigator.hardwareConcurrency`, `MAX_TEXTURE_SIZE`, dan `MAX_RENDERBUFFER_SIZE` dari konteks WebGL renderer yang sudah berjalan. Tidak membuat konteks tambahan, tidak membaca nama GPU, dan tidak menjalankan benchmark startup. Ini heuristik, bukan pengenal GPU atau prediksi FPS.
- Skor memakai tier kemampuan RAM/CPU/WebGL yang tersedia; hasil dibatasi maksimum dua tier di atas sinyal terlemah. Auto memilih Very Low–High (tidak otomatis memilih Extreme). Performance satu tingkat di bawah Auto; Quality satu tingkat di atas Auto dengan batas High. Manual mempertahankan preset pilihan, termasuk Extreme/Kustom.
- Beralih ke Manual dari profil lain mempertahankan preset yang sedang aktif. Menekan preset grafis langsung berpindah ke Manual. FPS dan nilai Kustom tetap terpisah.
- `rakit_gfx2` naik dari format `v:2` menjadi `v:3`. Konfigurasi v2 dan kunci legacy dimigrasikan ke Manual; preset/FPS/nilai Kustom yang tersimpan dipertahankan. Instalasi baru memakai Auto. Kunci legacy tidak dihapus.
- File produksi yang diubah untuk F2: `game/raft/js/graphics-core.js` dan `game/raft/js/graphics.js`. Tes, README, `PROGRESS.md`, dokumen desain/rencana, serta checkpoint rollback F2 ikut ditambahkan/diubah. Tidak ada dependency baru; `index.html`, `raft.js`, server, multiplayer, Catur, halaman lain, dan `data/` tidak diubah.
- Checkpoint: `backup/f2-20261225-raft-device-profiles/`; pemulihan F2: `bash backup/f2-20261225-raft-device-profiles/rollback-f2.sh`.

## 2.2 Perubahan F3 — obor dan bug gameplay

- Menambahkan `game/raft/js/torch-core.js` dan mengintegrasikannya ke urutan script sebelum `raft.js`. Resep Crafting: **3 kayu + 2 daun + 1 plastik → 1 obor**. Dari menu Bangun, 1 obor dipasang sebagai bangunan model 22.
- Model obor memakai alas/tiang kayu, api emissive, dan `THREE.PointLight` warna hangat. Intensitas cahaya menyesuaikan siklus siang/malam; PointLight tidak memakai shadow map.
- Obor menggunakan mekanisme simpan/muat bangunan yang sudah ada (`props` dengan tipe dan koordinat). Saat restore, referensi PointLight dihubungkan ulang; tidak perlu mengubah versi save.
- Perbaikan bug: (1) inisialisasi pohon gagal karena `IS` di luar cakupan; kini memakai `window.ISX`; (2) pengecekan pulau untuk membuka peti memakai referensi `IS` yang sama-sama di luar cakupan; kini memakai `window.ISX` dengan guard; (3) klik mouse kiri sebelumnya bisa memicu penebangan bersamaan dengan aksi utama, listener tersebut dihapus dan penebangan tetap tersedia lewat tombol `F` serta tombol ⚔️ di HP; (4) `three-fallback.js` memiliki karakter `<` nyasar pada byte pertama yang menyebabkan syntax error saat fallback perlu dimuat.
- Semua bug di atas punya tes regresi masing-masing. Pemeriksaan sumber memastikan semua konsumen `IS` di patch luar sudah dialihkan, sedangkan referensi di dalam IIFE asal tetap pada scope yang benar.
- Checkpoint sebelum perubahan: `backup/f3-20261225-torch-and-bugfixes/` (manifest SHA-256 dan file rollback sumber). Tidak ada dependency baru. Halaman non-Raft dan `game/catur/` tidak diubah.

## 3. Hasil pengujian (PASS = ada output verifikasi)

**A. Unit testing (Node, tanpa dependensi)**
- PASS `node tests/graphics-core.test.js`: 103 lulus, 0 gagal (preset, clamp, normalisasi, migrasi 20+ kasus, piksel rasio, pembatas, adaptif).

**B. Simulasi (waktu sintetis atau rAF palsu; BUKAN FPS GPU)**
- PASS pembatas FPS: 12 konfigurasi × 2 (dengan jitter) di tes unit.
- PASS resolusi adaptif terhubung ke renderer (B5, 6/6): 1→.85→.7→.6, pulih ke batas, batas FPS 30 tidak menurunkan, Very Low dan adaptif-mati tidak berubah.
- PASS FPS limit di halaman dengan rAF 250 Hz palsu (B1, 7/7): 30/45/60 dan frame berlebih dilewati.

**C. Browser testing (Chromium headless + SwiftShader, 1 core CPU; server Node asli `index.js`)**
- PASS rute lama/baru, 15 aset, injeksi `window.MP=1`, protokol WebSocket 2 klien Node (join, posisi, chat, state pelayaran, monster, keluar, sambung ulang): 60/0, dijalankan dua kali (sebelum dan sesudah perubahan posisi tombol).
- PASS grup A, 99/0: error vs baseline ZIP asli (baseline: `GP`, `drw`, `IS`; baru hanya `IS`), setiap preset (pixel ratio, shadow, tipe shadow, exposure, filter, vignette, overlay, environment, bump, `castShadow` siang), panel Kustom (10 kontrol), penyimpanan, reload, Reset, 6 kasus migrasi.
- PASS grup B, 23/0: FPS limit, `disposeTree` (2 geometri, 3 material, 1 tekstur label; tekstur bersama dan geometri sprite tidak disentuh), multiplayer dengan klien game nyata + klien Node (avatar muncul +1 lalu hilang dan di-dispose), default Medium di layar sentuh, adaptif, 60× ganti pengaturan tanpa penumpukan canvas/anak scene/vignette dan cube hidup ≤ 1.
- PASS HUD dan panel, 10/0: 5 skenario layar (sentuh 740×360 dan 640×320, desktop 1280×720; lokal dan multiplayer): tidak ada overlap dengan ⚙/🎙, tidak terpotong, panel Kustom di dalam layar tanpa scroll horizontal. Tangkapan layar dilihat langsung. Keadaan sebelum perbaikan (bukti overlap): ⚙ [690,10,730,50] vs Jeda [684,10,730,56].
- PASS scene mini r128 nyata, 3/3: pantulan cube membuat bola logam dominan merah (3,3,3 → 186,59,13); kompilasi bump+env+soft shadow+fog dan ganti tipe shadow tanpa error; dispose di resource GPU (geometri 3→2, tekstur 4→3).
- PASS rollback F1 dieksekusi pada salinan: hasil identik dengan keadaan F0 (`SELESAI`).

Bukti bahwa grup A/B (dijalankan pada `raft.js` 4a55956082e9) masih valid: `raft.js` final berbeda hanya dua string posisi tombol (sha setelah dikembalikan = 4a55956082e9).

**D. Hardware testing — NOT TESTED**
- FPS, frame time, draw call, dan beban GPU nyata: tidak ada GPU. Jangan menyimpulkan performa dari sandbox atau rAF palsu.
- Android, iOS, gestur sentuh nyata: tidak ada perangkat.
- Render penuh game dengan efek (refleksi cube pada scene game, bump pada ±450 material, bloom/flare dengan frame nyata): SwiftShader 1 core hanya ±1 frame per 5 detik setelah `startGame()` (baseline ZIP asli identik). Teknik sudah dibuktikan di scene mini, bukan di scene game penuh.

**E. Tool tambahan**
- BrowserStack: NOT TESTED. Toolnya hanya membuka sesi manual dan butuh URL publik; server ada di sandbox tanpa tunnel.
- Context7: dokumentasi 0.128.0 tidak terindeks (yang dikembalikan dokumen terbaru); pola `WebGLCubeRenderTarget`/`CubeCamera` cocok. Kecocokan r128 dibuktikan lewat scene mini pada Three r128 nyata.
- Graphify: terindeks pada commit F0, jadi file F1 tidak ada di grafnya. Dipakai untuk memeriksa pemanggil `gfx()` lama: hanya `drw()` dan inisialisasi (keduanya sudah diganti).
- Firecrawl, Three.js 3D Viewer, Supabase, Webflow: tidak dipakai (tidak ada kebutuhan).

### F2 — bukti pengujian dan batasan

- PASS `node tests/graphics-core.test.js`: 103 lulus, 0 gagal.
- PASS `node tests/device-profiles.test.js`: uji tier kemampuan, fallback, pemetaan empat profil, konfigurasi baru Auto, dan migrasi v2→v3 Manual.
- PASS pemeriksaan sintaks JavaScript pada `graphics-core.js`, `graphics.js`, dan skrip tes F2/F1.
- PASS pemeriksaan HTTP rute `/game/raft/` dan aset JavaScript melalui server Node lokal.
- **Browser UI F2: NOT TESTED saat ini.** Chromium/Playwright diblokir kebijakan lingkungan ketika membuka `http://127.0.0.1` maupun `file://` (`net::ERR_BLOCKED_BY_ADMINISTRATOR`). Skrip integrasi F1 diperluas untuk menguji alur profil/migrasi F2, tetapi belum dapat dieksekusi sampai halaman bisa dibuka di browser.
- **HP/GPU nyata: NOT TESTED.** Profil Auto berbasis heuristik dan perlu validasi pada perangkat asli; belum ada klaim FPS atau kualitas performa nyata.

### F3 — bukti pengujian dan batasan

- PASS `npm test`: `graphics-core` 103 lulus/0 gagal; `device-profiles` PASS; tes cakupan pulau 5 pemeriksaan; `torch-core` 7 pemeriksaan; integrasi obor 9 pemeriksaan; fallback Three.js lulus syntax check dan dua jalur pemuatan.
- PASS pemeriksaan sintaks untuk seluruh file JavaScript di `index.js`, `public/`, `game/`, dan `tests/`.
- PASS smoke test HTTP pada server Node asli: `/`, `/game/raft/`, `/game/raft/index.html`, `torch-core.js`, `/game/catur/catur.html` mengembalikan 200; `/raft.html` mengembalikan 302; HTML Raft menyertakan `window.MP=1` dan script obor.
- PASS smoke test WebSocket: handshake, join pemain uji, paket welcome (`w`) dan initial sync (`hi`) diterima.
- **Browser UI: NOT TESTED.** Chromium tersedia tetapi proses headless tidak selesai dalam batas waktu lingkungan (25 detik) dan tidak menghasilkan DOM; Puppeteer/Playwright tidak tersedia di dependency proyek. Karena itu tampilan obor, alur klik Crafting→Bangun, dan perilaku save/load belum diverifikasi melalui browser interaktif.
- **Android/GPU nyata: NOT TESTED.** Tidak ada klaim FPS, performa GPU, atau kompatibilitas perangkat dari pengujian sandbox. Obor memang memakai PointLight tanpa shadow map untuk menekan beban, tetapi dampak aktual perlu diuji di perangkat.

## 4. Temuan

- Dari F0: efek grafis lama dan kontrol Kustom tidak pernah aktif (`GP`/`drw` di luar scope).
- F3 memperbaiki bug `IS is not defined` pada penebangan pohon dan lookup peti; juga memperbaiki konflik klik mouse dan syntax error fallback. Browser interaktif belum dapat dipakai untuk memverifikasi alur game end-to-end.
- Risiko opsi A: efek High/Extreme belum pernah diuji di perangkat nyata. Tick refleksi tiap 2,5 detik bisa menimbulkan lonjakan frame pada GPU lemah; pengguna dapat memilih Medium atau Kustom.
- Lain: `public/dokumentasi.html` masih menyebut path lama (tidak diubah).

## 5. Keputusan yang mengikat (dari pengguna)

VSync dihapus sepenuhnya; FPS limit terpisah; shader `.js` berisi GLSL string; URL lama dan multiplayer tetap; checkpoint sebelum tiap tahap; opsi A untuk efek lama; jangan klaim pengujian tanpa bukti. Penahanan F2 sampai laporan F1 disetujui adalah gerbang historis dan sudah dipenuhi sebelum pekerjaan F2 ini dimulai.

## 6. Rollback

Untuk kembali dari F2 ke F1: `bash backup/f2-20261225-raft-device-profiles/rollback-f2.sh` (tambahkan `--check` untuk pengecekan snapshot). Untuk turun lebih jauh: jalankan rollback F1 `bash backup/f1-20261205-162030/rollback-f1.sh`, lalu rollback F0 `bash backup/f0-20261205-011212/rollback-f0.sh`.

## 7. Cara melanjutkan

1. Gunakan ZIP F4 sebagai basis terbaru. Seluruh website, game Catur, aset, backup, tes, `node_modules/`, serta template `data/` sudah disertakan.
2. Ekstrak ZIP, buka terminal di folder yang berisi `index.js`, lalu jalankan `npm start`. Buka `http://localhost:3000`; multiplayer berjalan melalui server Node.js.
3. Data runtime awal sengaja kosong. Setelah pemain membuat akun dan dunia mulai berubah, `data/players.json` dan `data/world.json` akan menjadi data aktif. Cadangkan folder `data/` sebelum memindahkan atau memperbarui proyek.
4. Tes dan batas pengujian F4 tercatat di bawah ini. Pengujian browser visual dan Android/GPU masih perlu dilakukan di perangkat/URL staging.

### F4 — hasil final: bongkar, kapak, audit, dan paket lengkap

- Akar bug tebang tambahan: fungsi tebang sebelumnya membaca `owned()` dan `cur` yang berada di IIFE combat lain. Solusinya memakai accessor `window.RAFT_COMBAT.currentWeapon()`.
- Kontrol: `F` tetap menyerang; `H` atau tombol HP `🪓` menebang pohon saat Kapak dipilih. Tombol `⚔️` tetap untuk serang.
- Mode Bongkar: buka mode Bangun dengan `B`, lalu aktifkan tombol `🪓 Mode Bongkar` atau tekan `X`. Arahkan titik tengah layar ke bangunan dalam jangkauan dan tekan tombol aksi. Mode mati secara default dan fondasi dasar rakit dilindungi.
- Refund: bahan bangunan kembali ke inventaris; isi peti dikembalikan. Pelebur, pemurni/panggangan/panci/juicer, meja riset, rak pengering, dan tanaman dengan proses aktif terlindungi dari penghapusan agar progres tidak hilang.
- Penyimpanan: referensi mesh disimpan sementara di memori dan dibentuk ulang saat load; referensi Three.js tidak dimasukkan ke JSON. Perubahan struktur menggunakan jalur state yang sama dengan sinkronisasi multiplayer.
- Perbaikan lifecycle grafis: saat membongkar, geometri dan material khusus objek dibersihkan; material cache bersama dan tekstur bersama tetap dipakai oleh bangunan lain.
- Paket lengkap: `node_modules/` disertakan karena `package-lock.json` F2/F3 identik; data awal `players.json` dan `world.json` kosong dan valid. Tidak ada akun atau dunia uji di dalam ZIP.
- PASS `npm test`: graphics-core 103/103; device-profiles PASS; island-scope 5; tree-controls 10; demolition 32; torch-core 7; torch integration 9; Three.js fallback syntax + 2 jalur pemuatan.
- PASS sintaks JavaScript: 32/32 file di luar `node_modules`; JSON project/runtime 4/4 valid; `npm ls --depth=0` dengan Express 5.3.0.
- PASS server HTTP: homepage, Raft, Catur, helper obor, dan helper bongkar HTTP 200; alias `/raft.html` HTTP 302.
- PASS WebSocket 2 klien: handshake, join, welcome, initial sync, dan broadcast perubahan dunia.
- PASS perbandingan F3: `public/`, `game/catur/`, dan `index.js` tidak berubah.
- **NOT TESTED:** sesi browser visual interaktif, kontrol sentuh fisik, Android/GPU/FPS. TinyFish perlu URL staging yang bisa dijangkau dari luar; browser lokal di lingkungan ini tidak menghasilkan sesi visual interaktif yang dapat diverifikasi.


## F5 — Audit & Stabilization (25 Desember 2026)

### Perbaikan yang diterapkan

1. **Sinkronisasi dunia multiplayer.** Signature snapshot F5 kini menghitung seluruh data yang benar-benar dikirim dalam pesan `W`, termasuk isi peti, crop, job peleburan, dry job, penelitian, dan memasak. Sebelumnya `hs()` hanya menilai struktur dasar sehingga perubahan isi peti/proses tidak selalu memicu broadcast. Saat snapshot baru diterima, field yang dikirim server sekarang menjadi sumber utama; data lokal hanya menjadi fallback untuk field yang tidak tersedia pada snapshot lama. Nilai `null` eksplisit dari server tetap dihormati.
2. **Profil pemain.** Source F4 sudah memiliki `pers()` inline untuk membuat payload inventory, gear, researched, status, hotbar, slot terpilih, dan difficulty. F5 memindahkan proyeksi tersebut ke helper murni `player-state-core.js`, memastikan hanya tujuh field yang dibutuhkan server dikirim, dan meng-clone data agar payload tidak berbagi referensi dengan save lokal. Tes memastikan payload hasil proyeksi diterima validator server. Catatan: temuan awal bahwa fungsi `pers()` tidak ada adalah salah baca dan telah dikoreksi setelah membandingkan checkpoint F4.
3. **Validasi data server.** Snapshot rakit, profil, daftar sel, lantai, pagar, tipe properti, koordinat, jumlah item peti, job/cook/crop, dan ukuran payload diperiksa sebelum dipakai atau disimpan. Profil dengan field asing atau nilai tidak valid tidak diterima.
4. **Parser WebSocket.** Handshake memeriksa key, version 13, Upgrade dan Connection headers. Frame klien harus masked; RSV/opcode yang tidak didukung, panjang non-kanonis, data fragment invalid, control frame invalid, UTF-8 invalid, close payload invalid, dan payload di atas batas ditolak. Ping dibalas pong dengan payload yang sama.
5. **Persistence/shutdown.** JSON disimpan ke file sementara dengan flush kemudian di-rename; file sementara dibersihkan saat kegagalan. SIGINT/SIGTERM membersihkan timer debounce, menyelesaikan flush sinkron, menutup klien, lalu menutup server.
6. **Checkpoint.** File sebelum F5 disimpan di `backup/f5-20261225-stabilization-baseline/`, lengkap dengan `manifest.sha256` dan `rollback-f5.sh`. ZIP F4 asli tidak diubah. Karena arsip awal tidak membawa `.git`, F5 dilaksanakan pada salinan kerja dan checkpoint terpisah, bukan Git worktree.

### Pengujian yang benar-benar dijalankan

- PASS `npm test`:
  - `world-state-core`: 14 pemeriksaan.
  - `player-state-core`: 8 pemeriksaan.
  - `server-validation-core`: 21 pemeriksaan.
  - `persistence-core`: 6 pemeriksaan.
  - `websocket-frame-core`: 24 pemeriksaan.
  - `graphics-core`: 103 lulus, 0 gagal.
  - `device-profiles`: PASS.
  - `raft-island-scope`: 5 pemeriksaan.
  - `raft-tree-controls`: 10 pemeriksaan.
  - `raft-demolition`: 32 pemeriksaan.
  - `torch-core`: 7 pemeriksaan.
  - `raft-torch-integration`: 9 pemeriksaan.
  - `three-fallback`: syntax + 2 jalur pemuatan.
  - `server-integration`: PASS untuk server HTTP, dua klien WebSocket (join/welcome), ping/pong, pesan chat terfragmentasi dengan satu kali broadcast, penerimaan snapshot dunia valid dan penolakan snapshot invalid, penerimaan/penolakan profil invalid, frame unmasked ditolak, serta persistence saat SIGTERM langsung.
- PASS `node --check` untuk seluruh 43 file JavaScript proyek di luar `node_modules` (43/43).
- PASS `npm ls --depth=0`; dependency Express yang ada tetap digunakan dan `package-lock.json` tidak diubah.
- PASS smoke HTTP rute utama Raft/Catur dan aset helper melalui server lokal; HTTP/WebSocket diuji di test integrasi terisolasi dengan folder data sementara.
- PASS smoke HTTP lokal: `/`, `/game/raft/`, `/game/raft/index.html`, `/game/catur/catur.html`, dan helper F5 merespons 200; alias `/raft.html`, `/game/raft/raft.html`, dan `/catur.html` merespons 302.
- PASS rollback smoke test pada salinan sementara: manifest diverifikasi dari folder checkpoint, file F4 dipulihkan, file F5 baru dihapus, sedangkan `data/` dan `node_modules/` dibiarkan utuh.
- PASS perbandingan F4: `public/`, `game/catur/`, `game/raft/assets/vendor/three.r128.min.js`, `package-lock.json`, dan halaman website di luar area Raft tidak diubah.

### Belum diuji / utang teknis

- **Browser visual/gameplay dan Android/GPU/FPS: NOT TESTED.** Screenshot browser menunjukkan `127.0.0.1 is blocked` oleh kebijakan lingkungan. Tidak ada URL staging publik yang dapat dijangkau TinyFish dan tidak ada perangkat Android/GPU nyata pada sesi ini.
- **Keamanan multiplayer tingkat lanjut pindah ke F7:** pesan serangan monster masih membawa `d` (damage) dan `rg` (range) dari klien dengan batas atas, bukan dihitung berdasarkan senjata/posisi resmi server; snapshot dunia `W` masih bisa dikirim pemain yang sudah join tanpa kepemilikan host otoritatif; rate limiting chat/perintah dan pemeriksaan `Origin` belum diselesaikan. F5 memperkuat framing/payload, bukan mengklaim anti-cheat lengkap.
- **Kesetaraan PC/Android belum diverifikasi di perangkat.** Tujuannya tetap sama konten dan aturan gameplay, dengan kontrol serta kualitas render yang menyesuaikan perangkat.

### Paket akhir F5

- Arsip final: `proyek-F5-stabilization-complete.zip` (879 entri; sekitar 2,0 MB terkompresi), mencakup `node_modules`, data template, semua source, backup F0–F5, tes, dan dokumentasi.
- PASS pemeriksaan ZIP (`unzip -t`) dan SHA-256 (`sha256sum -c`).
- PASS instalasi hasil ekstrak: `npm test`, `npm ls --depth=0`, `node --check` 43/43 file, dan parsing 4 file JSON. Paket yang diuji adalah hasil ekstrak arsip final.


## F6 — Survival & crafting integration (25 Desember 2026)

**Status: implementasi dan tes otomatis lokal selesai; browser visual dan perangkat fisik belum diuji.**

- Menambahkan `game/raft/js/survival-core.js` sebagai aturan murni teruji untuk normalisasi status, efek makanan, drain kebutuhan, pemulihan HP, stamina lari, regenerasi, dan penalti pingsan. `survival.js` kini mendaftarkan modul sebagai aktif bila core berhasil dimuat.
- Status pemain kini memiliki empat meter: HP, hidrasi, lapar, dan stamina. Lari desktop memakai Shift; layar sentuh mendapat tombol tahan ⚡. Lari mengonsumsi stamina; stamina pulih saat tidak berlari, lebih lambat saat bergerak dan saat lapar/haus rendah.
- Makanan/minuman menampilkan dan menerapkan pemulihan stamina. Perbaikan konsumsi: memilih item makanan yang habis/tidak valid tidak lagi diam-diam mengonsumsi makanan lain.
- Menambahkan daging panggang sebagai hasil masak daging mentah pada Panggangan. Prosesnya memakai pekerjaan masak bertimer yang sudah tersinkron dan tersimpan oleh format dunia F5.
- Save v1–v3 tetap didukung: save lama tanpa stamina otomatis mendapat stamina 100. Validasi profil multiplayer menerima `s` opsional untuk kompatibilitas klien lama dan memeriksa rentang 0–100 jika disertakan.
- Checkpoint sebelum perubahan: `backup/f6-20261225-survival-baseline/`; rollback: `bash backup/f6-20261225-survival-baseline/rollback-f6.sh`.
- File non-Raft `public/` dan `game/catur/` serta `index.js` tidak diubah.


## F7 — Multiplayer & Security (25 Desember 2026)

**Status: implementasi dan seluruh tes otomatis lokal lulus; browser visual, server publik, dan Android/GPU belum diuji.**

- WebSocket dibatasi ke endpoint Raft dan memeriksa Origin same-host. Frontend beda domain dapat ditambahkan lewat `RAFT_ALLOWED_ORIGINS` (daftar origin dipisah koma); klien non-browser tanpa Origin masih didukung.
- Rate limit global 80 pesan/detik dan batas minimum per jenis pesan; posisi pulau dibatasi radius dan kecepatan 14 unit/detik + toleransi jaringan 2,5 unit. Perpindahan pulau berurutan dibatasi jeda 5 detik.
- Damage, jangkauan dan cooldown serangan monster dihitung server dari senjata yang tercatat pada profil; nilai `d`/`rg` kiriman klien diabaikan. Serangan memeriksa posisi pulau terakhir dan jarak monster.
- Host aktif pertama menjadi pemilik otoritas snapshot rakit. Perubahan dari pemain lain masuk panel Setujui/Tolak pada host; server memeriksa token proposal dan revisi snapshot, menolak revisi usang, mengoreksi klien, menghapus proposal kedaluwarsa, dan memindahkan host saat disconnect.
- Snapshot story/pelayaran tetap host-only dan payload kini divalidasi dengan daftar field eksplisit. Revisi dunia disimpan pada `world.json` dan kompatibel dengan data F5/F6.
- File baru: `game/raft/js/multiplayer-security-core.js`, `tests/multiplayer-security-core.test.js`, `game/raft/F7-MULTIPLAYER-SECURITY.md`. Checkpoint F6 sebelum F7 ada di `backup/f7-20261225-security-baseline/`; rollback dengan `bash backup/f7-20261225-security-baseline/rollback-f7.sh`.
- PASS `npm test`, termasuk `multiplayer-security-core` 26 pemeriksaan dan `server-integration` (Origin/path, rate limit, persetujuan/penolakan proposal, world revision, server-derived combat, weapon ownership, host migration, WebSocket frame rejection, dan flush shutdown).
- **Batasan penting:** profil inventori/gear (`P`) masih merupakan snapshot dari klien. Combat kini membatasi damage dan senjata berdasarkan profil yang tersimpan, tetapi pickup/crafting/peti belum seluruhnya dijalankan sebagai operasi authoritative. F7 belum merupakan anti-cheat/anti-duplikasi penuh. Cookie `rid` juga belum diganti dengan sistem login/password. Klien native tanpa Origin tetap diizinkan.
- **NOT TESTED:** browser visual interaktif, jaringan publik, penilaian keamanan eksternal, perangkat Android/GPU/FPS. Tidak ada klaim bahwa tes sandbox membuktikan performa perangkat.

### Cara melanjutkan

F8 berikutnya berfokus pada world/exploration. Sebelum implementasi, audit ulang generator pulau, bioma, sumber daya, underwater, day/night, cuaca, dan persistence agar fitur yang sudah ada tidak diduplikasi.


## F8 — World & Exploration (25 Desember 2026)

**Status: implementasi selesai; seluruh tes otomatis lulus. Browser visual interaktif dan perangkat fisik belum diuji.**

- Memindahkan definisi dunia pulau ke `game/raft/js/island-world-core.js`, helper murni bersama server/browser. Seed tetap menjaga semua klien multiplayer melihat peta yang sama.
- Menambahkan 8 pulau eksplorasi opsional di antara dan setelah 8 lokasi cerita (16 pulau total), dengan 9 profil bioma dan kelompok sumber daya yang berbeda. Tiap pulau memiliki deskripsi penemuan dan tiga peti perbekalan; jumlah total 48 peti.
- Hadiah peti ditentukan oleh server berdasarkan pulau/bioma dan indeks peti, bukan acak dari klien. Server memeriksa posisi pulau dan jarak pemain ke peti, menolak klaim duplikat, menyimpan status buka, lalu menyebarkan statusnya ke semua pemain.
- Lokasi 79 pohon palem dibuat deterministik berdasarkan seed dan indeks pulau. Ini memperbaiki masalah lama: pohon yang disimpan sebagai ditebang sebelumnya bisa berpindah karena posisi pohon acak pada load berikutnya. Status pohon tumbang dan pulau ditemukan disinkronkan melalui state cerita server.
- Validasi multiplayer mengenali radius seluruh 16 pulau, urutan rute berdasarkan jarak, perpindahan maksimal dua posisi rute, dan jarak pelayaran yang disinkronkan host. Pemain baru tidak dapat mengirim lokasi pertama di pulau jauh sebelum status perjalanan tersedia.
- `data/world.json` template diperbarui ke skema 2 dengan 48 flag peti. Data runtime F7/F6 yang belum memiliki field `e` tetap dimuat dengan default semua peti belum dibuka; tidak ada file save aktif yang dimigrasikan/ditimpa dalam pengujian.
- Checkpoint source F7 sebelum perubahan F8: `backup/f8-20261225-world-baseline/`; rollback source: `bash backup/f8-20261225-world-baseline/rollback-f8.sh`. Skrip tidak menyentuh `data/` agar tidak menghapus progres runtime.
- PASS `npm test`: island-world-core; world-state; player-state; survival; survival integration; server validation; multiplayer security; persistence; WebSocket frame; graphics 103/103; device profiles; island scope; tree controls; demolition; torch; Three fallback; server integration.
- PASS server integration 2 klien: state 48 peti pada welcome, peti server-authoritative, proximity check, hadiah deterministik, klaim duplikat ditolak, broadcast ke pemain lain, penemuan pulau dibatasi ke pulau yang diinjak, persistence peti/penemuan saat shutdown.
- PASS sintaks JavaScript semua file proyek di luar `node_modules`; JSON valid; `npm ls --depth=0`; arsip ZIP dan tes dari hasil ekstraksi.
- **Batasan:** biome/loot bervariasi, tetapi node bijih interaktif yang bisa ditambang dan deposit sumber daya bawah air belum ditambahkan. Inventori profil tetap snapshot klien sebagaimana keterbatasan F7; F8 memperkuat klaim peti dan status eksplorasi, bukan anti-duplikasi inventori penuh.
- **NOT TESTED:** gameplay visual di browser interaktif, Android, GPU/FPS, jaringan publik, dan uji multiplayer jarak jauh. Tidak ada klaim performa perangkat.

### Paket F8

- `proyek-F8-world-exploration-complete.zip` — paket lengkap berdasarkan F7, menyertakan website, Catur, Raft, vendor Three.js, dependency, data template, backup, tes, dan dokumentasi.
- Arsip final harus lulus `unzip -t`, lalu `npm test` di folder hasil ekstraksi. SHA-256 ada di file pendamping `.sha256`.

## F10.1 — combat, mob visuals, build-preview fix

- Added a server-validated always-available unarmed attack (`tangan`).
- Replaced the generic mob placeholder with distinct crab, boar, scorpion, and bear models.
- Build catalog and placement ghost now visibly indicate insufficient materials; valid placements remain green and invalid placements with enough materials are amber.
- JavaScript syntax checks and all non-server-integration test suites pass. `server-integration.test.js` was not completed because `express` was unavailable in the build container and dependency installation timed out. Browser/device/public deployment checks remain outstanding.

## F10.2 — World, wildlife, AI, and survival recovery (26 Desember 2026)

**Status: implementasi dan regresi otomatis lulus; visual browser, Android/GPU, serta deployment publik belum diuji.**

- HP pemain pada nilai nol kini tetap nol dan mengembalikan status `dead`, bukan dipulihkan otomatis sebagai efek pingsan. Lapisan F10.2 memindahkan pemain ke respawn setelah membuat peti kematian.
- Peti kematian berisi inventaris yang dibawa pemain, memiliki TTL tepat 15 menit, dibersihkan server saat kedaluwarsa, dan hanya dapat diklaim sekali. Server memeriksa posisi pulau/rakit, jarak, profil, dan TTL. Isi peti baru digabungkan kembali ke inventaris server setelah klaim valid.
- State peti ditambahkan sebagai field opsional `deaths` pada world snapshot skema 2; world lama tanpa field ini tetap dapat dibaca. Save lokal lama tetap memakai field yang sama dan peti lokal tersimpan pada key localStorage terpisah.
- Radius pulau cerita diperbesar menjadi 38–52 unit dan pulau eksplorasi 36–48 unit. Tanah datar diperluas agar pohon/flora yang lebih menyebar tetap berada di permukaan pulau.
- Setiap pulau kini memiliki 8–12 pohon dan 14–20 tumbuhan dekoratif deterministik berbasis bioma, termasuk tanaman beracun. Sentuhan tanaman beracun memicu status venom; Perban Herbal yang sudah ada dapat menghentikannya.
- Fauna pulau bertambah dari 4 menjadi 9 spesies aktif: kepiting, babi hutan, kalajengking, beruang, kambing, rusa, penyu, burung nuri, dan ular karang. Lima spesies tambahan memiliki model procedural, sebaran spawn, dan tabel drop server.
- Mob pasif/penakut menjauh dari pemain; ular karang bergaya venom. NPC pedagang menerima model 3D dan animasi idle/look sederhana, tanpa mengubah validasi barter server. Hiu mengejar dengan prediksi arah gerak, gerak melingkar, dan fase lunge.
- Ikon khusus mesin dan arus air ditambahkan pada canvas icon registry dengan alias `arus`, `waterflow`, dan `current`.
- File baru: `game/raft/js/death-core.js`, `game/raft/js/hazard-core.js`, `game/raft/js/f10.2-world.js`, `tests/death-core.test.js`, `tests/hazard-core.test.js`, dan `F10.2-WORLD-SURVIVAL-UPGRADE.md`.
- PASS `npm test`, termasuk tes death TTL/claim, hazard tanaman beracun, test multiplayer-security, NPC trade, mob loot/AI, persistence, serta HTTP/WebSocket integration dua klien. PASS `node --check` seluruh JavaScript proyek di luar `node_modules/`.
- **Batas verifikasi:** belum ada uji visual browser, perangkat Android, GPU/FPS, atau server publik. Archive basis hanya memuat marker `data/DO-NOT-OVERWRITE-SAVES.txt`, bukan save pemain/world live; deployment wajib menjaga `data/` live di server.

## F10.2.1 — Health, unarmed combat, and chest interaction hotfix (26 Desember 2026)

**Status: perbaikan kode diterapkan; seluruh tes otomatis dan pemeriksaan sintaks lulus. Browser visual/perangkat fisik belum diuji.**

### Akar masalah dan perbaikan

- **Tombol serang/tangan kosong tidak muncul di perangkat sentuh.** HUD combat mengakses `NI['tangan']`, tetapi label tersebut tidak ada. Exception terjadi sebelum bagian yang menampilkan tombol `ma` dan `mg2`. Label `👊 Tangan Kosong` ditambahkan; serangan sekarang memberi umpan balik saat tidak ada target; helper melee mengembalikan status berhasil/gagal.
- **Sinkronisasi darah/profil multiplayer gagal setelah terkena racun.** Status lokal menyimpan `venom`, tetapi validator server hanya menerima `hp`, `f`, `w`, dan `s`. Proyeksi profil sekarang hanya mengirim field status server yang diizinkan, tanpa menghapus efek racun dari state lokal.
- **Peti pulau tidak memiliki tombol interaksi yang bisa ditekan.** Prompt sebelumnya adalah `div` dengan `pointer-events:none`. Kini prompt menjadi tombol `Buka Peti [E]` yang bisa diklik/disentuh; target peti terdekat dipindai ulang dari posisi pemain dan tombol E tetap didukung.
- **Pembuatan peti kematian multiplayer rentan memakai snapshot HP lama.** Klien sekarang mengirim snapshot profil HP nol dalam pesan `X` yang sama; server memvalidasi dan menyimpan snapshot itu secara atomik sebelum memindahkan inventaris. Jalur `P` lama tetap tersedia untuk sinkronisasi biasa.
- Notifikasi peti server dideduplikasi di klien, dan kegagalan mengirim klaim peti kini memberi pesan yang jelas.

### Pengujian

- PASS `npm test` seluruh rangkaian, termasuk tes baru `raft-interaction-ui`, profil beracun, serangan tangan kosong, dan server integration yang menguji request kematian atomik tanpa pesan `P` sebelumnya.
- PASS `node --check` untuk seluruh file JavaScript proyek di luar `node_modules/`.
- PASS perbandingan preservasi terhadap baseline F10.1: 760/760 file lama tetap ada; tidak ada path lama yang hilang; 566 file `node_modules/` byte-for-byte tidak berubah; `data/` byte-for-byte tidak berubah.
- ZIP hasil build diuji dengan `unzip -t`; checksum SHA-256 dibuat dari arsip final.
- **NOT TESTED:** sesi browser visual, perangkat Android/touch fisik, GPU/FPS, deployment server publik. Manual testing tetap dibutuhkan setelah instalasi.

### Paket

- `proyek-F10.2.1-health-combat-chest-full-preserved.zip` — seluruh proyek dan `node_modules/`, seluruh backup, aset, konfigurasi, data template, dan perubahan hotfix.
- Jangan menimpa folder `data/` live saat deployment; arsip sumber hanya memiliki marker `DO-NOT-OVERWRITE-SAVES.txt`, bukan save dunia/pemain aktual.


## F10.2.2 — Stair placement and full regression audit (26 Desember 2026)

**Status: perbaikan tangga dan kompatibilitas save diterapkan; seluruh tes otomatis, sintaks, HTTP route, dan pemeriksaan aset lokal lulus. Uji visual WebGL pada browser sandbox tidak dapat dijalankan karena Chromium gagal menginisialisasi EGL/ANGLE tanpa display.**

### Temuan dan perbaikan

- **Tangga tidak bisa dipasang lebih dulu.** Aturan lama mengharuskan lantai atas sudah ada sebelum tangga dipasang, tetapi jalur penempatan lantai atas juga menolak jika tangga sudah ada. Sekarang tangga dapat dipasang di fondasi/lantai penyangga yang valid sebelum lantai atas, dan lantai atas dapat menyusul. Penempatan tetap menolak level di luar batas, penyangga yang tidak ada, tangga duplikat, dan tabrakan dengan bangunan lain.
- **Save tangga lama dapat kehilangan arah pijakan.** Save yang tidak memuat `dx/dz` sekarang memulihkan vektor arah dari rotasi tangga; nilai arah dari save baru tetap dipertahankan.
- **Bidikan bangun dapat menerima titik di belakang kamera.** Jarak ray sekarang harus finite, positif, dan tidak melebihi 12 meter.
- Pesan kegagalan penempatan dibuat lebih spesifik untuk bahan, riset, dan tangga.

### Audit regresi

- PASS seluruh `npm test`, termasuk suite baru `building-placement-core` (17 pemeriksaan) dan server integration HTTP/WebSocket dua klien.
- PASS `node --check` untuk seluruh JavaScript aktif di luar `node_modules/` dan backup.
- PASS `npm ls --depth=0` (express terpasang sesuai package lock).
- PASS HTTP GET `/game/raft/` (200); 25 referensi lokal script/style/icon dari halaman Raft tidak ada yang hilang.
- PASS pemeriksaan arsip: semua path F10.2.1 dipertahankan; `node_modules/` dan `data/` tetap identik dengan basis.
- **NOT TESTED:** interaksi mouse/touch dan preview tangga visual di browser/Android serta GPU/FPS. Chromium headless pada container tidak dapat menginisialisasi EGL/ANGLE, sehingga tidak ada klaim visual browser lulus.

### Paket

- `proyek-F10.2.2-build-stairs-full-preserved.zip` — arsip proyek penuh, bukan patch. Mempertahankan seluruh file lama, backup, website/Catur/Raft, `node_modules/`, data template, konfigurasi, dan save marker.
- Folder `data/` live pada server tetap harus dipertahankan terpisah saat deployment.


## F11 — Block Blast mini game dan leaderboard total skor (26 Desember 2026)

**Status: game playable, API server-authoritative, leaderboard kumulatif dan seluruh tes proyek lulus. Uji visual interaktif browser/Android belum tersedia di lingkungan build.**

### Implementasi

- Mini game baru dipasang pada `game/block-blast/` dan terhubung ke menu `public/games.html`; game Raft dan Catur tidak dipindah atau dihapus.
- Gameplay saat ini memakai papan 8×8 dengan 24 bentuk balok dan tiga slot. F11.1 mengubah ukuran awal papan; F11.3 menyamakan ukuran drag ghost dengan sel papan. Balok dapat diseret memakai mouse/sentuh atau dipilih melalui tap/keyboard.
- Baris dan kolom penuh dibersihkan sekaligus; skor run dihitung dari 10 poin per blok, 100 poin per garis, serta bonus combo bertingkat.
- Leaderboard global menampilkan 10 pemain teratas berdasarkan total skor dari semua run. Data setiap pemain memuat nama, total skor, skor terbaik, jumlah permainan, dan waktu pembaruan.
- Identitas anonim menggunakan cookie HTTP-only perangkat. Karena website belum memiliki sistem akun/login, total skor terikat ke browser/perangkat yang sama; belum ada sinkronisasi akun lintas perangkat.
- Server menghasilkan bentuk dan state permainan, memvalidasi semua posisi, menghitung skor, membatasi run ke pemilik cookie, dan menyimpan tambahan skor setelah setiap langkah berhasil. Klien tidak dapat mengirim nilai skor secara langsung.
- Leaderboard disimpan terpisah pada `data/block-blast-leaderboard.json`; file ini tidak memakai atau mengubah `players.json` dan `world.json` Raft. Run aktif tidak disimpan bila server restart/halaman direfresh, tetapi poin dari langkah yang sudah diterima server tetap tersimpan. `gamesPlayed` bertambah satu kali saat Game Over.
- Animasi UI F11.5 meliputi pop penempatan, burst/fade clear, banner LINE CLEAR/COMBO, pulse skor, animasi masuk balok baru di rak, shake untuk drop tidak valid, dan transisi dialog hasil. `prefers-reduced-motion` dihormati.
- Tidak menambah dependency; seluruh `node_modules/` dan `package-lock.json` tetap tersedia tanpa perubahan.

### Pengujian

- PASS `tests/block-blast-engine.test.js`: deterministic seed, batas papan, validasi placement, skor, pembersihan baris/kolom serentak, pengisian ulang rack, game over, dan state immutable.
- PASS `tests/block-blast-server.test.js`: validasi nama, server menghitung skor sendiri meski klien mengirim field palsu, isolasi run antar-cookie, penyelesaian game, akumulasi total dari dua run, leaderboard, dan persistensi setelah restart server.
- PASS seluruh `npm test` termasuk seluruh suite Raft yang sudah ada.
- PASS `node --check` untuk file JavaScript baru dan server; GET `/game/block-blast/` mengembalikan HTTP 200 pada server integration.
- **NOT TESTED:** visual gameplay dengan mouse/touch fisik, ukuran viewport Android, dan deployment di host publik.

### File baru/berubah

- Baru pada implementasi awal: `game/block-blast/index.html`, `style.css`, `game.js`, `engine.js`, tes engine/server, dan dokumentasi implementasi.
- File terkait versi terbaru juga mencakup `tests/block-blast-drag-ui.test.js`, `F11.1`/`F11.3`/`F11.4`/`F11.5` notes, dokumentasi web, README, serta update pada game dan server. File lama tetap disertakan dalam full-preserved ZIP.


## F11.1 — Block Blast 8×8 + Drag & Drop (2026-12-26)
- Papan diubah menjadi 8×8 pada engine, antarmuka, dan tes.
- Balok dapat diangkat/drag memakai pointer mouse atau sentuh dan dilepas pada papan; tap/keyboard tetap berfungsi.
- Leaderboard total skor dan API server dipertahankan.
- Tes baru `block-blast-drag-ui` ditambahkan ke `npm test`.
- Seluruh suite `npm test` lulus setelah perubahan.

## F11.2 — Percobaan penyamaan ukuran drag (2026-12-26)
- Perubahan F11.2 mengambil ukuran preview dari balok kecil pada rak. Video uji HP memperlihatkan hasilnya masih tidak sesuai dengan kotak papan.
- Temuan tersebut dikoreksi pada F11.3: sumber ukuran ghost wajib berasal dari sel papan, bukan ikon rak.

## F11.3 — Drag ghost disamakan dengan ukuran kotak papan (2026-12-26)
- Ukuran tiap kotak ghost sekarang diambil dari `getBoundingClientRect()` sel papan yang sedang tampil, sehingga ukuran responsif mengikuti viewport HP/desktop dan sama dengan balok yang sudah ditempatkan.
- Jarak horizontal dan vertikal ghost mengikuti computed `columnGap`/`rowGap` grid papan, bukan gap preview di rak.
- Baris grid ghost dikunci ke ukuran sel papan; sel transparan tetap menyimpan ruang bentuk agar pola balok tidak bergeser.
- Tes regresi memastikan ukuran tidak lagi dibaca dari `.piece-cell` di rak dan sumber ukuran/gap berasal dari papan.
- Seluruh `npm test` lulus. Uji video pengguna menjadi dasar diagnosis; uji browser visual baru dan uji fisik setelah deploy tetap belum dilakukan.


## F11.4 — Skor leaderboard tersimpan per langkah (26 Desember 2026)
- Server menyimpan selisih skor dari setiap langkah yang valid, sehingga total skor dan best score langsung bertambah walau run belum Game Over.
- `gamesPlayed` tetap hanya bertambah satu kali pada akhir run; penambahan skor tidak dihitung ganda.
- UI memperbarui leaderboard setelah setiap penempatan berhasil.
- Tes server memastikan skor sudah persisten sebelum Game Over dan tetap benar setelah restart.

## F11.5 — Animasi terhubung dan dokumentasi lengkap (26 Desember 2026)
- Animasi penempatan, clear baris/kolom, combo, skor, isi ulang rack, drop tidak valid, dan dialog hasil dihubungkan ke event gameplay.
- Sel yang dibersihkan dihitung dari papan setelah penempatan simulasi, mengikuti aturan engine; visual tidak mengubah state maupun perhitungan skor server.
- CSS menghormati `prefers-reduced-motion`; tidak ada library animasi/dependency baru.
- `public/dokumentasi.html`, `BLOCK-BLAST-IMPLEMENTATION.md`, `game/README.md`, `tests/README.md`, `README.txt`, dan catatan packaging disinkronkan dengan implementasi 8×8 serta leaderboard terbaru.
- `npm test`, pengecekan sintaks JavaScript, pemeriksaan anchor dokumentasi, dan pemeriksaan struktur CSS lulus. Uji tampilan fisik di Android/desktop setelah deploy tetap diperlukan.


## F11.6 — Optimasi Raft dan HUD energi (2026-12-26)

- Mobile render guardrails: antialias off untuk pointer sentuh, pixel ratio maksimal 1,1, Auto maksimal Medium, shadow map aktual maksimal 1024, default/reset 45 FPS.
- Mengurangi kompleksitas sky shader mobile, jumlah rain particle, segmen air, frekuensi update vertex/normal/warna air, frekuensi refresh shadow, dan frekuensi kalkulasi buoyancy rakit.
- Menurunkan frekuensi animasi kosmetik avatar remote ke sekitar 15 Hz dan memperlambat polling proximity peti/socket discovery tanpa mengubah protokol server.
- Menghapus referensi JavaScript ke elemen HUD stamina/tombol petir yang sudah tidak ada di HTML; stamina internal, save, validasi, dan sprint keyboard tetap aktif.
- Menambah tes regresi `raft-performance-optimization.test.js`; memperbarui tes profil perangkat dan integrasi survival.
- Catatan keterbatasan: belum ada benchmark FPS pada HP/GPU fisik dalam sesi ini.


## F11.7 — Raft Render Stability & Reflection Fix
- Memperbaiki shadow shimmer dengan shadow target mengikuti pemain, texel snapping, perluasan frustum, serta bias/normal bias yang lebih stabil.
- Memastikan renderer selalu kembali ke render target layar setelah cubemap capture, termasuk saat terjadi error; memulihkan visibilitas air dan status shadow map.
- Memperbaiki refleksi air melalui cubemap dekat permukaan air, mengecualikan permukaan air dari capture, dan menghubungkan cubemap langsung ke material air.
- Mengurangi spike capture cubemap (96/128 px mobile; interval 6 detik) dan menonaktifkan shadow selama capture refleksi.
- Menaikkan batas pixel ratio mobile dari 1.1x menjadi 1.75x, adaptive floor mobile 0.85x, batas FPS default 60, dan migrasi F11.6 Auto/Medium default 45 FPS.
- Mengurangi grid air mobile menjadi 32×32.
- Validasi: graphics-core 108 PASS, device profile PASS, raft performance PASS, npm test seluruh suite PASS. FPS fisik belum diukur.


## F11.8 — Peta, kemudi, rakit kedua, ikon
- Peta navigasi terbuka setelah Menara Radio (pulau pertama) ditemukan dan menampilkan penanda pemain serta 16 pulau.
- Roda Kemudi dan Rakit Kedua memiliki kontrol haluan kiri/kanan, lurus ke target, dan tengah.
- Rakit Kedua ditambahkan sebagai modul apung tambahan yang tersambung ke rakit utama, dengan layar kecil dan kemudi.
- Haluan disinkronkan oleh host multiplayer dan disimpan secara kompatibel di story save.
- Ikon unik ditambahkan untuk katalog bangunan F10 dan Rakit Kedua.
- Perbaikan audit akhir: penemuan peta langsung disimpan; sync cerita multiplayer berkala selalu membawa `X` supaya kemudi tidak kembali ke tengah; deteksi pulau untuk peti kematian mengikuti offset jalur; animasi peta tidak menjalankan RAF saat modal tertutup.
- Model pelampung Rakit Kedua diperbaiki orientasinya agar tiga batang apung memanjang horizontal di bawah platform.
- Tes F11.8: navigation-core 10 assertion, raft-navigation 17 assertion, f10-systems 26 checks, raft-demolition 32 checks, security-story bounds, plus seluruh suite proyek lulus.
- Batasan: Rakit Kedua adalah modul tambahan yang menyatu dengan rakit utama, bukan kapal kedua yang terlepas dengan fisika dan kontrol independen. Layar menambah daya dorong; kemudi mengatur jalur.
- Belum dilakukan uji visual di perangkat HP atau benchmark FPS fisik; tetap lakukan hard refresh setelah deploy.

## F11.9 — Perahu Kecil dan tombol Peta

- Tipe bangunan 31 yang sebelumnya dipakai untuk modul Rakit Kedua sekarang menjadi Perahu Kecil dengan lambung, tempat duduk/kemudi, dan visual mesin pada level 3. ID tipe 31 dipertahankan agar save lama tetap terbaca; save F11.8 dimigrasikan menjadi Perahu Kecil level 1 dengan bahan bakar 0.
- Pemain dapat menaiki perahu, mengemudikan maju/mundur dan belok memakai WASD atau joystick sentuh, lalu turun memakai E atau tombol layar. Kamera berganti ke sudut orang ketiga saat berkendara.
- Resep perahu level 1: 24 Kayu, 20 Plastik, 12 Tali, 8 Besi Bekas. Hanya satu perahu.
- Upgrade level 2 (Perahu Diperkuat): 20 Kayu, 12 Besi Bekas, 8 Ingot Logam, 6 Baut; memerlukan riset Ingot Logam.
- Upgrade level 3 (Perahu Bermesin): 16 Ingot Logam, 10 Baut, 8 Papan Sirkuit, 12 Besi Bekas; memerlukan riset Papan Sirkuit. Dua Bahan Bakar mengisi 150 detik operasi mesin.
- Model perahu, level upgrade, posisi, arah, dan bahan bakar masuk ke save/snapshot. Server validator menerima `boatLevel` 1–3 dan `boatFuel` 0–1.000.000. Hanya host/kapten yang dapat mengemudikan dan meng-upgrade dalam multiplayer.
- Tombol Peta dipindah ke anak toolbar kanan-atas pada kolom 3 baris 4; tidak lagi menggunakan posisi fixed yang menindih ikon pengaturan/bangun/rotasi. Tombol tetap terkunci sampai peta ditemukan dan pintasan `M` tetap tersedia.
- Verifikasi: `node --check` untuk `raft.js`, `server-validation-core.js`, dan `index.js` lulus. `npm test` lulus penuh; tes navigasi/perahu kini 23 assertion. Browser/HP aktual belum dapat divalidasi dalam lingkungan ini, sehingga rasa kendali, posisi visual model, dan layout pada berbagai rasio layar masih perlu uji manual.


## F11.10 — Perbaikan freeze saat masuk air (26 Desember 2026)

**Status: perbaikan kode dan seluruh tes otomatis PASS; uji visual browser/HP fisik belum terverifikasi.**

- Akar masalah ditemukan di `step()`: variabel `g2` dideklarasikan sebagai `const` di dalam blok gerak pemain, tetapi dibaca lagi oleh logika hiu di luar blok. Ketika `inW` menjadi `true`, evaluasi `inW && !g2` memicu `ReferenceError`; saat belum di air, short-circuit menyembunyikan bug tersebut.
- Memindahkan state permukaan ke variabel `groundAtPlayer` dengan cakupan sepanjang `step()`. Pemeriksaan tabrakan dan status permukaan kini memakai variabel yang sama.
- Menambahkan `canSharkChase()` ke `hazard-core.js` dengan tes untuk pemain berenang, pemain berada di permukaan, bukan di air, batas jangkauan, serta nilai non-finite.
- Mengurutkan `hazard-core.js` sebelum `raft.js` di `game/raft/index.html`; ada fallback pada pemanggilan agar update tidak bergantung pada helper bila gagal dimuat.
- Tidak mengubah format save, inventaris, resep, sistem perahu F11.9, data dunia, atau protokol multiplayer.
- Tes regresi baru `tests/raft-water-step-regression.test.js` mengunci deklarasi cakupan, penggunaan helper, dan urutan pemuatan script.
- PASS `npm test` seluruh rangkaian proyek, termasuk `hazard-core` dan regresi water-step.
- PASS pemeriksaan sintaks JavaScript utama; PASS HTTP smoke test untuk halaman Raft dan `hazard-core.js` (HTTP 200).
- NOT TESTED: gameplay visual aktif di browser/HP. Headless Chromium di sandbox berhenti merespons sebelum dump DOM selesai; perangkat nyata belum diuji.
- Artefak F11.10 mempertahankan semua file dari ZIP F11.9, termasuk `node_modules/`, seluruh `data/`, backup, dan halaman non-Raft.


## F11.11 — Dokumentasi empat bab dan SEO (26 Desember 2026)

- Menyusun ulang `public/dokumentasi.html` menjadi empat bab terpisah: Web (portofolio + File & Tugas), Raft Survival, Block Blast, dan Catur.
- Bab Web kini memiliki panduan SEO teknis: crawling/indexing/ranking, search intent, title/meta description, heading, URL/internal link, canonical, robots/noindex, sitemap, image alt, structured data, Open Graph, JavaScript SEO, HTTPS/status HTTP, aksesibilitas, Core Web Vitals, Search Console, dan audit source lokal.
- Bab Raft dikoreksi mengikuti F11.9/F11.10: tipe 31 sekarang Perahu Kecil terpisah; resep/upgrade/bahan bakar/kontrol kendaraan dijelaskan; catatan freeze saat masuk air diperbarui; riwayat modul Rakit Kedua hanya dicatat sebagai versi F11.8.
- Bab Block Blast menjelaskan 8×8, 24 bentuk, tiga slot, drag ghost mengikuti ukuran sel papan, skor/combo, persistence per langkah, leaderboard, API, dan animasi.
- Bab Catur menjelaskan varian implementasi aktual termasuk tidak adanya aturan skak paksa.
- Audit SEO hanya dilakukan pada source HTML lokal dari paket F11.10; belum ada klaim live domain, indexing Google, peringkat, atau Core Web Vitals lapangan.
- Perubahan F11.11 bersifat dokumentasi; tidak mengubah kode gameplay, API, format save, data runtime, dependency, atau folder game.

## F11.12 — Fullscreen lintas halaman
- Menambahkan tombol masuk/keluar layar penuh untuk semua halaman aktif: Portofolio, File & Tugas, Daftar Game, Dokumentasi, Raft, Block Blast, dan Catur.
- Membuat modul bersama `public/assets/js/fullscreen.js` dan `public/assets/css/fullscreen.css`.
- Tombol mengikuti status Fullscreen API, mendukung Escape untuk keluar, memiliki label aksesibilitas, dan memberi fallback notice jika browser tidak mendukung.
- Pada Raft, tombol ditempatkan di toolbar HUD agar tidak menutupi area kontrol sentuh.
- Dokumentasi teknis diperbarui agar mencatat fitur lintas halaman ini.


## F11.13 — Menu ON/OFF layar penuh
- Memperbaiki pengalaman layar penuh: switch sekarang berada di menu setiap halaman non-Raft, bukan tombol mengambang.
- Portofolio, File & Tugas, daftar game, dan dokumentasi menggunakan menu navigasi `#siteMenu`; File & Tugas kini memiliki hamburger menu konsisten.
- Block Blast dan Catur mendapat menu halaman sendiri dengan switch `Layar penuh: ON/OFF` dan tautan navigasi.
- Raft dikecualikan dari menu umum dan tetap memakai tombol khusus toolbar HUD.
- Fullscreen API dipanggil sinkron dari klik switch; status diperbarui dari `fullscreenchange` dan kegagalan browser diberi diagnostik yang jelas.
- Browser/pratinjau yang menolak Fullscreen API tidak dapat dipaksa oleh JavaScript halaman; pengguna diarahkan membuka URL di browser utama.


## F11.14 — Fullscreen otomatis setelah interaksi pertama (26 Desember 2026)

- Semua halaman non-Raft kini memiliki preferensi layar penuh otomatis yang default-nya ON pada kunjungan pertama.
- Karena Fullscreen API membutuhkan transient user activation, halaman tidak mencoba masuk fullscreen pada saat load. Pemanggilan pertama dilakukan sinkron pada klik tepercaya pertama yang bukan navigasi lintas halaman atau input formulir, misalnya tombol menu atau tombol Mulai.
- Preferensi ON/OFF disimpan di `localStorage` sehingga berlaku lintas halaman pada origin yang sama. Menonaktifkan switch menghentikan otomatisasi; Esc atau kontrol keluar browser juga mematikan preferensi otomatis.
- Switch menu menjelaskan bahwa ON berarti fullscreen akan diaktifkan setelah interaksi pertama, bukan sebelum browser menerima gestur pengguna.
- Raft tetap dikecualikan dari auto-start dan menggunakan tombol fullscreen khusus pada toolbar HUD.
- Tes `tests/fullscreen-ui.test.js` diperluas untuk memeriksa default ON, persistensi preferensi, pemicu interaksi pertama, pengecualian navigasi/input, dan pengecualian Raft.
- Batasan: mode fullscreen langsung pada page load tanpa ketukan/klik tidak dapat dipaksakan oleh halaman web biasa; browser mewajibkan transient user activation.


## Bagian 1 — Audit & Stabilisasi F11.14 (26 Desember 2026)

**Status: selesai untuk perbaikan fondasi yang dapat dilakukan tanpa merombak protokol gameplay.** Perubahan dilakukan pada salinan proyek; file save runtime tidak diubah.

- `game/raft/js/persistence-core.js`: menambahkan `readJsonFile`. Hanya `ENOENT` yang boleh menggunakan fallback. JSON rusak, kesalahan izin/I/O, dan nama file traversal sekarang memicu error; server tidak lagi diam-diam memuat data kosong lalu berpotensi menimpa save asli. Proteksi nama file juga dipakai oleh `writeJsonAtomic`.
- `index.js`: validasi akar, revisi, snapshot rakit, story, cache peti, deaths, dan setiap profil pemain saat startup diperketat. Data tidak valid membuat server berhenti dengan pesan bahwa file dipertahankan, bukan diabaikan. Save versi lama yang valid tetap memakai default untuk field opsional yang belum ada.
- `game/raft/js/raft.js`: helper kanvas `rim`, `sil`, dan `sg` sebelumnya menjadi implicit globals akibat deklarasi yang terputus oleh semicolon. Ketiganya sekarang dideklarasikan lokal.
- Hardening HTTP/runtime: `index.js` menolak request body `Content-Encoding: br` sebelum `express.json()` untuk mengurangi paparan decoder Brotli pada Node yang belum ditambal. `package.json` dan `package-lock.json` menetapkan runtime minimum patched (`^22.23.4 || ^24.22.1 || ^26.12.1`). Tree lokal terverifikasi memakai Express 5.3.0 dan body-parser 2.4.0; versi body-parser tersebut sudah melewati batas perbaikan CVE-2026-111181. Runtime container tes saat pengerjaan adalah Node 22.16.0 (di bawah floor deployment), sehingga harus memakai Node patched untuk produksi.
- Tes baru: `tests/server-data-integrity.test.js` (5 skenario startup menolak data rusak tanpa mengubah byte file) dan `tests/raft-global-scope.test.js` (6 pemeriksaan scope). `persistence-core.test.js` diperluas menjadi 13 pemeriksaan, termasuk izin baca dan perlindungan traversal untuk baca/tulis.
- Audit modul: `core.js` berfungsi sebagai registri modul; `underwater.js`, `worldtime.js`, dan `multiplayer.js` tetap berstatus `planned`, sehingga tidak boleh dianggap sebagai fitur aktif hanya karena file kerangkanya ada. `raft.js` masih mengandung bagian gameplay utama yang besar; pemecahan modul lebih lanjut sebaiknya dilakukan bertahap dengan tes kontrak.
- Audit multiplayer: tes integrasi mencakup dua klien, handshake, frame WebSocket, ping/pong, rate limit, origin/path, host proposal, combat yang dihitung server, klaim peti satu kali, discovery, host migration, dan shutdown flush. **Batasan keamanan tetap ada:** pesan profil `P` menerima inventaris/gear yang tervalidasi bentuknya tetapi masih berasal dari klien. Klien dapat mengirim snapshot berisi jumlah item/gear yang tidak dibuktikan oleh operasi server-authoritative. Menghilangkan penerimaan snapshot itu tanpa lebih dulu memindahkan pickup, crafting, panen, loot, dan transaksi ke operasi server akan merusak sinkronisasi gameplay; karena itu risiko ini dicatat sebagai pekerjaan keamanan lanjutan, bukan ditutupi dengan patch parsial.
- PASS `npm test` sesudah patch: semua suite otomatis selesai, termasuk `server-integration`. Hasil spesifik: persistence 13 pemeriksaan; scope 6 pemeriksaan; data-integrity 5 skenario; graphics-core 108 lulus/0 gagal; server integration juga memastikan request Brotli ditolak HTTP 415; suite lain lulus sesuai output tes.
- PASS pemeriksaan sintaks `node --check` untuk seluruh JavaScript proyek di luar `node_modules` (dicatat pada laporan akhir). PASS smoke HTTP/WebSocket melalui tes integrasi server terisolasi.
- **NOT TESTED:** UI/gameplay browser interaktif, Android/GPU/FPS nyata, server publik, dan audit penetrasi eksternal. Browser lokal di lingkungan kerja terblokir oleh kebijakan akses loopback; `npm audit` tidak dapat menyelesaikan pemeriksaan registry karena DNS/akses registry eksternal tidak tersedia. Tree dependency yang terpasang diperiksa lokal; Node runtime container 22.16.0 di bawah versi patched minimum dan tidak boleh dipakai untuk deployment.
- Checkpoint baseline sebelum patch: `backup/bagian1-20261226-stabilization-baseline/`; rollback hanya untuk pengujian dan tidak menyentuh `data/` atau `node_modules/`.


## BAGIAN 2 — Item, Material, Loot, dan Crafting (26 Desember 2026)

**Status: implementasi Bagian 2 selesai; seluruh `npm test` proyek lulus. Uji visual browser/Android belum dilakukan.** Detail desain, katalog 95 item, ID, kategori, dan batasan implementasi ada di `BAGIAN-2-ITEM-MATERIAL.md`.

- Audit dilakukan sebelum perubahan pada `items.js`, `raft.js`, `mob-loot-core.js`, `island-world-core.js`, `npc.js`, validasi server, save lokal, dan snapshot pemain. **65 ID item lama dipertahankan persis**; total katalog sekarang 95 ID unik. Tidak ada rename ID lama atau pemecahan format save.
- `game/raft/js/items.js` menjadi katalog metadata terpusat untuk nama, kategori, ikon, deskripsi, rarity, kualitas dasar, stack, berat, durability, dan flag perilaku item. `game/raft/js/item-system-core.js` menyediakan operasi validasi, hitung berat, add/pickup/remove/consume, split, transfer, drop, crafting, durability, normalisasi save lama, serta 10 loot table lingkungan.
- Inventory tetap memakai map kompatibel `itemId => quantity`; stack limit digunakan untuk pemecahan stack/transfer, bukan slot instance tersendiri. Kapasitas tas 250 unit berat, batas jumlah 1.000.000 per ID, dan peti dibatasi 20 jenis item aktif.
- Resep umum `RC` didaftarkan dan divalidasi oleh registry. Resep/peleburan/memasak/pengeringan/tanaman yang berbasis proses stasiun tetap mempertahankan mekanisme waktunya. Memperbaiki bug `stationReady` pada tombol crafting.
- Tombol Buang sekarang membuat sprite item terapung yang menyimpan ID dan kuantitas; item dapat diambil lagi dengan kail/jaring dan tersimpan di save lokal. Loot mob, reward peti biome, NPC barter, pohon, panen, dan inventory memakai ID katalog yang sama.
- 12 perlengkapan memiliki durability; penggunaan senjata, busur, kapak, hook upgrade, dan zirah mengurangi durability pada aksi terkait. Item yang pasif/tidak aus tidak diberi durability buatan.
- Save tetap `version: 3`, menerima versi lama 1/2/3, mempertahankan map inventaris lama, dan menambahkan field durability/drop item secara opsional. Validasi server menolak ID tidak terdaftar, jumlah tak valid, durability salah, dan peti dengan lebih dari 20 jenis item aktif.
- Catatan multiplayer: validator memeriksa ID dan bentuk snapshot, tetapi inventaris/gear di snapshot profil masih berasal dari klien; operasi item belum dipindahkan seluruhnya ke transaksi server-authoritative.
- Tes baru `tests/item-system-core.test.js`; test UI ditambah untuk drop/pickup/save-load item buangan; tes server validation menjadi 36 pemeriksaan, player state 10, barter NPC 22. README tes diperbarui.
- **PASS:** `npm test` seluruh suite proyek setelah patch terakhir; `node --check` pada JavaScript inti yang diubah; tes terarah item-system, server-validation, player-state, NPC trade, dan Raft interaction UI.
- **NOT TESTED:** uji visual gameplay browser/Android/HP, balancing performa visual, dan penetrasi eksternal. Belum mengklaim sprite/feel gameplay sudah tervalidasi secara visual.


## B2.1–B2.4 — Slot/instance inventaris, ledger server, dan hardening transaksi (26 Desember 2026)

**Status: implementasi inti selesai dan seluruh `npm test` PASS; Bagian 2 masih belum 100% tuntas.** Addendum teknis dan matriks cakupan ada pada bagian akhir `BAGIAN-2-ITEM-MATERIAL.md`.

### B2.1 — Inventaris slot/instance
- Menambahkan `game/raft/js/item-inventory-core.js`: slot memiliki UID unik, item ID, jumlah, quality, dan durability. Item durable menjadi satu instance per slot; item stackable dibagi sesuai stack limit/kualitas.
- Menambahkan helper migrasi map lama ke slot serta proyeksi slot kembali ke map agar ID lama, save lama, dan UI kompatibel.
- Inventaris dibatasi 512 slot dan berat default 250. State server menyimpan `version`, `revision`, serta slot.

### B2.2 — Transaksi server-authoritative
- Menambahkan `game/raft/js/item-transaction-core.js` dan protokol `IT` / `ITR` di `index.js` dengan `requestId`, `baseRevision`, allowlist aksi, dan revision monotonik.
- Snapshot profil `P` hanya mengimpor map legacy satu kali saat profil server belum ada. Setelah itu, jumlah item berasal dari ledger server; profil klien tidak dapat menimpa kuantitas.
- Jalur crafting, konsumsi makanan, drop/pickup item buangan server, barter, durability instance, combat weapon/ammo, loot cache pulau, loot mob, serta peti kematian menggunakan ledger dan/atau reward server.
- Klien menserialisasi transaksi satu per satu, mengirim revision terkini, mengatur interval request sesuai rate limit, dan mempertahankan request ID saat retry koneksi. Riwayat idempotensi server dibatasi 128 transaksi per ledger dalam memori.

### B2.3 — Integrasi item
- Crafting umum online mengurangi bahan dan menambah output oleh server; offline tetap memakai jalur lokal lama.
- Item drop baru disimpan sebagai entitas dunia (`world.itemDrops`), memiliki ID, posisi, masa berlaku, dan klaim pickup tunggal. Perubahan disiarkan ke klien lain dan dipulihkan saat server restart.
- Barter, loot mob/cache, konsumsi makanan, serta durability pada hit yang berhasil terhubung dengan inventaris otoritatif. Server memeriksa amunisi busur sebelum serangan.

### B2.4 — Validasi dan pengujian
- Test baru: `tests/item-inventory-core.test.js`, `tests/item-transaction-core.test.js`, `tests/item-drop-core.test.js`.
- `tests/server-integration.test.js` diperluas untuk snapshot palsu, craft, request replay/stale revision, drop/pickup satu kali, restart persistence, death ledger, dan durability hit senjata.
- PASS `node tests/server-integration.test.js`.
- PASS `npm test` seluruh suite proyek sesudah patch terakhir, termasuk suite lama dan tiga suite inventaris/transaksi/drop.
- PASS `node --check` pada `index.js`, `game/raft/js/raft.js`, dan tes integrasi.

### Batas status
Belum semua mutasi item gameplay lama dipindah ke ledger server: sumber loot sampah laut lama/pickup lingkungan, pohon dan panen, penanaman serta proses stasiun, transfer peti/gudang, konstruksi/pembongkaran/refund, dan beberapa jalur hewan/lingkungan masih perlu diaudit serta dipindahkan. History idempotensi bukan journal permanen. Belum ada pengujian langsung browser/Android, dua perangkat nyata, beban multi-pemain serentak, atau penetrasi eksternal. Dengan demikian **B2.1 dan jalur inti B2.2–B2.4 selesai untuk cakupan yang diuji, tetapi Bagian 2 tidak boleh diberi status 100%**.


## B2.5 — Server authority untuk panen, stasiun, peti, konstruksi, loot, dan hewan (26 Desember 2026)

**Status: implementasi server-authoritative pada lima kelompok pekerjaan selesai; seluruh `npm test` lulus. Uji perangkat/browser nyata dan audit eksternal belum dilakukan.** Rincian ada di `BAGIAN-2-ITEM-MATERIAL.md`, Addendum B2.5.

- **Panen pohon/tumbuhan:** transaksi `chopTree` dan `gatherFlora` memvalidasi posisi pulau, slot, jarak, status panen sekali, hadiah, kapasitas, kepemilikan kapak, dan durability. Status panen persisten dan disinkronkan ke semua klien.
- **Proses stasiun:** memasak grill/panci/juicer, peleburan, pengeringan, pemurnian, penanaman, pemupukan, dan panen memakai ledger server. Timer berjalan di server; proses dan tanaman menyimpan `ownerUid`; hanya pemilik yang dapat klaim hasil/panen.
- **Peti/gudang:** deposit/withdraw memakai `storageTransfer` atomik, validasi item/jumlah/jenis storage/kapasitas/jarak, dan revision ledger. Isi dan inventaris tidak berubah bila transaksi gagal.
- **Konstruksi/pembongkaran/refund:** host menyetujui proposal; biaya dibebankan pada ledger pengusul. Server menghitung delta struktur dan refund, mengembalikan isi peti yang dibongkar, memblokir pondasi utama dan bangunan yang masih berproses, serta membuang state palsu dari bangunan baru.
- **Loot dan hewan:** ocean loot menjadi world drop server; cache pulau, loot mob, pohon, flora, dan hiu masuk ledger/drops server. Combat mob/hiu menghitung jarak, arah, cooldown, kepemilikan senjata, amunisi, damage, durability, kematian, dan hadiah di server.
- Persistensi status panen, item drops, hiu, inventory instance, revision, dan hingga 128 receipt transaksi per pemain. Replay ID tersimpan tidak mengeksekusi ulang reward setelah restart. Snapshot profil selanjutnya tidak dapat mengganti inventaris, gear tak dimiliki, atau riset server.
- Menambahkan `tests/raft-world-authority-core.test.js` ke `npm test`, memperluas `tests/server-integration.test.js` untuk panen/stasiun/storage/loot/combat hiu, dan menyesuaikan `tests/world-state-core.test.js` untuk signature snapshot yang tidak dipicu timer server.
- **PASS:** `npm test` seluruh suite proyek setelah semua perubahan, termasuk integrasi dua klien; pemeriksaan sintaks file server, otoritas dunia, transaksi, dan test integrasi.

**Batas yang belum boleh disamarkan:** impor pertama save legacy masih dipercaya sebagai jalur migrasi; receipt dibatasi 128 ID terakhir; tidak ada uji manual browser/Android/perangkat nyata, beban banyak pemain di jaringan nyata, atau audit penetrasi eksternal. Karena batas ini, Bagian 2 telah selesai dari sisi implementasi dan tes otomatis untuk daftar tugas B2.1–B2.5, tetapi belum 100% terverifikasi di lingkungan gameplay nyata.

## Organisasi dokumentasi
Dokumentasi fitur dan catatan pengerjaan tingkat proyek dikumpulkan di folder `Catatan/`. Indeks tersedia di `Catatan/README.md`. `PROGRESS.md` tetap berada di direktori utama sebagai ringkasan status.

## Hotfix — hiu, kail, dan loot hanyut (27 Desember 2026)

- Server kini mengecualikan pemain yang benar-benar berpijak pada sel rakit dari target serangan hiu. Klien mengirim status pijakan; server memeriksa kembali posisi terhadap sel rakit yang tersimpan. Pemain di air/tanpa pijakan rakit tetap bisa diserang.
- Pickup kail mengirim metode `hook`; server menyamakan jangkauan dengan mekanik kail klien (34 unit, atau 48 unit dengan Hook Besi). Loot yang benar-benar mengapung dapat diambil melintasi batas indeks pulau dalam jangkauan kail, sedangkan drop darat tetap terikat pulau asal.
- Entitas loot laut menyimpan flag `floating` hingga save/load dan update klien. Model loot memakai objek 3D khusus dan animasi mengikuti gelombang; mesh buah yang sebelumnya tidak ditambahkan ke grup telah diperbaiki.
- Tes baru `tests/shark-target-core.test.js`; `tests/item-drop-core.test.js` dan `tests/raft-interaction-ui.test.js` diperluas; seluruh `npm test` lulus.
- Detail: `Catatan/Perbaikan/FIX-HIU-KAIL-ITEM-HANYUT.md`. Pengujian visual/perangkat nyata tetap perlu dilakukan.


## Hotfix — AI hiu halus, loot laut hanyut, dan bayangan pulau (27 Desember 2026)

**Status: patch dan regresi otomatis lulus.** Browser visual/Android belum terverifikasi. Rincian: `Catatan/Perbaikan/FIX-HIU-ITEM-LAUT-SHADOW-PULAU.md`.

- Hiu server dan mode lokal kini memakai `shark-motion-core.js`: target server dipertahankan sampai target lain jelas lebih dekat, gerak memakai akselerasi, dan heading dibelokkan bertahap. Klien multiplayer menginterpolasi snapshot server, termasuk animasi gigitan, agar gerak tidak snap tiap 250 ms.
- Loot laut multiplayer meningkat dari batas 30 menjadi **64 drop terapung aktif**; spawn lebih sering (3,5–5,7 detik), sampai tiga draw per kejadian, dan lokasi disebar 18–46 meter dari pemain di laut. Loot lokal/offline menjadi 32 item awal, cap 48, dengan sebaran dan vektor drift bervariasi.
- Drop terapung menyimpan velocity `vx/vz`; `ItemDrops.driftFloating()` menggerakkan item di server, dan snapshot `IDM` membawa posisi/kecepatan untuk prediksi klien serta koreksi halus. Loot yang sudah hanyut lebih dari 120 meter dari semua pemain aktif dibersihkan setelah 45 detik agar cap 64 dapat diisi ulang. Pembatas pickup drop darat tidak dilonggarkan.
- Mesh pulau mengaktifkan `castShadow` dan `receiveShadow`; pohon/flora juga ikut shadow map. Karena mode first-person tidak memiliki mesh badan, ditambahkan shadow-only mannequin dengan `customDepthMaterial` yang mengikuti pemain dan aktif di rakit maupun pulau, tetapi tidak saat berenang/mengendarai perahu.
- Refresh shadow map untuk profil coarse ditingkatkan dan kamera bayangan diperlebar agar objek pulau di sekitar pemain tertangkap.
- Tes baru: `tests/shark-motion-core.test.js` dan `tests/raft-world-visual-regression.test.js`; `tests/item-drop-core.test.js` diperluas untuk drift dan velocity. `npm test` seluruh suite proyek lulus.
- Plugin dipakai untuk navigasi graf kode dan referensi Three.js. Catatan versi: Graphify index berusia sekitar 11 hari; Context7 mengembalikan dokumen r160, bukan r128. Tidak dipakai sebagai bukti runtime.
- **NOT TESTED:** visual browser interaktif, Android/HP, GPU nyata, dan jaringan multiplayer perangkat nyata. Chromium headless gagal selesai karena inisialisasi GPU/GL sandbox; tidak ada klaim visual yang tidak teruji.
- Checkpoint sumber sebelum patch: `backup/f11-20261227-shark-ocean-shadow-baseline/` dengan manifest SHA-256. Folder `data/`, `node_modules/`, seluruh backup lama, dan halaman non-Raft dipertahankan.

## Hotfix — populasi item terkendali dan render item per klien (27 Desember 2026)

**Status: implementasi dan seluruh `npm test` PASS.** Hotfix ini menggantikan setelan loot 64 item pada catatan hotfix sebelumnya.

- Populasi loot laut multiplayer diturunkan dari cap 64 menjadi **18 aktif global**, satu draw per spawn, interval sekitar 9–13,5 detik, dan radius spawn 22–42 unit.
- Populasi lokal/offline diatur menjadi 12 item awal, cap 18, dengan respawn 7,5–12,5 detik. Ini mencegah lautan dipenuhi item dalam beberapa detik.
- Modul baru `game/raft/js/item-drop-visibility-core.js` melakukan interest filtering: tiap klien mendapat paling banyak 48 drop terdekat dalam radius 82 unit. Drop tanah tetap dibatasi pulau yang sama; item dunia yang di luar area klien tetap ada pada state server.
- Server mengirim snapshot per klien `DS` (dua karakter) tiap satu detik, termasuk array kosong untuk merekonsiliasi drop yang keluar dari area minat. Paket join dan event drop langsung juga dibatasi menurut area klien.
- Perbaikan protokol: snapshot sebelumnya memakai `IDM`, tetapi parser hanya menerima message type maksimal dua karakter. `DS` sekarang lolos parser dan mengirim update posisi/velocity arus.
- Klien melakukan frustum culling item dengan `THREE.Frustum.intersectsSphere` dan batas jarak 58 unit untuk coarse/mobile atau 82 unit desktop. Objek disembunyikan lewat `visible=false`, bukan dihapus dari state; item yang sedang dikail/menunggu transaksi tetap terlihat.
- Tes baru `tests/item-drop-visibility-core.test.js`; tes visual diperluas untuk culling/populasi/snapshot; tes integrasi server diperluas untuk verifikasi drop dekat/jauh dan reconnect berdasarkan area minat.
- **PASS:** `node --check` pada `index.js`, `game/raft/js/raft.js`, dan modul visibility; `npm test` seluruh suite proyek termasuk integrasi dua klien.
- Plugin Graphify dipakai untuk penelusuran area kode; Context7 dipakai untuk referensi Three.js. Dokumen Context7 yang dikembalikan berlabel r160, sehingga kecocokan runtime diverifikasi langsung terhadap Three.js r128 lokal (`Frustum.intersectsSphere` tersedia).
- **NOT TESTED:** visual runtime interaktif, Android/HP, dan performa FPS pada GPU fisik.
- Detail: `Catatan/Perbaikan/FIX-ITEM-FLOOD-CLIENT-VISIBILITY.md`.


## Hotfix — online-only + diagnostik layar dunia hitam (27 Desember 2026)

**Status: implementasi + tes otomatis lulus; visual perangkat nyata belum terverifikasi.**

- Mode offline/single-player dinonaktifkan. Halaman statis menampilkan gate; sesi harus masuk melalui server multiplayer. Saat koneksi putus, simulasi dijeda sampai reconnect berhasil. LocalStorage tetap dipakai sebagai cache sementara, bukan mode offline.
- Shader langit: `smoothstep(.45, -.05, s.y)` yang edge-nya terbalik diganti `1.0 - smoothstep(-.05, .45, s.y)` untuk shader desktop dan coarse/mobile.
- Render loop sekarang menangkap error pada simulasi, shadow update, WebGL render, dan graphics postpass secara terpisah; diagnostic banner mengungkap error yang sebelumnya berpotensi menghentikan render tanpa feedback. Event WebGL context lost/restored ditangani.
- Tes `tests/raft-online-only-render-fix.test.js` ditambahkan ke `npm test`.
- Graphify digunakan untuk alur render/sesi multiplayer; Context7 mengembalikan dokumentasi Three.js r160, bukan r128, jadi tidak digunakan untuk menyalin API modern ke proyek.
- **NOT TESTED:** tampilan browser interaktif, Android/Mali-G615, FPS fisik, dan multiplayer antarperangkat. Browser di lingkungan kerja tidak dapat membuka localhost/file lokal karena kebijakan akses.
## Hotfix 27-12-2026 — Shark Blend dan Ocean Loot Visibility
- Memperbaiki `sharkAttackBlend is not defined` dengan state blend pada `shark.userData.attackBlend`.
- Memperdekat spawn loot laut dari radius 22–42 menjadi 10–26 unit agar lebih mudah terlihat dari rakit.
- Interval spawn loot laut menjadi 8–11 detik; batas populasi tetap 18 item.
- Menambahkan tes regresi scope blend hiu dan jarak spawn loot.
- `npm test`: seluruh tes lulus. Verifikasi visual Android masih diperlukan.

## F11.16 — Swim depth, fauna models, dan kontrol sentuh (27 Desember 2026)

**Status: source + tes otomatis PASS. Uji visual gameplay dan sentuhan pada HP nyata belum terverifikasi.** Berbasis ZIP F11.15 yang diunggah; file lain, `data/`, `node_modules/`, aset, backup historis, halaman website non-Raft, Catur, dan Block Blast dipertahankan.

### Perubahan
- Menambahkan `game/raft/js/swim-control-core.js` sebagai helper murni untuk status berenang, kedalaman awal, batas kedalaman, kecepatan naik/turun, dan target buoyancy. Pemain kini mempertahankan kedalaman terakhir saat tidak menekan kontrol vertikal, dapat naik menuju permukaan, dan dapat menyelam hingga batas 22 unit di bawah permukaan.
- Kontrol PC: `Space` naik saat di air; `Ctrl` turun/menyelam. Di darat, Space tetap lompat dan Ctrl tidak mengubah gerak normal.
- Kontrol sentuh: tombol terpisah untuk naik/lompat dan menyelam; analog virtual kini terlihat, mengikuti titik sentuh, dibatasi radius, dan mendukung joystick + look multi-touch. Pointer capture, cancel, blur, pergantian menu, dan kehilangan fokus melepaskan input agar kontrol tidak macet.
- Tata letak tombol aksi, naik, menyelam, serang, tebang, ganti senjata, dan chat dirapikan untuk layar sentuh dengan ruang antar tombol dan safe-area.
- Hiu detail F11.15 dipertahankan lalu ditambah sirip dorsal belakang/pelvic, garis lateral, detail insang dan nostril, serta mata yang lebih natural.
- Model fauna diperbaiki: proporsi/orientasi badan dan ekor ikan, tubuh belut moray melengkung, tubuh lumba-lumba terpisah dari anjing laut, sirip pari lebar berbentuk cakram, dan delapan lengan gurita berbentuk tabung dengan suction cups.
- Tidak ada perubahan pada protokol multiplayer, save version, katalog fauna, loot, populasi spawn, atau dependency proyek.

### Verifikasi
- PASS `npm test`: seluruh suite proyek lulus setelah perubahan termasuk helper kedalaman, regresi input sentuh, regresi model fauna, AI, save/load, multiplayer, item drop dan keamanan server.
- PASS `node --check game/raft/js/raft.js` dan `node --check game/raft/js/swim-control-core.js`.
- PASS HTTP smoke lokal: `/game/raft/index.html` disajikan server dengan halaman berukuran 5.369 byte dan memuat `swim-control-core.js` sebelum `raft.js`.
- Chromium headless dicoba untuk screenshot, tetapi proses tidak selesai dalam batas 30 detik; karena itu visual scene/gameplay tidak dinyatakan lulus.
- **NOT TESTED:** gestur pada HP nyata, Android, Mali-G615, performa/FPS GPU, dan multiplayer antarperangkat. Tes unit membuktikan logika controller, bukan feel atau frame rate pada hardware.

### Plugin dan referensi
- Graphify dipakai untuk navigasi simbol terkait `raft.js`, tetapi indeks kode yang tersedia berumur sekitar 11 hari; hasilnya hanya petunjuk lokasi, bukan bukti keadaan source terkini.
- Context7 dipakai untuk referensi Three.js; hasil dokumentasi yang dikembalikan berlabel r160 meski query menyebut r128. API modern tidak disalin begitu saja; perubahan memakai pola yang tersedia di source lokal Three.js r128.

Checkpoint baseline: `backup/f11.16-20261227-swim-fauna-controls-baseline/` (salinan file yang diubah + SHA-256). Detail perbaikan: `Catatan/Perbaikan/FIX-SWIM-FAUNA-TOUCH-CONTROLS.md`.


## F11.17 — Babylon.js migration spike
- Menggunakan dokumentasi Babylon.js melalui Context7 untuk Engine/Scene, render loop, PBR material, TransformNode, ShaderMaterial, thin instances, dan ShadowGenerator.
- Menambahkan `game/raft/babylon-preview.html` + CSS/JS untuk menguji scene air, rakit contoh, hiu, ikan, kamera pointer/touch, pencahayaan, dan shadow pada profil sentuh/desktop.
- Runtime Raft produksi sengaja tetap pada Three.js r128. Audit menemukan sekitar 550 referensi API `T.*` lintas 50+ tipe API dalam `raft.js`; penggantian CDN saja akan merusak boot scene. Lihat `game/raft/BABYLON-MIGRATION.md` untuk urutan port penuh.
- Menambahkan `tests/babylon-preview.test.js` dan memasukkannya ke `npm test`.

## F11.18 — Babylon ocean subsystem + API migration map (27 Desember 2026)

**Status: implementasi bersama dan preview Babylon otomatis PASS. Renderer produksi masih Three.js; migrasi penuh belum selesai.**

- Menambahkan `game/raft/js/water-wave-core.js`, helper matematis UMD/CommonJS yang memuat fungsi gelombang, gradien analitik, normal permukaan, warna vertex, dan generator grid mesh dinamis.
- Runtime utama Raft memakai `RAFT_WATER_CORE.sampleWave()` untuk permukaan yang dipakai perenang, rakit, perahu, kail, dan item terapung. Gradient buffer legacy juga memakai helper bersama. Hasil rumus diuji terhadap ekspresi lama dengan toleransi 1e-12; perilaku matematis tidak berubah.
- Menambahkan `game/raft/js/babylon-ocean.js`: Babylon `VertexData` updatable untuk posisi/normal/warna, PBR material, procedural normal map bergerak, update origin mengikuti kamera, dan disposal resource.
- Babylon preview mengganti ground plane statis dengan ocean mesh dinamis. Update grid disampling tiap tiga frame; profil coarse memakai 32 segmen dan desktop 64 segmen.
- Menambahkan `game/raft/BABYLON-API-MAP.md` dan `scripts/audit-babylon-api.js`, inventaris otomatis terhadap source terkini: 548 referensi `T.*` pada 54 jenis API; jumlah teratas Mesh 109, Group 100, MeshStandardMaterial 80, CylinderGeometry 47.
- Tes baru `tests/water-wave-core.test.js`, `tests/babylon-ocean-renderer.test.js`, `tests/babylon-api-map.test.js` masuk ke npm test.
- **PASS:** seluruh `npm test`; `node --check` pada JS baru dan `raft.js`; tes rumus lama/gradien; adapter Babylon melalui test double; audit API.
- **PASS:** SHA-256 `data/world.json`, `data/players.json`, dan `package-lock.json` tidak berubah setelah test suite.

### Belum selesai / batas verifikasi
- Renderer produksi dan scene gameplay belum dipindahkan: sky/weather shader, kamera first-person dan pointer lock, material/geometry factory, struktur rakit/building, islands, item drops, mobs/fauna, player models, raycast, instancing/culling, shadows, post-processing, dan graphics presets masih bergantung ke Three.js r128.
- Babylon ocean di preview belum diuji lewat browser dengan GPU nyata karena lingkungan build tidak menyediakan verifikasi visual yang dapat diandalkan. Android Mali-G615 dan FPS fisik belum diuji.
- CDN Babylon preview memerlukan internet. Runtime utama tetap offline-capable lewat Three.js lokal.

Checkpoint baseline: `backup/f11.17-20261227-babylon-ocean-baseline/`.

## F11.19 — Babylon first-person camera and center raycast (27 Desember 2026)

**Status: implementasi modul + tes otomatis PASS; visual WebGL/browser tidak terverifikasi di container.** Berbasis source F11.18 yang diekstrak, tanpa menghapus file atau data lama.

- Menambahkan `game/raft/js/babylon-player-camera.js` berbasis Babylon `UniversalCamera` sebagai adapter kamera first-person yang menerima pose dari state luar (`setPose`), tanpa memindahkan simulasi player ke renderer.
- Kontrol desktop: pointer lock setelah klik utama, dengan drag fallback jika pointer lock ditolak. Kontrol sentuh/pen: drag satu pointer yang di-capture; pointer-up/cancel/lost-capture dan blur melepaskan input.
- Pitch dibatasi ±1,5 radian. Nilai posisi/rotasi non-finite diabaikan. `setEnabled(false)` dan `dispose()` melepas pointer lock/listener.
- `pickCenter(maxDistance, predicate)` memakai ray dari arah kamera dengan `scene.pickWithRay()` dan menyaring mesh non-pickable, invisible, disabled, predicate, serta jarak maksimum.
- Babylon preview menambah tombol Orbit/First-person, reticle, dan nama objek yang sedang dibidik. Crate, hiu, dan ikan diberi metadata target raycast.
- Tes baru `tests/babylon-player-camera.test.js`; tes `babylon-preview` dan `babylon-ocean-renderer` diperluas; `npm test` dan `npm run test:babylon` memasukkan tes ini.
- Catatan koordinat: Three.js camera di game lama menghadap local -Z; Babylon UniversalCamera menghadap +Z. Integrasi pose pemain nanti butuh adapter konversi yaw (offset π), bukan menyalin yaw langsung.
- Baseline sebelum implementasi: `npm test` lulus. Tes kamera dijalankan RED sebelum modul dibuat; setelah implementasi, seluruh tes modul dan tes Babylon lulus.
- **NOT TESTED:** Browser visual WebGL, sentuhan pada Android/Mali-G615, FPS GPU fisik, pointer lock perangkat nyata, dan multiplayer antarperangkat. Chromium headless dicoba di container tetapi gagal membuat EGL/SwiftShader context (`xcb_connect`/`EGL_NOT_INITIALIZED`) sehingga tidak ada klaim visual.
- Runtime produksi `game/raft/index.html` dan `game/raft/js/raft.js` tetap memakai Three.js r128. Save/protokol multiplayer tidak diubah.

Rincian: `game/raft/BABYLON-MIGRATION.md`; checkpoint sebelum perubahan: `backup/f11.19-20261227-babylon-camera-baseline/`.
- **Data-integrity incident during QA, diagnosed and recovered:** the first local HTTP preview smoke test was launched without `RAFT_DATA_DIR`, so the server used the project's real `data/` directory and wrote its normalized world snapshot on shutdown. This was caused by the QA server environment, not by the Babylon camera module or unit tests. `data/world.json` was restored byte-for-byte from the F11.18 archive baseline; `data/players.json` and `package-lock.json` were verified unchanged. Re-running `npm test` left all three files unchanged. A second HTTP smoke test used a fresh temporary `RAFT_DATA_DIR`, returned HTTP 200 for the preview and its five assets, then confirmed shutdown writes stayed in the temporary directory and the project save remained unchanged.

## F11.25 — Progressive World Streaming (28 Desember 2026)

**Status: perubahan pemuatan bertahap dan seluruh tes otomatis lulus; pengujian visual langsung pada perangkat Android/GPU pengguna belum tersedia.**

- Menghapus pembuatan pohon dan flora untuk seluruh 16 pulau secara sinkron pada saat startup. Layout deterministik dipersiapkan sebagai metadata, sedangkan mesh hanya dibuat saat pulau masuk radius aktif.
- Pembuatan vegetasi diproses dalam antrean `requestAnimationFrame` dengan batch kecil; geometri batang, daun dan bentuk flora dibagi pakai untuk mengurangi alokasi buffer duplikat.
- Status pohon ditebang, jumlah pukulan, panen tumbuhan dan status pending tetap disimpan per pulau/slot meskipun mesh terkait belum dibuat.
- Pembuatan model mob dari snapshot multiplayer dijadwalkan satu model per frame, dengan pencegahan antrean ganda dan pembatalan antrean saat pemain pindah pulau.
- Menambahkan `tests/raft-progressive-world-streaming.test.js` dan memperbarui pemeriksaan integrasi fauna agar menguji jalur antrean baru.
- PASS `npm test`, `npm run test:babylon`, `npm run audit:babylon` (30 script produksi diperiksa; tidak ada Three.js runtime/bridge/fallback), dan `node --check` pada file JavaScript proyek.
- HTTP smoke check: `/game/raft/` mengembalikan HTTP 200. Uji Chromium headless tidak selesai di lingkungan build; karena itu tidak mengklaim render visual atau waktu masuk dunia pada GPU/Android.

## F11.26 — Faster World Entry + Animated Loading (28 Desember 2026)

**Status: implementasi streaming dan UI loading selesai; seluruh tes otomatis serta HTTP smoke test lulus. Pengukuran waktu masuk dibanding build Three.js pada perangkat/GPU yang sama belum tersedia.**

- Pembuatan mesh inti pulau ditunda sampai pulau diminta oleh streaming radius aktif; satu pulau dibangun per frame. Placeholder group, peti, marker, dan API `ISX` tetap tersedia untuk kompatibilitas interaksi serta sinkronisasi.
- Pemulihan save diproses bertahap melalui iterator operasi, batch kecil dan jeda antar-frame. Jalur `loadGame()`/`restoreWorld()` sinkron lama tetap dipertahankan untuk konsumen internal yang belum menggunakan loader async.
- Entry multiplayer menahan pesan delta saat restore berlangsung dan memproses antrean sesuai urutan setelah dunia awal siap. Bentuk packet WebSocket, revision flow, save key, dan skema data save tidak diubah.
- Menambahkan layar loading bertema samudra dengan animasi ombak/rakit, progres kerja restore, label tahapan, serta tips bergilir. Loading ditutup setelah rakit, pulau awal, dan entry multiplayer siap; streaming objek jauh tetap berlanjut saat bermain.
- Streaming pohon/flora, model mob, material PBR, shader langit/awan, air, bayangan, pulau, vegetasi, dan sistem gameplay sebelumnya tetap dipertahankan. Babylon.js tetap runtime renderer produksi; Three.js tidak dimuat di halaman game.
- Plugin yang digunakan: Graphify untuk navigasi jalur pemanggilan (indeks Graphify berumur 12 hari, sehingga diverifikasi lagi pada source arsip lokal), Context7 untuk referensi resmi Babylon.js tentang pemrosesan coroutine antar-frame dan instance mesh.
- PASS `node --check game/raft/js/raft.js`, `node tests/raft-loading-streaming.test.js`, `npm test`, `npm run test:babylon`, dan `npm run audit:babylon` (30 script produksi diperiksa; tidak ada Three.js runtime/namespace/bridge/fallback).
- PASS HTTP smoke test pada server lokal terisolasi: halaman `/game/raft/`, `assets/vendor/babylon.js`, `babylon-native-runtime.js`, dan `js/raft.js` merespons HTTP 200.
- PASS integritas data: SHA-256 `data/world.json`, `data/players.json`, dan `package-lock.json` sama sebelum dan sesudah rangkaian tes.
- **NOT TESTED:** visual browser interaktif, Android Mali-G615, GPU fisik, waktu loading/FPS benchmark versus Three.js pada perangkat yang sama, dan sesi multiplayer antarperangkat nyata. Kode mengurangi pekerjaan sinkron startup yang teridentifikasi, tetapi target kesetaraan kecepatan belum boleh dianggap terukur.

Rincian: `F11.26-RAFT-STREAMING-LOADING.md`.

## F11.31 — Babylon TransformNode.lookAt compatibility (28 Desember 2026)

**Status: root cause direproduksi pada Babylon 9.40, adapter diperbaiki, seluruh tes otomatis lulus; validasi visual browser dan Android belum tersedia.**

- Penyebab `t.subtractToRef is not a function` ditemukan pada model drum berkarat: `mkDrum()` memanggil `p.lookAt(x, y, z)`, sedangkan `TransformNode.lookAt()` native Babylon 9.40 mengharapkan satu `Vector3`. Decorator F11.30 hanya memasang adapter jika method native belum ada, sehingga pemanggilan numeric lolos ke method yang salah.
- Menambahkan `babylon-lookat-compat.js` untuk selalu memasang adapter kompatibel pada node scene; menerima koordinat xyz maupun target vector/object dan membentuk quaternion Babylon yang valid.
- Helper dimuat sebelum runtime Babylon; cache version runtime dan `raft.js` diperbarui ke F11.31.
- Menambahkan tes yang mereproduksi exception pada `BABYLON.Mesh` nyata menggunakan `NullEngine`, kemudian memastikan pemanggilan numeric berhasil sesudah adapter. Bentuk target `Vector3` dan target nol juga diuji.
- PASS `npm test`, `npm run test:babylon`, `npm run audit:babylon` (31 script produksi, tanpa Three.js runtime/namespace/bridge/fallback), dan `node --check` untuk file runtime/adaptor/gameplay yang relevan.
- Integritas data: seluruh empat file dalam `data/` cocok byte-for-byte dengan baseline F11.30 sesuai SHA-256 manifest.
- **NOT TESTED:** render interaktif WebGL, Android/Mali-G615 MC2, durasi masuk dunia di perangkat pengguna, dan multiplayer fisik. Chromium headless pada container gagal menginisialisasi EGL/SwiftShader.

Rincian: `F11.31-LOOKAT-COMPAT-FIX.md` dan `F11.31-VERIFICATION.txt`.

## F11.37 — Perbaikan kamera tangan first-person Babylon (28 Desember 2026)

**Status: penyebab `C.add is not a function` diperbaiki; seluruh suite otomatis PASS. Browser full-page dan perangkat nyata belum dapat diverifikasi.**

- Error berasal dari `C=R.camera`: kode memakai `C.add(arm)` yang bukan API kamera Babylon.js. Diganti dengan `arm.parent=C`, yaitu relasi parent native Babylon. Offset/rotasi lokal tangan dipertahankan.
- Cache key `game/raft/js/raft.js` diubah menjadi `f1137-camera-arm-parent` agar browser mengambil file gameplay yang sudah diperbaiki.
- Regresi Babylon.js 9.40 `NullEngine` menguji parent kamera dan koordinat transform dunia; tes memastikan `C.add(arm)` tidak muncul lagi.
- **PASS:** `npm test`, `npm run test:babylon`, `npm run audit:babylon` (33 skrip produksi tanpa Three.js runtime/bridge/fallback), `npm run test:browser-support` (3 tes), serta tes fokus startup/integrasi.
- Browser smoke: WebGL 2 dan render mesh Babylon PASS, tetapi navigasi halaman Raft diblokir oleh Chromium managed URLBlocklist (`ERR_BLOCKED_BY_ADMINISTRATOR`); karena itu status `GAME_READY` belum terverifikasi melalui browser penuh.
- Runner memakai Node v22.16.0, di bawah versi minimum yang dideklarasikan package. Seluruh tes tetap lulus pada runner tersebut; pengujian ulang dengan Node versi yang disyaratkan masih terbuka.
- Tidak ada perubahan server, multiplayer authority/protocol, format save, data dunia, aset, atau dependensi. Semua file arsip F11.36 tetap dipertahankan; `node_modules/` dan `data/` byte-identical. Baseline `raft.js` sebelum patch tersimpan pada `backup/f11.36-camera-arm-parent-baseline/`.

Rincian: `F11.37-CHANGELOG.md` dan `F11.37-VERIFICATION.txt`.

## F11.38 — Babylon HemisphereLight diffuse color sync (28 Desember 2026)

**Status: perbaikan error render loop diimplementasikan; seluruh suite otomatis lulus. Pengujian pada server live dan perangkat Android/Mali-G615 belum dilakukan.**

- Log perangkat menunjukkan startup mencapai 100% dan `GAME_READY`, tetapi loop simulasi kemudian mencatat `TypeError: Cannot read properties of undefined (reading 'copy')` pada `raft.js:859:78`.
- Forensik ZIP F11.37 menemukan baris lama `hemi.color.copy(U.hz.value)` masih tertinggal di arsip rilis. `BABYLON.HemisphericLight` tidak memiliki properti Three.js `color`; properti warna diffuse Babylon adalah `diffuse`.
- Memperbaiki sinkronisasi menjadi `hemi.diffuse.copyFrom(U.hz.value)` dan memperbarui cache key `raft.js` menjadi `f1138-hemi-diffuse-sync` agar file baru diminta browser.
- Menambahkan `tests/babylon-hemi-light-sync.test.js`, memakai Babylon.js 9.40 `NullEngine` untuk memeriksa tipe Color3, penyalinan warna diffuse, dan memastikan pemanggilan Three.js yang salah tidak kembali.
- PASS `npm test`, `npm run test:babylon`, `npm run audit:babylon` (33 skrip produksi, tanpa Three.js runtime/namespace/bridge/fallback), `npm run test:browser-support` (3 tes), dan `node --check` pada file produksi terkait.
- Node runner tersedia v22.16.0, di bawah versi minimum yang dideklarasikan package (`^22.23.4 || ^24.22.1 || ^26.12.1`); seluruh tes tetap PASS pada runtime tersedia.
- Seluruh 1004 file F11.37 dipertahankan. `node_modules/` (566 file) dan `data/` (4 file) byte-identical. Tidak ada perubahan pada server authority, protokol multiplayer, format save, atau world data.
- **NOT TESTED:** halaman server live pengguna dan Android Mali-G615. Setelah deploy F11.38, periksa network URL `raft.js?v=f1138-hemi-diffuse-sync` dan pastikan error `hemi.color.copy` tidak muncul lagi.

Rincian: `F11.38-CHANGELOG.md` dan `F11.38-VERIFICATION.txt`.

## F11.39 — Babylon native renderer API audit (28 Desember 2026)

**Status: tiga pemanggilan API warna yang tidak kompatibel diperbaiki; suite otomatis, Babylon NullEngine, dan audit 33 skrip produksi PASS. Full browser page dan Android Mali belum dapat diverifikasi.**

- Log F11.38 `setRGB` mengarah ke `sun.color.setRGB(...)`. `sun` adalah `BABYLON.DirectionalLight`; warna native disimpan pada `sun.diffuse`. Diperbaiki menjadi `sun.diffuse.copyFromFloats(...)`.
- Audit lanjutan menemukan dua kesalahan penggunaan `BABYLON.Color3.set(hex)` bergaya Three.js: warna fog saat underwater dan warna build ghost. Keduanya kini mengonversi hex melalui `N.Color(hex)` lalu `copyFrom(...)` ke Color3 native.
- Cache key `raft.js` diperbarui ke `f1139-native-light-api-audit`.
- Memperluas tes NullEngine untuk HemisphereLight, DirectionalLight, PBR/Basic material colors, fog, camera methods/world direction, dan parenting transform lengan first-person.
- Memperluas `audit-babylon-api.js` untuk memindai 33 skrip produksi aktif dan menolak properti `light.color` serta integer hex yang diteruskan langsung ke `Color3.set`.
- **PASS:** `npm test`, `npm run test:babylon`, `npm run audit:babylon`, `npm run test:browser-support` (3 tes), dan `node --check` pada file runtime utama.
- Browser smoke: WebGL 2 dan Babylon mesh probe PASS, tetapi navigasi ke halaman game diblokir oleh Chromium `URLBlocklist` (`ERR_BLOCKED_BY_ADMINISTRATOR`). Oleh karena itu full startup `GAME_READY` tidak diklaim.
- Node runner v22.16.0 masih di bawah rentang minimum package; tes lulus pada runtime tersedia. Perangkat Android Mali-G615 dan server live pengguna belum diuji.
- Semua 1007 file F11.38 tetap ada. `node_modules/` dan `data/` identik byte-for-byte; save schema, world data, multiplayer protocol, dan server authority tidak diubah.

Rincian: `F11.39-CHANGELOG.md` dan `F11.39-VERIFICATION.txt`.

## F11.40 — Babylon Vector3 distance compatibility (28 Desember 2026)

**Status: penyebab `this.distanceSquared is not a function` diperbaiki; seluruh suite otomatis dan tes Babylon 9.40 NullEngine lulus. Full browser page, server live, dan Android Mali belum terverifikasi.**

- Log F11.39 melacak error ke `drawRope()` (`raft.js:787`), yang memanggil `_top.distanceTo(hand)`. Adapter `Vector3.distanceTo()` sebelumnya memanggil `this.distanceSquared(v)`, tetapi helper itu tidak tersedia pada prototype Babylon Vector3 maupun dipasang oleh runtime.
- Menambahkan implementasi mandiri `distanceToSquared()` menggunakan selisih X/Y/Z, alias legacy `distanceSquared()`, dan mengarahkan `distanceTo()` ke helper tersebut. Perhitungan tidak mengubah kedua endpoint.
- Cache key runtime diperbarui menjadi `f1140-vector-distance-compat` agar browser tidak memakai JS runtime lama.
- Menambahkan tes regresi Babylon.js 9.40 NullEngine untuk jarak 3D, squared distance, simetri, nilai nol, koordinat pecahan, non-mutasi, dan jalur jarak yang dipakai `drawRope()`.
- Memperbarui `npm test`, `npm run test:babylon`, dan `scripts/audit-babylon-api.js` agar regresi kompatibilitas jarak ikut diperiksa.
- **PASS:** `npm test`, `npm run test:babylon`, `npm run audit:babylon` (33 skrip produksi), `npm run test:browser-support` (3 tes), dan pemeriksaan sintaks JavaScript.
- Browser smoke: WebGL 2 serta probe Babylon 9.40/mesh PASS, tetapi Chromium memblokir navigasi game lokal melalui kebijakan `URLBlocklist` (`ERR_BLOCKED_BY_ADMINISTRATOR`); full page `GAME_READY` tidak diklaim.
- Node runner v22.16.0 masih di bawah rentang minimum yang dideklarasikan package; tes lulus pada runtime yang tersedia. Server live pengguna dan Android Mali-G615 belum diuji.
- Semua file F11.39 dipertahankan; tidak ada file lama dihapus. `node_modules/` dan `data/` diverifikasi byte-identical terhadap basis F11.39. Tidak ada perubahan format save, data dunia, server authority, atau protokol multiplayer.

Rincian: `F11.40-CHANGELOG.md` dan `F11.40-VERIFICATION.txt`.


## F11.41 — Shadow update exception from Android gameplay video
- Fixed Babylon 9.40 DirectionalLight compatibility: `updateMatrixWorld()` delegates to native `computeWorldMatrix()`; shadow anchor explicitly synchronizes the light direction.
- Bumped runtime/gameplay cache keys and added NullEngine regression coverage for the exact sun/target update sequence.
- Confirmed cause for one major source of stutter: repeated caught exceptions inside the render loop. Physical Mali-G615 FPS and final visual quality still require a fresh live-device diagnostic.

## F11.43 — Mobile water renderer repair (28 Desember 2026)

**Status: jalur air mobile diringankan dan dibuat opaque; tes Babylon NullEngine, audit runtime, dan tes regresi terkait PASS. Pixel GPU browser dan perangkat Android belum terverifikasi.**

- Air utama sebelumnya berupa plane 240×240 dengan PBR + normal-map + alpha blending (`opacity .95`). Alpha blending pada plane raksasa berisiko salah urut karena Babylon menyortir mesh transparan berdasarkan bounding sphere; perubahan normal F11.42 saja belum mengatasi jalur ini.
- Mengubah air menjadi opaque. Layar sentuh kini memakai Basic/unlit StandardMaterial Babylon tanpa shader PBR/normal-map; desktop tetap PBR. Warna vertex dan gelombang dinamis dipertahankan.
- Indeks plane menggunakan `Uint16Array` jika jumlah vertex muat, dengan `Uint32Array` hanya untuk geometri yang lebih besar.
- Menambahkan tes `babylon-mobile-water-render` yang memakai Babylon.js 9.40 NullEngine dan menguji material mobile/desktop, alpha, depth write, normal, index, dynamic vertex update, dan scene render.
- **PASS:** `npm run test:babylon`, `npm run audit:babylon` (33 skrip), `npm run test:browser-support` (3 tes), `node tests/raft-torch-integration.test.js`, dan `node tests/raft-undefined-symbol-regression.test.js`.
- `npm test` mencapai rangkaian tes Babylon terakhir tetapi proses gabungan berhenti di batas waktu runner sebelum status terminal; tes Babylon yang tersisa lulus pada pemanggilan `npm run test:babylon` terpisah.
- Chromium terkelola tidak menyediakan konteks WebGL (`WebGL not supported`), sehingga tidak ada klaim screenshot/pixel GPU PASS. Server live dan Android Mali-G615 masih perlu uji langsung setelah pemasangan.

Rincian: `F11.43-CHANGELOG.md` dan `F11.43-VERIFICATION.txt`.


## F11.44 — Water/camera/mobile renderer repair
- Native Babylon ground-water mesh + repeated moving texture; removes 32x32 per-frame water geometry uploads.
- Mobile spawn camera aims down toward raft; server entry and local save restore use the same framing.
- Mobile quality caps: 1x pixel ratio, no shadows/reflections/post effects, fauna distance 38m.
- Renderer only maintains adapter-managed dirty meshes/uniforms instead of scanning all scene meshes every frame.
- Verification in progress; see F11.44-CHANGELOG.md.


## F11.45 — Canvas texture upload repair
- Fixed Babylon DynamicTexture canvas upload in shared CanvasTexture adapter (`update(false)`).
- Root cause affected ocean surface and raft wood texture; local diagnostic found canvas texture not ready.
- Retains F11.44 camera and mobile performance fixes.
- Verification pending.


## F11.46 — Visible mobile ocean + spawn framing
- Mobile ocean now uses a solid unlit blue material instead of repeated canvas texture sampling.
- Weather tint preserves visible water color on touch devices.
- Initial mobile camera angle changed to -0.22 rad to frame both raft and sea; old too-steep saved pitch is corrected.
- Desktop textured/PBR water remains. F11.45 canvas upload repair retained.
- Verification: pending.

F11.46 verification update: local landscape browser test reaches GAME_READY with raft wood deck and solid blue sea visible together; 753 scene meshes; 60 FPS on Chromium SwiftShader; no page errors/console errors. Physical Mali performance remains unverified.


## F11.47 — Raft/ocean spawn framing
- Touch first-entry camera faces across the starter raft edge (`yaw=0`, `pitch=-0.5`) so the near deck and ocean share the view.
- Old horizon, over-steep, or shark-facing spawn poses are corrected; sensible saved poses remain untouched.
- Multiplayer entry uses identical framing and no longer aims first view away at the shark.
- Browser cache version bumped to F11.47.
- Verification in progress; see F11.47-CHANGELOG.md.


## F11.48 — Ocean, raft texture, and mobile renderer repair
- Root cause: Babylon CanvasTexture adapter was missing `DynamicTexture.update(false)`, preventing canvas pixels (including raft wood) from reaching the GPU.
- Added native Babylon ground ocean mesh; mobile uses solid unlit blue, desktop uses the uploaded canvas texture.
- Touch-device spawn camera corrected to show deck and ocean together, including multiplayer/save entry correction for old camera poses.
- Mobile renderer load reduced (1.0x DPR cap, adaptive floor 0.7, shadows and expensive post effects off, lower fauna distance, simpler sky shader).
- Babylon renderer suite: 13/13 pass; production API audit: 33 scripts pass; local landscape Chromium screenshot shows raft deck + ocean together with no JS/asset errors.
- Actual Mali-G615 GPU performance and production server runtime remain unverified. Aggregate `npm test` exceeded the runner window.

## F11.48 — Mobile ocean visibility + render-loop workload repair (28 Desember 2026)
- Root cause tekstur canvas yang belum di-upload dipertahankan sebagai fixed (`DynamicTexture.update(false)`) untuk dek kayu dan konsumen tekstur lain.
- Kamera touch kini pitch -0.34/yaw 0 supaya tepi dek dan laut masuk ke tampilan sekaligus.
- Air mobile menggunakan permukaan opaque/unlit biru-cyan kontras tanpa sampling tekstur; desktop tetap menggunakan tile texture.
- Pixel ratio touch maksimum 1.0 dan shadow generation dimatikan sejak awal untuk touch devices.
- Babylon runtime tidak lagi melakukan full scan `nativeMeshes` tiap frame; sinkronisasi dibatasi pada dirty geometry, shader uniforms, dan instance yang perlu di-flush.
- **PASS:** `npm run test:babylon`, `npm run audit:babylon` (33 skrip), `npm run test:browser-support` (3 tes), syntax checks, serta tes simulation/world-entry/water-step/performance/undefined-symbol/server integration.
- **PASS visual lokal:** Chromium SwiftShader mencapai GAME_READY; laut biru dan dek rakit tampak bersama, 60 FPS lokal, tanpa page/console errors atau failed requests. Screenshot tersimpan sebagai `raft_f1148_world_visual.png` di lingkungan verifikasi.
- FPS fisik dan kompatibilitas final pada Mali-G615 milik pengguna belum terukur.


## F11.49 — Water waves, fishing rope, mobile shadows, and resolution repair

- Mengembalikan gelombang air mobile melalui GPU shader; presisi shader vertex/fragment diselaraskan.
- Memperbaiki exception update cuaca pada ShaderMaterial yang menghentikan simulasi sebelum hookStep.
- Tali kail diperjelas dengan unlit material, radius lebih tebal dan sepuluh segmen animasi.
- Mengembalikan shadow mobile secara selektif (PCF 512px, maksimum 112 caster terdekat dalam 64m).
- Auto fallback mobile kini Medium; resolusi awal sekitar 1.15x (cap 1.25x), adaptive floor .8x.
- **PASS:** `npm test`, suite Babylon, audit 33 skrip, browser support 3/3, graphics core, device profile, performance guardrail.
- Browser local prior diagnostic proved shader ready, rope 10/10 segments, shadow generator 112 casters and no runtime errors; SwiftShader is not a Mali benchmark. Production server and physical device remain unverified.

Rincian: `F11.49-CHANGELOG.md` dan `F11.49-VERIFICATION.txt`.

## F11.50 — Babylon scene removal and duplicate raft fix

- Root cause: Babylon scene keeps detached meshes registered; Three-style `parent.remove()` alone leaves the mesh active as a scene root.
- `bake()` now disposes source primitive meshes before adding merged geometry.
- `clearWorldForLoad()` disposes the old starter/saved raft roots before restoring cells; resets the cached motor mesh reference.
- Temporary detach disables objects and reparenting re-enables them. Permanent cleanup is used for ghost, mob, boat-upgrade, demolition, and streamed visual paths.
- Added real Babylon 9.40 NullEngine regression covering production `bake()` and `clearWorldForLoad()` paths.
- Production live QA remained blocked at the fresh-browser name/entry prompt; no real-device FPS claim.

## F11.52 — Procedural hook rope, PBR textures, atmospheric scattering, volumetric clouds, and GPU particles

- Fishing rope now renders as one continuously updated procedural tube mesh rather than ten separate cylinder segments. Vertex/normal buffers are reused and static topology/UVs remain fixed to reduce per-frame allocations and draw calls.
- Added generated braided albedo + normal maps and a Babylon PBR rope material.
- Added Rayleigh/Mie scattering to the existing sky shader while retaining its day/night, weather, and star code.
- Added procedural volumetric-style clouds using a camera-following shell and a short ray-march (5 steps for coarse/touch, 9 for desktop); weather coverage drives density.
- Added sea-spray particles using Babylon GPU particles where supported, with a smaller CPU fallback.
- **PASS:** `npm test`, `npm run test:babylon` (16 renderer tests), `npm run audit:babylon` (34 production JS scripts), `npm run test:browser-support` (3/3), and syntax checks for `raft.js` + `babylon-renderfx.js`.
- **Browser limitation:** full local gameplay smoke test was blocked by Chromium URLBlocklist (`ERR_BLOCKED_BY_ADMINISTRATOR`). A WebGL2 availability/Babylon static mesh probe succeeded in the smoke harness, but the new cloud/particle shader output was not verified in an interactive game session.
- **Device limitation:** GPU path, image quality, thermal load, and FPS on physical Mali-G615 MC2 remain unmeasured. Browser support determines GPU-particle selection; CPU fallback remains available.
- Runtime used for verification: Node v22.16.0, below the package engine range (`^22.23.4 || ^24.22.1 || ^26.12.1`); repeat release verification under a supported Node version when available.
- No live server deployment was performed.

Details: `F11.52-CHANGELOG.md` and `F11.52-VERIFICATION.txt`.

## F11.53 — Startup temporal-dead-zone hotfix

- Fixed `ReferenceError: Cannot access 'B3' before initialization` by moving the Babylon global binding before the first procedural render-effects factory call.
- Removed the later duplicate declaration and added a source-order regression assertion.
- Bumped the browser asset cache key to `f1153-b3-init-order-hotfix` to force clients to fetch the repaired gameplay script.
- All prior F11.52 renderer features, gameplay modules, saves, dependencies, and QA mode are retained.
- Verification: full `npm test`, `npm run test:babylon`, `npm run test:browser-support`, and `npm run audit:babylon` passed.
- Runtime/device limitation: this hotfix was verified with automated tests and Babylon NullEngine, not a physical Android GPU or public deployment.

## F11.55 — Hook reel alignment, reference ocean/deck style, direct hammer build (2026-12-28)
- Fishing cable corrected to originate at the hand reel and terminate at the actual hook eyelet (`y=0.29`); thinner braided PBR mesh, bounded slack to avoid intersection with raft planks.
- Ocean palette updated to bright marine blue with stronger low-cost sun/wave glints; raft deck uses separate honey/golden procedural plank texture.
- Hammer placement now uses immediate server-authoritative validation/commit without asking other players to approve. Server checks snapshot, world revision, inventory ledger and materials before broadcasting.
- Pending hammer request resets on multiplayer disconnect.
- All prior F11.54 paths retained; ZIP includes full `node_modules/` and `data/`.
- Verification: `npm test`, `npm run test:babylon`, `npm run audit:babylon`, `npm run test:browser-support`, and JavaScript syntax checks pass. Full browser navigation remains blocked by Chromium URLBlocklist; public scene and physical Mali performance remain unverified. Node v22.16.0 is below the declared minimum patch version.

## F11.57 — Hybrid Adaptive Ocean Renderer
- Replaced the split mobile/desktop active water implementation with `game/raft/js/babylon-water-renderer.js`.
- Added GPU-side wave displacement, dual procedural wave detail, Fresnel, analytic sky/sun reflection, optional bounded planar reflection, foam, and quality-gated caustics.
- Added `waterQuality` graphics setting and visible quality selector; reflection selection now reaches the active water renderer on touch devices rather than being forcibly disabled.
- Kept `W` mesh alias and water simulation functions intact.
- Focused tests and Babylon suite pass; full `npm test` exceeded the 300s execution window and is documented as incomplete. Live gameplay visual QA is blocked by server WebSocket wait; no device FPS claim.
- Next: F11.58 atmosphere/color grading/shadow controls, then F11.59 centralized entity render policy, then F11.60 integration/release gate.

## F11.58 — Unified Atmosphere, Lighting & Shadow Controls (29 Desember 2026)

- Added deterministic day/night/weather/biome atmosphere state for sky, horizon, fog, solar lighting and ambient fill.
- Unified scene control through Babylon fog, sky shader uniforms, hemi/sun lights and scene-level ColorCurves/ImageProcessingConfiguration. Removed CSS-only world grading and its vignette overlay.
- Reuses the F11.57 cloud shell with 0/3/6 sample quality levels; coarse/touch devices cap at 3 steps.
- Preserved authoritative `tod`/`wea` simulation and underwater fog; scene atmosphere updates at a bounded cadence.
- Added graphics config v4 with four color schemes, fog/cloud quality, grading strength, and 36/64/120-unit shadow-distance choices. Existing v2/v3 settings migrate with old values retained; coarse shadow distance is capped at 42 units.
- Shadow runtime now exposes real shadow-map dimensions, configures Babylon directional-light frustum and caster range from graphics settings, and snaps the player-following shadow center using the actual map resolution.
- **PASS:** `npm run test:atmosphere`, `npm run test:babylon`, `npm run audit:babylon` (38 active scripts), `npm run test:browser-support` (3/3), focused gameplay/render tests, `node --check` 160 JS files + index.js, 5 JSON files parse, `npm ls --depth=0`.
- **PASS preservation:** all 4 `data/` files and all 566 `node_modules/` files are SHA-256 identical to the extracted F11.57 baseline. No prior project files or features were removed; full archive check is documented in F11.58 verification.
- **INCOMPLETE:** aggregate `npm test` exceeded the 300-second runner limit. Most listed tests passed before timeout; the complete command is not claimed as passing. The focused Babylon and atmosphere suites passed separately.
- **NOT TESTED:** interactive game visual QA is blocked by Chromium URLBlocklist; TinyFish needs an externally reachable staging URL. Physical Android/Mali FPS, thermal behavior and live server remain unverified. Node runner v22.16.0 is below the package engine minimum; package engine requirement was left unchanged.

Details: `F11.58-CHANGELOG.md` and `F11.58-VERIFICATION.txt`.
