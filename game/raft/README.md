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
│   ├── shader-preloader.js precompile shader/refleksi dan gerbang loop render awal
│   └── raft.js            game utama
├── assets/vendor/three.r128.min.js   (lokal; fallback CDN lewat three-fallback.js)
└── shaders/sky.js         GLSL langit desktop + mobile dan awan berbasis cuaca
```

## URL dan routing (index.js)
- `/game/raft/` dan `/game/raft/index.html`: halaman game; server menyuntikkan `window.MP=1` (multiplayer aktif).
- `/game/raft/raft.html`, `/game/raft`, `/raft.html`: 302 ke `/game/raft/`, query string ikut (mis. `?mp=wss://host`).
- Tanpa server Node.js (hosting statis): mode lokal, multiplayer nonaktif.

## Urutan script (index.html)
`three.r128.min.js` → `three-fallback.js` → `core.js` → modul item/world → `graphics-core.js` → `pbr-core.js` → `graphics.js` → `navigation-core.js` → `raft-admin-core.js` → `hazard-core.js` → state/shark/tree/foliage core → `shaders/sky.js` → `shader-preloader.js` → `raft-optimization-core.js` → `render-lod-core.js` → `raft.js`

## Login, akun pemain, dan admin (F11.38)

- Multiplayer Raft mewajibkan akun dengan username dan password. Password disimpan sebagai hash scrypt; cookie sesi `raft_session` bersifat HttpOnly dan SameSite=Strict.
- Akun admin awal: `admin` / `admin`. Saat login pertama, ganti password dengan password baru minimal 10 karakter. Selama belum diganti, akun belum boleh bergabung ke WebSocket.
- Untuk deployment publik, set `RAFT_ADMIN_PASSWORD` pada environment server sebelum startup (10–128 karakter) supaya admin dibuat menggunakan password yang dikonfigurasi.
- Pemain dapat membuat akun sendiri melalui tombol Daftar. Nama `admin` dicadangkan.
- Admin memiliki panel terbang: tekan `U` untuk hidup/matikan, WASD/joystick bergerak, `Space` naik, `Shift` turun. Kecepatan terbang 3× kecepatan jalan normal. NPC/fauna dan hiu tidak memilih admin sebagai target serangan.
- Sesi aktif disimpan di memori proses; login ulang diperlukan setelah server restart.

## Awan cuaca dan loading shader (F11.19)
- Shader langit membaca nilai cuaca yang sudah dihaluskan: cloud coverage, rain, fog, dan wind. Langit desktop memakai FBM; shader kualitas rendah/touch memakai value-noise satu octave agar awan tetap terlihat dengan biaya lebih kecil.
- Cuaca Cerah, Berawan, Hujan, Badai, dan Berkabut tetap memakai jadwal/state yang lama. Fitur ini mengubah tampilan awan, bukan otoritas cuaca multiplayer.
- Overlay loading tampil sejak halaman dibuka. Sebelum loop gameplay dimulai, preloader menyiapkan refleksi kubus bila preset mengaktifkannya, memanggil `WebGLRenderer.compile(scene, camera)` dari Three.js r128, memeriksa diagnosa program, lalu melakukan satu render pemanasan. Jika kompilasi gagal, loading tetap terbuka dan tombol Coba Lagi tersedia.
- Ini mengurangi compile/capture pada frame awal permainan, bukan jaminan tanpa stutter untuk aset atau objek yang baru dibuat kemudian. Shader GPU dan FPS HP tetap perlu dites pada perangkat nyata.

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
- Jarak pandang dunia tidak dibatasi slider atau cutoff jarak; objek tetap dapat digambar sejauh kamera melihatnya. Frustum culling, LOD geometri, dan pengurangan frekuensi animasi tetap aktif. Shadow distance internal masih menggunakan LOD tetap. Fitur visual lanjutan seperti anti-aliasing, ambient occlusion, volumetric, dan master post-processing masih bertahap.
- API: `RAFT.graphics` → `attach, apply, setProfile, setPreset, setCustom, setFps, reset, state, stats, gate, frame, idle, shadowsOn, disposeTree, ui`.

