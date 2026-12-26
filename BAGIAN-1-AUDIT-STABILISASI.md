# Bagian 1 — Laporan Audit & Stabilisasi Raft F11.14

Tanggal: 26 Desember 2026  
Basis: `proyek-F11.14-fullscreen-auto-on-first-interaction.zip` dari pengguna  
Status: **perbaikan fondasi selesai; risiko inventaris multiplayer dicatat sebagai blocker lanjutan**

## 1. Ringkasan hasil

Audit dilakukan pada ZIP yang diunggah, bukan berdasarkan asumsi fitur. Tidak ada file lama yang dihapus. Patch memperbaiki dua kelas masalah yang dapat ditangani tanpa mengubah kontrak gameplay: perlindungan save saat data rusak dan kebocoran tiga variabel helper canvas ke global scope.

Validasi otomatis dilakukan dengan `npm test`, pemeriksaan sintaks JavaScript, dan tes integrasi server lokal yang mencakup HTTP/WebSocket. Tidak ada klaim bahwa game telah diuji secara visual di browser, di Android, pada GPU fisik, atau di server publik.

## 2. Temuan kode dan perbaikan

### P1 — Pembacaan save rusak dapat berubah menjadi data default

- Lokasi sebelum patch: `index.js`, helper `rd` di bagian inisialisasi data.
- Penyebab: seluruh exception `readFileSync` dan `JSON.parse` ditangkap lalu mengembalikan fallback. Akibatnya file `players.json` atau `world.json` yang corrupt, tidak bisa dibaca, atau mengalami I/O error terlihat seperti file baru. Saat server melakukan flush, keadaan kosong/default berpotensi menimpa save asli.
- Perbaikan: `game/raft/js/persistence-core.js` kini menyediakan `readJsonFile`. Fallback hanya diberikan saat kode error `ENOENT`. JSON invalid menghasilkan `SyntaxError` yang menyebut nama file dan mempertahankan file sumber. Error permission/I/O diteruskan. Nama file selain basename sederhana ditolak untuk operasi baca maupun tulis.
- Perbaikan tambahan: startup `index.js` memvalidasi struktur dan konten penting untuk `players.json` serta `world.json`. Jika bentuk data invalid, proses berhenti dan menerangkan bahwa save dipertahankan. Field opsional lama yang memang belum tersedia tetap mendapat default yang kompatibel.
- Tingkat: **Tinggi** (risiko kehilangan progres). Status: **DIPERBAIKI dan diuji**.
- Reproduksi: buat file `players.json` atau `world.json` berisi JSON tidak valid, lalu jalankan server dengan `RAFT_DATA_DIR` menunjuk folder itu. Server harus berhenti non-zero, dan byte file harus tetap identik.

### P2 — Tiga implicit global pada helper ikon/canvas

- Lokasi: `game/raft/js/raft.js`, blok pembuatan siluet ikon di sekitar baris 400 pada source F11.14.
- Penyebab: deklarasi `const W..., mk2=...;` berakhir dengan semicolon, tetapi helper berikutnya `rim=...`, `sil=...`, dan `sg=...` tetap berada di ekspresi terpisah tanpa `const`/`let`. Karena file tidak memakai strict mode, assignment tersebut membuat properti global.
- Perbaikan: ketiganya sekarang mendapat deklarasi `const` lokal yang eksplisit.
- Tingkat: **Sedang** (kontaminasi global dan potensi benturan nama). Status: **DIPERBAIKI dan diuji secara statis**.
- Verifikasi: tes `raft-global-scope.test.js` memastikan pola assignment undeclared tidak kembali dan deklarasi lokal tersedia.

### P3 — Permintaan Brotli dapat mencapai decoder Node.js lama

