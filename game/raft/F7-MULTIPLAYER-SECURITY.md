# F7 — Multiplayer & Security

Status: implementasi F7 selesai dan tes otomatis lokal lulus. Browser visual, server publik, serta perangkat fisik belum diuji.

## Perubahan

1. **WebSocket handshake** hanya menerima endpoint Raft (`/game/raft/`, `/game/raft`, `/raft.html`), memeriksa `Origin` same-host, dan tetap memvalidasi key, versi, Upgrade, serta Connection. Frontend lintas domain dapat diizinkan melalui `RAFT_ALLOWED_ORIGINS` berisi daftar origin dipisah koma. Klien non-browser yang tidak mengirim header `Origin` tetap didukung.
2. **Rate limiting** membatasi koneksi hingga 80 pesan per detik serta memberi jeda minimum berdasarkan jenis pesan: posisi pulau 90 ms, chat 400 ms, serangan 200 ms (ditambah cooldown senjata), snapshot rakit 250 ms, pelayaran 2.500 ms, dan profil 1.000 ms. Posisi rakit dibatasi ke angka finite.
3. **Posisi pulau** harus berada dalam radius pulau yang dikenal. Pergerakan dibatasi ke 14 unit/detik plus toleransi jaringan 2,5 unit; perpindahan pulau harus berurutan dan memiliki jeda minimal lima detik. Posisi invalid tidak memperbarui posisi terakhir di server.
4. **Combat monster** tidak menggunakan `d` atau `rg` dari klien. Server memilih damage, jangkauan, dan cooldown berdasarkan senjata yang tercatat dalam profil server, serta memeriksa posisi terakhir pemain dan monster. Pedang besi dibatasi 36 damage; busur 18 damage atau 30 untuk jenis panah besi yang dikenali. Klien mengirim snapshot profil sebelum serangan supaya senjata baru dapat tersinkron.
5. **Otoritas dunia**: host adalah pemain aktif yang bergabung lebih dahulu. Pemain lain boleh mengajukan snapshot, tetapi host mendapat panel Setujui/Tolak. Hanya pesan host yang sah yang dapat mengubah snapshot server. Token proposal, revisi dunia monoton, koreksi snapshot usang, masa kedaluwarsa proposal, dan perpindahan host saat disconnect ditangani server. Revisi dunia disimpan di `data/world.json` tanpa menghapus field F5 yang lama.
6. **Pelayaran/story** tetap host-only dan kini memeriksa bentuk payload serta menolak field asing.
7. Menambah `multiplayer-security-core.js` dan tes khusus untuk rate limit, posisi, kecepatan, senjata, story, serta Origin. Checkpoint F6 dan skrip rollback F7 disertakan.

## Pengujian

- `npm test` — semua tes F0–F7 dalam rangkaian saat ini PASS, termasuk integrasi HTTP/WebSocket dua pemain.
- `server-integration` menguji Origin lintas situs dan endpoint salah ditolak; ping/pong; chat yang terlalu cepat; persetujuan dan penolakan proposal; revisi usang; damage parang dihitung server walau klien mengirim damage/range palsu; senjata yang tidak dimiliki ditolak; frame tidak masked ditolak; host berpindah setelah disconnect; dan flush data saat SIGTERM.
- Sintaks JavaScript dan JSON proyek diperiksa terpisah; `npm ls --depth=0` diperiksa.
- Perbandingan dengan ZIP F6 memastikan `public/`, `game/catur/`, `package-lock.json`, dan Three.js vendor tidak berubah.

## Batasan yang belum selesai

- **Inventori/gear masih disinkronkan melalui snapshot klien (`P`).** Validator membatasi bentuk dan rentang data, dan combat membatasi damage maksimum berdasarkan senjata, tetapi server belum menjalankan seluruh pickup, crafting, transaksi peti, dan konsumsi item sebagai operasi authoritative. Karena itu F7 belum boleh disebut anti-cheat/anti-duplikasi penuh.
- **Identitas akun belum memakai password atau login terverifikasi.** Cookie `rid` bertindak sebagai identitas bearer; jangan membagikan cookie tersebut. Keamanan `Origin` membantu mencegah browser lintas situs, tetapi bukan pengganti autentikasi.
- Klien native tanpa header `Origin` tetap diterima. Jangan mengekspos server ke publik tanpa autentikasi akun dan kebijakan origin yang sesuai.
- Server membatasi posisi dan serangan, tetapi belum mensimulasikan seluruh fisika/kollision pemain di server.
- Pengujian visual browser, jaringan publik, Android/GPU, FPS, serta uji penetrasi eksternal belum dilakukan.

## Rollback

Dari folder proyek jalankan:

```bash
bash backup/f7-20261225-security-baseline/rollback-f7.sh
```

Skrip memulihkan file F6 yang diubah dan menghapus file F7 yang ditambahkan. Folder `data/` dan `node_modules/` tidak disentuh.
