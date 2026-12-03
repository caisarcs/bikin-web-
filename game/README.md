# Folder game

Semua mini-game berada di luar `public/`, di folder ini.

```text
game/
├── raft/
│   ├── raft.html
│   ├── raft.css
│   ├── js/       # JavaScript utama dan modul Raft
│   └── assets/   # vendor dan aset khusus Raft
└── catur/
    ├── catur.html
    ├── catur.css
    └── catur.js
```

Akses dari browser:
- Raft: `/game/raft/raft.html`
- Catur: `/game/catur/catur.html`

Untuk menambah mini-game, buat folder baru di `game/` dan letakkan HTML, CSS, JS, serta asetnya di dalam folder itu. File website umum tetap berada di `public/`.
