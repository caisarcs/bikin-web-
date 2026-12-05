# PROGRESS — Raft Survival Graphics Overhaul

Diperbarui: 2026-12-05 · Sumber: `proyek.zip` (unggahan pengguna) · Salinan kerja: `/home/claude/proyek` (sandbox; bisa hilang bila di-reset, karena itu hasil dikemas sebagai ZIP).

## 1. Status ringkas

| Tahap | Status |
|---|---|
| Audit + laporan | SELESAI, disetujui |
| Pemetaan dependensi/routing | SELESAI |
| **F0 — struktur `game/raft`** | **SELESAI dan TERUJI** (bukti di bagian 2) |
| F1 — fondasi grafis | BELUM DIMULAI (menunggu keputusan bagian 3) |
| F2–F7 | DITAHAN sesuai instruksi |

Titik lanjut: F1 langkah 1 = checkpoint `backup/f1-<timestamp>/`, setelah keputusan bagian 3.
Paket terakhir: `proyek-F0.zip` (tanpa `data/`).

## 2. Hasil F0 (dengan bukti)

Selisih vs `proyek.zip` asli (`diff -rq`):
- BARU: `game/raft/index.html` (hanya `href` CSS → `./css/raft.css`), `game/raft/css/raft.css` (dipindah, isi sama), `game/raft/README.md`, `game/raft/shaders/README.md`, `backup/f0-20261205-011212/`, `PROGRESS.md`.
- DIUBAH: `index.js` (rute Raft), `game/raft/raft.html` (kini pengalih kecil untuk hosting statis), `README.txt`, `game/README.md`.
- DIPINDAH: `game/raft/raft.css` → `game/raft/css/raft.css`.
- TIDAK diubah: `game/raft/js/*`, `assets/`, `game/catur/`, `public/*`, `data/`, `package*.json`, `node_modules/`.

Routing baru (`index.js`):
- `/game/raft/` dan `/game/raft/index.html` → 200, `window.MP=1` disuntik (regex `<head[^>]*>`, tidak lagi bergantung string persis).
- `/game/raft/raft.html`, `/game/raft`, `/raft.html` → 302 ke `/game/raft/`, **query string ikut** (dulu dibuang; penting untuk `?mp=`).
- `/catur.html` → 302 `/game/catur/catur.html` (tidak berubah).

Pengujian:
- **HTTP + multiplayer: 58 pemeriksaan LULUS, 0 gagal.** Rute lama/baru (status, Location, query); 13 aset halaman Raft = 200; aset catur = 200; `/data/*`, `/index.js`, `/package.json`, `/game/raft/raft.css` (lama) = 404; injeksi MP di kedua URL; 2 klien WebSocket (Node `ws`, server di salinan /tmp): nama pemain baru, join, daftar pemain, notifikasi bergabung, posisi, chat, state pelayaran (host), paket monster, `q` saat keluar, sambung ulang memulihkan data pribadi.
- **Browser (Chromium headless, WebGL2 SwiftShader), 5 skenario, dibanding server dari ZIP asli sebagai baseline:** halaman baru memuat CSS (218 aturan, sama dengan baseline), Three r128, renderer; klien game membuka WebSocket dan menerima `w`; `/raft.html?q=1` berakhir di `/game/raft/?q=1`; stub statis `/game/raft/raft.html?x=1#h` berakhir di `/game/raft/?x=1#h` (mode lokal, tanpa WS) dan `startGame()` → `started=true`. Himpunan error/warn **sama dengan baseline** (beda hanya nomor port pada teks).
- **Rollback:** `--check` mendeteksi 5 perubahan F0; rollback pada salinan memulihkan semuanya dan hasilnya **identik dengan ZIP asli**.
- **ZIP `proyek-F0.zip`:** tidak ada entri `data/` di tingkat atas; dijalankan di folder bersih: rute 200/302 dan WebSocket join OK; server membuat `data/` sendiri (`mkdirSync` di `index.js`).

Keterbatasan (jujur):
- SwiftShader = renderer software: tidak ada angka FPS/draw call nyata dan tidak ada perbandingan visual (screenshot).
- Uji multiplayer = tingkat protokol dengan klien Node, plus satu klien game nyata yang berhasil tersambung. Belum ada sesi dua browser bermain bersama.
- Belum diuji di Android/layar sentuh nyata.
- `public/dokumentasi.html` tidak diubah dan kini menyebut path lama (`raft.html`, `raft.css`).

## 3. Temuan baru dan koreksi audit (PENTING untuk F1)

