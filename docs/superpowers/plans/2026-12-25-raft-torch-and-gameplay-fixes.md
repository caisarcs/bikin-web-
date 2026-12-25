# F3 Raft Torch and Gameplay Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Tambah obor craftable/placeable yang tersimpan, lalu betulkan interaksi pulau yang gagal akibat referensi `IS` di luar cakupan.

**Architecture:** Gunakan katalog item/bangunan Raft yang sudah ada (`NM`, `RC`, `B`, `BI`, `MK`, `props`). Tambahkan helper murni `torch-core.js` untuk metadata resep dan intensitas cahaya malam; model visual dan pemasangan tetap di `raft.js`.

**Tech Stack:** JavaScript browser, Three.js r128, Node.js built-in `assert` untuk tes.

**Spec:** `docs/superpowers/specs/2026-12-25-raft-torch-and-gameplay-fixes-design.md`

## Global Constraints
- Jangan menambahkan dependency.
- Jangan mengubah halaman non-Raft atau game Catur.
- Jangan mengubah API server atau format versi save yang sudah ada.
- Jangan gunakan shadow pada PointLight obor.
- Jangan mengklaim pengujian browser/perangkat yang tidak dijalankan.

## Review Focus
- Save lama tanpa field `obor` harus tetap dimuat.
- Restore bangunan Obor harus mengembalikan PointLight dan posisi yang tersimpan.
- Pemain yang tidak sedang dekat pulau/peti tidak boleh mendapat error.
- Input mouse untuk aksi utama tidak boleh sekaligus menebang pohon.
- Banyak bangunan bertipe obor pada satu rakit tidak boleh memicu exception.

---

### Task 1: Perbaiki cakupan data pulau

**Files:**
- Modify: `game/raft/js/raft.js`
- Test: `tests/raft-island-scope.test.js`

**Interfaces:**
- Konsumsi: `window.ISX`, diekspor oleh sistem cerita pulau.
- Hasil: semua konsumen patch luar memakai `window.ISX` dan melakukan guard indeks.

- [x] Tulis tes regresi yang mendeteksi `IS.forEach` dan `IS[n.k]` di patch luar.
- [x] Jalankan tes untuk memastikan gagal pada source saat ini.
- [x] Ubah inisialisasi pohon dan lookup peti memakai `window.ISX` dengan guard.
- [x] Hapus listener `mousedown` tebang yang bertabrakan dengan listener aksi pemain; pertahankan `F` dan tombol `#ma`.
- [x] Jalankan tes regresi dan cek sintaks `raft.js`.

### Task 2: Tambahkan obor craftable/placeable

**Files:**
- Create: `game/raft/js/torch-core.js`
- Modify: `game/raft/index.html`
- Modify: `game/raft/js/raft.js`
- Test: `tests/torch-core.test.js`
- Test: `tests/raft-torch-integration.test.js`

**Interfaces:**
- `window.RAFT_TORCH.recipe`: id dan bahan resep.
- `window.RAFT_TORCH.building`: indeks model 22, biaya `obor: 1`, footprint kecil.
- `window.RAFT_TORCH.lightIntensity(tod)`: intensitas cahaya berdasarkan siklus siang/malam.
- Model `MK[22]` menyimpan referensi PointLight pada `group.userData.torchLight`.

- [x] Tulis tes helper resep, konsumsi bahan, dan kurva siang/malam.
- [x] Jalankan tes untuk memastikan gagal sebelum helper tersedia.
- [x] Tambahkan helper dan jalankan tes sampai lulus.
- [x] Integrasikan metadata ke inventaris, Crafting, katalog bangunan, ikon, dan `MK[22]`.
- [x] Simpan referensi PointLight pada `props` ketika memasang dan restore bangunan.
- [x] Update intensitas obor dari waktu game tanpa shadow.
- [x] Tulis/jalankan tes kontrak integrasi untuk indeks model, resep, save/restore, dan UI script order.

### Task 3: Audit dan verifikasi F3

**Files:**
- Modify: `PROGRESS.md`
- Modify: `game/raft/README.md`
- Test: seluruh tes di `tests/`

- [x] Audit kembali rute crafting, building, save/load, pohon, dan peti untuk regresi yang dapat direproduksi.
- [x] Jalankan semua tes Node dan pemeriksaan sintaks semua file JavaScript game.
- [x] Jalankan pemeriksaan HTTP/WebSocket bila lingkungan memungkinkan.
- [x] Catat batasan browser dan Android/GPU bila tidak bisa dijalankan.
- [x] Buat ZIP proyek dengan semua halaman dan Catur; kecualikan `node_modules` dan data privat/runtime.
- [x] Verifikasi isi ZIP, manifest, dan path hasil sebelum membagikan tautan.
