# game/raft — Raft Survival

```text
game/raft/
├── index.html        halaman game (URL: /game/raft/)
├── raft.html         pengalih kecil untuk URL lama (hosting statis)
├── css/raft.css      gaya halaman
├── js/
│   ├── core.js, items/building/worldtime/survival/underwater/npc/islands/multiplayer.js   kerangka "planned"
│   ├── graphics-core.js   logika murni sistem grafis (skema, preset, migrasi, pembatas FPS, adaptif); diuji di Node
│   ├── graphics.js        penghubung renderer + efek + panel pengaturan (RAFT.graphics)
│   ├── three-fallback.js
│   └── raft.js            game utama
├── assets/vendor/three.r128.min.js   (lokal; fallback CDN lewat three-fallback.js)
└── shaders/          shader .js berisi GLSL string (lihat shaders/README.md; belum berisi shader)
```

## URL dan routing (index.js)
- `/game/raft/` dan `/game/raft/index.html`: halaman game; server menyuntikkan `window.MP=1` (multiplayer aktif).
- `/game/raft/raft.html`, `/game/raft`, `/raft.html`: 302 ke `/game/raft/`, query string ikut (mis. `?mp=wss://host`).
- Tanpa server Node.js (hosting statis): mode lokal, multiplayer nonaktif.

## Urutan script (index.html)
`three.r128.min.js` → `three-fallback.js` → `pbr-materials.js` → `core.js` → modul kerangka → `graphics-core.js` → `graphics.js` → `torch-core.js` → `demolition-core.js` → `world-state-core.js` → `player-state-core.js` → `raft.js`

## Obor (F3)
- Crafting: 3 kayu + 2 daun + 1 plastik menghasilkan 1 obor.
- Setelah dibuat, buka mode Bangun dan pilih Obor; pemasangan mengonsumsi 1 item obor.
- Obor memancarkan cahaya hangat yang lebih kuat pada malam hari. Lampu tidak memakai shadow map.
- Tipe bangunan dan posisi tersimpan melalui sistem save/load rakit yang sudah ada.

## Tebang pohon dan bongkar bangunan (F4)
- Kapak harus sedang dipegang untuk menebang pohon. Desktop: tekan `H`; HP: tombol `🪓` terpisah dari tombol serang `⚔️`. `F` tetap untuk menyerang dan `G` mengganti senjata.
- Tekan `B` untuk membuka mode Bangun, lalu pilih `🪓 Mode Bongkar` di ujung daftar atau tekan `X`. Arahkan titik tengah layar ke bangunan dalam jarak dekat, lalu tekan tombol aksi.
- Meja kerja, pagar, tembok, jendela, pintu, pilar, tangga, lantai atas, dan bangunan lain dapat dibongkar. Fondasi/sel dasar rakit tidak dapat dibongkar.
- Bahan konstruksi dikembalikan ke inventaris. Isi peti juga dikembalikan. Pelebur, lahan tanam, atau rak pengering yang masih memiliki proses aktif harus diselesaikan dulu.
- Mode Bongkar nonaktif secara default; memilihnya tidak langsung menghapus objek.

## Sistem grafis (F1 + F2)
- Profil perangkat: Auto, Manual, Performance, Quality. Instalasi baru memakai Auto dan menaksir kemampuan dari memori browser, jumlah logical core, serta batas tekstur/renderbuffer WebGL dari renderer yang sudah ada. Ini heuristik, bukan benchmark atau identifikasi GPU. Pada perangkat sentuh, Auto dibatasi maksimum Medium. Perubahan F11.7 menaikkan batas pixel ratio maksimal menjadi 1,75, menjaga resolusi adaptif minimal 0,85, shadow maksimum 1024, dan batas FPS default/reset 60. Nilai aktual tetap mengikuti preset dan pengaturan manual.
- Auto memilih Very Low/Low/Medium/High pada desktop dan dibatasi maksimum Medium pada perangkat sentuh; Performance satu tingkat di bawah Auto; Quality satu tingkat di atas Auto (maksimum High); Manual mempertahankan preset yang dipilih langsung. Extreme tetap tersedia di Manual, tetapi pixel ratio dan shadow renderer tetap dibatasi pada perangkat sentuh.
- Menekan salah satu preset grafis langsung mengubah profil menjadi Manual. Beralih dari profil lain ke Manual mempertahankan preset yang sedang aktif.
- Preset: Very Low, Low, Medium, High, Extreme, Kustom. Jika semua sinyal tidak tersedia, fallback: pointer sentuh → Low, lainnya → High. Konfigurasi baru/reset pada perangkat sentuh memakai batas FPS awal 45; pilihan FPS tersimpan milik pengguna tetap dihormati.
- Pengaturan Kustom: resolusi (batas pixel ratio 0,5–2,5), resolusi adaptif, shadow (Mati, 512, 1024, 2048 lembut, 4096 lembut), eksposur, warna sinematik, refleksi, bloom, motion blur, lens flare, relief permukaan.
- Batas FPS (Bebas, 30, 45, 60, 90, 120) adalah pengaturan terpisah, tidak berubah saat ganti preset.
- Efek refleksi/bloom/motion blur/lens flare/relief adalah kode lama yang dipindah dari "patch 2" yang sebelumnya tidak pernah berjalan (bug scope). Implementasinya masih sederhana dan diganti bertahap di F4.
- Belum ada: render distance, shadow distance, kualitas air/tekstur/partikel/foliage, anti-aliasing, ambient occlusion, volumetric, post processing master.
- API: `RAFT.graphics` → `attach, apply, setProfile, setPreset, setCustom, setFps, reset, state, stats, gate, frame, idle, shadowsOn, disposeTree, ui`.

