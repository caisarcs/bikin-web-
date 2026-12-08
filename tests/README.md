# tests

- `graphics-core.test.js` — tes unit logika murni sistem grafis, tanpa dependensi: `node tests/graphics-core.test.js` (103 pemeriksaan).
- `browser/` — skrip integrasi. Dependensi **tidak** dipasang di proyek; pasang di folder sementara:
  `mkdir /tmp/browser && cd /tmp/browser && npm init -y && npm i puppeteer-core@23 @sparticuz/chromium@131 ws@8`,
  lalu jalankan dengan `NODE_PATH=/tmp/browser/node_modules node tests/browser/<skrip>` (butuh `mkdir -p /tmp/shots`).
  - `f0-test.js` — rute lama/baru, aset, protokol WebSocket multiplayer (2 klien). `HTTP_ONLY=1` = hanya bagian ini. Server Node proyek di `127.0.0.1:3998`.
  - `f1-test.js A|B` — integrasi grafis di browser: A = error vs baseline, semua preset, panel Kustom, penyimpanan, migrasi; B = FPS limit, dispose, multiplayer klien game nyata, adaptif, kebocoran, layar sentuh. Env: `RAFT_URL`, `RAFT_WS`, `SMOKE=1`.
  - `f1-hud.js` — HUD dan panel: overlap dan terpotong pada 5 skenario layar.
  - `f1-mini.js` — scene mini r128: pantulan cube, kompilasi shader bump+env+soft shadow, dispose di resource GPU.
- Catatan: Chromium headless memakai SwiftShader (renderer software, 1 core). Hasilnya **bukan** performa GPU. Server statis Python hanya tambahan (baseline dan skenario lokal).
