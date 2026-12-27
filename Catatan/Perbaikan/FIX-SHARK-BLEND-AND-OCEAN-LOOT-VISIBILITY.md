# Fix Shark Blend dan Ocean Loot Visibility

Tanggal: 2026-12-27

## Temuan dari screenshot

- HUD dan scene 3D sudah tampil, tetapi banner diagnostik menunjukkan `sharkAttackBlend is not defined` pada tahap simulasi.
- Error tersebut berasal dari variabel blend hiu yang dideklarasikan pada scope berbeda dari fungsi simulasi yang menggunakannya.
- Loot laut sebelumnya ditempatkan pada radius 22–42 unit dari pemain, sehingga mudah berada di luar bidang pandang kamera pada perangkat mobile.

## Perbaikan

1. State blend serangan hiu kini disimpan pada `shark.userData.attackBlend`, sehingga state tersedia pada scope simulasi dan bertahan antar-frame.
2. Menghapus deklarasi `let sharkAttackBlend` yang tidak berada pada scope pemakai.
3. Radius spawn loot laut dipersempit menjadi 10–26 unit agar lebih mungkin terlihat dari rakit.
4. Interval spawn disetel menjadi 8–11 detik, tetap dibatasi maksimum 18 loot laut global.
5. Menambahkan assertion regresi untuk scope blend hiu dan radius spawn loot.

## Verifikasi

- `npm test`: seluruh rangkaian lulus.
- Tes regresi render online-only diperluas.
- Server tetap menjadi otoritas pergerakan, jumlah, dan pickup loot.

## Batas verifikasi

Screenshot browser Android setelah patch belum tersedia. Keberhasilan visual di Mali-G615 perlu dicek pada perangkat; tes otomatis tidak mengukur hasil visual atau FPS perangkat.
