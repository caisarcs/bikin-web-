// Server situs + multiplayer Raft.  MAIN_FILE = index.js
// WebSocket ditulis manual (tanpa paket "ws"), jadi cukup dependency express yang sudah ada.
const express = require('express'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const app = express(), PUB = path.join(__dirname, 'public'), GAME = path.join(__dirname, 'game'), DATA = path.join(__dirname, 'data');
const PORT = Number(process.env.PORT) || 3000, HOST = '0.0.0.0', MAXP = +process.env.MAX_PLAYERS || 8, MAXF = 1.5e6;

// ===== penyimpanan (folder data/, tidak bisa diunduh dari browser) =====
fs.mkdirSync(DATA, { recursive: true });
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (_) { return d; } };
const SCHEMA = 1;   // versi skema data/world.json: { v, w: rakit, s: pelayaran }
const players = rd('players.json', {}), world = rd('world.json', { v: SCHEMA, w: null, s: null });
if (!world || typeof world !== 'object') throw new Error('world.json rusak');
world.v = SCHEMA; if (world.w === undefined) world.w = null; if (world.s === undefined) world.s = null;
let tm = 0;
const flush = () => { tm = 0; for (const [f, o] of [['players.json', players], ['world.json', world]]) { const p = path.join(DATA, f); fs.writeFile(p + '.tmp', JSON.stringify(o), e => { if (!e) fs.rename(p + '.tmp', p, () => {}); }); } };
const save = () => { tm = tm || setTimeout(flush, 4000); };
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { flush(); setTimeout(() => process.exit(0), 400); });
const ck = h => Object.fromEntries(String(h || '').split(';').map(s => s.trim().split('=')).filter(a => a[0]).map(a => [a[0], a.slice(1).join('=')]));
const okId = s => /^[a-f0-9]{24}$/.test(s || '');
// validasi bentuk rakit dari klien (batasi ukuran & tipe agar data dunia tidak bisa dirusak)
const okRaft = w => w && typeof w === 'object' && !Array.isArray(w)
  && Array.isArray(w.cells) && w.cells.length > 0 && w.cells.length <= 400 && w.cells.every(c => typeof c === 'string' && /^-?\d{1,3},-?\d{1,3}$/.test(c))
  && Array.isArray(w.props) && w.props.length <= 1500 && w.props.every(p => p && typeof p === 'object' && Number.isFinite(+p.x) && Number.isFinite(+p.z))
  && (w.floors === undefined || (Array.isArray(w.floors) && w.floors.length <= 800))
  && (w.fences === undefined || (Array.isArray(w.fences) && w.fences.length <= 1600))
  && JSON.stringify(w).length < 1e6;

// ===== HTTP =====
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (/^\/(server\.js|package(-lock)?\.json)$/i.test(req.path)) return res.sendStatus(404);
  if (!okId(ck(req.headers.cookie).rid)) res.cookie('rid', crypto.randomBytes(12).toString('hex'), { maxAge: 31536e6, httpOnly: true, sameSite: 'lax' });
  next();
});
// Mini-game dipisah dari public/ agar tiap game punya folder dan aset sendiri.
// URL lama tetap didukung sebagai alias untuk tautan/bookmark yang sudah ada.
// Raft: halaman utama = game/raft/index.html (URL: /game/raft/). Server menyuntikkan window.MP=1
// agar multiplayer aktif; tanpa server (hosting statis) game berjalan dalam mode lokal.
const sendRaft = (_req, res) => fs.readFile(path.join(GAME, 'raft', 'index.html'), 'utf8', (e, h) => {
  if (e) return res.sendStatus(500);
  res.set('Cache-Control', 'no-cache').type('html').send(h.replace(/<head[^>]*>/i, m => m + '<script>window.MP=1</script>'));
});
// Alias lama -> halaman baru. Query string (mis. ?mp=wss://...) ikut dibawa.
const toRaft = (req, res) => { const i = req.originalUrl.indexOf('?'); res.redirect(302, '/game/raft/' + (i >= 0 ? req.originalUrl.slice(i) : '')); };
app.get('/raft.html', toRaft);
app.get('/game/raft/raft.html', toRaft);
app.get('/game/raft', (req, res) => req.path.endsWith('/') ? sendRaft(req, res) : toRaft(req, res));
app.get('/game/raft/index.html', sendRaft);
app.get('/catur.html', (_req, res) => res.redirect(302, '/game/catur/catur.html'));
app.use('/game', express.static(GAME));
app.use('/assets', express.static(path.join(PUB, 'assets')));
app.use(express.static(PUB));
app.get('/', (_req, res) => res.sendFile(path.join(PUB, 'index.html')));
const server = app.listen(PORT, HOST, () => console.log(`KiosPanel + Raft multiplayer berjalan di ${HOST}:${PORT}`));

