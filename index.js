// Server situs + multiplayer Raft.  MAIN_FILE = index.js
// WebSocket ditulis manual (tanpa paket "ws"), jadi cukup dependency express yang sudah ada.
const express = require('express'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const app = express(), PUB = path.join(__dirname, 'public'), GAME = path.join(__dirname, 'game'), DATA = process.env.RAFT_DATA_DIR ? path.resolve(process.env.RAFT_DATA_DIR) : path.join(__dirname, 'data');
const PORT = Number(process.env.PORT) || 3000, HOST = '0.0.0.0', MAXP = +process.env.MAX_PLAYERS || 8, MAXF = 1.5e6;
const ALLOWED_ORIGINS = String(process.env.RAFT_ALLOWED_ORIGINS || '').split(',').map(v => v.trim()).filter(Boolean);

// ===== penyimpanan (folder data/, tidak bisa diunduh dari browser) =====
const { isRaft, isPlayerState } = require('./game/raft/js/server-validation-core.js');
const MPSEC = require('./game/raft/js/multiplayer-security-core.js');
const { readJsonFile, writeJsonAtomic } = require('./game/raft/js/persistence-core.js');
const WebSocketFrames = require('./game/raft/js/websocket-frame-core.js');
const IslandWorld = require('./game/raft/js/island-world-core.js');
const MobLoot = require('./game/raft/js/mob-loot-core.js');
const DeathCore = require('./game/raft/js/death-core.js');
const Trade = require('./game/raft/js/npc.js');
const ItemSystem = require('./game/raft/js/item-system-core.js');
const ItemInventory = require('./game/raft/js/item-inventory-core.js');
require('./game/raft/js/item-recipes-core.js');
const ItemTransactions = require('./game/raft/js/item-transaction-core.js');
const ItemDrops = require('./game/raft/js/item-drop-core.js');
const BlockBlast = require('./game/block-blast/engine.js');
fs.mkdirSync(DATA, { recursive: true });
const rd = (f, d) => readJsonFile(DATA, f, d);
const SCHEMA = 2;   // versi skema: { v, rev, w: rakit, s: pelayaran, e: peti pulau }
const rawPlayers = rd('players.json', {}), players = Object.create(null);
if (!rawPlayers || typeof rawPlayers !== 'object' || Array.isArray(rawPlayers)) {
  throw new Error('players.json memiliki struktur akar yang tidak valid; server dihentikan agar save tidak tertimpa.');
}
for (const [uid, profile] of Object.entries(rawPlayers)) {
  if (!/^[a-f0-9]{24}$/.test(uid)) throw new Error(`players.json memiliki ID pemain tidak valid (${uid.slice(0, 8)}…); save dipertahankan.`);
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) throw new Error(`Profil pemain ${uid.slice(0, 8)} rusak; save dipertahankan.`);
  if (typeof profile.n !== 'string' || profile.n.length < 2 || profile.n.length > 16 || !/^[\p{L}\p{N} _.-]+$/u.test(profile.n)) {
    throw new Error(`Nama profil pemain ${uid.slice(0, 8)} tidak valid; save dipertahankan.`);
  }
  if (profile.me != null && !isPlayerState(profile.me)) throw new Error(`Snapshot profil pemain ${uid.slice(0, 8)} tidak valid; save dipertahankan.`);
  if (profile.inventoryState != null && !ItemInventory.validate(profile.inventoryState)) throw new Error(`Model inventaris pemain ${uid.slice(0, 8)} tidak valid; save dipertahankan.`);
  players[uid] = { n: profile.n, me: profile.me == null ? null : profile.me, inventoryState: profile.inventoryState == null ? null : profile.inventoryState };
}
const rawWorld = rd('world.json', { v: SCHEMA, w: null, s: null });
if (!rawWorld || typeof rawWorld !== 'object' || Array.isArray(rawWorld)) throw new Error('world.json memiliki struktur akar yang tidak valid; save dipertahankan.');
const validStory = MPSEC.validStory;
if (rawWorld.rev !== undefined && (!Number.isSafeInteger(rawWorld.rev) || rawWorld.rev < 0)) {
  throw new Error('world.json memiliki nomor revisi tidak valid; save dipertahankan.');
}
if (rawWorld.w != null && !isRaft(rawWorld.w)) throw new Error('world.json memiliki snapshot rakit tidak valid; server dihentikan agar save tidak tertimpa.');
if (rawWorld.s != null && !validStory(rawWorld.s)) throw new Error('world.json memiliki data pelayaran tidak valid; server dihentikan agar save tidak tertimpa.');
const cacheCount = IslandWorld.radii().length * 3;
if (rawWorld.e !== undefined && (!Array.isArray(rawWorld.e) || rawWorld.e.length > cacheCount
  || rawWorld.e.some(flag => !(flag === 0 || flag === 1 || flag === false || flag === true)))) {
  throw new Error('world.json memiliki status peti pulau tidak valid; save dipertahankan.');
}
if (rawWorld.deaths !== undefined && !Array.isArray(rawWorld.deaths)) throw new Error('world.json memiliki daftar peti kematian tidak valid; save dipertahankan.');
if (rawWorld.itemDrops !== undefined && !Array.isArray(rawWorld.itemDrops)) throw new Error('world.json memiliki daftar item drop tidak valid; save dipertahankan.');
const world = { v: SCHEMA, rev: rawWorld.rev === undefined ? 0 : rawWorld.rev, w: rawWorld.w ?? null, s: rawWorld.s ?? null,
  e: Array.from({ length: cacheCount }, (_, i) => Array.isArray(rawWorld.e) && (rawWorld.e[i] === 1 || rawWorld.e[i] === true) ? 1 : 0),
  deaths: DeathCore.expireDrops(rawWorld.deaths, Date.now()), itemDrops: ItemDrops.expire(rawWorld.itemDrops, Date.now()) };
