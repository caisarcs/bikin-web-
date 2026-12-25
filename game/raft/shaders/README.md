# shaders/ (Raft)

Shader disimpan sebagai file `.js` yang berisi kode GLSL dalam string. Keputusan: `.js` dulu, dibuat mudah dipisah menjadi `.glsl` nanti.

Aturan supaya mudah dipecah menjadi `.glsl`:
- Satu shader satu file (mis. `sky.js`), isinya hanya GLSL murni di dalam template literal, **tanpa** interpolasi `${...}`.
- Variasi dilakukan lewat `#define` (opsi `defines` pada ShaderMaterial), bukan dengan menyusun string di JS.
- Tiap file mendaftar ke objek global: `window.RAFT_SHADERS['nama.vert'] = \`...\`;` dan `window.RAFT_SHADERS['nama.frag'] = \`...\`;`
- Dimuat lewat tag `<script>` sebelum `js/raft.js`, jadi tidak ada fetch async saat game mulai.

Memisah ke `.glsl` nanti: pindahkan isi tiap string ke `nama.vert.glsl` / `nama.frag.glsl` dan muat sebelum game mulai (fetch atau bundler). Kode GLSL-nya tidak perlu diubah.

Status: folder dibuat di F0 dan belum berisi shader. Shader langit masih berada di `js/raft.js`; rencana dipindah di F1.
