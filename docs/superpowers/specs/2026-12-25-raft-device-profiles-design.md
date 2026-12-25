# Raft F2 — Deteksi Perangkat dan Profil Grafis

## Intent
F2 menambahkan pemilihan profil Auto, Manual, Performance, dan Quality di sistem grafis Raft. Tujuannya memilih kualitas awal yang masuk akal tanpa benchmark startup berat, sambil menjaga pengaturan F1 pengguna lama.

## Goals
- Auto memperkirakan kemampuan perangkat dari sinyal browser yang tersedia: `navigator.deviceMemory`, `navigator.hardwareConcurrency`, serta batas `MAX_TEXTURE_SIZE` dan `MAX_RENDERBUFFER_SIZE` dari konteks WebGL renderer yang sudah dibuat.
- Performance memilih satu preset di bawah rekomendasi Auto; Quality memilih satu tingkat di atas rekomendasi dan dibatasi maksimum High; Manual memakai preset grafis yang dipilih langsung.
- Pengaturan F1 versi 2 dimigrasikan sebagai Manual tanpa mengubah preset, FPS, atau nilai Kustom.
- Instalasi baru memakai Auto. Jika sinyal perangkat tidak tersedia, gunakan fallback Medium untuk pointer kasar dan High untuk pointer biasa.
- Deteksi berjalan saat renderer dipasang dan saat pengguna mengaktifkan Auto; tidak menjalankan benchmark atau membuat konteks WebGL tambahan.
- Penyimpanan tetap memakai `rakit_gfx2`, dinaikkan ke format versi 3. Kunci lama tidak dihapus.

## Non-goals
- Tidak mengidentifikasi model perangkat atau nama GPU.
- Tidak menjanjikan perkiraan FPS atau pengenalan kelas GPU secara pasti.
- Tidak menambah dependensi, mengubah gameplay, multiplayer, server, atau halaman lain.
- Tidak mengubah preset F1, efek grafis, batas FPS, atau sistem resolusi adaptif.

## Approaches
1. **Deteksi kemampuan berbasis sinyal (dipilih):** skor ringan dari memori, logical cores, dan batas WebGL. Cepat, tanpa beban benchmark, tetapi tetap heuristik.
2. **Benchmark GPU saat startup:** hasil lebih kontekstual, tetapi menambah waktu awal, beban CPU/GPU, dan panas/baterai.
3. **Rekomendasi tanpa menerapkan profil:** paling konservatif, tetapi membuat Auto kurang otomatis dan menambah langkah pengguna.

Dipilih pendekatan 1 karena cocok dengan target FPS/baterai dan keterbatasan perangkat; pendekatan 2 bertentangan dengan larangan beban startup tambahan, sedangkan pendekatan 3 tidak memberikan perilaku Auto yang diminta.

## Behavior and scoring
- RAM tier: `<=2 GB:0`, `<=4 GB:1`, `<=8 GB:2`, `<=16 GB:3`, `>16 GB:4`.
- CPU tier: `<=2 cores:0`, `<=4:1`, `<=6:2`, `<=8:3`, `>8:4`.
- Each WebGL limit tier: `<=2048:0`, `<=4096:1`, `<=8192:2`, `<=16384:3`, `>16384:4`.
- Available tiers are averaged equally and rounded to the nearest integer; the result is capped at two tiers above the weakest available signal so one weak metric is not averaged away. Missing signals are omitted. If all are missing, fallback tier is Medium for coarse pointer and High otherwise.
- Auto maps tiers 0–4 to Very Low, Low, Medium, High, High. Auto does not automatically select Extreme; Extreme remains available in Manual. Performance steps down one preset (minimum Very Low); Quality steps up one (maximum High).
- The raw GPU renderer string is not queried.

## Persistence and compatibility
- `rakit_gfx2` format becomes `{v:3, profile, preset, fps, custom}`.
- Valid v2 records migrate to v3 with `profile: "manual"`, preserving the rest.
- Legacy `rakit_gfx` / `rakit_k2` records migrate to Manual, preserving their mapped preset and custom values.
- New installations default to Auto; current active preset is computed at runtime and is not confused with the saved Manual preset.

## UI and files
- Extend the existing graphics settings panel with four profile buttons and a short explanation.
- Keep existing preset buttons and Kustom controls; selecting a preset explicitly switches the profile to Manual.
- Modify only `game/raft/js/graphics-core.js`, `game/raft/js/graphics.js`, the related tests/docs, `PROGRESS.md`, and an F2 checkpoint under `backup/`.