Ditemukan lewat uji browser, dan **sama di baseline ZIP asli** (bukan regresi F0):
- `raft.js` baris ±1128–1156 ("patch 2": efek grafis + kontrol Kustom) memakai `drw`, `gfx`, `GP`, `gi`, `pn` yang hanya ada di IIFE pertama (baris 1018–1116), padahal patch berada di IIFE kedua (1121–1185). Hasilnya `ReferenceError: drw is not defined` di baris 1130, ditangkap `tr()` sebagai `console.warn('patch raft:')`; baris 1184 `drw();` lalu melempar error yang sama (pageerror) saat load.
- Bukti runtime: `R.render` tidak terbungkus, `S.environment` kosong, kunci `rakit_k2` tidak pernah ditulis (null).
- Akibat di game asli: **refleksi, bloom, motion blur, lens flare, relief (bump), dan kontrol Kustom tidak pernah aktif.** Preset Kustom bisa dipilih tetapi tanpa slider/checkbox.
- **Koreksi atas laporan audit:** empat efek yang saya tulis "semu/terbatas" (Reflection, Bloom, Motion Blur, Lens Flare) sebenarnya **tidak aktif sama sekali**. Masalah audit yang hanya ada di kode mati (tidak terjadi di game asli): #1 (refleksi cube tiap 2,5 dtk), #3 bagian readback bloom/motion blur, #6 bagian traversal 2,5 dtk. Masalah yang **berlaku di runtime asli**: #2 air di CPU, #4 shadow tiap 3 frame + frustum tetap, #5 Low belum ringan + tanpa FPS cap, #6 array literal per frame, #7 dispose pemain keluar, #3 Extreme tanpa peringatan di HP, #8 tumpang tindih ⚙/🎙 (CSS, belum diverifikasi visual).
- Yang benar-benar berfungsi: pixel ratio, resolusi adaptif (preset di bawah High), shadow (ukuran + tipe), exposure, color grading CSS + vignette, panel preset, layar penuh, voice chat. Patch 1 (jam), 3 (pohon), 4 (peti), 5 (ikon), 6 (animasi pemain lain), 7 (autosave) berjalan normal.
- F0 sengaja tidak memperbaikinya: bukan regresi dan mengubah perilaku di luar lingkup struktur. Ditangani di F1 karena blok ini diganti.

**Keputusan untuk F1 (usulan = C, dipakai bila tidak ada keberatan):**
- A. Porting efek lama sesuai tabel preset → efek aktif untuk pertama kalinya di High/Extreme tanpa pernah diuji di perangkat nyata.
- B. Porting, tetapi default mati di semua preset sampai F4.
- **C.** Tidak mem-porting efek lama (tidak pernah aktif, rancangannya sudah dikritik di audit, dan diganti di F4). F1 hanya mengekspos pengaturan yang benar-benar bekerja: resolusi, resolusi adaptif, shadow, eksposur, color grade, plus FPS limit. Kunci efek disimpan "reserved" di skema, tidak tampil di UI.

## 4. Keputusan yang mengikat (dari pengguna)

1. VSync dihapus sepenuhnya (tidak ada di Custom, preset, atau pengaturan lain).
2. FPS Limit tetap, fitur terpisah (pengaturan global, tidak berubah saat ganti preset).
3. Shader = file `.js` berisi GLSL string, mudah dipisah jadi `.glsl` (lihat `game/raft/shaders/README.md`).
4. Kompatibilitas URL lama dan multiplayer dipertahankan.
5. Checkpoint/backup sebelum tiap tahap; pemetaan dependensi sebelum memindah file.
6. Hanya F0–F1 sekarang; F2–F7 ditahan.
7. Setelah F1: periksa seluruh pengaturan dan migrasi konfigurasi lama. Laporan progres tiap tahap, simpan ke `PROGRESS.md`.
8. Jangan klaim pengujian berhasil tanpa bukti; jelaskan keterbatasan bila tidak bisa diuji.
9. Aturan master: jangan hapus fitur yang berfungsi, jangan buat ulang dari nol, jangan rusak halaman selain Raft, semua pengaturan harus terhubung ke renderer.

## 5. Peta kode untuk F1 (`game/raft/js/raft.js`, 1.185 baris, nomor ZIP asli ±)

- IIFE tingkat atas: 806–866, 870–933, 938–1013, **1018–1116 (grafis lama + voice chat + start)**, **1121–1185 (patch 1–7; patch 2 = efek/Kustom, mati)**.
- Renderer: awal file. Sun/shadow ±43–44. Air ±47, update ±612–624 (`wf`, shadow `wf%3`). `bake()` ±58–64. Loop + resolusi adaptif (`PM`/`PR`, `window.GL`) ±709–710. Array literal `[1,9,10,...].includes` ±703. Pemain keluar (`t=='q'`) ±905–907. Query `?mp=` ±908.
- Kunci localStorage: `rakit_gfx` (indeks preset 0–5), `rakit_k2` (Kustom; di build ini tidak pernah ditulis), `rakit_pro`, `rakit_survival_save_v1`.
- Belum diverifikasi: apakah `raft.js` memanggil `RAFT.init(api)` (`core.js` menyebutnya). Cek sebelum merancang integrasi modul.

