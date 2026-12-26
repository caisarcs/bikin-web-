# PROGRESS — Raft Survival Graphics Overhaul

Diperbarui: 2026-12-25 · Sumber: `proyek.zip` (unggahan pengguna) · Salinan kerja: `/home/claude/proyek` (sandbox; bisa hilang bila di-reset, karena itu hasil dikemas sebagai ZIP).

## 1. Status ringkas

| Tahap | Status |
|---|---|
| Audit + laporan | SELESAI, disetujui |
| **F0 — struktur `game/raft`** | **SELESAI dan TERUJI** (`proyek-F0.zip`) |
| **F1 — fondasi grafis** | **SELESAI dan TERUJI di sandbox** (`proyek-F1.zip`); uji perangkat/GPU nyata = NOT TESTED (bagian 3) |
| **F2 — deteksi perangkat & profil** | **SELESAI DI SALINAN KERJA**; unit/sintaks PASS; browser dan GPU fisik NOT TESTED (bagian F2 di bawah) |
| **F3 — obor + perbaikan gameplay** | **SELESAI DI SALINAN KERJA**; tes Node, sintaks, HTTP dan WebSocket PASS; browser/GPU nyata NOT TESTED |
| F4–F7 | BELUM DIMULAI |

Titik lanjut: F3 menambahkan obor craftable/placeable dan memperbaiki tiga bug yang dapat direproduksi. Tahap berikutnya F4 (peningkatan grafis), setelah F3 ditinjau.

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
