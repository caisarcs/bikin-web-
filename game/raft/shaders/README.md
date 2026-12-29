# shaders/ (Raft)

Shader disimpan sebagai file `.js` berisi kode GLSL murni di dalam template literal. File melakukan registrasi ke `window.RAFT_SHADERS`; tidak ada interpolasi `${...}` atau pembuatan source GLSL secara dinamis.

Aturan: 
- Satu shader satu file (contoh: `sky.js`).
- File hanya mendaftarkan source GLSL: `window.RAFT_SHADERS['nama.vert']` dan `window.RAFT_SHADERS['nama.frag']`.
- Variasi kualitas menggunakan preprocessor `#if` / `#define` dan properti `defines` pada `THREE.ShaderMaterial`, bukan interpolasi JavaScript.
- Setiap file shader dimuat melalui tag `<script>` sebelum `js/raft.js`; game tidak menunggu `fetch` saat startup.

## Status F1 + F11.19

Shader langit berada di `shaders/sky.js`. Sumber vertex dan fragment terdaftar sebagai `sky.vert` dan `sky.frag`. Perbedaan jalur mobile/coarse dan desktop dipilih lewat `RAFT_SKY_LOW` serta jumlah langkah noise `FBN` dari `ShaderMaterial.defines`.

Uniform cuaca yang dipakai: `cv` (cakupan awan), `rn` (intensitas hujan), `fg` (kabut), dan `ws` (kecepatan angin). Cabang `RAFT_SKY_LOW` menggunakan value-noise satu octave; cabang desktop menggunakan FBM. Nilai berasal dari interpolasi `wea` yang sudah ada sehingga transisi weather tetap mulus tanpa menyusun ulang source shader.

`js/shader-preloader.js` menunggu overlay tampil, melakukan warmup refleksi awal bila preset memakainya, memanggil `renderer.compile(scene, camera)`, memeriksa diagnosa shader r128, dan melakukan satu render pemanasan. Loop utama baru dimulai setelah tahap itu sukses. API `compileAsync` tidak digunakan karena tidak tersedia pada Three.js r128.

## Pemisahan ke `.glsl` nanti

Pindahkan isi tiap template literal ke `sky.vert.glsl` dan `sky.frag.glsl`, lalu muat sebelum game mulai dengan bundler atau loader sinkron/build-time. Isi GLSL, nama registry, dan defines tidak perlu diubah; hanya cara memasok string-nya yang berubah.