## Penyimpanan browser (localStorage)
`rakit_gfx2` (JSON `{v:3,profile,preset,fps,custom}`); konfigurasi versi 2 dimigrasikan ke Manual dengan nilai preset/FPS/Kustom yang sama. `rakit_gfx` dan `rakit_k2` (format lama) juga dimigrasikan ke Manual dan tidak dihapus. Kunci lain: `rakit_pro`, `rakit_survival_save_v1`.

## Rollback
Urutan: F1 dulu (`bash backup/f1-<timestamp>/rollback-f1.sh`), lalu F0 (`backup/f0-<timestamp>/rollback-f0.sh`). Tambahkan `--check` untuk cek tanpa mengubah.

## Stabilisasi F5
- Signature snapshot dunia sekarang mencakup seluruh data prop yang dikirim, termasuk isi peti, tanaman, peleburan, pengeringan, penelitian, dan memasak. Snapshot dari server menjadi sumber utama untuk field yang dikirim; data lokal hanya mengisi field yang tidak ada pada snapshot lama.
- Profil multiplayer dibuat melalui `player-state-core.js`. F4 memanggil `pers()` tiap 12 detik dan saat `pagehide`, tetapi fungsi tersebut tidak pernah didefinisikan. F5 memperbaikinya dengan payload terpisah berisi inventory, gear, researched, status, hotbar, slot terpilih, dan difficulty.
- Validasi server membatasi tipe bangunan, koordinat, data peti/proses, field profil pemain, dan ukuran payload.
- Parser WebSocket memeriksa frame klien, termasuk masking, RSV/opcode, fragmentasi, control frame, UTF-8, panjang payload, dan menjawab ping dengan pong.
- Data JSON pemain/dunia ditulis lewat file sementara dan rename; proses shutdown melakukan flush sebelum keluar.
- Risiko keamanan yang belum dituntaskan ada di roadmap F7: damage/range serangan monster masih berasal dari klien (dibatasi, tetapi belum dihitung server), validasi otoritas host untuk snapshot dunia masih perlu diperkuat, dan rate limiting/origin policy lebih lanjut belum diterapkan.

Detail hasil tes serta batasan browser/perangkat ada di `PROGRESS.md`; daftar tes ada di `tests/README.md`.


## F6 — Sistem survival

Aturan survival berada di `js/survival-core.js` dan diuji sebagai modul murni. HUD hanya menampilkan kesehatan, hidrasi, dan rasa lapar. Bar stamina dan tombol petir di HUD/touch telah disembunyikan; nilai stamina tetap disimpan, divalidasi, pulih, dan digunakan oleh mekanik lari agar save lama tetap kompatibel. Sprint tersedia melalui Shift di desktop/keyboard. Makanan tetap dapat memulihkan stamina. Save lama tanpa nilai stamina dimigrasikan menjadi 100. Daging mentah dapat dimasak di panggangan melalui proses stasiun bertimer yang tetap tersimpan dengan format F5.


## Eksplorasi F8

Dunia kini memiliki delapan pulau cerita dan delapan pulau opsional dengan bioma berbeda. Tiap pulau menyediakan tiga peti perbekalan; di multiplayer, server mengatur hadiah dan status peti agar peti yang sudah dibuka pemain lain tidak dapat diambil ulang. Posisi pohon tetap antar-load sehingga pohon yang ditebang tidak berpindah setelah simpan/muat. Detail rute, bioma, penyimpanan, dan batas pengujian ada di `F8-WORLD-EXPLORATION.md`.


## Optimasi performa F11.6

- Perangkat pointer sentuh: WebGL antialias dinonaktifkan, pixel ratio renderer maksimal 1,1, Auto maksimal Medium, shadow map aktual maksimal 1024, dan konfigurasi baru/reset memakai 45 FPS. Pengaturan Manual tetap bisa memilih preset lain, tetapi batas render mobile tetap aktif.
- Sky shader mobile memakai varian lebih ringan dengan lebih sedikit noise/fractal, hujan memakai 220 partikel dibanding 500 di desktop, dan geometri air memakai grid 40×40 dibanding 64×64. Posisi/normal/warna air dihitung dan diunggah setiap tiga frame, bukan setiap frame.
- Shadow map dibuat dengan ukuran awal 512 pada pointer sentuh dan pembaruan dinamis dibuat lebih jarang (setiap 12 tick; desktop setiap 4 tick). Shadow auto-update tetap nonaktif sehingga flag `needsUpdate` mengendalikan refresh.
- Stabilitas rakit: titik sampel buoyancy dibuat saat sel rakit ditambahkan, lalu elevasi dihitung ulang setiap 0,12 detik. Pose rakit tetap dihaluskan tiap frame.
- Animasi kosmetik avatar multiplayer diperbarui maksimal sekitar 15 kali per detik dan dilewati saat tab tersembunyi, game belum mulai, jeda, atau menu terbuka. Poll pencarian peti menjadi 250 ms dan pencarian ulang socket menjadi 750 ms; protokol/snapshot server tidak diubah.
- HUD kini hanya menampilkan HP, hidrasi, dan lapar. Bar stamina dan tombol petir dihapus dari UI; data stamina, pemulihan, validasi, mekanik sprint, dan kompatibilitas save dipertahankan. Sprint tetap dapat dipicu dengan Shift pada keyboard.
- Optimasi ini adalah pengurangan kerja CPU/GPU yang terukur lewat sumber dan tes regresi; FPS aktual belum diukur pada perangkat fisik.