let tm = 0;
const flush = () => {
  if (tm) clearTimeout(tm);
  tm = 0;
  let success = true;
  for (const [file, value] of [['players.json', players], ['world.json', world]]) {
    try { writeJsonAtomic(DATA, file, value); }
    catch (error) { success = false; console.error(`[F5] Gagal menyimpan ${file}:`, error); }
  }
  return success;
};
const save = () => { if (!tm) tm = setTimeout(flush, 4000); };
const itemLedgers = new Map();
function inventoryLedger(uid, profile) {
  if (!profile) return null;
  let ledger = itemLedgers.get(uid);
  if (ledger && ItemInventory.validate(ledger.state)) return ledger;
  let state = profile.inventoryState;
  if (!state && profile.me) state = ItemInventory.fromLegacy(profile.me.inventory || {}, profile.me.durability || {});
  if (!state) state = ItemInventory.createEmpty();
  if (!ItemInventory.validate(state)) throw new Error(`Model inventaris pemain ${uid.slice(0, 8)} gagal dimigrasikan.`);
  ledger = ItemTransactions.createLedger(state);
  itemLedgers.set(uid, ledger);
  profile.inventoryState = state;
  if (profile.me) {
    profile.me.inventory = ItemInventory.toLegacy(state, profile.me.inventory || {});
    profile.me.durability = ItemInventory.durabilityMap(state);
  }
  return ledger;
}
function syncInventoryProfile(profile, ledger) {
  if (!profile || !ledger) return;
  profile.inventoryState = ledger.state;
  if (profile.me) {
    profile.me.inventory = ItemInventory.toLegacy(ledger.state, profile.me.inventory || {});
    profile.me.durability = ItemInventory.durabilityMap(ledger.state);
  }
}
function addRewards(profile, rewards, uid) {
  const ledger = inventoryLedger(uid, profile);
  if (!ledger || !rewards || typeof rewards !== 'object') return { ok: false, reason: 'Inventaris pemain belum siap.' };
  let next = ledger.state;
  for (const [id, quantity] of Object.entries(rewards)) {
    if (!ItemInventory.isId(id) || !Number.isSafeInteger(quantity) || quantity < 1) return { ok: false, reason: 'Hadiah item tidak valid.' };
    const added = ItemInventory.add(next, id, quantity, { capacity: ItemSystem.DEFAULT_CAPACITY });
    if (!added.ok) return { ok: false, reason: 'Tas atau slot inventaris penuh.' };
    next = added.state;
  }
  ledger.state = { ...next, revision: next.revision + 1 };
  syncInventoryProfile(profile, ledger);
  return { ok: true, ledger };
}
function playerDropPosition(c) {
  const island = c.il && Date.now() - c.il.t <= 1500 ? c.il.i : -1;
  return { x: island >= 0 ? c.il.x : c.x, y: Math.max(0, Math.min(20, Number(c.y) || 1)), z: island >= 0 ? c.il.z : c.z, island };
}
function sanitiseItemGear(gear, state) {
  const next = gear && typeof gear === 'object' && !Array.isArray(gear) ? { ...gear } : {};
  for (const [id, meta] of Object.entries(ItemSystem.ITEMS)) {
    if (Number.isFinite(meta.durability) && meta.durability > 0 && ItemInventory.count(state, id) < 1) next[id] = false;
  }
  return next;
}
const ck = h => Object.fromEntries(String(h || '').split(';').map(s => s.trim().split('=')).filter(a => a[0]).map(a => [a[0], a.slice(1).join('=')]));
const okId = s => /^[a-f0-9]{24}$/.test(s || '');

// ===== Block Blast leaderboard (terpisah dari save Raft) =====
const BB_FILE = 'block-blast-leaderboard.json';
const bbRaw = rd(BB_FILE, { v: 1, players: {} });
const bbScores = Object.create(null);
if (bbRaw && typeof bbRaw === 'object' && bbRaw.players && typeof bbRaw.players === 'object' && !Array.isArray(bbRaw.players)) {
  for (const [id, row] of Object.entries(bbRaw.players)) {
    if (!okId(id) || !row || typeof row !== 'object' || Array.isArray(row)) continue;
    const name = String(row.name || '').trim();
    if (!/^[\p{L}\p{N} _.-]{2,16}$/u.test(name)) continue;
    bbScores[id] = {
      name,
      totalScore: Number.isSafeInteger(row.totalScore) && row.totalScore >= 0 ? row.totalScore : 0,
      bestScore: Number.isSafeInteger(row.bestScore) && row.bestScore >= 0 ? row.bestScore : 0,
      gamesPlayed: Number.isSafeInteger(row.gamesPlayed) && row.gamesPlayed >= 0 ? row.gamesPlayed : 0,
      updatedAt: Number.isSafeInteger(row.updatedAt) && row.updatedAt >= 0 ? row.updatedAt : 0
    };
  }
}
const bbRuns = new Map();
const bbName = value => {
  const name = String(value || '').replace(/[\u0000-\u001f]/g, '').trim();
  return /^[\p{L}\p{N} _.-]{2,16}$/u.test(name) ? name : null;
};
const bbRecord = id => bbScores[id] || { name: 'Pemain', totalScore: 0, bestScore: 0, gamesPlayed: 0, updatedAt: 0 };
const bbPersist = () => writeJsonAtomic(DATA, BB_FILE, { v: 1, players: bbScores });
const bbLeaderboard = id => Object.entries(bbScores)
  .map(([playerId, row]) => ({ id: playerId, ...row }))
  .filter(row => row.totalScore > 0 || row.gamesPlayed > 0)
  .sort((a, b) => b.totalScore - a.totalScore || b.bestScore - a.bestScore || a.updatedAt - b.updatedAt)
  .slice(0, 10)
  .map(({ name, totalScore, bestScore, gamesPlayed }) => ({ name, totalScore, bestScore, gamesPlayed }));
const bbState = state => BlockBlast.publicState(state);
// Snapshot rakit dan profil pemain divalidasi oleh helper F5 sebelum diterima.
const okRaft = isRaft;

// ===== HTTP =====
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (/^\/(server\.js|package(-lock)?\.json)$/i.test(req.path)) return res.sendStatus(404);
  const existingId = ck(req.headers.cookie).rid;
  if (okId(existingId)) req.blockBlastId = existingId;
  else {
    req.blockBlastId = crypto.randomBytes(12).toString('hex');
    res.cookie('rid', req.blockBlastId, { maxAge: 31536e6, httpOnly: true, sameSite: 'lax', secure: !!req.secure });
  }
  next();
});
// Server ini tidak memerlukan Brotli untuk request body. Tolak sebelum body-parser
// karena decoder Brotli Node.js versi lama memiliki CVE-2026-111497.
app.use((req, res, next) => {
  const encoding = String(req.get('Content-Encoding') || 'identity').trim().toLowerCase();
  if (!['identity', 'gzip', 'deflate'].includes(encoding)) {
    return res.status(415).json({ error: 'Content-Encoding tidak didukung. Gunakan identity, gzip, atau deflate.' });
  }
  next();
});
app.use(express.json({ limit: '8kb', strict: true }));

