# Raft asset catalog

Folder aset lokal Raft disiapkan pada rilis F11.23.

## Engine vendor
- `vendor/babylon.js` — Babylon.js UMD 9.40.0 dari snapshot CDN yang diunggah pengguna. File ini dimuat lokal oleh `index.html` dan `babylon-preview.html`.

## Konten 3D permainan
Di basis F11.22 tidak terdapat paket eksternal `.glb`, `.gltf`, `.obj`, tekstur gambar, atau audio khusus Raft. Objek utama permainan dibuat secara prosedural oleh kode Babylon-native, termasuk rakit, air/gelombang, pulau, relief, vegetasi, batu, flora, fauna, item, dan struktur bangunan. Karena itu konten tersebut tidak memiliki satu file model/tekstur terpisah untuk disalin ke folder ini.

## Catatan
Bundle Babylon core adalah runtime renderer; ia bukan model/tekstur artistik. Add-on snapshot (GUI, Inspector, Havok, Ammo, Draco, KTX2 dan loaders) tidak disalin karena tidak digunakan oleh runtime produksi saat ini.
