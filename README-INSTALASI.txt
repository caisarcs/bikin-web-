INSTALASI RAFT SURVIVAL — FULL PRESERVED RELEASE

Paket ini adalah proyek lengkap, bukan patch terpisah.

Cara memasang di KiosPanel:
1. Backup seluruh direktori aplikasi saat ini.
2. Backup folder /home/container/data/ secara terpisah. Folder ini berisi save pemain dan dunia aktif.
3. Stop server KiosPanel.
4. Upload ZIP full-preserved ke /home/container/ lalu ekstrak dengan struktur folder tetap dipertahankan (overwrite source yang cocok).
5. PENTING: jangan timpa, hapus, atau gabungkan folder data/ dari ZIP dengan data live. Pertahankan folder /home/container/data/ yang sudah dibackup dari server lama.
6. Jangan hapus node_modules/, backup/, public/, game/catur/, konfigurasi, atau aset lama.
7. Start server.
8. Buka /game/raft/ lalu lakukan hard refresh agar JavaScript terbaru dimuat.

Pemeriksaan setelah update:
- Pilih mode multiplayer dan pastikan HUD menampilkan Tangan Kosong serta tombol Serang/Ganti Senjata di perangkat sentuh.
- Uji serangan tangan kosong saat menghadap mob dari jarak dekat.
- Dekati peti pulau; tombol Buka Peti [E] harus muncul dan bisa ditekan, serta tombol E tetap bekerja.
- Uji tombol Ambil Isi Peti untuk peti kematian.
- Untuk membangun tangga: pilih Tangga, arahkan ke fondasi/lantai yang punya ruang kosong, lalu tekan aksi bangun. Tangga boleh dipasang sebelum Lantai Atas; lantai atas juga boleh dipasang setelah tangga.
- Coba putar tangga dengan tombol putar; arah kemiringan harus sesuai dengan arah anak tangga.
- Pastikan bar darah berubah normal, racun mengurangi HP secara bertahap, dan respawn tidak menggandakan peti/item.

Catatan save:
ZIP sumber tidak membawa save pemain/dunia live. Save server hanya aman bila folder data/ live tetap dipertahankan.

Pemeriksaan F11.8 setelah deploy:
- Temukan Menara Radio (pulau cerita pertama), baca catatannya, lalu pastikan tombol Peta muncul. Buka dengan tombol layar atau M dan pastikan panah merah menandai posisi pemain.
- Bangun Layar untuk menambah laju. Bangun Roda Kemudi atau Rakit Kedua, dekati sampai prompt interaksi muncul, lalu uji kiri/kanan, lurus ke tujuan, dan tengah.
- Multiplayer: host/kapten mengubah haluan; pemain lain melihat jalur dan penanda peta yang sama. Save lama yang tidak memiliki nilai haluan tetap dimuat dengan haluan tengah.
- Cek menu Palu: ikon Atap, Balkon, Furnitur, Mesin Kapal, Workshop, Penyiram Otomatis, Gudang Panen, Roda Kemudi, dan Rakit Kedua harus terlihat.

Pemeriksaan F11.9 setelah deploy:
- Muat save F11.8 lama dan pastikan bangunan tipe 31 berubah menjadi Perahu Kecil level 1 tanpa membuat save gagal.
- Bangun satu Perahu Kecil, dekati lalu pilih Naiki dan kemudikan. Uji maju/mundur, belok, kamera orang ketiga, dan turun memakai E/tombol layar.
- Uji upgrade Perahu Diperkuat dan Perahu Bermesin setelah riset dan bahan lengkap. Isi bahan bakar dan pastikan hitungan waktunya berkurang saat mesin digunakan.
- Di multiplayer, pastikan host dapat mengemudikan/meng-upgrade dan klien lain melihat perubahan posisi/arah/level.
- Buka Peta setelah Menara Radio. Pastikan ikon Peta berada di bawah tombol rotasi pada toolbar kanan-atas dan tidak menimpa ikon lain. Uji juga pintasan M.
