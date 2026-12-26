# Checkpoint rollback Bagian 1 — 26 Desember 2026

Checkpoint ini menyimpan versi asli dari file yang diubah untuk stabilisasi Bagian 1, tepat setelah ekstraksi ZIP F11.14 dan sebelum patch Bagian 1.

Untuk mengembalikan file sumber ke keadaan F11.14, jalankan dari direktori proyek:

```bash
bash backup/bagian1-20261226-stabilization-baseline/rollback-part1.sh
```

Skrip hanya mengembalikan file sumber yang tercantum di `original/` dan menghapus dua tes baru Bagian 1. Skrip tidak menyentuh `data/`, `node_modules/`, aset pengguna, atau file save runtime.

Catatan: rollback juga mengembalikan perilaku pembacaan save lama yang dapat mengubah JSON rusak menjadi default. Gunakan hanya bila memang perlu menguji baseline, bukan untuk deployment.
