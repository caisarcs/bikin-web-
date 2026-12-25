# game/raft — Raft Survival

```text
game/raft/
├── index.html        halaman game (URL: /game/raft/)
├── raft.html         pengalih kecil untuk URL lama (hosting statis)
├── css/raft.css      gaya halaman
├── js/
│   ├── core.js, items/building/worldtime/survival/underwater/npc/islands/multiplayer.js   kerangka "planned"
│   ├── graphics-core.js   logika murni sistem grafis (skema, preset, migrasi, pembatas FPS, adaptif); diuji di Node
│   ├── graphics.js        penghubung renderer + efek + panel pengaturan (RAFT.graphics)
│   ├── three-fallback.js
│   └── raft.js            game utama
├── assets/vendor/three.r128.min.js   (lokal; fallback CDN lewat three-fallback.js)
└── shaders/          shader .js berisi GLSL string (lihat shaders/README.md; belum berisi shader)
```

## URL dan routing (index.js)
- `/game/raft/` dan `/game/raft/index.html`: halaman game; server menyuntikkan `window.MP=1` (multiplayer aktif).
- `/game/raft/raft.html`, `/game/raft`, `/raft.html`: 302 ke `/game/raft/`, query string ikut (mis. `?mp=wss://host`).
- Tanpa server Node.js (hosting statis): mode lokal, multiplayer nonaktif.

## Urutan script (index.html)
`three.r128.min.js` → `three-fallback.js` → `core.js` → modul kerangka → `graphics-core.js` → `graphics.js` → `torch-core.js` → `demolition-core.js` → `raft.js`

## Obor (F3)
- Crafting: 3 kayu + 2 daun + 1 plastik menghasilkan 1 obor.
- Setelah dibuat, buka mode Bangun dan pilih Obor; pemasangan mengonsumsi 1 item obor.
- Obor memancarkan cahaya hangat yang lebih kuat pada malam hari. Lampu tidak memakai shadow map.
- Tipe bangunan dan posisi tersimpan melalui sistem save/load rakit yang sudah ada.

## Tebang pohon dan bongkar bangunan (F4)
- Kapak harus sedang dipegang untuk menebang pohon. Desktop: tekan `H`; HP: tombol `🪓` terpisah dari tombol serang `⚔️`. `F` tetap untuk menyerang dan `G` mengganti senjata.
- Tekan `B` untuk membuka mode Bangun, lalu pilih `🪓 Mode Bongkar` di ujung daftar atau tekan `X`. Arahkan titik tengah layar ke bangunan dalam jarak dekat, lalu tekan tombol aksi.
- Meja kerja, pagar, tembok, jendela, pintu, pilar, tangga, lantai atas, dan bangunan lain dapat dibongkar. Fondasi/sel dasar rakit tidak dapat dibongkar.
- Bahan konstruksi dikembalikan ke inventaris. Isi peti juga dikembalikan. Pelebur, lahan tanam, atau rak pengering yang masih memiliki proses aktif harus diselesaikan dulu.
- Mode Bongkar nonaktif secara default; memilihnya tidak langsung menghapus objek.

## Sistem grafis (F1 + F2)
- Profil perangkat: Auto, Manual, Performance, Quality. Instalasi baru memakai Auto dan menaksir kemampuan dari memori browser, jumlah logical core, serta batas tekstur/renderbuffer WebGL dari renderer yang sudah ada. Ini heuristik, bukan benchmark atau identifikasi GPU.
- Auto memilih Very Low/Low/Medium/High (otomatis dibatasi maksimum High); Performance satu tingkat di bawah Auto; Quality satu tingkat di atas Auto (maksimum High); Manual mempertahankan preset yang dipilih langsung. Extreme tetap tersedia di Manual.
- Menekan salah satu preset grafis langsung mengubah profil menjadi Manual. Beralih dari profil lain ke Manual mempertahankan preset yang sedang aktif.
- Preset: Very Low, Low, Medium, High, Extreme, Kustom. Jika semua sinyal tidak tersedia, fallback: pointer sentuh → Medium, lainnya → High.
- Pengaturan Kustom: resolusi (batas pixel ratio 0,5–2,5), resolusi adaptif, shadow (Mati, 512, 1024, 2048 lembut, 4096 lembut), eksposur, warna sinematik, refleksi, bloom, motion blur, lens flare, relief permukaan.
- Batas FPS (Bebas, 30, 45, 60, 90, 120) adalah pengaturan terpisah, tidak berubah saat ganti preset.
- Efek refleksi/bloom/motion blur/lens flare/relief adalah kode lama yang dipindah dari "patch 2" yang sebelumnya tidak pernah berjalan (bug scope). Implementasinya masih sederhana dan diganti bertahap di F4.
- Belum ada: render distance, shadow distance, kualitas air/tekstur/partikel/foliage, anti-aliasing, ambient occlusion, volumetric, post processing master.
- API: `RAFT.graphics` → `attach, apply, setProfile, setPreset, setCustom, setFps, reset, state, stats, gate, frame, idle, shadowsOn, disposeTree, ui`.

## Penyimpanan browser (localStorage)
`rakit_gfx2` (JSON `{v:3,profile,preset,fps,custom}`); konfigurasi versi 2 dimigrasikan ke Manual dengan nilai preset/FPS/Kustom yang sama. `rakit_gfx` dan `rakit_k2` (format lama) juga dimigrasikan ke Manual dan tidak dihapus. Kunci lain: `rakit_pro`, `rakit_survival_save_v1`.

## Rollback
Urutan: F1 dulu (`bash backup/f1-<timestamp>/rollback-f1.sh`), lalu F0 (`backup/f0-<timestamp>/rollback-f0.sh`). Tambahkan `--check` untuk cek tanpa mengubah.

## Status F4
Mode Bongkar dan kontrol penebangan F4 sudah memiliki tes regresi. Detail hasil tes, isi paket, dan hal yang belum diuji tercatat di `PROGRESS.md`. Daftar tes: lihat `tests/README.md`.
