# F11.22 — Migrasi renderer Babylon.js native

## Status migrasi

Halaman produksi Raft sekarang membuat scene 3D langsung menggunakan objek Babylon.js: `BABYLON.Engine`, `BABYLON.Scene`, `BABYLON.UniversalCamera`, `BABYLON.Mesh`, `BABYLON.VertexData`, `BABYLON.PBRMaterial`, `BABYLON.StandardMaterial`, `BABYLON.DynamicTexture`, `BABYLON.ShadowGenerator`, dan `BABYLON.ReflectionProbe`.

Tidak ada library Three.js yang dimuat oleh halaman produksi, tidak ada `window.THREE`, tidak ada Three-to-Babylon renderer bridge, dan tidak ada fallback renderer Three.js. File Three.js/bridge/fallback historis dipindahkan ke `backup/F11.21-threejs-rollback/` hanya untuk rollback dan preservasi; halaman Raft tidak mereferensikannya.

## Bentuk data dan geometri

`game/raft/js/babylon-native-runtime.js` adalah factory Babylon-native untuk primitive/model gameplay. Semua objek hasil factory adalah Babylon `Mesh`, `TransformNode`, `Light`, `Material`, `Texture`, dan `VertexData` asli. Factory menyederhanakan pembuatan geometri prosedural dan menyimpan descriptor vertex yang dapat diperbarui ke vertex buffer Babylon; descriptor tersebut bukan objek Three.js dan tidak menjalankan renderer kedua.

- Primitive dibuat melalui Babylon `MeshBuilder` atau `VertexData`.
- Dynamic mesh memperbarui vertex buffer melalui `updateVerticesData`.
- Instancing menggunakan Babylon thin-instance matrix buffers.
- Material solid menggunakan `PBRMaterial`; material tanpa pencahayaan memakai `StandardMaterial`.
- Sky memakai `BABYLON.ShaderMaterial` dan uniform Babylon.
- Laut prosedural, bayangan, fog, refleksi, tekstur canvas, sprite, garis, dan kamera berjalan pada scene Babylon yang sama.
- Hierarki gameplay memakai `TransformNode`/`Mesh` Babylon dengan parent-child transform native.

Nama helper primitive di `raft.js` dibuat ringkas untuk meminimalkan perubahan pada kode gameplay lama, tetapi tidak mengimpor atau memanggil API/library Three.js.

## Runtime dependency

Produksi menggunakan Babylon.js UMD 9.40.0 lokal dari `game/raft/assets/vendor/babylon.js`. Bundle ini diambil dari `.snapshot/babylon.js` di arsip `cdnSnapshot.zip` yang diberikan pengguna. Halaman produksi dan preview tidak memuat Babylon dari CDN. Optional plugins seperti GUI, Havok, Ammo, KTX2, Draco, dan loaders tidak disalin karena tidak dipanggil oleh runtime Raft saat ini.

## Kompatibilitas

Save/localStorage, save server, ID item, katalog crafting, data world, protokol WebSocket, otoritas server, layout pulau, mob, NPC, bangunan, dan HUD tidak sengaja diubah pada migrasi renderer ini. Semua perubahan di scene hanya mengubah representasi render; state gameplay tetap memakai struktur data existing.

## Batas verifikasi

- Tes Node dan audit statis dapat memastikan tidak ada jalur Three.js pada script produksi dan memeriksa kontrak Babylon runtime.
- Environment ini tidak dapat mengakses CDN Babylon dan Chromium GPU tidak tersedia, sehingga kompilasi shader, tampilan 3D, input fisik, FPS dan GPU Mali belum diverifikasi langsung.
- `npm test` dan `npm run test:babylon` adalah verifikasi otomatis yang dijalankan pada rilis ini.
