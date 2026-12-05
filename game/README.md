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
└── catur/
    ├── catur.html
    ├── catur.css
    └── catur.js
```

Akses dari browser:
- Raft: `/game/raft/` (URL lama `/game/raft/raft.html` dan `/raft.html` tetap diarahkan)
- Catur: `/game/catur/catur.html`

Untuk menambah mini-game, buat folder baru di `game/` dan letakkan HTML, CSS, JS, serta asetnya di dalam folder itu. File website umum tetap berada di `public/`.