### F11.32 — Jangkauan dunia tanpa slider dan optimalisasi LOD
- Pengaturan/API `renderDistance` dihapus. Konfigurasi `rakit_gfx2` sekarang v4; data v2/v3 dimigrasikan dan field jarak lama diabaikan.
- Kamera memakai far plane dan jarak render yang dikendalikan profil grafis. Kepulauan eksplorasi dihasilkan dari grid koordinat + seed dan di-stream hanya di sekitar rakit; island LOD/frustum culling mengendalikan objek yang digambar.
- Jarak masih dipakai untuk menurunkan detail pohon, memperjarang animasi objek jauh, dan menghemat shadow map. Objek jauh tetap hadir dengan detail/efek yang lebih ringan.
- Sinkronisasi item-drop server tetap memakai interest radius 82 unit dan maksimal 48 drop per snapshot. Ini batas replikasi jaringan, bukan render distance GPU; mengirim semua drop global ke semua klien akan menambah beban jaringan.
- Frustum helper memperbarui matriks kamera berkala, sementara `getWorldPosition()` Three.js r128 memperbarui rantai transform objek yang diperlukan. Tidak ada traversal matriks global tambahan pada setiap pemeriksaan culling.

## Penyimpanan browser (localStorage)
`rakit_gfx2` (JSON `{v:4,profile,preset,fps,custom}`); konfigurasi versi 2 dan 3 dimigrasikan ke format v4 dengan profil/preset/FPS/Kustom yang kompatibel, sementara kunci render distance lama diabaikan. `rakit_gfx` dan `rakit_k2` (format lama) juga dimigrasikan ke Manual dan tidak dihapus. Kunci lain: `rakit_pro`, `rakit_survival_save_v1`.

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

Dunia memiliki delapan pulau cerita sebagai jalur kampanye dan kepulauan eksplorasi procedural tanpa katalog tetap. Pulau eksplorasi diturunkan dari koordinat grid dan seed bersama; bentuk, biome, pohon, batu, flora interaktif, rumput, semak, serta rumput pantai dibangkitkan deterministik dari luas daratan, noise habitat, elevasi, dan kepadatan biome. Pulau dekat rakit di-stream, pulau jauh dilepas dari scene, dan slot panen tersimpan di server berdasarkan ID koordinat yang stabil. Batas koordinat numerik didokumentasikan di `F11.49-VERIFICATION.txt`.


## Optimasi performa F11.6

- Perangkat pointer sentuh: WebGL antialias dinonaktifkan, pixel ratio renderer maksimal 1,1, Auto maksimal Medium, shadow map aktual maksimal 1024, dan konfigurasi baru/reset memakai 45 FPS. Pengaturan Manual tetap bisa memilih preset lain, tetapi batas render mobile tetap aktif.
- Sky shader mobile memakai varian lebih ringan dengan lebih sedikit noise/fractal, hujan memakai 220 partikel dibanding 500 di desktop, dan geometri air memakai grid 40×40 dibanding 64×64. Posisi/normal/warna air dihitung dan diunggah setiap tiga frame, bukan setiap frame.
- Shadow map dibuat dengan ukuran awal 512 pada pointer sentuh dan pembaruan dinamis dibuat lebih jarang (setiap 12 tick; desktop setiap 4 tick). Shadow auto-update tetap nonaktif sehingga flag `needsUpdate` mengendalikan refresh.
- Stabilitas rakit: titik sampel buoyancy dibuat saat sel rakit ditambahkan, lalu elevasi dihitung ulang setiap 0,12 detik. Pose rakit tetap dihaluskan tiap frame.
- Animasi kosmetik avatar multiplayer diperbarui maksimal sekitar 15 kali per detik dan dilewati saat tab tersembunyi, game belum mulai, jeda, atau menu terbuka. Poll pencarian peti menjadi 250 ms dan pencarian ulang socket menjadi 750 ms; protokol/snapshot server tidak diubah.
- HUD kini hanya menampilkan HP, hidrasi, dan lapar. Bar stamina dan tombol petir dihapus dari UI; data stamina, pemulihan, validasi, mekanik sprint, dan kompatibilitas save dipertahankan. Sprint tetap dapat dipicu dengan Shift pada keyboard.
- Optimasi ini adalah pengurangan kerja CPU/GPU yang terukur lewat sumber dan tes regresi; FPS aktual belum diukur pada perangkat fisik.