## Peta, layar, dan kemudi (F11.8)
- Menemukan catatan Menara Radio di pulau pertama membuka Peta Navigasi. Penemuan langsung disimpan, termasuk save lama yang tetap kompatibel. Tombol Peta di layar dan tombol `M` pada keyboard membuka peta 16 pulau dengan penanda pemain.
- Pada rilis F11.8, tipe 31 masih berupa modul Rakit Kedua yang menyatu dengan rakit utama dan memakai pergeseran jalur horizontal. Perubahan menjadi kendaraan Perahu Kecil yang terpisah dilakukan pada F11.9.
- Resep kendaraan, kontrol naik/turun, tingkat upgrade, dan bahan bakar dijelaskan pada bagian F11.9 di bawah.
- Multiplayer: hanya host/kapten mengubah jalur. Nilai haluan `story.X` divalidasi server pada rentang -48 sampai 48 dan dikirim pada sinkronisasi berkala; save sebelum F11.8 otomatis memakai haluan tengah.
- `navigation-core.js` memuat helper pure untuk mengatur batas haluan, steering, pemetaan marker pemain, dan perhitungan jalur.
- Ikon khusus sudah tersedia untuk Atap, Balkon, Furnitur, Mesin Kapal, Workshop, Penyiram Otomatis, Gudang Panen, Roda Kemudi, dan modul Rakit Kedua.
- Uji otomatis ada di `tests/navigation-core.test.js` dan `tests/raft-navigation.test.js`. Uji visual dan performa fisik HP tetap perlu dilakukan setelah deploy.


### F11.9 — Perahu Kecil dan perbaikan tombol peta

- Bangunan tipe 31 kini menjadi Perahu Kecil dengan lambung, kursi, kendali, dan tampilan mesin pada level 3. Save F11.8 tetap kompatibel: data tipe 31 lama dimuat sebagai Perahu Kecil level 1.
- Upgrade level 2 (Perahu Diperkuat): 20 Kayu, 12 Besi Bekas, 8 Ingot Logam, dan 6 Baut; perlu riset Ingot Logam.
- Upgrade level 3 (Perahu Bermesin): 16 Ingot Logam, 10 Baut, 8 Papan Sirkuit, dan 12 Besi Bekas; perlu riset Papan Sirkuit. Mesin mengonsumsi Bahan Bakar; 2 Bahan Bakar memberi 150 detik operasi.
- Tombol Peta dipindah ke baris keempat toolbar kanan-atas untuk menghindari tumpang tindih dengan ikon kontrol. Keyboard `M` tetap berfungsi.
- Pengujian browser/HP nyata tetap perlu dilakukan untuk memeriksa tata letak, rasa kemudi, dan rendering model 3D.


## Material PBR (F11.16)
- `js/pbr-materials.js` membuat map prosedural yang dibagikan antar-material: albedo, normal, roughness, dan metalness (khusus logam). Map dibuat sekali saat halaman dimuat, bukan dibuat per objek.
- Kayu dipetakan ke preset matte/berserat; batu, tanah, kain, dan tali ke preset kasar; plastik/cat ke preset semi-matte; besi/baja ke preset metalik; kaca tetap transparan tanpa map mikro-permukaan tambahan. Air tetap memakai normal map gelombang dan roughness sendiri agar animasi air tidak tertimpa preset material.
- Preset awal: kayu 0,90/0,00; batu-kain-tali 0,95/0,00; plastik 0,45/0,02; logam 0,28/0,90; kaca 0,08/0,00 (roughness/metalness).
- Pointer sentuh memakai map 128×128; desktop 256×256. Tekstur non-warna memakai `LinearEncoding`; albedo memakai `sRGBEncoding`. Map `aoMap` tidak dipaksakan karena mesh lama tidak menjamin UV channel kedua.
- API debug: `RaftPBR.getSettings()`, `RaftPBR.getStats()`, dan `RaftPBR.setCategory('metal', { roughness: 0.35, metalness: 0.82 })`. Pengaturan kategori disimpan terpisah dari save dunia.
- Ini adalah tekstur prosedural ringan, bukan paket scan PBR fotorealistik dari aset eksternal. Dampak visual/FPS tetap perlu diuji di browser dan GPU nyata.
