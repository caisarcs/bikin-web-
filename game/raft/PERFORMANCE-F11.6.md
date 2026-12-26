# Catatan Performa Raft — F11.6

Ringkasan pengaturan dan perubahan untuk perangkat sentuh: Auto maksimal Medium; pixel ratio renderer maksimal 1,1; shadow map maksimal 1024; 45 FPS untuk konfigurasi baru/reset; antialias nonaktif; sky shader sederhana; hujan dikurangi; grid air 40×40 dan update geometri tiga tick; buoyancy setiap 0,12 detik; animasi avatar remote maksimal sekitar 15 Hz; proximity peti 250 ms; pencarian ulang socket 750 ms.

HUD hanya menunjukkan HP, hidrasi, dan lapar. Bar stamina serta tombol petir dihapus. Sistem stamina/save/server tetap aktif, dan sprint keyboard tetap menggunakan Shift.

Penghematan ini merupakan optimasi jalur kode, bukan angka FPS hasil benchmark hardware. Uji akhir tetap perlu dilakukan pada browser dan perangkat target.