// Block Blast: server menentukan bentuk, papan, dan skor. Klien hanya mengirim pilihan posisi.
app.get('/api/block-blast/leaderboard', (req, res) => {
  res.set('Cache-Control', 'no-store').json({
    entries: bbLeaderboard(req.blockBlastId),
    me: bbScores[req.blockBlastId] ? { ...bbScores[req.blockBlastId] } : null
  });
});
app.post('/api/block-blast/name', (req, res) => {
  const name = bbName(req.body && req.body.name);
  if (!name) return res.status(400).json({ error: 'Nama harus 2–16 karakter: huruf, angka, spasi, titik, garis bawah, atau strip.' });
  const previous = bbScores[req.blockBlastId];
  bbScores[req.blockBlastId] = { ...bbRecord(req.blockBlastId), name, updatedAt: Date.now() };
  for (const run of bbRuns.values()) if (run.owner === req.blockBlastId) run.name = name;
  try { bbPersist(); }
  catch (error) {
    if (previous) bbScores[req.blockBlastId] = previous; else delete bbScores[req.blockBlastId];
    console.error('[Block Blast] Gagal menyimpan nama:', error);
    return res.status(500).json({ error: 'Nama gagal disimpan ke server.' });
  }
  res.set('Cache-Control', 'no-store').json({ name, totalScore: bbScores[req.blockBlastId].totalScore });
});
app.post('/api/block-blast/start', (req, res) => {
  const id = req.blockBlastId;
  const name = bbName(req.body && req.body.name) || (bbScores[id] && bbScores[id].name);
  if (!name) return res.status(400).json({ error: 'Masukkan nama pemain 2–16 karakter terlebih dahulu.' });
  for (const [runId, run] of bbRuns) if (run.owner === id) bbRuns.delete(runId);
  const runId = crypto.randomBytes(16).toString('hex');
  const seed = crypto.randomBytes(4).readUInt32BE(0) || 1;
  const game = BlockBlast.createGame(seed);
  bbRuns.set(runId, { owner: id, name, game, startedAt: Date.now(), persistedScore: 0 });
  while (bbRuns.size > 2000) bbRuns.delete(bbRuns.keys().next().value);
  res.status(201).set('Cache-Control', 'no-store').json({ runId, name, state: bbState(game), totalScore: bbRecord(id).totalScore });
});
app.post('/api/block-blast/move', (req, res) => {
  const body = req.body || {};
  const runId = typeof body.runId === 'string' ? body.runId : '';
  const run = bbRuns.get(runId);
  if (!run || run.owner !== req.blockBlastId) return res.status(404).json({ error: 'Sesi permainan tidak ditemukan. Mulai permainan baru.' });
  const slot = body.slot, x = body.x, y = body.y;
  if (!Number.isInteger(slot) || !Number.isInteger(x) || !Number.isInteger(y) || slot < 0 || slot > 2 || x < 0 || x >= BlockBlast.SIZE || y < 0 || y >= BlockBlast.SIZE) {
    return res.status(400).json({ error: 'Posisi balok tidak valid.' });
  }
  const placed = BlockBlast.placePiece(run.game, slot, x, y);
  if (!placed.ok) return res.status(409).json({ error: placed.error });
  const nextGame = placed.state;
  // Simpan skor setiap langkah, bukan menunggu game over. Dengan begitu skor
  // tetap masuk walau pemain menutup tab/server sebelum run selesai.
  const previous = bbScores[req.blockBlastId];
  const base = bbRecord(req.blockBlastId);
  const earnedSinceLastSave = Math.max(0, nextGame.score - (run.persistedScore || 0));
  const updated = {
    name: run.name,
    totalScore: Math.min(Number.MAX_SAFE_INTEGER, base.totalScore + earnedSinceLastSave),
    bestScore: Math.max(base.bestScore, nextGame.score),
    gamesPlayed: nextGame.gameOver
      ? Math.min(Number.MAX_SAFE_INTEGER, base.gamesPlayed + 1)
      : base.gamesPlayed,
    updatedAt: Date.now()
  };
  bbScores[req.blockBlastId] = updated;
  try { bbPersist(); }
  catch (error) {
    if (previous) bbScores[req.blockBlastId] = previous; else delete bbScores[req.blockBlastId];
    console.error('[Block Blast] Gagal menyimpan skor:', error);
    return res.status(500).json({ error: 'Skor gagal disimpan. Coba lagi nanti.' });
  }
  const totalScore = updated.totalScore;
  if (nextGame.gameOver) bbRuns.delete(runId);
  else {
    run.game = nextGame;
    run.persistedScore = nextGame.score;
  }
  res.set('Cache-Control', 'no-store').json({ state: bbState(nextGame), result: placed.result, totalScore, gameOver: nextGame.gameOver });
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
  crab:  { n: 'Kepiting Kelapa', e: '🦀', hp: 45,  d: 6,  sp: 2.4, aggro: 8,  reach: 1.75, cd: 1.5, style: 'skittish', flee: 10, c: 0xd0562f, sc: .7 },
  boar:  { n: 'Babi Hutan',      e: '🐗', hp: 90,  d: 10, sp: 3.4, aggro: 15, reach: 2.05, cd: 1.35, style: 'charge', c: 0x7a5233, sc: 1 },
  scorp: { n: 'Kalajengking',    e: '🦂', hp: 110, d: 13, sp: 3,   aggro: 17, reach: 2.0, cd: 1.55, style: 'venom', c: 0x9a7b1f, sc: .9 },
  bear:  { n: 'Beruang',         e: '🐻', hp: 260, d: 24, sp: 3.8, aggro: 25, reach: 2.6, cd: 1.8, style: 'heavy', c: 0x4b3a2e, sc: 1.6 },
  goat:  { n: 'Kambing Pulau',   e: '🐐', hp: 55, d: 0, sp: 3.7, aggro: 0, reach: 0, cd: 2, style: 'passive', flee: 13, c: 0xc9b99b, sc: .82 },
  deer:  { n: 'Rusa Tropis',     e: '🦌', hp: 70, d: 0, sp: 4.5, aggro: 0, reach: 0, cd: 2, style: 'passive', flee: 16, c: 0x9a6844, sc: 1.05 },
  turtle:{ n: 'Penyu Pantai',    e: '🐢', hp: 95, d: 0, sp: 1.5, aggro: 0, reach: 0, cd: 2, style: 'passive', flee: 7, c: 0x3d8056, sc: 1.05 },
  parrot:{ n: 'Burung Nuri',     e: '🦜', hp: 32, d: 0, sp: 5.1, aggro: 0, reach: 0, cd: 2, style: 'shy', flee: 18, c: 0x28a86b, sc: .58 },
  snake: { n: 'Ular Karang',     e: '🐍', hp: 48, d: 9, sp: 3.4, aggro: 11, reach: 1.5, cd: 2.1, style: 'venom', c: 0x5b8b43, sc: .72 }
};
const MTC = Object.fromEntries(Object.entries(MT).map(([k, v]) => [k, { n: v.n, e: v.e, hp: v.hp, c: v.c, sc: v.sc }]));
const ISR = MPSEC.ISLAND_RADII;   // 8 pulau cerita + 8 pulau eksplorasi dari generator seed tetap
const SP = [
  ['crab','crab','goat','parrot'], ['crab','boar','deer','parrot'], ['boar','crab','deer','goat','snake'], ['boar','scorp','goat','parrot'],
  ['scorp','boar','bear','snake','deer'], ['scorp','bear','turtle','parrot','snake'], ['bear','scorp','deer','goat','snake'], ['bear','turtle','parrot','goat'],
  ['crab','turtle','parrot','goat'], ['crab','deer','parrot','snake'], ['goat','deer','snake','parrot'], ['boar','goat','turtle','parrot'],
  ['deer','bear','snake','parrot'], ['turtle','crab','parrot','goat'], ['deer','bear','snake','goat'], ['turtle','parrot','deer','goat']
];
while (SP.length < ISR.length) SP.push(['crab','parrot']);
let mid = 1;
const mons = SP.map((l, i) => l.map((ty, k) => { const a = k * 2.4 + i, r = ISR[i] * .28, x = Math.cos(a) * r, z = Math.sin(a) * r;
  return { id: mid++, ty, hx: x, hz: z, x, z, hp: MT[ty].hp, ry: 0, cd: 0, rt: 0, tx: x, tz: z, wt: 0, tg: 0 }; }));

// ===== WebSocket manual =====
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
let nid = 1, nextWorldProposal = 1;
const cl = new Map();
const pendingWorldProposals = new Map();
let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  const persisted = flush();
  for (const client of cl.values()) client.s.destroy();
  server.close(() => process.exit(persisted ? 0 : 1));
  const fallback = setTimeout(() => process.exit(persisted ? 0 : 1), 1000);
  fallback.unref();
}
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, shutdown);
const num = v => (Number.isFinite(+v) ? Math.max(-5000, Math.min(5000, +v)) : 0);
const clean = (s, n) => String(s).replace(/[\u0000-\u001f]/g, '').slice(0, n).trim();
function frame(str) {
  const b = Buffer.from(str), n = b.length; let h;
  if (n < 126) h = Buffer.from([0x81, n]);
  else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(n, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([h, b]);
}
function controlFrame(opcode, payload = Buffer.alloc(0)) {
  const data = Buffer.from(payload);
  if (data.length > 125 || opcode < 8 || opcode > 10) throw new RangeError('WebSocket control frame tidak valid');
  return Buffer.concat([Buffer.from([0x80 | opcode, data.length]), data]);
}
const ok = c => !c.s.destroyed && c.s.writableLength < 2e6;
const tx = (c, o) => { if (ok(c)) c.s.write(frame(JSON.stringify(o))); };
const bc = (o, ex) => { const f = frame(JSON.stringify(o)); cl.forEach(c => { if (c !== ex && c.j && ok(c)) c.s.write(f); }); };

server.on('upgrade', (req, s) => {
  const k = req.headers['sec-websocket-key'], uid = ck(req.headers.cookie).rid;
  const decodedKey = typeof k === 'string' ? Buffer.from(k, 'base64') : Buffer.alloc(0);
  const connectionTokens = String(req.headers.connection || '').toLowerCase().split(',').map(token => token.trim());
  const requestPath = String(req.url || '').split('?')[0];
  if (requestPath !== '/game/raft/' && requestPath !== '/game/raft' && requestPath !== '/raft.html') return s.destroy();
  if (!MPSEC.sameOrigin(req.headers.origin, req.headers.host, ALLOWED_ORIGINS)
    || !k || decodedKey.length !== 16 || decodedKey.toString('base64') !== k
    || req.headers['sec-websocket-version'] !== '13'
    || String(req.headers.upgrade).toLowerCase() !== 'websocket'
    || !connectionTokens.includes('upgrade') || !okId(uid)) return s.destroy();
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
    crypto.createHash('sha1').update(k + GUID).digest('base64') + '\r\n\r\n');
  const c = { id: nid++, uid, s, buf: Buffer.alloc(0), frameState: { chunks: null, bytes: 0, fragments: 0 }, alive: 1, j: 0, n: '', x: 0, y: 0, z: 0, r: 0, il: null, lastIsland: -1, lastIslandAt: 0, lp: 0, lh: 0, rl: Object.create(null), msgWindowAt: 0, msgCount: 0 };
  cl.set(c.id, c); s.setNoDelay(true);
  s.on('data', d => onData(c, d)); s.on('error', () => {});
  s.on('close', () => { cl.delete(c.id); if (c.j) {
    for (const [token, proposal] of pendingWorldProposals) if (proposal.hostId === c.id) { pendingWorldProposals.delete(token); const sender = cl.get(proposal.from); if (sender && sender.j) sendWorldCorrection(sender, 'Host terputus; permintaan rakit dibatalkan.'); }
    bc({ t: 'q', id: c.id }); bc({ t: 'c', n: 'Server', m: c.n + ' keluar.' }); const host = getHost(); bc({ t: 'H', id: host ? host.id : 0 });
  } });
});

