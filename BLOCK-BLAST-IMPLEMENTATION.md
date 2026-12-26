# F11 — Block Blast

## Cara bermain

Buka `/game/block-blast/` melalui server Node.js atau pilih Block Blast dari `/games.html`. Masukkan nama 2–16 karakter, pilih salah satu dari tiga bentuk, lalu seret dari rak ke papan 8×8. Ketuk singkat/aktivasi keyboard dan klik sel papan tetap menjadi alternatif. Baris dan kolom yang penuh dibersihkan pada langkah yang sama. Run selesai ketika tidak ada satu pun bentuk pada rak yang dapat dipasang.

## Skor

- 10 poin untuk setiap kotak balok yang dipasang.
- 100 poin untuk setiap baris atau kolom yang dibersihkan.
- Bonus combo 50 poin untuk setiap garis tambahan pada rangkaian langkah bersih berturut-turut setelah clear pertama.
- `Skor run` adalah skor satu permainan. `Total skor` adalah akumulasi poin yang didapat pada setiap langkah yang berhasil dari identitas perangkat yang sama; tidak perlu menunggu Game Over. Leaderboard publik menampilkan 10 total skor tertinggi.

## Server dan keamanan skor

- `GET /api/block-blast/leaderboard`: top 10 dan statistik browser saat ini.
- `POST /api/block-blast/name`: simpan nama leaderboard.
- `POST /api/block-blast/start`: server membuat run id, seed, papan kosong, dan tiga balok awal.
- `POST /api/block-blast/move`: server mengambil bentuk dari rack server, memvalidasi posisi, menghitung clear/score, dan mengembalikan state terbaru.
- Skor tidak diterima sebagai nilai input dari browser. Server menghitungnya sendiri berdasarkan bentuk dan posisi yang valid. Run hanya bisa dimainkan oleh cookie perangkat pemilik.
- Setiap langkah yang sah langsung menyimpan selisih skor baru ke `totalScore`; `bestScore` ikut diperbarui. `gamesPlayed` hanya bertambah satu kali ketika run berakhir.
- Leaderboard tersimpan atomik pada `data/block-blast-leaderboard.json`; data Raft (`players.json` dan `world.json`) tidak disentuh.

## Batasan yang diketahui

- Website saat ini belum mempunyai akun/login. Identitas leaderboard anonim berbasis cookie HTTP-only, sehingga skor tidak otomatis berpindah ke perangkat lain atau browser yang cookie-nya dihapus.
- Run yang belum selesai tidak dapat dilanjutkan setelah refresh browser atau restart server karena state run berada di memori. Namun, skor dari langkah yang sudah diterima server tetap masuk ke total dan best score; jumlah permainan baru bertambah saat Game Over.
- Balok dapat diangkat dan diseret (mouse atau layar sentuh) lalu dilepas pada kotak awal yang diinginkan. Saat diseret, setiap kotak ghost memakai ukuran dan jarak grid dari kotak papan 8×8, bukan ukuran ikon kecil di rak. Ketuk singkat atau aktivasi keyboard tetap memilih balok sebagai alternatif aksesibilitas.
- Animasi memakai CSS tanpa library tambahan: pop saat penempatan, burst/fade saat clear, banner combo, pulse skor, balok rak yang masuk, shake untuk drop tidak valid, dan dialog Game Over. `prefers-reduced-motion` mengurangi/mematikan gerakan dekoratif.
- Mode klasik tidak menyediakan rotasi balok, hint, daily puzzle, suara, atau sinkronisasi multiplayer.
- Uji interaksi visual langsung pada perangkat Android dan hosting publik tetap perlu dilakukan setelah deploy; tes otomatis memeriksa sumber ukuran ghost dan seluruh regresi proyek.

## Tes

Jalankan `npm test`. Suite `block-blast-engine` menguji rules dan score; `block-blast-drag-ui` memeriksa papan 8×8, drag pointer, ghost mengikuti ukuran papan, dan kontrak animasi/reduced motion; suite `block-blast-server` menguji endpoint, anti-score-tampering, isolasi pemilik run, akumulasi skor saat run masih berjalan, kumulasi beberapa run, dan persistence setelah restart.
