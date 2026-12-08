# game/raft — Raft Survival

```text
game/raft/
├── index.html      halaman game (URL: /game/raft/)
├── raft.html       pengalih kecil untuk URL lama (hosting statis)
├── css/raft.css    gaya halaman
├── js/             core.js, modul (kerangka "planned"), three-fallback.js, raft.js (game utama)
├── assets/vendor/  three.r128.min.js (lokal; fallback CDN lewat three-fallback.js)
└── shaders/        shader .js berisi GLSL string (lihat shaders/README.md)
```

## URL dan routing (index.js)
- `/game/raft/` dan `/game/raft/index.html`: halaman game; server menyuntikkan `window.MP=1` (multiplayer aktif).
- `/game/raft/raft.html`, `/game/raft`, `/raft.html`: 302 ke `/game/raft/`, query string ikut (mis. `?mp=wss://host`).
- Tanpa server Node.js (hosting statis): game berjalan dalam mode lokal, multiplayer nonaktif.

## Urutan script (index.html)
`three.r128.min.js` → `three-fallback.js` → `core.js` → `items`, `building`, `worldtime`, `survival`, `underwater`, `npc`, `islands`, `multiplayer` → `raft.js`

## Penyimpanan browser (localStorage)
`rakit_gfx`, `rakit_k2` (grafis lama), `rakit_pro` (pembuka cerita), `rakit_survival_save_v1` (simpanan game)

## Rollback
F0: `bash backup/f0-<timestamp>/rollback-f0.sh` (tambahkan `--check` untuk cek tanpa mengubah).
Bila F1 sudah dikerjakan, rollback F1 (`backup/f1-*`) dulu.

## Status
F0 (struktur) selesai. Berikutnya F1 (fondasi grafis). Detail ada di `PROGRESS.md` di root proyek.