function onData(c, d) {
  c.alive = 1;
  // Bound the unparsed TCP buffer before concatenating attacker-controlled input.
  if (d.length > MAXF * 2 + 28 || c.buf.length > MAXF * 2 + 28 - d.length) return c.s.destroy();
  const parsed = WebSocketFrames.consume(Buffer.concat([c.buf, d]), c.frameState, MAXF);
  c.buf = parsed.rest;
  for (const item of parsed.frames) {
    if (item.type === 'text') msg(c, item.data);
    else if (item.type === 'ping') c.s.write(controlFrame(10, item.data));
    else if (item.type === 'close') { c.s.end(controlFrame(8, item.data)); return; }
    // Pong is only a liveness signal; any data already marks the connection alive.
  }
  if (parsed.error) return c.s.destroy();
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
  const ledger = p.me ? inventoryLedger(c.uid, p) : null;
  if (ledger) syncInventoryProfile(p, ledger);
  tx(c, { t: 'w', id: c.id, n: c.n, host: getHost() ? getHost().id : c.id, me: p.me,
    inventoryState: ledger ? ledger.state : null, w: world.w, rev: world.rev, s: world.s, e: world.e, deaths: world.deaths, itemDrops: world.itemDrops,
    mt: MTC, vc: [...cl.values()].filter(o => o.j && o.vc).map(o => o.id) });
  tx(c, { t: 'hi', id: c.id, n: c.n, o: [...cl.values()].filter(o => o !== c && o.j).map(o => ({ t: 'p', id: o.id, n: o.n, x: o.x, y: o.y, z: o.z, r: o.r })) });
  bc({ t: 'c', n: 'Server', m: c.n + ' bergabung.' }, c);
}

