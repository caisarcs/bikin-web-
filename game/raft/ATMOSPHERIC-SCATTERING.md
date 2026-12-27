# Raft Atmospheric Scattering — F11.17

## Ringkasan
Atmosfer langit Raft memakai model analitik single-scattering di fragment shader skydome (Three.js r128 / WebGL GLSL ES 1.00). Implementasi sengaja tidak memakai post-processing raymarch volume atau render target tambahan, sehingga masih cocok dengan pipeline lama dan tidak menambah pass render per frame.

## Komponen visual

1. **Rayleigh scattering** — fungsi fase `3 / (16π) × (1 + cos²θ)`, dengan koefisien warna pendek gelombang lebih kuat. Membentuk langit biru dan transisi warna saat matahari rendah.
2. **Mie / aerosol scattering** — fase Henyey–Greenstein dengan anisotropy `g` yang bergantung kualitas. Forward-scattering membentuk aureole/halo di sekitar matahari; turbidity naik ketika awan, hujan, kabut, atau angin meningkat.
3. **Optical depth dan extinction** — pendekatan air-mass rasional membatasi lintasan pandang dan lintasan matahari dekat horizon. Transmittance mengurangi energi warna latar dan direct sun saat lintasan atmosfer semakin panjang.
4. **Twilight dan solar disc** — solar elevation mendorong warna jingga/merah fajar dan senja. Piringan matahari memakai fade terhadap horizon dan limb-darkening ringan.
5. **Night sky** — piringan/halo bulan, bintang, aurora, dan gradien malam tetap menjadi bagian shader yang sudah ada.
6. **Cloud illumination** — lapisan awan prosedural yang telah ada tetap dipakai; warna awan mendapat kontribusi horizon/sunlight, sementara cloud cover ikut menaikkan aerosol turbidity.
7. **Aerial perspective** — `THREE.FogExp2` memakai fog density dinamis dari kabut, cloud cover, hujan, dan haze. Warna fog diikuti warna horizon langit; bawah air tetap menggunakan fog khusus bawah laut.
8. **Air-to-water consistency** — sky shader tetap berada di scene utama sehingga ikut masuk ke cube-camera reflection air saat refleksi diaktifkan.

## Kualitas

| Profil | Kualitas | Biaya relatif |
|---|---|---|
| Very Low | Basic | paling ringan; gradien langit dasar dan elemen cuaca inti |
| Low / Medium | Low | Rayleigh + Mie sederhana |
| High | High | hamburan analitik penuh, extinction, haze, halo dan moon/sun disc |
| Extreme | Ultra | anisotropy tertinggi dan pendekatan multiple-scattering tambahan |
| Kustom | Basic / Low / High / Ultra | dapat dipilih manual di bagian Atmosfer (Rayleigh + Mie) |

Nilai kualitas dipasang sebagai uniform shader tanpa compile ulang ketika preset diganti.

## Model waktu/cuaca
`atmosphere-core.js` menghitung turbidity aerosol, solar air mass, sunlight visibility, twilight, sun transmission, anisotropy, dan fog density dari solar elevation serta cuaca. `raft.js` mengirim hasilnya ke uniform dan pencahayaan matahari pada update waktu dunia. `atmosphere-core.test.js` menguji monotonicity, bounds, fase hamburan, perbedaan siang/malam, dan efek cuaca.

## Batas fisik dan verifikasi

- Ini adalah **hamburan atmosfer analitik yang disederhanakan**, bukan simulasi multi-order spectral scattering, volumetric ray marching, cloud shadow volumetrik, atau model atmosfer planet terkalibrasi. Ultra menambahkan pendekatan multiple-scattering murah, bukan solusi fisika penuh.
- Shader menggunakan koefisien RGB empiris yang dipilih agar cocok dengan tone mapping ACES dan palet Raft. Atmosfer bukan HDR spectral pipeline.
- `FogExp2` adalah aerial-perspective approximation untuk objek dunia; tidak menghitung raymarch per-pixel dari setiap objek.
- Tes otomatis memverifikasi fungsi matematika dan kontrak integrasi shader, tidak membuktikan compiler driver GPU, hasil artistik, FPS, atau tampilan perangkat nyata.
- Visual browser, perangkat Android/Mali, dan benchmark GPU harus diuji di perangkat pengguna sebelum menyatakan performa atau warna final tervalidasi.

## Rollback
Checkpoint sumber sebelum F11.17: `backup/f11.17-20261227-atmosphere-baseline/`. Jalankan `bash backup/f11.17-20261227-atmosphere-baseline/rollback-f11.17-atmosphere.sh` dari root proyek untuk memulihkan file yang berubah. Data save dan `node_modules/` tidak disentuh.

Rollback juga memulihkan `package.json`, konfigurasi graphics, shader sky, daftar script HTML, tes migrasi profil, dan `PROGRESS.md` dari checkpoint sebelum F11.17.
