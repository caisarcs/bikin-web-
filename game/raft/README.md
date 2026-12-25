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
`three.r128.min.js` → `three-fallback.js` → `core.js` → modul kerangka → `graphics-core.js` → `graphics.js` → `torch-core.js` → `demolition-core.js` → `world-state-core.js` → `player-state-core.js` → `raft.js`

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

## Stabilisasi F5
- Signature snapshot dunia sekarang mencakup seluruh data prop yang dikirim, termasuk isi peti, tanaman, peleburan, pengeringan, penelitian, dan memasak. Snapshot dari server menjadi sumber utama untuk field yang dikirim; data lokal hanya mengisi field yang tidak ada pada snapshot lama.
- Profil multiplayer dibuat melalui `player-state-core.js`. F4 memanggil `pers()` tiap 12 detik dan saat `pagehide`, tetapi fungsi tersebut tidak pernah didefinisikan. F5 memperbaikinya dengan payload terpisah berisi inventory, gear, researched, status, hotbar, slot terpilih, dan difficulty.
- Validasi server membatasi tipe bangunan, koordinat, data peti/proses, field profil pemain, dan ukuran payload.
- Parser WebSocket memeriksa frame klien, termasuk masking, RSV/opcode, fragmentasi, control frame, UTF-8, panjang payload, dan menjawab ping dengan pong.
- Data JSON pemain/dunia ditulis lewat file sementara dan rename; proses shutdown melakukan flush sebelum keluar.
- Risiko keamanan yang belum dituntaskan ada di roadmap F7: damage/range serangan monster masih berasal dari klien (dibatasi, tetapi belum dihitung server), validasi otoritas host untuk snapshot dunia masih perlu diperkuat, dan rate limiting/origin policy lebih lanjut belum diterapkan.

Detail hasil tes serta batasan browser/perangkat ada di `PROGRESS.md`; daftar tes ada di `tests/README.md`.


## F6 — Sistem survival

The survival rules live in `js/survival-core.js` as a pure module shared with Node tests. The game HUD tracks health, hydration, hunger, and stamina. Shift on desktop or hold the ⚡ button on touch devices to sprint; stamina regenerates when not sprinting and recovers more slowly while hunger or hydration is low. Food items may restore stamina as well as hunger, hydration, or health. A legacy save without stamina migrates to 100 stamina. Raw meat can be cooked at a grill into cooked meat through the existing timed station job, so the work continues and persists using the F5 station state format.


## Eksplorasi F8

Dunia kini memiliki delapan pulau cerita dan delapan pulau opsional dengan bioma berbeda. Tiap pulau menyediakan tiga peti perbekalan; di multiplayer, server mengatur hadiah dan status peti agar peti yang sudah dibuka pemain lain tidak dapat diambil ulang. Posisi pohon tetap antar-load sehingga pohon yang ditebang tidak berpindah setelah simpan/muat. Detail rute, bioma, penyimpanan, dan batas pengujian ada di `F8-WORLD-EXPLORATION.md`.
