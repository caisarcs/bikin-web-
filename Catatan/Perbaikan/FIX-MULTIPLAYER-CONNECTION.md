# Fix koneksi Rakit Bersama

Masalah: browser sebelumnya membuka WebSocket ke root host (`ws://host/`), tetapi server hanya menerima endpoint `/game/raft/`. Server menutup handshake sehingga overlay terus menampilkan status menyambung.

Perbaikan:
- Klien sekarang membuka WebSocket ke `ws(s)://host/game/raft/` secara default.
- URL WebSocket eksplisit dari parameter `?mp=` tetap dihormati.
- Status kegagalan/putus WebSocket ditampilkan pada overlay dan referensi socket lama dibersihkan agar percobaan ulang dapat dilacak.
- Menambahkan tes regresi endpoint klien/server.

Tidak mengubah data simpanan di `data/` atau menghapus halaman lain.
