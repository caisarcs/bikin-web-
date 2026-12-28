# Raft Survival

Game survival 3D berbasis Node.js dan Babylon.js native.

## Struktur Raft

- `index.html` — halaman runtime produksi dan urutan modul.
- `js/raft.js` — gameplay utama, spawn, kamera, input, world tick dan save.
- `js/babylon-native-runtime.js` — factory runtime untuk BABYLON Engine/Scene/Mesh/Material/VertexData.
- `js/graphics.js` dan `js/graphics-core.js` — pengaturan grafis dan preset perangkat.
- `js/` — modul item, survival, world, island, mob, building, multiplayer, navigation, demolition dan helper gameplay.
- `assets/` — aset lokal game.
- `shaders/` — dokumentasi shader.

## Engine

Produksi memakai Babylon.js 9.40.0 melalui CDNJS yang dipatok di `index.html`. Arsip runtime Babylon lokal belum tersedia pada build ini. Koneksi internet diperlukan saat pertama membuka game untuk memuat library Babylon. Upload snapshot CDN Babylon (`cdnSnapshot.zip`) untuk membuat distribusi lokal/offline.

Tidak ada Three.js di jalur runtime Raft. File Three.js, fallback dan renderer bridge dari build lama dipertahankan di `backup/F11.21-threejs-rollback/` hanya untuk rollback historis; file tersebut tidak dimuat dan tidak dipanggil oleh halaman game.

## Menjalankan

Dari root proyek:

```bash
npm install
npm start
```

Buka `/game/raft/`. Mode multiplayer menggunakan server Node.js/WebSocket. Jangan menimpa folder `data/` aktif saat deploy; backup save live sebelum mengganti source.

## Pengujian

```bash
npm test
npm run test:babylon
npm run audit:babylon
```