function getHost() { return [...cl.values()].find(o => o.j) || null; }
function sendWorldCorrection(c, note = 'Snapshot rakit tertinggal; dunia disinkronkan ulang.') {
  tx(c, { t: 'WR', rev: world.rev, w: world.w, m: note });
}
function expireWorldProposals(now = Date.now()) {
  for (const [token, proposal] of pendingWorldProposals) {
    if (now - proposal.createdAt > 30000 || !cl.has(proposal.hostId)) {
      pendingWorldProposals.delete(token);
      const sender = cl.get(proposal.from);
      if (sender && sender.j) sendWorldCorrection(sender, 'Permintaan perubahan rakit kedaluwarsa; dunia disinkronkan ulang.');
    }
  }
}
function acceptWorld(c, snapshot) {
  world.w = snapshot;
  world.rev = (Number.isSafeInteger(world.rev) ? world.rev : 0) + 1;
  save();
  bc({ t: 'W', w: world.w, rev: world.rev });
}
function handleItemTransaction(c, request, now = Date.now()) {
  const profile = players[c.uid];
  if (!profile || !profile.me || !isPlayerState(profile.me)) {
    tx(c, { t: 'ITR', ok: false, requestId: request && request.requestId, reason: 'Profil inventaris belum tersinkron.' });
    return;
  }
  const ledger = inventoryLedger(c.uid, profile);
  const transaction = { requestId: request.requestId, baseRevision: request.baseRevision, action: request.action,
    itemId: request.itemId, quantity: request.quantity, recipeId: request.recipeId, offerId: request.offerId,
    instanceUid: request.instanceUid, amount: request.amount, dropId: request.dropId };
  const island = c.il && now - c.il.t <= 1500 ? c.il.i : -1;
  const playerPosition = { island, x: island >= 0 ? c.il.x : c.x, z: island >= 0 ? c.il.z : c.z };
  const dropEntries = request.action === 'drop' && ItemInventory.isId(request.itemId) && Number.isSafeInteger(request.quantity)
    ? ItemDrops.createDrops(request.itemId, request.quantity, playerDropPosition(c), now) : [];
  if (request.action === 'drop' && (!dropEntries.length || world.itemDrops.length + dropEntries.length > ItemDrops.MAX_DROPS)) {
    tx(c, { t: 'ITR', ok: false, requestId: request.requestId, reason: 'Area drop penuh atau posisi tidak valid.', revision: ledger.state.revision });
    return;
  }
  if (request.action === 'trade' && (!c.il || now - c.il.t > 1200 || !Trade.nearVendor(c.il.i, c.il.x, c.il.z, 4.2))) {
    tx(c, { t: 'ITR', ok: false, requestId: request.requestId, revision: ledger.state.revision, reason: 'Dekati pedagang di pulau untuk melakukan barter.' });
    return;
  }
  let pickupDrop = null;
  if (request.action === 'pickup') {
    pickupDrop = world.itemDrops.find(row => row.id === request.dropId) || null;
    if (!pickupDrop || !ItemDrops.near(pickupDrop, playerPosition, now, 3.5)) {
      tx(c, { t: 'ITR', ok: false, requestId: request.requestId, revision: ledger.state.revision, reason: 'Item terlalu jauh, kedaluwarsa, atau sudah diambil.' });
      return;
    }
  }
  const result = ItemTransactions.apply(ledger, transaction, {
    capacity: ItemSystem.DEFAULT_CAPACITY,
    gear: profile.me.gear || {},
    unlocked: recipe => (recipe.requires || []).every(id => !!(profile.me.researched || {})[id])
      && (recipe.requiresGear || []).every(id => !!(profile.me.gear || {})[id]),
    canCraft: recipe => recipe.station !== 'workbench' || (!c.il || now - c.il.t > 1500)
      && !!(world.w && world.w.props && world.w.props.some(prop => prop.t === 1 && Math.hypot(prop.x - c.x, prop.z - c.z) <= 7)),
    drop: pickupDrop,
    canPickup: drop => !!pickupDrop && drop.id === pickupDrop.id && ItemDrops.near(drop, playerPosition, now, 3.5)
  });
  if (result.replayed) {
    tx(c, { t: 'ITR', ...result });
    return;
  }
  if (result.ok && request.action === 'drop') {
    world.itemDrops = ItemDrops.expire([...world.itemDrops, ...dropEntries], now);
    result.drops = dropEntries;
    ledger.history.set(request.requestId, result);
    for (const drop of dropEntries) bc({ t: 'ID', drop });
  } else if (result.ok && request.action === 'pickup') {
    world.itemDrops = ItemDrops.take(world.itemDrops, request.dropId, now).drops;
    result.pickedDropId = request.dropId;
    ledger.history.set(request.requestId, result);
    bc({ t: 'IX', id: request.dropId });
  }
  if (result.ok && result.gear) profile.me.gear = result.gear;
  if (result.ok && result.damage && result.damage.broken) { profile.me.gear = { ...(profile.me.gear || {}), [result.damage.itemId]: false }; }
  syncInventoryProfile(profile, ledger);
  save();
  tx(c, { t: 'ITR', ...result });
}
function msg(c, t) {
  let m; try { m = JSON.parse(t); } catch (_) { return; }
  if (!MPSEC.plainObject(m) || typeof m.t !== 'string' || m.t.length > 2) return;
  const now = Date.now();
  if (!MPSEC.allowGlobalRate(c, now)) return c.s.destroy();
  if (!MPSEC.allowMessage(c.rl, m.t, now)) return;
  if (m.t === 'j') return join(c, m);
  if (!c.j) return;
  if (m.t === 's') {                                   // posisi di rakit (maks ~20x/detik)
    if (![m.x, m.y, m.z, m.r].every(Number.isFinite)) return;
    if (now - c.lp < 45) return; c.lp = now;
    c.x = num(m.x); c.y = num(m.y); c.z = num(m.z); c.r = num(m.r);
    bc({ t: 'p', id: c.id, n: c.n, x: c.x, y: c.y, z: c.z, r: c.r }, c);
  } else if (m.t === 'c' && typeof m.m === 'string') {
    const x = clean(m.m, 120); if (x) bc({ t: 'c', n: c.n, m: x });
  } else if (m.t === 'm') {                            // posisi pemain relatif pulau
    if (!Number.isInteger(m.i)) return;
    if (m.i === -1) { c.il = null; return; }
    const i = m.i, x = m.x, z = m.z;
    if (!MPSEC.validIslandPosition(i, x, z)) return;
    // Pemain baru hanya dapat mulai dari pulau awal; setelah server punya jarak pelayaran,
    // pulau yang dilaporkan harus berada dekat posisi rakit yang disetujui host.
    if (c.lastIsland === -1 && !world.s && i !== 0) return;
    if (world.s && !MPSEC.validIslandTravelDistance(i, world.s.D)) return;
    if (c.lastIsland !== -1 && c.lastIsland !== i) {
      if (!MPSEC.validIslandTransition(c.lastIsland, i) || now - c.lastIslandAt < 5000) return;
      c.lastIsland = i; c.lastIslandAt = now;
    } else if (c.lastIsland === -1) { c.lastIsland = i; c.lastIslandAt = now; }
    if (c.il && c.il.i === i && !MPSEC.validMovement(c.il, { x, z }, now - c.il.t)) return;
    c.il = { i, x, z, t: now };
  } else if (m.t === 'E') {                            // klaim peti pulau: jarak, hadiah, dan duplikasi ditentukan server
    const i = m.i, cache = m.c, island = c.il;
    if (!Number.isInteger(i) || !Number.isInteger(cache) || cache < 0 || cache > 2
      || !island || island.i !== i || now - island.t > 1200) return tx(c, { t: 'ED', i, c: cache, m: 'Posisi peti tidak valid.' });
    const offset = IslandWorld.cacheOffsets(i)[cache];
    if (!offset || Math.hypot(island.x - offset.x, island.z - offset.z) > 3.2) return tx(c, { t: 'ED', i, c: cache, m: 'Dekati peti untuk membukanya.' });
    const claimIndex = i * 3 + cache;
    if (world.e[claimIndex]) return tx(c, { t: 'ED', i, c: cache, m: 'Peti ini sudah dibuka oleh pemain lain.' });
    const reward = IslandWorld.cacheReward(i, cache);
    if (!reward) return tx(c, { t: 'ED', i, c: cache, m: 'Peti tidak ditemukan.' });
    const profile = players[c.uid];
    const granted = addRewards(profile, reward, c.uid);
    if (!granted.ok) return tx(c, { t: 'ED', i, c: cache, m: granted.reason });
    world.e[claimIndex] = 1;
    save();
    bc({ t: 'E', i, c: cache });
    tx(c, { t: 'L', it: reward, inventory: ItemInventory.toLegacy(granted.ledger.state, profile.me.inventory), inventoryState: granted.ledger.state,
      revision: granted.ledger.state.revision, m: '🎒 Perbekalan ' + (IslandWorld.allIslands()[i].name || 'pulau') + ':' });
  } else if (m.t === 'IT') {                            // item ledger: revision checks, idempotency, and server-owned inventory
    handleItemTransaction(c, m, now);
  } else if (m.t === 'X') {                            // death snapshot + crate creation are atomic to avoid a stale/rate-limited P message
    const player = players[c.uid];
    if (!player || now - (c.deathAt || 0) < 2500) return;
    if (m.me !== undefined) {
      if (!isPlayerState(m.me) || m.me.status.hp > 0) return tx(c, { t: 'KD', ok: false, m: 'Status kematian tidak valid; HP harus nol.' });
      let ledger = inventoryLedger(c.uid, player);
      if (!player.me && ledger.state.slots.length === 0) {
        const imported = ItemInventory.fromLegacy(m.me.inventory, m.me.durability || {});
        if (!imported) return tx(c, { t: 'KD', ok: false, m: 'Inventaris awal tidak dapat dimigrasikan.' });
        ledger = ItemTransactions.createLedger(imported); itemLedgers.set(c.uid, ledger); player.inventoryState = imported;
      }
      player.me = { ...m.me, gear: sanitiseItemGear(m.me.gear, ledger.state), inventory: ItemInventory.toLegacy(ledger.state, m.me.inventory), durability: ItemInventory.durabilityMap(ledger.state) };
    }
    const profile = player.me;
    if (!profile || !isPlayerState(profile) || profile.status.hp > 0) return tx(c, { t: 'KD', ok: false, m: 'Profil pemain belum tersinkron dengan status mati.' });
    const ledger = inventoryLedger(c.uid, player);
    const contents = DeathCore.cleanItems(ItemInventory.toLegacy(ledger.state, profile.inventory));
    if (!Object.keys(contents).length) { c.deathAt = now; profile.status = { ...profile.status, hp: 70, f: 60, w: 60, s: 100 }; save(); tx(c, { t: 'KD', ok: true, drop: null, inventory: profile.inventory, m: 'Kamu tumbang, tetapi tidak membawa item.' }); return; }
    const island = c.il && now - c.il.t <= 1500 ? c.il.i : -1;
    const x = island >= 0 ? c.il.x : c.x, z = island >= 0 ? c.il.z : c.z;
    const drop = DeathCore.createDrop({ id: crypto.randomBytes(12).toString('hex'), owner: c.n, items: contents, x, y: num(m.y), z, island, now });
    if (!drop) return tx(c, { t: 'KD', ok: false, m: 'Peti kematian gagal dibuat; inventaris belum diubah.' });
    c.deathAt = now; world.deaths = DeathCore.expireDrops([...world.deaths, drop], now);
    ledger.state = ItemInventory.createEmpty(ledger.state.revision + 1);
    syncInventoryProfile(player, ledger);
    profile.status = { ...profile.status, hp: 70, f: 60, w: 60, s: 100 };
    save(); tx(c, { t: 'KD', ok: true, drop, inventory: profile.inventory, inventoryState: ledger.state, m: 'Peti kematian dibuat. Akan hilang dalam 15 menit.' });
    bc({ t: 'GD', drop }, c);
  } else if (m.t === 'Y') {                            // claim death chest: server checks island, distance, TTL and inventory merge
    if (typeof m.id !== 'string') return tx(c, { t: 'YD', ok: false, m: 'ID peti tidak valid.' });
    const drop = world.deaths.find(q => q.id === m.id);
    if (!drop || !DeathCore.validDrop(drop, now)) { world.deaths = DeathCore.expireDrops(world.deaths, now); save(); return tx(c, { t: 'YD', ok: false, id: m.id, m: 'Peti sudah kedaluwarsa atau tidak ditemukan.' }); }
    const onIsland = !!(c.il && now - c.il.t <= 1500);
    const nearDrop = drop.island >= 0 ? (onIsland && drop.island === c.il.i && Math.hypot(drop.x - c.il.x, drop.z - c.il.z) <= 3.5)
      : (!onIsland && Math.hypot(drop.x - c.x, drop.z - c.z) <= 3.5);
    if (!nearDrop) return tx(c, { t: 'YD', ok: false, id: m.id, m: 'Kamu terlalu jauh dari peti.' });
    const player = players[c.uid], profile = player && player.me;
    if (!profile || !isPlayerState(profile)) return tx(c, { t: 'YD', ok: false, id: m.id, m: 'Profil pemain belum siap.' });
    const ledger = inventoryLedger(c.uid, player);
    let nextState = ledger.state;
    for (const [key, quantity] of Object.entries(drop.items)) {
      const added = ItemInventory.add(nextState, key, quantity, { capacity: ItemSystem.DEFAULT_CAPACITY });
      if (!added.ok) return tx(c, { t: 'YD', ok: false, id: m.id, m: 'Tas atau slot penuh; peti tidak diubah.' });
      nextState = added.state;
    }
    const taken = DeathCore.takeDrop(world.deaths, m.id, now);
    if (!taken.items) return tx(c, { t: 'YD', ok: false, id: m.id, m: 'Peti sudah diambil pemain lain.' });
    ledger.state = { ...nextState, revision: nextState.revision + 1 };
    syncInventoryProfile(player, ledger); world.deaths = taken.drops; save();
    tx(c, { t: 'YD', ok: true, id: m.id, inventory: profile.inventory, inventoryState: ledger.state, items: taken.items, m: 'Isi peti berhasil diambil.' });
    bc({ t: 'GX', id: m.id }, c);
  } else if (m.t === 'T') {                            // barter NPC: jarak, pulau, biaya, dan hadiah divalidasi server
    if (typeof m.offer !== 'string' || m.offer.length > 48) return tx(c, { t: 'TR', ok: false, m: 'Penawaran barter tidak valid.' });
    const island = c.il, profile = players[c.uid] && players[c.uid].me;
    if (!island || now - island.t > 1200 || !profile || !isPlayerState(profile))
      return tx(c, { t: 'TR', ok: false, m: 'Profil belum tersinkron. Coba lagi sebentar.' });
    if (!Trade.nearVendor(island.i, island.x, island.z, 4.2))
      return tx(c, { t: 'TR', ok: false, m: 'Dekati pedagang di tengah pulau.' });
    const ledger = inventoryLedger(c.uid, players[c.uid]);
    const result = ItemTransactions.apply(ledger, { requestId: crypto.randomBytes(12).toString('hex'), baseRevision: ledger.state.revision, action: 'trade', offerId: m.offer }, {});
    if (!result.ok) return tx(c, { t: 'TR', ok: false, m: result.reason });
    syncInventoryProfile(players[c.uid], ledger);
    save();
    const offer = Trade.findOffer(m.offer);
    tx(c, { t: 'TR', ok: true, offer: m.offer, inventory: profile.inventory, inventoryState: ledger.state, revision: ledger.state.revision,
      m: 'Barter berhasil: ' + (offer ? offer.name : 'Penawaran') });
  } else if (m.t === 'h') {                            // serang monster: damage/jarak ditentukan server
    const i = m.i, il = c.il;
    if (!Number.isInteger(i) || !Number.isInteger(m.id) || typeof m.weapon !== 'string'
      || !il || il.i !== i || now - il.t > 1200) return;
    const playerProfile = players[c.uid], profile = playerProfile && playerProfile.me;
    const weaponLedger = profile ? inventoryLedger(c.uid, playerProfile) : null;
    const ownsWeapon = m.weapon === 'tangan' || (weaponLedger && ItemInventory.count(weaponLedger.state, m.weapon) > 0);
    const rule = MPSEC.getWeaponRule(m.weapon, profile && profile.gear);
    if (!rule || !ownsWeapon || now - c.lh < rule.cooldown) return;
    const mo = (mons[i] || []).find(q => q.id === m.id);
    if (!mo || mo.hp <= 0) return;
    if (Math.hypot(mo.x - il.x, mo.z - il.z) > rule.range + (MT[mo.ty].sc * .8) + .8) return;
    // Amunisi dan durability senjata dipotong di server pada serangan yang benar-benar mengenai target.
    let nextInventory = weaponLedger ? weaponLedger.state : null;
    if (m.weapon === 'busur') {
      const ammoId = m.ammo === 'panahbesi' ? 'panahbesi' : m.ammo === 'panah' ? 'panah' : null;
      if (!ammoId || ItemInventory.count(nextInventory, ammoId) < 1) return;
      const spent = ItemInventory.remove(nextInventory, ammoId, 1); if (!spent.ok) return; nextInventory = spent.state;
    }
    const weaponInstance = nextInventory && nextInventory.slots.find(slot => slot.id === m.weapon && ItemInventory.isDurable(m.weapon));
    let weaponWear = null;
    if (weaponInstance) { const worn = ItemInventory.damage(nextInventory, weaponInstance.uid, 1); if (!worn.ok) return; nextInventory = worn.state; weaponWear = worn; }
    c.lh = now;
    if (weaponLedger && nextInventory && nextInventory !== weaponLedger.state) {
      weaponLedger.state = { ...nextInventory, revision: weaponLedger.state.revision + 1 };
      if (weaponWear && weaponWear.broken) profile.gear = { ...(profile.gear || {}), [m.weapon]: false };
      syncInventoryProfile(playerProfile, weaponLedger); save();
      tx(c, { t: 'IS', inventoryState: weaponLedger.state, inventory: profile.inventory, durability: profile.durability, gear: profile.gear, revision: weaponLedger.state.revision });
    }
    const damage = m.weapon === 'busur' && m.ammo === 'panahbesi' ? 30 : rule.damage;
    mo.hp -= damage; mo.tg = c.id;
    if (mo.hp <= 0) {
      mo.hp = 0; mo.rt = now + 120000;
      const T = MT[mo.ty], it = MobLoot.roll(mo.ty), reward = addRewards(players[c.uid], it, c.uid);
      if (!reward.ok) {
        const entries = Object.entries(it).filter(([id, quantity]) => ItemInventory.isId(id) && Number.isSafeInteger(quantity) && quantity > 0);
        const drops = entries.flatMap(([id, quantity]) => ItemDrops.createDrops(id, quantity, playerDropPosition(c), now));
        if (world.itemDrops.length + drops.length <= ItemDrops.MAX_DROPS) {
          world.itemDrops = ItemDrops.expire([...world.itemDrops, ...drops], now); drops.forEach(drop => bc({ t: 'ID', drop }));
        }
        tx(c, { t: 'L', it: {}, m: 'Tas penuh; loot dijatuhkan di dekatmu.' });
      } else {
        tx(c, { t: 'L', it, inventory: ItemInventory.toLegacy(reward.ledger.state, players[c.uid].me.inventory), inventoryState: reward.ledger.state,
          revision: reward.ledger.state.revision, m: '🏆 ' + T.n + ' tumbang! Loot berhasil didapat.' });
      }
      save();
    }
  } else if (m.t === 'vc') {                           // voice chat: status nyala/mati
    c.vc = m.on ? 1 : 0; bc({ t: 'vc', id: c.id, on: c.vc }, c);
  } else if (m.t === 'V') {                            // voice chat: relay sinyal WebRTC antar pemain
    const o = cl.get(m.to | 0);
    if (o && o.j && o.vc && m.d && JSON.stringify(m.d).length < 8000) tx(o, { t: 'V', from: c.id, d: m.d });
  } else if (m.t === 'W') {                            // hanya host yang mengesahkan snapshot rakit
    expireWorldProposals(now);
    if (!okRaft(m.w)) return;
    if (m.base !== world.rev) return sendWorldCorrection(c);
    const host = getHost();
    if (host === c) {
      if (m.proposal !== undefined) {
        const proposal = pendingWorldProposals.get(m.proposal);
        if (!proposal || proposal.hostId !== c.id || proposal.base !== world.rev) return sendWorldCorrection(c, 'Persetujuan perubahan rakit tidak valid.');
        pendingWorldProposals.delete(m.proposal);
      }
      acceptWorld(c, m.w);
    } else if (host) {
      const token = nextWorldProposal++;
      pendingWorldProposals.set(token, { from: c.id, hostId: host.id, base: world.rev, createdAt: now });
      tx(host, { t: 'WP', proposal: token, from: c.id, base: world.rev, w: m.w });
    }
  } else if (m.t === 'WD') {                            // host menolak proposal snapshot dari pemain lain
    expireWorldProposals(now);
    const proposal = pendingWorldProposals.get(m.proposal);
    if (getHost() === c && proposal && proposal.hostId === c.id) {
      pendingWorldProposals.delete(m.proposal);
      const sender = cl.get(proposal.from);
      if (sender && sender.j) sendWorldCorrection(sender, 'Host menolak perubahan rakit yang diajukan.');
    }
  } else if (m.t === 'S') {                            // host mengatur pelayaran; semua pemain boleh melaporkan penemuan di pulau yang sedang diinjak
    const host = getHost();
    if (!validStory(m.s)) return;
    if (host === c) {
      const s = { D: Math.max(0, Math.min(1e7, m.s.D)), i: Math.max(0, Math.min(8, m.s.i)),
        r: m.s.r.map(v => (v ? 1 : 0)), cut: Array.isArray(m.s.cut) ? [...new Set(m.s.cut)] : [], X: Number.isFinite(m.s.X) ? Math.max(-48, Math.min(48, m.s.X)) : 0 };
      world.s = s; save(); bc({ t: 'S', s }, c);
    } else if (c.il && now - c.il.t <= 1200) {
      const islandIndex = c.il.i, current = world.s || { D: 0, i: 0, r: [], cut: [] };
      const next = { D: current.D || 0, i: current.i || 0, r: current.r.slice(), cut: Array.isArray(current.cut) ? current.cut.slice() : [], X: Number.isFinite(current.X) ? current.X : 0 };
      let changed = false;
      if (m.s.r[islandIndex] && !next.r[islandIndex]) { next.r[islandIndex] = 1; changed = true; }
      const prefix = islandIndex + ':';
      for (const key of (m.s.cut || [])) {
        if (key.startsWith(prefix) && !next.cut.includes(key)) { next.cut.push(key); changed = true; }
      }
      if (changed) { world.s = next; save(); bc({ t: 'S', s: next }, c); }
    }
  } else if (m.t === 'P') {                            // snapshot klien tidak boleh menimpa jumlah item milik server
    const profile = players[c.uid];
    if (profile && isPlayerState(m.me)) {
      if (!profile.me) {
        // Satu kali impor save lama saat profil server belum pernah dibuat.
        const imported = ItemInventory.fromLegacy(m.me.inventory, m.me.durability || {});
        if (!imported) return tx(c, { t: 'ITR', ok: false, reason: 'Inventaris awal terlalu besar untuk dimigrasikan.' });
        profile.inventoryState = imported;
        itemLedgers.set(c.uid, ItemTransactions.createLedger(imported));
        profile.me = { ...m.me, gear: sanitiseItemGear(m.me.gear, imported), inventory: ItemInventory.toLegacy(imported, m.me.inventory), durability: ItemInventory.durabilityMap(imported) };
      } else {
        const ledger = inventoryLedger(c.uid, profile);
        profile.me = { ...m.me, gear: sanitiseItemGear({ ...(profile.me.gear || {}), ...(m.me.gear || {}) }, ledger.state), inventory: ItemInventory.toLegacy(ledger.state, profile.me.inventory || {}), durability: ItemInventory.durabilityMap(ledger.state) };
        syncInventoryProfile(profile, ledger);
      }
      save();
      const ledger = inventoryLedger(c.uid, profile);
      tx(c, { t: 'IS', inventoryState: ledger.state, inventory: profile.me.inventory, durability: profile.me.durability, gear: profile.me.gear, revision: ledger.state.revision });
    }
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
      const passiveFlee = (T.style === 'passive' || T.style === 'shy') && tg && bd < T.flee;
      const targetRange = T.style === 'passive' || T.style === 'shy' ? T.flee : T.aggro;
      if (tg && (passiveFlee || bd < (m.tg === tg.id ? T.aggro + 7 : T.aggro))) {
        m.tg = tg.id;
        dx = tg.il.x - m.x; dz = tg.il.z - m.z; sp = T.sp;
        const fleeing = passiveFlee || (T.style === 'skittish' && m.hp < T.hp * .45);
        if (T.style === 'passive' || T.style === 'shy') sp *= 1.35;
        if (T.style === 'charge' && bd < 7) sp *= 1.7;
        if (T.style === 'heavy' && bd < 10) sp *= 1.35;
        if (fleeing) { dx = m.x - tg.il.x; dz = m.z - tg.il.z; sp *= 1.25; }
        if (!fleeing && T.d > 0 && bd < T.reach + T.sc * .25) { sp = 0; if (m.cd <= 0) { m.cd = T.cd; const damage = Math.round(T.d * (.85 + Math.random() * .3)); tx(tg, { t: 'D', d: damage, s: T.n, fx: T.style === 'venom' ? 'venom' : T.style === 'heavy' ? 'stagger' : T.style === 'charge' ? 'charge' : '' }); } }
      } else {
        if (bd > Math.max(T.aggro + 7, (T.flee || 0) + 2) || !tg) m.tg = 0;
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
setInterval(() => { const before = world.deaths.map(d => d.id); world.deaths = DeathCore.expireDrops(world.deaths, Date.now()); const alive = new Set(world.deaths.map(d => d.id)); const expired = before.filter(id => !alive.has(id)); if (expired.length) { save(); for (const id of expired) bc({ t: 'GX', id }); } }, 5000).unref();