## 6. Rencana F1 (revisi, opsi C)

Checkpoint `backup/f1-<timestamp>/` dulu. Lalu:
- `js/graphics-core.js`: logika murni (bisa diuji di Node): skema, preset sebagai data, validasi/clamp, migrasi, pembatas FPS, keputusan resolusi adaptif.
- `js/graphics.js`: penghubung renderer: `apply()` tunggal; panel preset/Kustom/FPS/Reset (mempertahankan ⚙, layar penuh, voice chat).
- `raft.js`: hapus blok grafis lama dan patch 2; `loop()` dengan pembatas FPS + adaptif untuk semua preset (hapus `window.GL`); hoist array literal; `dispose` saat pemain keluar. Perbaiki `drw()` di baris 1184 (hilang bersama patch 2).
- `shaders/sky.js`: hanya bila verifikasi identik lolos.

Pengaturan aktif: `resolution` (batas pixel ratio 0,5–2,5), `adaptiveResolution`, `shadowQuality` (0 mati; 1 = 1024 PCF; 2 = 2048 PCFSoft; 3 = 4096 PCFSoft), `exposure`, `colorGrade` 0–2, global `fpsLimit` (tak terbatas/30/45/60/90/120). Reserved (tidak di UI): reflection, bloom, motionBlur, lensFlare, surfaceRelief. Belum ada: render distance, shadow distance, water, texture, AA, AO, volumetric, particle, foliage, post processing.

Preset (nilai sama dengan tabel lama): Very Low .5/shadow 0; Low .75/0; Medium 1/1 (exp 1); High 1,5/2 (exp 1,04, grade 1); Extreme 2,25/3 (exp 1,1, grade 2, boleh supersample 1,25× DPR); Kustom awal = High. Default tanpa data: layar sentuh → Medium, lainnya → High.

Migrasi: `rakit_gfx` 0–5 → very low/low/medium/high/extreme/custom; `rakit_k2` bila ada: `pr`→`resolution`, `sh`→`shadowQuality` (≤0→0; ≤1536→1; ≤3072→2; lainnya 3), `ex`→`exposure`, grade = `pr>=1.5 ? 1 : 0`. Kunci lama tidak dihapus; kunci baru `rakit_gfx2` `{v:2,...}`. Data rusak → default.

Pembatas FPS: accumulator, `dt` dari frame yang benar-benar dijalankan. Resolusi adaptif: jendela 1,5 dtk; target = min(fpsLimit atau 60, 60); turun < 80% (langkah 0,15, lantai min(batas, 0,6)); naik > 95% (langkah 0,1); jeda ≥ 3 dtk antar perubahan; abaikan 4 dtk setelah apply/start; hanya frame yang dirender.

Uji F1: unit test Node (migrasi semua kasus, preset, clamp, pembatas, adaptif); Chromium (tiap preset → state renderer, reload mempertahankan pengaturan, migrasi dari kunci lama, kombinasi tanpa error, FPS limit) dibanding baseline; `node --check`; regresi multiplayer; uji rollback F1.

## 7. Risiko dan catatan

- `data/` tidak ikut ZIP hasil agar tidak menimpa progres server; `data/` tidak diubah.
- Tombol ⚙/🎙 dari CSS tampak menimpa tombol Jeda (belum diverifikasi visual) → F6.
- Tidak ada GPU nyata di sandbox; FPS/draw call nyata harus dari perangkat pengguna (overlay FPS di F7).
- `dokumentasi.html` menyebut path lama (tidak diubah).
- Urutan rollback: F1 dulu, baru F0 (`bash backup/f0-*/rollback-f0.sh`, tambahkan `--check` untuk cek saja).
- Alat uji di `/tmp/browser` (puppeteer-core, @sparticuz/chromium, ws; skrip `f0-test.js`); bila sandbox di-reset: `npm i puppeteer-core@23 @sparticuz/chromium@131 ws@8`.

## 8. Cara melanjutkan di percakapan berikutnya

1. Unggah `proyek-F0.zip` (atau ZIP terbaru) dan file ini.
2. Cocokkan kondisi dengan bagian 2 (`diff`, rollback `--check`), lalu lanjut dari "Titik lanjut" di bagian 1.
3. Perbarui file ini setelah tiap tahap.
