# Raft — Catatan Render F11.7

- Shadow: light dan target mengikuti pemain, posisi shadow camera di-snap ke kelipatan texel, bias dan frustum disetel untuk mencegah shimmering/clipping.
- Reflection: environment cubemap dekat permukaan air, water mesh dikecualikan selama capture, cubemap langsung dipasang ke material air. Capture dibatasi 96/128 px pada mobile dan interval 6 detik. Render target dipulihkan pada semua jalur error.
- Resolusi mobile: batas pixel ratio maksimum 1.75x; adaptive floor 0.85x; DPR/resolution pilihan pengguna tetap menjadi pembatas.
- FPS default mobile 60; konfigurasi default lama F11.6 Auto/Medium 45 FPS dimigrasikan, custom setting dipertahankan.
- Water grid mobile 32×32.
- Refleksi adalah environment cubemap, bukan SSR.

Tes otomatis memeriksa helper pixel ratio, adaptive floor, snap shadow, ukuran cubemap, render-target restoration, serta seluruh suite proyek. Benchmark pada perangkat fisik belum dilakukan.
