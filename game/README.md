# Folder game

Semua mini-game berada di luar `public/`, di folder ini.

```text
game/
├── raft/
│   ├── index.html
│   ├── raft.html   # pengalih URL lama (untuk hosting statis)
│   ├── css/
│   ├── js/         # JavaScript utama dan modul Raft
│   ├── assets/     # vendor dan aset khusus Raft
│   └── shaders/    # shader (.js berisi GLSL string)
├── catur/
│   ├── catur.html
│   ├── catur.css
│   └── catur.js
└── block-blast/
    ├── index.html
    ├── style.css
    ├── game.js
    └── engine.js
```

Akses dari browser:
- Raft: `/game/raft/` (URL lama `/game/raft/raft.html` dan `/raft.html` tetap diarahkan)
- Catur: `/game/catur/catur.html`
- Block Blast: `/game/block-blast/` (papan 8×8; butuh API Node.js untuk sesi dan leaderboard global)

Untuk menambah mini-game, buat folder baru di `game/` dan letakkan HTML, CSS, JS, serta asetnya di dalam folder itu. File website umum tetap berada di `public/`.


## Block Blast

- URL: `/game/block-blast/`.
- Papan tetap 8×8 dengan tiga slot balok. Pemain dapat memakai mouse atau layar sentuh untuk menyeret balok; preview drag ghost mengikuti ukuran sel dan jarak grid papan.
- `block-blast/engine.js` mengatur katalog bentuk, generator balok, validasi posisi, pembersihan baris/kolom, combo, skor, dan Game Over.
- `block-blast/game.js` menangani render, drag-drop, preview, API, leaderboard, dan animasi UI.
- `block-blast/style.css` menangani tampilan responsif, efek penempatan/clear/combo, dan `prefers-reduced-motion`.
- Skor: 10 poin per kotak balok, 100 poin per baris/kolom yang dibersihkan, serta bonus combo 50 poin untuk tiap tingkat combo setelah clear pertama.
- API server di `index.js`: `GET /api/block-blast/leaderboard`, `POST /api/block-blast/name`, `POST /api/block-blast/start`, dan `POST /api/block-blast/move`.
- Server memvalidasi sesi dan posisi, menghitung skor, serta menyimpan total skor setelah setiap langkah berhasil. `gamesPlayed` bertambah satu kali saat run berakhir.
- Data leaderboard tersimpan terpisah di `data/block-blast-leaderboard.json`; file ini tidak menggantikan data Raft. Pertahankan file aktif saat deploy.
