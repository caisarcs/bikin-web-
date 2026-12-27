# Raft PBR Materials — F11.16

## Sasaran
Membuat roughness dan metalness terbaca berbeda di material Raft, tanpa mengganti renderer atau mengubah format save/multiplayer. Rilis ini mengikuti renderer Three.js r128 yang benar-benar ada di ZIP basis.

## Pemetaan material

| Jenis | Contoh | Roughness | Metalness | Map aktif |
|---|---|---:|---:|---|
| `wood` | papan rakit, peti, batang/pohon, gagang kayu | 0,90 | 0,00 | albedo kayu (map papan lama tetap dipakai), normal, roughness |
| `rough` | batu, tanah, kain, tali, vegetasi | 0,95 | 0,00 | albedo prosedural, normal, roughness |
| `plastic` | plastik, cat, permukaan berwarna | 0,45 | 0,02 | albedo prosedural, normal, roughness |
| `metal` | besi, baja, gear, kail, bagian mesin | 0,28 | 0,90 | albedo brushed, normal, roughness, metalness |
| `glass` | botol/kaca transparan | 0,08 | 0,00 | tanpa map mikro; pertahankan transparansi |

`roughnessMap` memakai kanal hijau, sedangkan `metalnessMap` memakai kanal biru. Pemetaan tekstur non-warna menggunakan encoding linear. Albedo memakai encoding sRGB.

## Runtime dan performa
- `pbr-materials.js` membuat peta sekali per pemuatan halaman dan membaginya antarmaterial. Tidak ada tekstur yang dibuat pada loop render.
- Ukuran tekstur: 128×128 pada pointer sentuh, 256×256 pada desktop.
- Air tetap menggunakan material dan normal map gelombang kustom yang sudah ada; tidak dimasukkan ke klasifikasi material umum.
- Peti kematian yang muncul setelah pemain tumbang memakai factory yang sama.
- `RaftPBR.forget(material)` dipanggil oleh jalur pembuangan material yang relevan agar registry material kategori tidak mempertahankan objek sementara.
- `aoMap` tidak ditambahkan karena kebutuhan UV kedua tidak dijamin oleh geometri lama; memaksakan AO berisiko menghasilkan shading salah.

## Pengaturan kategori

```js
RaftPBR.getSettings();
RaftPBR.setCategory('metal', { roughness: 0.35, metalness: 0.82 });
RaftPBR.getStats();
```

Batas `roughness` adalah 0,04–1 dan `metalness` 0–1. Perubahan kategori diterapkan ke material yang masih aktif dan disimpan ke `localStorage` dengan key `raft_pbr_materials_v1`; data save dunia dan inventaris tidak berubah.

## Batas verifikasi
Tes otomatis memvalidasi pemetaan map, nilai preset, encoding, persistence, cleanup, dan urutan script. Tes tersebut bukan pengganti pengamatan visual. Belum ada hasil uji browser interaktif, Android, Mali-G615 MC2, atau benchmark GPU fisik untuk rilis ini.
