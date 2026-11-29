// Server situs + multiplayer Raft.
// Jalankan: npm install && npm start  ->  http://localhost:3000
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');

const ROOT = __dirname;
const PORT = +process.env.PORT || 3000;
const MAX = +process.env.MAX_PLAYERS || 8;
const HIDDEN = new Set(['server.js', 'package.json', 'package-lock.json', 'node_modules']);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.pdf': 'application/pdf', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.zip': 'application/zip'
};

function resolve(url) {
  let p;
  try { p = decodeURIComponent(url.split('?')[0].split('#')[0]); } catch (_) { return null; }
  if (p.includes('\0')) return null;
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return null; // cegah ../
  const rel = path.relative(ROOT, file).split(path.sep);
  if (rel.some(s => s.startsWith('.') || HIDDEN.has(s))) return null;   // sembunyikan file server
  return file;
}

const srv = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (req.url.split('?')[0] === '/health') return res.end('ok');
  const file = resolve(req.url);
  if (!file) { res.writeHead(404); return res.end('Tidak ditemukan'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Tidak ditemukan'); }
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (path.basename(file) === 'raft.html') { // aktifkan multiplayer hanya di halaman Raft
      return fs.readFile(file, 'utf8', (e, html) => {
        if (e) { res.writeHead(500); return res.end('Gagal membaca raft.html'); }
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
        res.end(req.method === 'HEAD' ? undefined : html.replace('<head>', '<head><script>window.MP=1</script>'));
      });
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});

// ===== multiplayer Raft (WebSocket) =====
const wss = new WebSocketServer({ server: srv, maxPayload: 2048 });
let nextId = 1;
const clients = new Map();
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const broadcast = (o, except) => clients.forEach(w => { if (w !== except) send(w, o); });
const num = v => (Number.isFinite(+v) ? Math.max(-5000, Math.min(5000, +v)) : 0);
const clean = (s, n) => String(s).replace(/[\u0000-\u001f]/g, '').slice(0, n).trim();

wss.on('connection', ws => {
  if (clients.size >= MAX) { send(ws, { t: 'c', n: 'Server', m: 'Server penuh.' }); return ws.close(); }
  const id = nextId++;
  Object.assign(ws, { id, n: 'Pemain ' + id, s: null, last: 0, alive: true });
  clients.set(id, ws);
  send(ws, { t: 'hi', id, n: ws.n, o: [...clients.values()].filter(w => w !== ws && w.s).map(w => w.s) });
  broadcast({ t: 'c', n: 'Server', m: ws.n + ' bergabung.' }, ws);

  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (_) { return; }
    const now = Date.now();
    if (m.t === 's') {                       // posisi, maksimal ~20 kali per detik
      if (now - ws.last < 50) return;
      ws.last = now;
      ws.s = { t: 'p', id, n: ws.n, x: num(m.x), y: num(m.y), z: num(m.z), r: num(m.r) };
      broadcast(ws.s, ws);
    } else if (m.t === 'c' && typeof m.m === 'string') {   // chat
      const text = clean(m.m, 120);
      if (text) broadcast({ t: 'c', n: ws.n, m: text });
    } else if (m.t === 'n' && typeof m.n === 'string') {   // ganti nama
      const name = clean(m.n, 16);
      if (name) ws.n = name;
    }
  });
  ws.on('close', () => { clients.delete(id); broadcast({ t: 'q', id }); });
  ws.on('error', () => {});
});

setInterval(() => clients.forEach(w => {   // putus koneksi yang sudah mati
  if (!w.alive) return w.terminate();
  w.alive = false; w.ping();
}), 30000);

srv.listen(PORT, () => console.log('Situs + multiplayer berjalan di http://localhost:' + PORT));