// ===== monster pulau =====
// hp/damage disetel terhadap senjata: parang 14, tombak 20, kapak 26, tombak besi 34, panah 18/30
const MT = {
  crab:  { n: 'Kepiting Kelapa', e: '🦀', hp: 45,  d: 6,  sp: 2.4, c: 0xd0562f, sc: .7,  dr: { daging: [1, 1] } },
  boar:  { n: 'Babi Hutan',      e: '🐗', hp: 90,  d: 10, sp: 3.4, c: 0x7a5233, sc: 1,   dr: { daging: [2, 3], kulit: [1, 1] } },
  scorp: { n: 'Kalajengking',    e: '🦂', hp: 110, d: 13, sp: 3,   c: 0x9a7b1f, sc: .9,  dr: { daging: [1, 2], kulit: [0, 1] } },
  bear:  { n: 'Beruang',         e: '🐻', hp: 260, d: 24, sp: 3.8, c: 0x4b3a2e, sc: 1.6, dr: { daging: [4, 6], kulit: [2, 3] } }
};
const MTC = Object.fromEntries(Object.entries(MT).map(([k, v]) => [k, { n: v.n, e: v.e, hp: v.hp, c: v.c, sc: v.sc }]));
const ISR = [30, 32, 34, 34, 36, 34, 36, 34];   // radius tiap pulau (sama dengan di game/raft/js/raft.js)
const SP = [['crab', 'crab'], ['crab', 'crab', 'boar'], ['boar', 'boar', 'crab'], ['boar', 'boar', 'scorp'],
  ['scorp', 'scorp', 'boar', 'bear'], ['scorp', 'scorp', 'bear'], ['bear', 'bear', 'scorp', 'scorp'], []];
let mid = 1;
const mons = SP.map((l, i) => l.map((ty, k) => { const a = k * 2.4 + i, r = ISR[i] * .28, x = Math.cos(a) * r, z = Math.sin(a) * r;
  return { id: mid++, ty, hx: x, hz: z, x, z, hp: MT[ty].hp, ry: 0, cd: 0, rt: 0, tx: x, tz: z, wt: 0, tg: 0 }; }));

// ===== WebSocket manual =====
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
let nid = 1;
const cl = new Map();
const num = v => (Number.isFinite(+v) ? Math.max(-5000, Math.min(5000, +v)) : 0);
const clean = (s, n) => String(s).replace(/[\u0000-\u001f]/g, '').slice(0, n).trim();
function frame(str) {
  const b = Buffer.from(str), n = b.length; let h;
  if (n < 126) h = Buffer.from([0x81, n]);
  else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(n, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([h, b]);
}
const ok = c => !c.s.destroyed && c.s.writableLength < 2e6;
const tx = (c, o) => { if (ok(c)) c.s.write(frame(JSON.stringify(o))); };
const bc = (o, ex) => { const f = frame(JSON.stringify(o)); cl.forEach(c => { if (c !== ex && c.j && ok(c)) c.s.write(f); }); };

server.on('upgrade', (req, s) => {
  const k = req.headers['sec-websocket-key'], uid = ck(req.headers.cookie).rid;
  if (!k || String(req.headers.upgrade).toLowerCase() !== 'websocket' || !okId(uid)) return s.destroy();
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
    crypto.createHash('sha1').update(k + GUID).digest('base64') + '\r\n\r\n');
  const c = { id: nid++, uid, s, buf: Buffer.alloc(0), alive: 1, j: 0, n: '', x: 0, y: 0, z: 0, r: 0, il: null, lp: 0, lh: 0, fr: null };
  cl.set(c.id, c); s.setNoDelay(true);
  s.on('data', d => onData(c, d)); s.on('error', () => {});
  s.on('close', () => { cl.delete(c.id); if (c.j) { bc({ t: 'q', id: c.id }); bc({ t: 'c', n: 'Server', m: c.n + ' keluar.' }); } });
});

