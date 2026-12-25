# PROGRESS — Raft Survival Graphics Overhaul

Diperbarui: 2026-12-06 · Sumber: `proyek.zip` (unggahan pengguna) · Salinan kerja: `/home/claude/proyek` (sandbox; bisa hilang bila di-reset, karena itu hasil dikemas sebagai ZIP).

## 1. Status ringkas

| Tahap | Status |
|---|---|
| Audit + laporan | SELESAI, disetujui |
| **F0 — struktur `game/raft`** | **SELESAI dan TERUJI** (`proyek-F0.zip`) |
| **F1 — fondasi grafis** | **SELESAI dan TERUJI di sandbox** (`proyek-F1.zip`); uji perangkat/GPU nyata = NOT TESTED (bagian 3) |
| F2–F7 | BELUM DIMULAI (ditahan sesuai instruksi) |

Titik lanjut: menunggu persetujuan laporan akhir F1. Jangan mulai F2 sebelum itu.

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

## 4. Temuan

- Dari F0: efek grafis lama dan kontrol Kustom tidak pernah aktif (`GP`/`drw` di luar scope).
- BELUM diperbaiki (di luar grafis, bug lama): "patch 3" (tebang pohon dengan Kapak) mati karena `IS is not defined` di IIFE kedua. Perbaikannya mengubah gameplay, butuh keputusan pengguna.
- Risiko opsi A: efek High/Extreme belum pernah diuji di perangkat nyata. Tick refleksi tiap 2,5 detik bisa menimbulkan lonjakan frame pada GPU lemah; pengguna dapat memilih Medium atau Kustom.
- Lain: `public/dokumentasi.html` masih menyebut path lama (tidak diubah).

## 5. Keputusan yang mengikat (dari pengguna)

VSync dihapus sepenuhnya; FPS limit terpisah; shader `.js` berisi GLSL string; URL lama dan multiplayer tetap; checkpoint sebelum tiap tahap; opsi A untuk efek lama; jangan klaim pengujian tanpa bukti; jangan mulai F2 sebelum laporan akhir F1.

## 6. Rollback

`bash backup/f1-20261205-162030/rollback-f1.sh` lalu `bash backup/f0-20261205-011212/rollback-f0.sh` (tambahkan `--check` untuk cek saja). `data/` tidak ikut ZIP agar tidak menimpa progres server.

## 7. Cara melanjutkan

1. Unggah `proyek-F1.zip` dan file ini; cocokkan hash bagian 2.
2. Setelah laporan akhir F1 disetujui, F2 (deteksi perangkat: Auto/Manual/Performance/Quality) dimulai dengan checkpoint `backup/f2-*`.
