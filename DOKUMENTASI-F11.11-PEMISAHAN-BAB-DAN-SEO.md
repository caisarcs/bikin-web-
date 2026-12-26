# F11.11 — Pemisahan Bab Dokumentasi dan Panduan SEO

Tanggal: 26 Desember 2026  
Basis: `proyek-F11.10-raft-water-freeze-fixed.zip`  
Perubahan produksi: `public/dokumentasi.html` (docs-only; tidak mengubah aturan game, save, atau API).

## Tujuan dan struktur baru

Halaman dokumentasi disusun ulang menjadi empat bab mandiri:

1. **Web** — hanya portofolio, navigasi halaman, File & Tugas, IndexedDB, desain/responsif, cara menjalankan website, dan SEO.
2. **Raft Survival** — hanya gameplay Raft, survival, crafting, world, wildlife, building, perahu, grafis, save/multiplayer, perubahan F0–F11.10, serta batas verifikasi.
3. **Block Blast** — hanya papan 8×8, drag-drop, ghost preview, skor, combo, leaderboard, API, persistence, animasi, riwayat F11–F11.5, dan batasan.
4. **Catur** — hanya aturan implementasi Catur, gerakan bidak, rokade, en passant, promosi, remis, varian aturan, dan struktur file.

## Koreksi terhadap dokumentasi lama

- Bab Raft tidak lagi menyebut Rakit Kedua sebagai fitur aktif. F11.8 dicatat sebagai riwayat; F11.9 mengubah tipe bangunan 31 menjadi Perahu Kecil terpisah.
- Bab Raft memasukkan resep dan upgrade perahu Level 1–3, bahan bakar, kontrol WASD/joystick, kamera orang ketiga, dan batas otoritas host.
- Bab Raft memasukkan bug freeze saat pemain masuk air beserta akar `ReferenceError` pada `g2`, perbaikan `groundAtPlayer`, dan helper `canSharkChase()` di F11.10.
- Deskripsi HUD stamina diselaraskan dengan F11.6: stamina tetap merupakan state internal dan memengaruhi sprint, sementara bar/tombol touch stamina tidak ditampilkan.
- Bab SEO memisahkan audit source lokal dan rekomendasi implementasi; tidak mengklaim SEO teknis yang belum diterapkan.

## Cakupan SEO

Penjelasan meliputi crawling/indexing/ranking, search intent, title, meta description, heading, URL, internal link, canonical, robots.txt, noindex, sitemap.xml, image alt, structured data JSON-LD, Open Graph/social preview, JavaScript SEO, HTTPS/status HTTP, aksesibilitas, Core Web Vitals, Search Console, PageSpeed Insights, dan alur kerja SEO.

### Audit source lokal F11.10

- Title tersedia pada `index.html`, `file.html`, `games.html`, dan `dokumentasi.html`.
- Meta description hanya ditemukan pada `dokumentasi.html`.
- H1 ada pada homepage dan dokumentasi; belum ditemukan pada `file.html` dan `games.html`.
- Canonical, Open Graph/Twitter, dan JSON-LD belum ditemukan pada empat halaman tersebut.
- `robots.txt` dan `sitemap.xml` tidak ditemukan pada root `public/`.
- Homepage memiliki satu elemen `<img>` dengan alt; halaman dokumentasi tidak memiliki elemen gambar.
- Audit tersebut hanya inspeksi source lokal, bukan audit domain publik atau status Google index.

## Rujukan SEO resmi

- Google Search Central — SEO Starter Guide: https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- Title links: https://developers.google.com/search/docs/appearance/title-link
- Snippets: https://developers.google.com/search/docs/appearance/snippet
- robots.txt: https://developers.google.com/search/docs/crawling-indexing/robots/intro
- Sitemap: https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- Canonicalization: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- JavaScript SEO: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Structured data: https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data
- Core Web Vitals: https://web.dev/articles/vitals
- PageSpeed Insights: https://pagespeed.web.dev/

## Verifikasi yang perlu dijalankan

- Periksa struktur HTML, tag heading, semua ID anchor, tautan internal, dan validitas JSON/markup contoh.
- Jalankan suite proyek `npm test` dari arsip hasil ekstraksi.
- Uji halaman dokumentasi secara visual pada desktop dan HP setelah deploy.
- Uji SEO live setelah domain produksi dipastikan: status HTTP, robots.txt, sitemap, canonical, Search Console, dan Core Web Vitals lapangan.

## Batas perubahan

Tidak ada perubahan pada `game/raft/`, `game/block-blast/`, `game/catur/`, `index.js`, `data/`, `node_modules/`, `package.json`, atau aturan gameplay. Perubahan F11.11 ini hanya penyusunan dan pembaruan dokumentasi serta catatan progres.