function onData(c, d) {
  c.alive = 1; c.buf = Buffer.concat([c.buf, d]);
  for (;;) {
    const b = c.buf; if (b.length < 2) return;
    let n = b[1] & 127, o = 2;
    if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); o = 4; }
    else if (n === 127) { if (b.length < 10) return; const big = b.readBigUInt64BE(2); if (big > BigInt(MAXF)) return c.s.destroy(); n = Number(big); o = 10; }
    if (n > MAXF) return c.s.destroy();
    const mk = (b[1] & 128) ? 4 : 0;
    if (b.length < o + mk + n) return;
    const mask = mk ? b.subarray(o, o + 4) : null, p = Buffer.from(b.subarray(o + mk, o + mk + n));
    if (mask) for (let i = 0; i < n; i++) p[i] ^= mask[i & 3];
    c.buf = b.subarray(o + mk + n);
    const op = b[0] & 15, fin = b[0] & 128;
    if (op === 8) { c.s.end(Buffer.from([0x88, 0])); return; }
    if (op === 9) c.s.write(Buffer.from([0x8a, 0]));
    else if (op === 1 || op === 0) {
      c.fr = op === 1 ? [p] : (c.fr || []).concat([p]);
      if (c.fr.length > 8) return c.s.destroy();
      if (fin) { const t = Buffer.concat(c.fr).toString(); c.fr = null; msg(c, t); }
    }
  }
}

function join(c, m) {
  if (c.j) return;
  let p = players[c.uid];
  if (!p || !p.n) {                                   // pemain baru: harus membuat nama
    const n = clean(m.n || '', 16);
    if (!n) return tx(c, { t: 'w', need: 1 });
    if (n.length < 2 || !/^[\p{L}\p{N} _.-]+$/u.test(n)) return tx(c, { t: 'e', m: 'Nama hanya huruf/angka, 2-16 karakter.' });
    if (Object.values(players).some(q => q.n && q.n.toLowerCase() === n.toLowerCase())) return tx(c, { t: 'e', m: 'Nama itu sudah dipakai pemain lain.' });
    p = players[c.uid] = { n, me: null }; save();
  }
  cl.forEach(o => { if (o.uid === c.uid && o !== c) o.s.destroy(); });   // satu akun = satu sesi
  if ([...cl.values()].filter(o => o.j && o.uid !== c.uid).length >= MAXP) return tx(c, { t: 'e', m: 'Server penuh.' });
  c.n = p.n; c.j = 1;
  tx(c, { t: 'w', id: c.id, n: c.n, me: p.me, w: world.w, s: world.s, mt: MTC, vc: [...cl.values()].filter(o => o.j && o.vc).map(o => o.id) });
  tx(c, { t: 'hi', id: c.id, n: c.n, o: [...cl.values()].filter(o => o !== c && o.j).map(o => ({ t: 'p', id: o.id, n: o.n, x: o.x, y: o.y, z: o.z, r: o.r })) });
  bc({ t: 'c', n: 'Server', m: c.n + ' bergabung.' }, c);
}