- Lokasi: pipeline HTTP `index.js` sebelum `express.json()`.
- Temuan dependency/runtime: tree lokal memakai `express@5.3.0` dan `body-parser@2.4.0`. Tim Express menyatakan body-parser sebelum 2.4.0 rentan CVE-2026-111181; 2.4.0 adalah versi perbaikan. Namun Express juga memperingatkan CVE-2026-111497 pada decoder Brotli Node.js, yang memengaruhi lini Node 22/24/26 sebelum rilis patch masing-masing.
- Perbaikan: middleware sekarang menolak `Content-Encoding` selain `identity`, `gzip`, atau `deflate` sebelum body parser dijalankan. Metadata `engines.node` di `package.json` dan `package-lock.json` dibatasi ke lini patched minimum: `^22.23.4 || ^24.22.1 || ^26.12.1`.
- Tingkat: **Tinggi** (risiko pada runtime yang belum dipatch). Status: **mitigasi aplikasi diterapkan; upgrade runtime tetap wajib**.
- Verifikasi: `server-integration.test.js` mengirim request HTTP dengan `Content-Encoding: br` dan memastikan server mengembalikan HTTP 415 sebelum parsing.
- Catatan lingkungan: suite dijalankan pada Node `v22.16.0` yang tersedia di container kerja, di bawah minimum runtime aman tersebut. Tes ini membuktikan middleware penolak Brotli dan regresi server, bukan bahwa Node 22.16.0 aman untuk produksi. Jalankan proyek di Node patched pada salah satu lini yang diizinkan.
- Sumber upstream: [Express security releases, 31 Oktober 2026](https://expressjs.com/en/blog/2026-10-31-security-releases/) dan [Node.js security releases, 21 Oktober 2026](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases).

## 3. Audit fondasi dan modul

- `game/raft/js/core.js` merupakan registri modul `RAFT`; hanya modul dengan `status: 'active'` dan fungsi `init` yang dijalankan.
- `game/raft/js/underwater.js`, `worldtime.js`, dan `multiplayer.js` merupakan kerangka `planned`, bukan bukti bahwa fitur menyelam, siklus waktu modular, atau lapisan multiplayer modular sudah selesai.
- Logika gameplay masih terkonsentrasi pada `game/raft/js/raft.js`. Pemisahan lebih lanjut layak dilakukan, tetapi harus per subsistem dan mempertahankan API/save yang sudah ada.
- File dependency tidak ditambah atau dinaikkan versinya. `package-lock.json` tidak diubah.
- Seluruh berkas asli dari ZIP F11.14 tetap ada. `data/`, `node_modules/`, backup historis, situs non-Raft, Catur, dan Block Blast dipertahankan.

## 4. Multiplayer dan batas keamanan yang belum selesai

Tes integrasi memeriksa dua klien, WebSocket masking/fragmentasi/control frame, ping/pong, validasi origin/path, rate limit, proposal snapshot rakit dan persetujuan host, revisi dunia, server-derived combat, klaim peti satu kali, hadiah peti deterministik, discovery di pulau aktif, host migration, dan flush saat shutdown.

**Temuan terbuka berkeparahan tinggi:** pesan `P` masih menerima snapshot profil inventaris/gear yang dikirim klien. `isPlayerState` memeriksa bentuk, jenis field, batas angka, dan ukuran payload; validasi ini bukan bukti bahwa item didapat secara sah. Oleh karena itu pemain yang memodifikasi klien dapat mengirim jumlah item atau kepemilikan gear yang tidak disahkan server. Batasan ini sudah dicatat pada F7/F8 di `PROGRESS.md` dan belum dituntaskan oleh Bagian 1.

Patch kecil untuk menolak semua perubahan inventaris pada pesan `P` tidak aman: jalur pickup, loot mob, crafting, panen, dan beberapa sinkronisasi gameplay masih bergantung pada snapshot pemain. Penutupan penuh memerlukan migrasi bertahap ke operasi server-authoritative dengan validasi biaya, jarak, cooldown, dan idempotency. **Jangan menyebut multiplayer anti-duplikasi inventaris sudah selesai.**

## 5. Pengujian

| Pengujian | Hasil |
|---|---|
| `npm test` pada source hasil patch | **PASS**, seluruh suite selesai |
| `persistence-core.test.js` | **PASS**, 13 pemeriksaan |
| `raft-global-scope.test.js` | **PASS**, 6 pemeriksaan |
| `server-data-integrity.test.js` | **PASS**, 5 skenario penolakan save rusak tanpa menulis ulang file |
| `graphics-core.test.js` | **PASS**, 108 lulus, 0 gagal |
| `server-integration.test.js` | **PASS**, HTTP 415 untuk Brotli, WebSocket dan skenario multiplayer/persistence |
| `node --check` seluruh JavaScript di luar `node_modules` | **PASS** |
| `npm ls express body-parser --depth=1` | **PASS**, Express 5.3.0 dan body-parser 2.4.0 (versi patched untuk CVE-2026-111181) |
| Node runtime | **v22.16.0 pada container, di bawah floor deployment**; aplikasi menolak request Brotli dan `engines.node` mencantumkan versi minimum patched |
| `npm audit` terhadap registry | **NOT COMPLETED**, koneksi/DNS registry tidak tersedia; bukan hasil audit bersih |
| Browser UI interaktif | **NOT TESTED**, loopback/browser diblokir lingkungan eksekusi |
| Android, GPU, FPS dan perangkat fisik | **NOT TESTED** |
| Server publik / penetrasi eksternal | **NOT TESTED** |

## 6. File yang berubah

- Diubah: `index.js`, `package.json`, `package-lock.json`, `game/raft/js/persistence-core.js`, `game/raft/js/raft.js`, `tests/persistence-core.test.js`, `tests/server-integration.test.js`, `tests/README.md`, `PROGRESS.md`.
- Baru: `tests/raft-global-scope.test.js`, `tests/server-data-integrity.test.js`, `BAGIAN-1-AUDIT-STABILISASI.md`.
- Checkpoint rollback: `backup/bagian1-20261226-stabilization-baseline/`.

Tidak ada file F11.14 yang dihapus. Perbandingan hasil akhir dengan ZIP asal disimpan melalui pemeriksaan integritas arsip dan pembandingan daftar path saat pembuatan paket.

## 7. Keputusan status

Bagian 1 dapat dinyatakan **selesai untuk audit, stabilisasi save, pemeriksaan sintaks, scope helper yang ditemukan, dan regresi otomatis**. Namun keamanan inventaris multiplayer tetap merupakan risiko terbuka yang harus menjadi pekerjaan khusus sebelum menyatakan game anti-duplikasi/anti-cheat penuh. Pengujian visual dan perangkat nyata juga masih harus dilakukan di lingkungan yang dapat mengakses browser lokal atau perangkat fisik.
