# F11.23 — Integrasi aset Babylon lokal

## Perubahan
- Memasukkan Babylon.js UMD 9.40.0 dari `cdnSnapshot.zip` pengguna ke `game/raft/assets/vendor/babylon.js`.
- `game/raft/index.html` memuat bundle lokal sebelum modul Raft.
- `game/raft/babylon-preview.html` memuat bundle lokal yang sama.
- Menghapus fallback CDN jsDelivr dari `babylon-preview.js`; jika file lokal hilang, preview menampilkan pesan kesalahan yang jelas.
- Menyesuaikan audit native Babylon untuk memeriksa file lokal, versi 9.40.0, dan tidak adanya referensi CDN.
- Menambahkan `babylon-local-assets.test.js` ke suite `npm test`.
- Memperbarui dokumentasi migrasi dan katalog aset.

## Apa yang dimaksud aset
Snapshot yang diunggah adalah paket distribusi engine Babylon.js, bukan koleksi model/tekstur Raft. Pada basis F11.22, objek permainan 3D dibangun secara prosedural melalui JavaScript Babylon-native; tidak ditemukan file model `.glb/.gltf/.obj` atau tekstur gambar khusus game dalam basis tersebut. Detail ini dicatat agar folder vendor engine tidak disalahartikan sebagai paket model artistik.

## Verifikasi
- `npm test`: PASS, seluruh suite proyek termasuk tes local asset.
- `npm run test:babylon`: PASS.
- `npm run audit:babylon`: PASS, 29 script produksi diperiksa dan tidak memuat Three.js.
- `node --check`: PASS untuk 117 file JavaScript aktif (folder backup/node_modules dikecualikan).
- HTTP smoke test: `/game/raft/index.html` 200; `/game/raft/assets/vendor/babylon.js` 200 dan konten byte-for-byte cocok; `/game/raft/babylon-preview.html` 200.
- Uji browser GPU/Android belum dilakukan; tidak ada klaim FPS atau visual di perangkat nyata.