function msg(c, t) {
  let m; try { m = JSON.parse(t); } catch (_) { return; }
  if (!m || typeof m !== 'object') return;
  const now = Date.now();
  if (m.t === 'j') return join(c, m);
  if (!c.j) return;
  if (m.t === 's') {                                   // posisi di rakit (maks ~20x/detik)
    if (now - c.lp < 45) return; c.lp = now;
    c.x = num(m.x); c.y = num(m.y); c.z = num(m.z); c.r = num(m.r);
    bc({ t: 'p', id: c.id, n: c.n, x: c.x, y: c.y, z: c.z, r: c.r }, c);
  } else if (m.t === 'c' && typeof m.m === 'string') {
    const x = clean(m.m, 120); if (x) bc({ t: 'c', n: c.n, m: x });
  } else if (m.t === 'm') {                            // posisi pemain relatif pulau
    const i = m.i | 0;
    c.il = i >= 0 && i < 8 ? { i, x: num(m.x), z: num(m.z), t: now } : null;
  } else if (m.t === 'h') {                            // serang monster
    const i = m.i | 0, il = c.il;
    if (!il || il.i !== i || now - il.t > 3000 || now - c.lh < 200) return;
    const mo = (mons[i] || []).find(q => q.id === m.id);
    if (!mo || mo.hp <= 0) return;
    const rg = Math.min(40, Math.max(1, +m.rg || 3)), d = Math.min(60, Math.max(1, +m.d || 10));   // senjata terkuat 36
    if (Math.hypot(mo.x - il.x, mo.z - il.z) > rg + 4) return;
    c.lh = now; mo.hp -= d; mo.tg = c.id;
    if (mo.hp <= 0) {
      mo.hp = 0; mo.rt = now + 120000;
      const it = {}, T = MT[mo.ty];
      for (const k in T.dr) { const [a, b] = T.dr[k], n = a + Math.floor(Math.random() * (b - a + 1)); if (n) it[k] = n; }
      tx(c, { t: 'L', it, m: '🏆 ' + T.n + ' tumbang!' });
    }
  } else if (m.t === 'vc') {                           // voice chat: status nyala/mati
    c.vc = m.on ? 1 : 0; bc({ t: 'vc', id: c.id, on: c.vc }, c);
  } else if (m.t === 'V') {                            // voice chat: relay sinyal WebRTC antar pemain
    const o = cl.get(m.to | 0);
    if (o && o.j && o.vc && m.d && JSON.stringify(m.d).length < 8000) tx(o, { t: 'V', from: c.id, d: m.d });
  } else if (m.t === 'W') {                            // bentuk rakit berubah (dibangun/dibongkar)
    if (okRaft(m.w)) { world.w = m.w; save(); bc({ t: 'W', w: m.w }, c); }
  } else if (m.t === 'S') {                            // posisi pelayaran: hanya dari pemain tertua
    const host = [...cl.values()].find(o => o.j);
    if (host === c && m.s && typeof m.s === 'object') {
      const s = { D: Math.max(0, Math.min(1e7, +m.s.D || 0)), i: Math.max(0, Math.min(8, m.s.i | 0)), r: Array.isArray(m.s.r) ? m.s.r.slice(0, 8).map(v => (v ? 1 : 0)) : [] };
      world.s = s; save(); bc({ t: 'S', s }, c);
    }
  } else if (m.t === 'P') {                            // data pribadi pemain (inventori dll.)
    if (m.me && typeof m.me === 'object' && JSON.stringify(m.me).length < 2e5 && players[c.uid]) { players[c.uid].me = m.me; save(); }
  }
}

// ===== simulasi monster (10x/detik) =====
setInterval(() => {
  const now = Date.now(), dt = .1;
  mons.forEach((L, i) => {
    const near = [...cl.values()].filter(c => c.j && c.il && c.il.i === i && now - c.il.t < 3000);
    for (const m of L) {
      const T = MT[m.ty];
      if (m.hp <= 0) { if (m.rt && now > m.rt) { m.hp = T.hp; m.x = m.hx; m.z = m.hz; m.rt = 0; } continue; }
      if (m.cd > 0) m.cd -= dt;
      let tg = null, bd = 1e9;
      for (const c of near) { const d = Math.hypot(c.il.x - m.x, c.il.z - m.z); if (d < bd) { bd = d; tg = c; } }
      let dx, dz, sp;
      if (tg && bd < (m.hp < T.hp || m.tg === tg.id ? 24 : 15)) {
        dx = tg.il.x - m.x; dz = tg.il.z - m.z; sp = T.sp;
        if (bd < 1.5 + T.sc * .7) { sp = 0; if (m.cd <= 0) { m.cd = 1.3; tx(tg, { t: 'D', d: Math.round(T.d * (.8 + Math.random() * .4)), s: T.n }); } }
      } else {
        if (now > m.wt) { m.wt = now + 2500 + Math.random() * 3000; const a = Math.random() * 6.28, r = Math.random() * 9; m.tx = m.hx + Math.cos(a) * r; m.tz = m.hz + Math.sin(a) * r; }
        dx = m.tx - m.x; dz = m.tz - m.z; sp = T.sp * .3;
      }
      const d = Math.hypot(dx, dz);
      if (d > .2 && sp) { m.x += dx / d * sp * dt; m.z += dz / d * sp * dt; m.ry = Math.atan2(dx, dz); }
      const rr = Math.hypot(m.x, m.z), lim = ISR[i] * .5;
      if (rr > lim) { m.x *= lim / rr; m.z *= lim / rr; }
    }
    if (near.length) { const pk = { t: 'M', i, m: L.map(m => [m.id, m.ty, +m.x.toFixed(2), +m.z.toFixed(2), m.hp, +m.ry.toFixed(2)]) }; near.forEach(c => tx(c, pk)); }
  });
}, 100);

setInterval(() => cl.forEach(c => { if (!c.alive) return c.s.destroy(); c.alive = 0; if (ok(c)) c.s.write(Buffer.from([0x89, 0])); }), 30000);
