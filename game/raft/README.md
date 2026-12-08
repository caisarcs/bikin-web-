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
`three.r128.min.js` → `three-fallback.js` → `core.js` → modul kerangka → `graphics-core.js` → `graphics.js` → `raft.js`

## Sistem grafis (F1)
- Preset: Very Low, Low, Medium, High, Extreme, Kustom. Default: layar sentuh → Medium, lainnya → High.
- Pengaturan Kustom: resolusi (batas pixel ratio 0,5–2,5), resolusi adaptif, shadow (Mati, 512, 1024, 2048 lembut, 4096 lembut), eksposur, warna sinematik, refleksi, bloom, motion blur, lens flare, relief permukaan.
- Batas FPS (Bebas, 30, 45, 60, 90, 120) adalah pengaturan terpisah, tidak berubah saat ganti preset.
- Efek refleksi/bloom/motion blur/lens flare/relief adalah kode lama yang dipindah dari "patch 2" yang sebelumnya tidak pernah berjalan (bug scope). Implementasinya masih sederhana dan diganti bertahap di F4.
- Belum ada: render distance, shadow distance, kualitas air/tekstur/partikel/foliage, anti-aliasing, ambient occlusion, volumetric, post processing master.
- API: `RAFT.graphics` → `attach, apply, setPreset, setCustom, setFps, reset, state, stats, gate, frame, idle, shadowsOn, disposeTree, ui`.

## Penyimpanan browser (localStorage)
`rakit_gfx2` (JSON `{v:2,preset,fps,custom}`), `rakit_gfx` dan `rakit_k2` (format lama; dibaca untuk migrasi, tidak dihapus), `rakit_pro`, `rakit_survival_save_v1`.

## Rollback
Urutan: F1 dulu (`bash backup/f1-<timestamp>/rollback-f1.sh`), lalu F0 (`backup/f0-<timestamp>/rollback-f0.sh`). Tambahkan `--check` untuk cek tanpa mengubah.

## Status
F0 dan F1 selesai (bukti dan batasan di `PROGRESS.md`). Tes: lihat `tests/README.md`.
