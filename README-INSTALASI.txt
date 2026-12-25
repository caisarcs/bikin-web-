PATCH UI RAFT — PENGATURAN GRAFIS & IKON

Isi patch hanya mengganti tiga file UI:
- game/raft/index.html
- game/raft/css/raft.css
- game/raft/js/raft.js

Cara memasang di KiosPanel:
1. Stop server.
2. Backup tiga file lama tersebut.
3. Upload ZIP ini ke /home/container/ lalu ekstrak dengan mempertahankan struktur folder (overwrite file yang ada).
4. Pastikan file hasil ekstrak berada di /home/container/game/raft/...
5. Jangan hapus atau timpa folder /home/container/data/.
6. Start server dan refresh halaman game dengan hard refresh.

Perubahan:
- Tombol Pause di kanan atas diganti tombol roda gigi Pengaturan Grafis.
- Kontrol Jeda Permainan dipindah ke dalam panel Pengaturan Grafis.
- Tombol Energy/Lari, Serang, Tebang, Ganti Senjata, dan Chat memakai ikon gambar yang konsisten.
- Seluruh 23 ikon item bangunan di menu palu memiliki gambar; tidak lagi fallback menjadi tulisan/inisial.