## Peta, layar, dan kemudi (F11.8)
- Menemukan catatan Menara Radio di pulau pertama membuka Peta Navigasi. Penemuan langsung disimpan, termasuk save lama yang tetap kompatibel. Tombol Peta di layar dan tombol `M` pada keyboard membuka peta area sekitar pemain. Peta menampilkan pulau cerita dan pulau procedural yang dihitung dari seed/koordinat di sekitar rakit; katalog cerita bukan batas jumlah pulau eksplorasi.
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


## Log error dan diagnostik (F11.16)
- Tombol **LOG DIAGNOSTIK RAFT** di dalam menu **Pengaturan** membuka panel diagnostik. Panel menyediakan **Salin semua log** dan **Ekspor JSON**; layar error otomatis juga menyediakan **Salin error** untuk menyalin pesan serta stack trace. Clipboard memakai API browser dengan fallback textarea untuk HTTP/non-secure context.
- Merekam `console.error`, `console.warn`, JavaScript runtime error, promise rejection yang tidak tertangani, kegagalan memuat resource, kehilangan/pemulihan WebGL context, dan perubahan status jaringan.
- Log disimpan lokal di browser pada `localStorage` (maksimal 250 entri); tidak dikirim otomatis ke server.
- **Ekspor JSON** mengunduh log beserta waktu, kategori, sumber halaman, dan stack trace yang tersedia. Data sensitif pada nama field umum seperti token/password/authorization disamarkan.
- **Hapus log** membersihkan riwayat lokal. Log tetap bisa disimpan di memori selama sesi bila penyimpanan browser diblokir; panel menampilkan peringatan jika penyimpanan lokal gagal.
- Fitur ini membantu menemukan sumber masalah, tetapi tidak menangkap crash perangkat/OS atau seluruh kegagalan GPU yang tidak dilaporkan browser.

## Visual obor, pencahayaan, dan vegetasi (F11.23)
- Obor memakai cahaya kuning keemasan dengan inti api hangat dan flicker halus. Intensitas dinamis siang/malam tetap dipertahankan.
- Matahari mendapat warmth yang berubah menurut waktu/cuaca, area teduh mendapat fill yang lebih dingin, dan color grading ringan aktif pada preset Medium (termasuk Auto di perangkat sentuh). Shadow lembut mengikuti tingkat grafis; perangkat sentuh tetap dibatasi shadow map 1024.
- Pohon pulau memakai pelepah bercabang dengan banyak anak daun. Rerumputan dan semak dekoratif ditambahkan secara deterministik menggunakan `InstancedMesh`; flora interaktif diperinci tanpa mengubah slot atau data panen.
- Loading screen memanaskan geometri, material, tekstur, dan shader dari seluruh objek yang sudah ada pada scene, termasuk grup pulau yang sedang tersembunyi, sebelum render loop gameplay dimulai. Aset bangunan yang baru dibuat setelah permainan berjalan tetap dibuat saat dibutuhkan.
- Tes otomatis terkait ada di `tests/raft-visual-upgrade-preload.test.js` dan `tests/raft-shader-preloader.test.js`. Pengujian GPU/browser/HP nyata tetap diperlukan setelah deploy.


## Refleksi air dan perbaikan fauna (F11.24)
- Refleksi air menggunakan planar reflection beresolusi adaptif dengan kamera cermin, proyeksi near-plane untuk memotong objek bawah air, distorsi normal gelombang, dan Fresnel ringan. Capture di-throttle dan hanya aktif selama gameplay berjalan; loading screen melakukan satu warm-up capture jika refleksi aktif.
- Error `accent is not defined` pada pembuatan kepiting/lobster/iguana diperbaiki dengan material aksen pada ruang lingkup factory model. Tes regresi menguji langsung pembuatan ketiga model tersebut.
- `graphics-core.js` memuat helper shader refleksi yang diuji langsung pada `THREE.ShaderLib.standard` dari vendor Three.js r128. Tes regresi mencakup kamera cermin, proyeksi clipping, ukuran target portrait/landscape, dan pemulihan status render target/viewport.

- Pengujian GPU/browser/HP nyata tetap perlu dilakukan setelah deploy; bila perangkat kewalahan, gunakan preset grafis Low atau matikan Refleksi di menu grafis.
