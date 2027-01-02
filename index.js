// Server situs + multiplayer Raft.  MAIN_FILE = index.js
// WebSocket ditulis manual (tanpa paket "ws"), jadi cukup dependency express yang sudah ada.
const express = require('express'), path = require('path'), fs = require('fs'), crypto = require('crypto');
const app = express(), PUB = path.join(__dirname, 'public'), GAME = path.join(__dirname, 'game'), DATA = process.env.RAFT_DATA_DIR ? path.resolve(process.env.RAFT_DATA_DIR) : path.join(__dirname, 'data');
const PORT = Number(process.env.PORT) || 3000, HOST = '0.0.0.0', MAXP = +process.env.MAX_PLAYERS || 8, MAXF = 1.5e6;
const ALLOWED_ORIGINS = String(process.env.RAFT_ALLOWED_ORIGINS || '').split(',').map(v => v.trim()).filter(Boolean);

// Resolve the saved world identity before loading the shared generator. This makes
// every server-side default-seed call use the same per-save seed from first boot.
const { readJsonFile, writeJsonAtomic } = require('./game/raft/js/persistence-core.js');
fs.mkdirSync(DATA, { recursive: true });
const rd = (f, d) => readJsonFile(DATA, f, d);
const SCHEMA = 2;
const worldFilePath = path.join(DATA, 'world.json');
const rawWorld = rd('world.json', { v: SCHEMA, w: null, s: null });
if (!rawWorld || typeof rawWorld !== 'object' || Array.isArray(rawWorld)) throw new Error('world.json memiliki struktur akar yang tidak valid; save dipertahankan.');
if (rawWorld.rev !== undefined && (!Number.isSafeInteger(rawWorld.rev) || rawWorld.rev < 0)) {
  throw new Error('world.json memiliki nomor revisi tidak valid; save dipertahankan.');
}
const WorldIdentity = require('./game/raft/js/world-identity-core.js');
const worldIdentity = WorldIdentity.resolveWorldIdentity({ stored: rawWorld.worldIdentity, rawWorld,
  hasSaveFile: fs.existsSync(worldFilePath), cryptoImpl: crypto, now: Date.now() });
globalThis.RAFT_WORLD_IDENTITY = worldIdentity;

// ===== penyimpanan (folder data/, tidak bisa diunduh dari browser) =====
const { isRaft, isPlayerState } = require('./game/raft/js/server-validation-core.js');
const MPSEC = require('./game/raft/js/multiplayer-security-core.js');
const WebSocketFrames = require('./game/raft/js/websocket-frame-core.js');
const IslandWorld = require('./game/raft/js/island-world-core.js');
IslandWorld.useSceneryTerrain(require('./game/raft/js/island-terrain-core.js'));
const IslandCatalog = require('./game/raft/js/island-catalog-core.js');
const CaveCore = require('./game/raft/js/cave-mining-core.js');
const ResourceNodeCore = require('./game/raft/js/resource-node-core.js');
const ACTIVE_ISLAND_COUNT = IslandWorld.ACTIVE_ISLAND_COUNT || 5;
const MAX_TREE_RECORDS = 100000; // bounded save footprint; the procedural world itself has no island-count cap.
const MobLoot = require('./game/raft/js/mob-loot-core.js');
const Fauna = require('./game/raft/js/fauna-database.js');
const FaunaPopulation = require('./game/raft/js/fauna-population-core.js');
const ProceduralCaches = require('./game/raft/js/procedural-cache-core.js');
const VillageSimulation = require('./game/raft/js/village-simulation-core.js');
const FaunaEcosystem = require('./game/raft/js/fauna-ecosystem-core.js');
const DeathCore = require('./game/raft/js/death-core.js');
const Trade = require('./game/raft/js/npc.js');
const ItemSystem = require('./game/raft/js/item-system-core.js');
const ItemInventory = require('./game/raft/js/item-inventory-core.js');
require('./game/raft/js/item-recipes-core.js');
const ItemTransactions = require('./game/raft/js/item-transaction-core.js');
const ItemDrops = require('./game/raft/js/item-drop-core.js');
const ItemDropVisibility = require('./game/raft/js/item-drop-visibility-core.js');
const VesselAttachment = require('./game/raft/js/vessel-attachment-core.js');
const VesselCoordinates = require('./game/raft/js/vessel-coordinate-core.js');
const VesselEngineAuthority = require('./game/raft/js/vessel-engine-authority-core.js');
const VesselSimulation = require('./game/raft/js/vessel-simulation-core.js');
const WorldAuthority = require('./game/raft/js/raft-world-authority-core.js');
const TreeInteraction = require('./game/raft/js/tree-interaction-core.js');
const SharkTargets = require('./game/raft/js/shark-target-core.js');
const SharkMotion = require('./game/raft/js/shark-motion-core.js');
const AuthCore = require('./game/raft/js/raft-auth-core.js');
const AdminCore = require('./game/raft/js/raft-admin-core.js');
const BlockBlast = require('./game/block-blast/engine.js');
// Versi skema save tetap additive: { v, rev, w, s, e, worldIdentity, ... }.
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
  const receipts = Array.isArray(profile.itemTransactionReceipts) ? profile.itemTransactionReceipts.slice(-ItemTransactions.HISTORY_LIMIT).filter(row =>
    row && typeof row === 'object' && typeof row.id === 'string' && /^[a-zA-Z0-9_-]{12,64}$/.test(row.id) && typeof row.ok === 'boolean') : [];
  players[uid] = { n: profile.n, me: profile.me == null ? null : profile.me,
    inventoryState: profile.inventoryState == null ? null : profile.inventoryState, itemTransactionReceipts: receipts };
}
const validStory = MPSEC.validStory;
if (rawWorld.w != null && !isRaft(rawWorld.w)) throw new Error('world.json memiliki snapshot rakit tidak valid; server dihentikan agar save tidak tertimpa.');
if (rawWorld.s != null && !validStory(rawWorld.s)) throw new Error('world.json memiliki data pelayaran tidak valid; server dihentikan agar save tidak tertimpa.');
const cacheCount = IslandWorld.radii().length * 3;
if (rawWorld.e !== undefined && (!Array.isArray(rawWorld.e) || rawWorld.e.length > cacheCount
  || rawWorld.e.some(flag => !(flag === 0 || flag === 1 || flag === false || flag === true)))) {
  throw new Error('world.json memiliki status peti pulau tidak valid; save dipertahankan.');
}
if (rawWorld.deaths !== undefined && !Array.isArray(rawWorld.deaths)) throw new Error('world.json memiliki daftar peti kematian tidak valid; save dipertahankan.');
if (rawWorld.itemDrops !== undefined && !Array.isArray(rawWorld.itemDrops)) throw new Error('world.json memiliki daftar item drop tidak valid; save dipertahankan.');
const validHarvestMap = (value, max = 100000, tree = false) => value === undefined || (!!value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length <= max && Object.entries(value).every(([key, row]) => {
    if (!/^\d{1,16}:\d{1,5}$/.test(key)) return false;
    const [islandId, slotId] = key.split(':').map(Number);
    if (!Number.isSafeInteger(islandId) || islandId < 0 || !Number.isSafeInteger(slotId) || slotId < 0) return false;
    const layout = tree ? IslandWorld.treeLayout(islandId) : IslandWorld.floraLayout(islandId);
    return !!layout[slotId] && (tree ? !!row && Number.isInteger(row.hits) && row.hits >= 1 && row.hits <= 5 && typeof row.cut === 'boolean' && row.cut === (row.hits >= 5) : row === true);
  }));
if (!validHarvestMap(rawWorld.harvestedTrees, MAX_TREE_RECORDS, true) || !validHarvestMap(rawWorld.harvestedFlora, MAX_TREE_RECORDS, false)) throw new Error('world.json memiliki status panen lingkungan tidak valid; save dipertahankan.');
const rawFauna = rawWorld.fauna;
if (rawFauna !== undefined && !FaunaPopulation.validateSnapshot(rawFauna, IslandWorld.allIslands().length)) throw new Error('world.json memiliki populasi fauna tidak valid; save dipertahankan.');
const rawProceduralFauna = rawWorld.proceduralFauna || {};
const faunaValidationBase = rawFauna?.islands || FaunaPopulation.createInitial(IslandWorld.allIslands(), MPSEC.ISLAND_RADII).islands;
if (!FaunaPopulation.validateProceduralSnapshot(rawProceduralFauna, faunaValidationBase)) throw new Error('world.json memiliki populasi fauna procedural tidak valid; save dipertahankan.');
const rawCaveMining = rawWorld.caveMining === undefined ? {} : rawWorld.caveMining;
if (!CaveCore.validateSnapshot(rawCaveMining)) throw new Error('world.json memiliki progres tambang goa tidak valid; save dipertahankan.');
const rawResourceNodes = rawWorld.resourceNodes === undefined ? {} : rawWorld.resourceNodes;
if (!ResourceNodeCore.validateSnapshot(rawResourceNodes, IslandWorld.DEFAULT_SEED)) throw new Error('world.json memiliki progres endapan mineral permukaan tidak valid; save dipertahankan.');
const rawProceduralCaches = rawWorld.proceduralCaches || {};
if (!ProceduralCaches.validateSnapshot(rawProceduralCaches)) throw new Error('world.json memiliki status peti procedural tidak valid; save dipertahankan.');
const rawShark = rawWorld.shark === undefined ? {} : rawWorld.shark;
if (!rawShark || typeof rawShark !== 'object' || Array.isArray(rawShark)
  || Object.keys(rawShark).some(key => !['x', 'z', 'ry', 'hp', 'deadUntil', 'angle', 'biteUntil', 'fleeUntil'].includes(key))
  || ['x', 'z', 'ry', 'angle'].some(key => rawShark[key] !== undefined && !Number.isFinite(rawShark[key]))
  || (rawShark.hp !== undefined && (!Number.isFinite(rawShark.hp) || rawShark.hp < 0 || rawShark.hp > 200))
  || ['deadUntil', 'biteUntil', 'fleeUntil'].some(key => rawShark[key] !== undefined && (!Number.isSafeInteger(rawShark[key]) || rawShark[key] < 0))) throw new Error('world.json memiliki status hiu tidak valid; save dipertahankan.');
const world = { v: SCHEMA, rev: rawWorld.rev === undefined ? 0 : rawWorld.rev, worldIdentity, w: rawWorld.w ?? null, s: rawWorld.s ?? null,
  e: Array.from({ length: cacheCount }, (_, i) => Array.isArray(rawWorld.e) && (rawWorld.e[i] === 1 || rawWorld.e[i] === true) ? 1 : 0),
  deaths: DeathCore.expireDrops(rawWorld.deaths, Date.now()), itemDrops: ItemDrops.expire(rawWorld.itemDrops, Date.now()),
  harvestedTrees: rawWorld.harvestedTrees || {}, harvestedFlora: rawWorld.harvestedFlora || {}, fauna: rawFauna ? FaunaPopulation.restore(rawFauna) : null,
  proceduralFauna: rawProceduralFauna, proceduralCaches: rawProceduralCaches, caveMining: rawCaveMining, resourceNodes: rawResourceNodes,
  shark: { x: Number.isFinite(rawShark.x) ? rawShark.x : 14, z: Number.isFinite(rawShark.z) ? rawShark.z : 0,
    ry: Number.isFinite(rawShark.ry) ? rawShark.ry : 0, hp: Number.isFinite(rawShark.hp) ? rawShark.hp : 100,
    deadUntil: Number.isSafeInteger(rawShark.deadUntil) ? rawShark.deadUntil : 0, angle: Number.isFinite(rawShark.angle) ? rawShark.angle : 0,
    biteUntil: Number.isSafeInteger(rawShark.biteUntil) ? rawShark.biteUntil : 0, fleeUntil: Number.isSafeInteger(rawShark.fleeUntil) ? rawShark.fleeUntil : 0 } };
// Persist a newly generated or migrated identity immediately. A server restart
// before the first gameplay mutation must not roll a different world seed.
if (rawWorld.worldIdentity == null) writeJsonAtomic(DATA, 'world.json', { ...rawWorld, worldIdentity });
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
  ledger = ItemTransactions.createLedger(state, profile.itemTransactionReceipts || []);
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
  profile.itemTransactionReceipts = [...ledger.history.entries()].slice(-ItemTransactions.HISTORY_LIMIT).map(([id, receipt]) => ({ id, ok: receipt.ok === true || receipt.ok === undefined }));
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
function vesselLocalPlayerPosition(c) {
  if (!world.w || !c || !Number.isFinite(c.x) || !Number.isFinite(c.z)) return null;
  const current = VesselAttachment.frameFor(world.w, Number.isFinite(world.s?.H) ? world.s.H : 0);
  if (!current) return null;
  const local = VesselCoordinates.worldToLocal({ x: c.x, z: c.z }, current.frame);
  return { x: local.x + current.center.x, z: local.z + current.center.z };
}
function playerDropPosition(c) {
  const island = c.il && Date.now() - c.il.t <= 1500 ? c.il.i : -1;
  const position = { x: island >= 0 ? c.il.x : c.x, y: Math.max(-20, Math.min(20, Number(c.y) || 1)), z: island >= 0 ? c.il.z : c.z, island };
  // The server derives vessel-local attachment from its accepted player position,
  // the current validated raft footprint, and the server-owned sailing heading.
  if (island < 0 && world.w && Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z)) {
    const attachment = VesselAttachment.createAttachment(world.w, world.s?.H || 0, position);
    if (attachment) return { ...position, floating: false, attachment };
  }
  return { ...position, floating: island < 0 && c.safeSurface !== true };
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

// ===== Akun Raft dan sesi autentikasi =====
const accountRaw = rd('accounts.json', { v: 1, accounts: {} });
if (!accountRaw || typeof accountRaw !== 'object' || Array.isArray(accountRaw)
  || accountRaw.v !== 1 || !accountRaw.accounts || typeof accountRaw.accounts !== 'object' || Array.isArray(accountRaw.accounts)) {
  throw new Error('accounts.json memiliki struktur tidak valid; file dipertahankan dan server dihentikan.');
}
const accounts = Object.create(null), accountByName = new Map(), authSessions = new Map();
for (const [uid, account] of Object.entries(accountRaw.accounts)) {
  if (!AuthCore.validStoredAccount(uid, account)) throw new Error(`Akun Raft ${String(uid).slice(0, 8)} rusak; accounts.json dipertahankan.`);
  const key = account.username.toLocaleLowerCase('en-US');
  if (accountByName.has(key)) throw new Error(`Nama akun ganda (${account.username}); accounts.json dipertahankan.`);
  accounts[uid] = { ...account }; accountByName.set(key, accounts[uid]);
}
const persistAccounts = () => writeJsonAtomic(DATA, 'accounts.json', { v: 1, accounts });
const allowDefaultAdmin = AdminCore.allowDefaultAdmin(process.env);
const configuredAdminPassword = process.env.RAFT_ADMIN_PASSWORD;
if (configuredAdminPassword && !AuthCore.passwordValid(configuredAdminPassword, 10)) throw new Error('RAFT_ADMIN_PASSWORD harus 10–128 karakter.');
let authPolicyChanged = false;
// Existing default admin accounts follow the same environment policy after an update.
for (const account of Object.values(accounts)) {
  if (account.role !== 'admin' || account.username !== 'admin' || !AuthCore.verifyPassword('admin', account.passwordHash)) continue;
  const required = !allowDefaultAdmin;
  if (account.mustChangePassword !== required) { account.mustChangePassword = required; authPolicyChanged = true; }
}
if (![...accountByName.values()].some(row => row.role === 'admin')) {
  const uid = crypto.randomBytes(12).toString('hex');
  const bootstrapPassword = configuredAdminPassword || 'admin';
  const admin = { uid, username: 'admin', role: 'admin', passwordHash: AuthCore.hashPassword(bootstrapPassword),
    mustChangePassword: !configuredAdminPassword && !allowDefaultAdmin, createdAt: Date.now() };
  accounts[uid] = admin; accountByName.set('admin', admin); authPolicyChanged = true;
}
if (authPolicyChanged) persistAccounts();
if (allowDefaultAdmin && !configuredAdminPassword) console.warn('[Raft Auth] MODE PENGUJIAN: login admin/admin aktif. Sebelum rilis publik, jalankan dengan NODE_ENV=production dan set RAFT_ADMIN_PASSWORD.');
let seededAccountProfiles = false;
for (const account of Object.values(accounts)) {
  if (!players[account.uid]) { players[account.uid] = { n: account.username, me: null }; seededAccountProfiles = true; }
  else if (players[account.uid].n !== account.username) players[account.uid].n = account.username;
}
if (seededAccountProfiles) save();
const authRate = new Map();
function allowAuthAttempt(req) {
  const ip = String(req.ip || req.socket?.remoteAddress || 'unknown'), now = Date.now();
  const row = authRate.get(ip) || { at: now, count: 0 };
  if (now - row.at > 15 * 60 * 1000) { row.at = now; row.count = 0; }
  row.count++; authRate.set(ip, row);
  if (authRate.size > 2000) for (const [key, value] of authRate) if (now - value.at > 30 * 60 * 1000) authRate.delete(key);
  return row.count <= 12;
}
const sessionKey = token => crypto.createHash('sha256').update(String(token)).digest('hex');
function setRaftSession(req, res, account) {
  const token = crypto.randomBytes(32).toString('base64url'), expiresAt = Date.now() + 30 * 86400 * 1000;
  authSessions.set(sessionKey(token), { uid: account.uid, expiresAt });
  res.cookie('raft_session', token, { maxAge: 30 * 86400 * 1000, httpOnly: true, sameSite: 'strict', secure: !!req.secure, path: '/' });
}
function accountPublic(account) { return { username: account.username, role: account.role, isAdmin: account.role === 'admin', mustChangePassword: account.mustChangePassword }; }
function sameOriginMutation(req, res, next) {
  if (!MPSEC.sameOrigin(req.headers.origin, req.headers.host, ALLOWED_ORIGINS)) return res.status(403).json({ error: 'Origin tidak diizinkan.' });
  next();
}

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

app.use((req, _res, next) => {
  const token = ck(req.headers.cookie).raft_session;
  if (typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    const key = sessionKey(token), session = authSessions.get(key);
    if (session && session.expiresAt > Date.now()) {
      const account = accounts[session.uid];
      if (account) { req.raftAccount = account; req.raftUid = account.uid; }
      else authSessions.delete(key);
    } else if (session) authSessions.delete(key);
  }
  next();
});
app.get('/api/raft/world/identity', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!req.raftAccount) return res.status(401).json({ error: 'Login diperlukan.' });
  res.json({ identity: world.worldIdentity });
});
app.get('/api/raft/auth/me', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!req.raftAccount) return res.status(401).json({ authenticated: false });
  res.json({ authenticated: true, account: accountPublic(req.raftAccount) });
});
app.post('/api/raft/auth/login', sameOriginMutation, (req, res) => {
  if (!allowAuthAttempt(req)) return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi 15 menit.' });
  const username = AuthCore.normalizeUsername(req.body?.username), password = req.body?.password;
  const account = username && accountByName.get(username.toLocaleLowerCase('en-US'));
  if (!account || !AuthCore.verifyPassword(password, account.passwordHash)) return res.status(401).json({ error: 'Nama akun atau password salah.' });
  setRaftSession(req, res, account);
  res.set('Cache-Control', 'no-store').json({ ok: true, account: accountPublic(account) });
});
app.post('/api/raft/auth/register', sameOriginMutation, (req, res) => {
  if (!allowAuthAttempt(req)) return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi 15 menit.' });
  const username = AuthCore.normalizeUsername(req.body?.username), password = req.body?.password;
  if (!username) return res.status(400).json({ error: 'Nama akun 3–16 karakter: huruf, angka, titik, garis bawah, atau strip.' });
  if (username.toLowerCase() === 'admin') return res.status(409).json({ error: 'Nama admin sudah disediakan.' });
  if (!AuthCore.passwordValid(password, 8)) return res.status(400).json({ error: 'Password harus 8–128 karakter.' });
  if (accountByName.has(username.toLocaleLowerCase('en-US'))) return res.status(409).json({ error: 'Nama akun sudah dipakai.' });
  const uid = crypto.randomBytes(12).toString('hex');
  const account = { uid, username, role: 'player', passwordHash: AuthCore.hashPassword(password), mustChangePassword: false, createdAt: Date.now() };
  accounts[uid] = account; accountByName.set(username.toLocaleLowerCase('en-US'), account);
  const legacy = players[req.blockBlastId];
  if (legacy && legacy.n.toLocaleLowerCase('en-US') === username.toLocaleLowerCase('en-US')) {
    players[uid] = { n: username, me: legacy.me, inventoryState: legacy.inventoryState, itemTransactionReceipts: legacy.itemTransactionReceipts || [] };
  } else players[uid] = { n: username, me: null };
  try { persistAccounts(); save(); }
  catch (error) {
    delete accounts[uid]; accountByName.delete(username.toLocaleLowerCase('en-US')); delete players[uid];
    return res.status(500).json({ error: 'Akun gagal disimpan. Data lama tidak dihapus.' });
  }
  setRaftSession(req, res, account);
  res.status(201).set('Cache-Control', 'no-store').json({ ok: true, account: accountPublic(account) });
});
app.post('/api/raft/auth/change-password', sameOriginMutation, (req, res) => {
  const account = req.raftAccount;
  if (!account) return res.status(401).json({ error: 'Login ulang terlebih dahulu.' });
  const oldPassword = req.body?.oldPassword, newPassword = req.body?.newPassword;
  if (!AuthCore.verifyPassword(oldPassword, account.passwordHash)) return res.status(401).json({ error: 'Password lama salah.' });
  const min = account.role === 'admin' ? 10 : 8;
  if (!AuthCore.passwordValid(newPassword, min)) return res.status(400).json({ error: `Password baru minimal ${min} karakter dan maksimal 128 karakter.` });
  const previous = account.passwordHash, oldFlag = account.mustChangePassword;
  account.passwordHash = AuthCore.hashPassword(newPassword); account.mustChangePassword = false;
  try { persistAccounts(); }
  catch (error) { account.passwordHash = previous; account.mustChangePassword = oldFlag; return res.status(500).json({ error: 'Password gagal disimpan.' }); }
  res.set('Cache-Control', 'no-store').json({ ok: true, account: accountPublic(account) });
});
app.post('/api/raft/auth/logout', sameOriginMutation, (req, res) => {
  const token = ck(req.headers.cookie).raft_session;
  if (token) authSessions.delete(sessionKey(token));
  res.clearCookie('raft_session', { httpOnly: true, sameSite: 'strict', secure: !!req.secure, path: '/' });
  res.json({ ok: true });
});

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
// agar multiplayer aktif. Mode offline/local sengaja dinonaktifkan; semua sesi harus melalui server.
const sendRaft = (_req, res) => fs.readFile(path.join(GAME, 'raft', 'index.html'), 'utf8', (e, h) => {
  if (e) return res.sendStatus(500);
  res.set('Cache-Control', 'no-cache').type('html').send(h.replace(/<head[^>]*>/i, m => m + '<script>window.RAFT_REQUIRE_ONLINE=true;window.MP=1</script>'));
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

// ===== BAGIAN 3: fauna berbasis database dan populasi per-bioma =====
// Nilai combat mob lama tetap berasal dari database dengan ID dan tuning yang sama.
const MT = Fauna.serverStats(), MTC = Fauna.clientMetadata();
const ISR = MPSEC.ISLAND_RADII; // 8 pulau cerita + 8 pulau eksplorasi dari generator seed tetap.
const islandFaunaLayout = IslandWorld.allIslands();
const initialFauna = world.fauna || FaunaPopulation.createInitial(islandFaunaLayout, ISR);
const restoredFauna = FaunaPopulation.restore(initialFauna);
const mons = restoredFauna.islands;
const faunaClock = restoredFauna.clock;
const proceduralMons = FaunaPopulation.restoreProcedural(world.proceduralFauna);
let mid = Math.max(FaunaPopulation.nextId(mons), FaunaPopulation.nextId([...proceduralMons.values()]));
const faunaSyncAt = new Map(), villageSyncAt = new Map();
function getFaunaGroup(index) { return Number.isSafeInteger(index) && index >= 0 ? (index < mons.length ? mons[index] : proceduralMons.get(index) || null) : null; }
function persistFauna() { world.fauna = FaunaPopulation.snapshot(mons, faunaClock); world.proceduralFauna = FaunaPopulation.snapshotProcedural(proceduralMons); }
function ensureProceduralFauna(index) {
  if (!Number.isSafeInteger(index) || index < 16) return getFaunaGroup(index);
  if (proceduralMons.has(index)) return proceduralMons.get(index);
  const island = IslandWorld.getIsland(index);
  if (!island?.infinite || proceduralMons.size >= FaunaPopulation.MAX_PROCEDURAL_ISLANDS) return null;
  const group = FaunaPopulation.createProceduralIsland(island, index, IslandWorld.DEFAULT_SEED, mid);
  proceduralMons.set(index, group);
  mid = Math.max(mid, FaunaPopulation.nextId([...proceduralMons.values()]));
  persistFauna(); save();
  return group;
}
if (!world.fauna) { persistFauna(); save(); }

// ===== WebSocket manual =====
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
let nid = 1;
const cl = new Map();
const treeChopCooldowns = new Map();
let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (vesselTickTimer) clearInterval(vesselTickTimer);
  if (typeof mons !== 'undefined') persistFauna();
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
function resolveVesselDrop(drop) { return VesselAttachment.resolveDrop(drop, world.w, world.s?.H || 0) || { ...drop }; }
function clientItemDropSnapshot(client, now = Date.now()) {
  const projected = world.itemDrops.map(resolveVesselDrop).filter(Boolean);
  return ItemDropVisibility.selectForClient(projected, client, now, 82, 48);
}
function deathDropSnapshot() { return world.deaths.map(resolveVesselDrop).filter(Boolean); }
function sendItemDropNearby(drop, now = Date.now()) {
  const projected = resolveVesselDrop(drop);
  if (!projected) return;
  for (const client of cl.values()) if (client.j && ItemDropVisibility.isVisibleToClient(projected, client, now, 90)) tx(client, { t: 'ID', drop: projected });
}

server.on('upgrade', (req, s) => {
  const k = req.headers['sec-websocket-key'], token = ck(req.headers.cookie).raft_session;
  const session = typeof token === 'string' ? authSessions.get(sessionKey(token)) : null;
  const account = session && session.expiresAt > Date.now() ? accounts[session.uid] : null;
  const uid = account && !account.mustChangePassword ? account.uid : null;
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
  const c = { id: nid++, uid, username: account.username, role: account.role, s, replaced: false, buf: Buffer.alloc(0), frameState: { chunks: null, bytes: 0, fragments: 0 }, alive: 1, j: 0, n: '', x: 0, y: 0, z: 0, r: 0, safeSurface: false, il: null, lastIsland: -1, lastIslandAt: 0, lastTreeChopAt: 0, lp: 0, lh: 0, rl: Object.create(null), msgWindowAt: 0, msgCount: 0 };
  cl.set(c.id, c); s.setNoDelay(true);
  s.on('data', d => onData(c, d)); s.on('error', () => {});
  s.on('close', () => { cl.delete(c.id); if (c.j) {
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
  const p = players[c.uid];
  if (!p || !c.username) return tx(c, { t: 'e', m: 'Profil akun belum siap. Muat ulang halaman.' });
  p.n = c.username;
  cl.forEach(o => { if (o.uid === c.uid && o !== c) {
    // Mark the superseded connection before closing it so it cannot briefly remain the vessel host.
    if (getHost() === o) { vesselInput = null; vesselInputHostId = 0; lastVesselHostId = 0; }
    o.replaced = true; o.s.destroy();
  } }); // satu akun = satu sesi
  if ([...cl.values()].filter(o => o.j && o.uid !== c.uid).length >= MAXP) return tx(c, { t: 'e', m: 'Server penuh.' });
  c.n = c.username; c.j = 1;
  const ledger = p.me ? inventoryLedger(c.uid, p) : null;
  if (ledger) syncInventoryProfile(p, ledger);
  tx(c, { t: 'w', id: c.id, n: c.n, role: c.role, isAdmin: c.role === 'admin', host: getHost() ? getHost().id : c.id, me: p.me, worldIdentity: world.worldIdentity,
    inventoryState: ledger ? ledger.state : null, w: world.w, rev: world.rev, s: world.s, e: world.e, proceduralCaches: world.proceduralCaches, itemDrops: clientItemDropSnapshot(c),
    harvestedTrees: world.harvestedTrees, harvestedFlora: world.harvestedFlora, caveMining: world.caveMining, resourceNodes: world.resourceNodes, deaths: deathDropSnapshot(), shark: world.shark,
    mt: MTC, vc: [...cl.values()].filter(o => o.j && o.vc).map(o => o.id) });
  tx(c, { t: 'hi', id: c.id, n: c.n, o: [...cl.values()].filter(o => o !== c && o.j).map(o => ({ t: 'p', id: o.id, n: o.n, x: o.x, y: o.y, z: o.z, r: o.r })) });
  bc({ t: 'c', n: 'Server', m: c.n + ' bergabung.' }, c);
}

function getHost() { return [...cl.values()].find(o => o.j && !o.replaced) || null; }
function sendWorldCorrection(c, note = 'Snapshot rakit tertinggal; dunia disinkronkan ulang.') {
  const profile = players[c.uid];
  const ledger = profile && profile.me && isPlayerState(profile.me) ? inventoryLedger(c.uid, profile) : null;
  tx(c, { t: 'WR', rev: world.rev, w: world.w, worldIdentity: world.worldIdentity, m: note,
    inventoryState: ledger ? ledger.state : null,
    inventory: ledger ? profile.me.inventory : undefined,
    durability: ledger ? profile.me.durability : undefined,
    gear: ledger ? profile.me.gear : undefined,
    revision: ledger ? ledger.state.revision : undefined });
}
function acceptWorld(c, snapshot, payerUid = c.uid) {
  if (!world.w) {
    // First world import preserves existing/offline raft saves, but server clamps each engine to its supported tank capacity.
    const imported = JSON.parse(JSON.stringify(snapshot));
    for (const prop of imported.props || []) if (prop && prop.t === 26) {
      prop.fuel = Math.max(0, Math.min(VesselEngineAuthority.FUEL_CAPACITY, Number.isFinite(prop.fuel) ? prop.fuel : 0));
    }
    world.w = imported;
  } else {
    const payer = players[payerUid];
    if (!payer || !payer.me || !isPlayerState(payer.me)) {
      // Joining players may echo the unchanged raft before their first P profile sync.
      // Allow only a strict zero-cost/zero-refund no-op snapshot in that window.
      const emptyState = ItemInventory.createEmpty();
      const unchanged = WorldAuthority.buildDelta(world.w, snapshot, emptyState, { capacity: ItemSystem.DEFAULT_CAPACITY });
      if (!unchanged.ok || Object.keys(unchanged.charged || {}).length || Object.keys(unchanged.refunded || {}).length) {
        sendWorldCorrection(c, 'Inventaris pemilik perubahan belum tersinkron.');
        const sender = [...cl.values()].find(client => client.uid === payerUid);
        if (sender && sender !== c) sendWorldCorrection(sender, 'Inventaris belum tersinkron; perubahan rakit ditolak.');
        return false;
      }
      world.w = unchanged.world;
    } else {
    const ledger = inventoryLedger(payerUid, payer);
    const delta = WorldAuthority.buildDelta(world.w, snapshot, ledger.state, {
      researched: payer.me.researched || {}, capacity: ItemSystem.DEFAULT_CAPACITY
    });
    if (!delta.ok) {
      sendWorldCorrection(c, delta.reason || 'Perubahan bangunan ditolak server.');
      const sender = [...cl.values()].find(client => client.uid === payerUid);
      if (sender && sender !== c) sendWorldCorrection(sender, delta.reason || 'Bahan atau refund bangunan tidak valid.');
      return false;
    }
    world.w = delta.world;
    if (delta.inventoryState.revision !== ledger.state.revision) {
      ledger.state = delta.inventoryState;
      syncInventoryProfile(payer, ledger);
      const sender = [...cl.values()].find(client => client.uid === payerUid);
      if (sender) tx(sender, { t: 'IS', inventoryState: ledger.state, inventory: payer.me.inventory, durability: payer.me.durability,
        gear: payer.me.gear, revision: ledger.state.revision, m: 'Material bangunan dan refund divalidasi server.' });
    }
    }
  }
  world.rev = (Number.isSafeInteger(world.rev) ? world.rev : 0) + 1;
  save();
  bc({ t: 'W', w: world.w, rev: world.rev });
  return true;
}
function handleItemTransaction(c, request, now = Date.now()) {
  const profile = players[c.uid];
  if (!profile || !profile.me || !isPlayerState(profile.me)) {
    tx(c, { t: 'ITR', ok: false, requestId: request && request.requestId, reason: 'Profil inventaris belum tersinkron.' });
    return;
  }
  const ledger = inventoryLedger(c.uid, profile);
  const worldActions = new Set(['plantCrop', 'fertilizeCrop', 'harvestCrop', 'collectSaltWater', 'startStation', 'collectProcess', 'storageTransfer', 'chopTree', 'gatherFlora', 'mineCave', 'mineResource', 'refuelEngine']);
  const isWorldAction = worldActions.has(request.action);
  const transaction = { requestId: request.requestId, baseRevision: request.baseRevision, action: isWorldAction ? 'world' : request.action,
    worldAction: isWorldAction ? request.action : undefined, itemId: request.itemId, quantity: request.quantity, recipeId: request.recipeId, offerId: request.offerId,
    instanceUid: request.instanceUid, amount: request.amount, dropId: request.dropId, pickupMethod: request.pickupMethod, propId: request.propId,
    seedId: request.seedId, inputId: request.inputId, processKind: request.processKind, direction: request.direction,
    island: request.island, slot: request.slot, weapon: request.weapon, caveId: request.caveId, nodeId: request.nodeId };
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
    const storedDrop = world.itemDrops.find(row => row.id === request.dropId) || null;
    pickupDrop = storedDrop ? resolveVesselDrop(storedDrop) : null;
    const hookPickup = request.pickupMethod === 'hook';
    const pickupRange = hookPickup ? ((profile.me.gear || {}).jangkar ? 48 : 34) : 3.5;
    // Floating drops use the actual world position, not island-local coordinates.
    const pickupPosition = hookPickup && pickupDrop?.floating
      ? { island: -1, x: c.x, y: c.y, z: c.z }
      : { ...playerPosition, y: c.y };
    if (!pickupDrop || !ItemDrops.withinReach(pickupDrop, pickupPosition, now, pickupRange, 8)) {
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
    canPickup: drop => {
      const hookPickup = transaction.pickupMethod === 'hook';
      const pickupRange = hookPickup ? ((profile.me.gear || {}).jangkar ? 48 : 34) : 3.5;
      const pickupPosition = hookPickup && drop.floating
        ? { island: -1, x: c.x, y: c.y, z: c.z }
        : { ...playerPosition, y: c.y };
      return !!pickupDrop && drop.id === pickupDrop.id
        && ItemDrops.withinReach(drop, pickupPosition, now, pickupRange, 8);
    },
    applyWorldAction: (txRequest, state) => {
      const common = { uid: c.uid, capacity: ItemSystem.DEFAULT_CAPACITY, seed: IslandWorld.DEFAULT_SEED };
      if (txRequest.worldAction === 'mineCave') {
        const caveId = txRequest.caveId, nodeId = txRequest.nodeId, weapon = txRequest.weapon;
        const miningWait = CaveCore.miningCooldownRemaining(c.lastCaveMineAt, now);
        if (miningWait > 0) return { ok: false, reason: `Tunggu ${(miningWait / 1000).toFixed(1)} detik sebelum ayunan berikutnya.` };
        if (!c.il || now - c.il.t > 1200 || c.il.i !== txRequest.island || c.il.caveId !== caveId
          || !Number.isFinite(c.il.y) || !CaveCore.isInsideRoom(c.il.i, caveId, c.il.x, c.il.y, c.il.z))
          return { ok: false, reason: 'Kamu harus berada di dalam goa yang sama untuk menambang.' };
        if (!['beliung', 'beliungbesi'].includes(weapon) || !(profile.me.gear || {})[weapon])
          return { ok: false, reason: 'Gunakan beliung yang sudah dibuat untuk menambang.' };
        if (!CaveCore.isNearNode(c.il.i, caveId, nodeId, c.il.x, c.il.y, c.il.z, 5.2))
          return { ok: false, reason: 'Dekati urat mineral dan arahkan pandangan ke batu.' };
        const instance = state.slots.find(row => row.id === weapon && row.durability > 0);
        if (!instance) return { ok: false, reason: 'Beliung rusak atau tidak tersedia.' };
        const mining = CaveCore.applyHit(world.caveMining, c.il.i, caveId, nodeId);
        if (!mining.ok) return mining;
        const damaged = ItemInventory.damage(state, instance.uid, 1);
        if (!damaged.ok) return { ok: false, reason: damaged.reason || 'Daya tahan beliung gagal diperbarui.' };
        let nextInventory = damaged.state;
        if (mining.reward) {
          const added = ItemInventory.add(nextInventory, mining.reward.itemId, mining.reward.quantity,
            { capacity: ItemSystem.DEFAULT_CAPACITY });
          if (!added.ok) return { ok: false, reason: 'Tas penuh. Kosongkan ruang sebelum mengambil mineral.' };
          nextInventory = added.state;
        }
        const nextCaveMining = { ...world.caveMining, [mining.key]: { hits: mining.update.hits, depleted: mining.update.depleted } };
        c.lastCaveMineAt = now;
        return { ok: true, inventoryState: nextInventory, damage: { broken: damaged.broken, itemId: damaged.itemId, instanceUid: damaged.instanceUid, durability: damaged.durability },
          caveMining: nextCaveMining, caveMiningUpdate: { ...mining.update, reward: mining.reward } };
      }
      if (txRequest.worldAction === 'mineResource') {
        const nodeId = txRequest.nodeId, weapon = txRequest.weapon;
        const miningWait = ResourceNodeCore.miningCooldownRemaining(c.lastResourceMineAt, now);
        if (miningWait > 0) return { ok: false, reason: `Tunggu ${(miningWait / 1000).toFixed(1)} detik sebelum ayunan berikutnya.` };
        if (!c.il || now - c.il.t > 1200 || c.il.i !== txRequest.island || c.il.caveId)
          return { ok: false, reason: 'Kamu harus berada di permukaan pulau yang sama untuk menambang.' };
        if (!['beliung', 'beliungbesi'].includes(weapon) || !(profile.me.gear || {})[weapon])
          return { ok: false, reason: 'Gunakan beliung yang sudah dibuat untuk menambang.' };
        if (!ResourceNodeCore.isNearNode(c.il.i, nodeId, c.il.x, c.il.y, c.il.z, 5.4, common.seed))
          return { ok: false, reason: 'Dekati singkapan mineral sebelum menambang.' };
        const instance = state.slots.find(row => row.id === weapon && row.durability > 0);
        if (!instance) return { ok: false, reason: 'Beliung rusak atau tidak tersedia.' };
        const mining = ResourceNodeCore.applyHit(world.resourceNodes, c.il.i, nodeId, common.seed);
        if (!mining.ok) return mining;
        const damaged = ItemInventory.damage(state, instance.uid, 1);
        if (!damaged.ok) return { ok: false, reason: damaged.reason || 'Daya tahan beliung gagal diperbarui.' };
        let nextInventory = damaged.state;
        if (mining.reward) {
          const added = ItemInventory.add(nextInventory, mining.reward.itemId, mining.reward.quantity,
            { capacity: ItemSystem.DEFAULT_CAPACITY });
          if (!added.ok) return { ok: false, reason: 'Tas penuh. Kosongkan ruang sebelum mengambil mineral.' };
          nextInventory = added.state;
        }
        const nextResourceNodes = { ...world.resourceNodes, [mining.key]: { hits: mining.update.hits, depleted: mining.update.depleted } };
        c.lastResourceMineAt = now;
        return { ok: true, inventoryState: nextInventory, damage: { broken: damaged.broken, itemId: damaged.itemId, instanceUid: damaged.instanceUid, durability: damaged.durability },
          resourceNodes: nextResourceNodes, resourceNodesUpdate: { ...mining.update, reward: mining.reward } };
      }
      if (txRequest.worldAction === 'chopTree' || txRequest.worldAction === 'gatherFlora') {
        if (!c.il || now - c.il.t > 1200 || c.il.i !== txRequest.island) return { ok: false, reason: 'Kamu harus berada di pulau yang sama.' };
        const position = { x: c.il.x, z: c.il.z };
        if (txRequest.worldAction === 'chopTree') {
          if (!['kapak', 'kapakbesi'].includes(txRequest.weapon) || !(profile.me.gear || {})[txRequest.weapon]) return { ok: false, reason: 'Kapak harus dimiliki dan sedang dipakai.' };
          const interactionEnabled = world.worldIdentity?.treeInteractionVersion === 2;
          if (interactionEnabled) {
            const lastAt = treeChopCooldowns.get(c.uid) || 0;
            const wait = TreeInteraction.cooldownRemaining(lastAt, now, txRequest.weapon);
            if (wait > 0) return { ok: false, reason: `Ayunan kapak belum siap. Tunggu ${(wait / 1000).toFixed(1)} detik.` };
          }
          const chopped = WorldAuthority.applyTreeChop(world.harvestedTrees, state, txRequest,
            { ...common, position, identity: world.worldIdentity });
          if (chopped.ok && interactionEnabled) {
            c.lastTreeChopAt = now;
            treeChopCooldowns.set(c.uid, now);
            if (treeChopCooldowns.size > 1024) {
              for (const [uid, at] of treeChopCooldowns) if (now - at > 5000) treeChopCooldowns.delete(uid);
              while (treeChopCooldowns.size > 2048) treeChopCooldowns.delete(treeChopCooldowns.keys().next().value);
            }
          }
          return chopped;
        }
        return WorldAuthority.applyFloraGather(world.harvestedFlora, state, txRequest, { ...common, position });
      }
      const vesselPlayer = vesselLocalPlayerPosition(c);
      return WorldAuthority.applyPropAction(world.w, state, { ...txRequest, action: txRequest.worldAction }, {
        ...common,
        canUseProp: prop => (!c.il || now - c.il.t > 1500) && !!vesselPlayer
          && Math.hypot(prop.x - vesselPlayer.x, prop.z - vesselPlayer.z) <= 8
      });
    },
    commitWorld: applied => {
      if (applied.world) world.w = applied.world;
      if (applied.harvestedTrees) world.harvestedTrees = applied.harvestedTrees;
      if (applied.harvestedFlora) world.harvestedFlora = applied.harvestedFlora;
      if (applied.caveMining) world.caveMining = applied.caveMining;
      if (applied.resourceNodes) world.resourceNodes = applied.resourceNodes;
    }
  });
  if (result.replayed) {
    tx(c, { t: 'ITR', ...result });
    return;
  }
  if (result.ok && result.propUpdate) bc({ t: 'WU', id: result.propUpdate.id, prop: result.propUpdate.prop });
  if (result.ok && result.treeUpdate) bc({ t: 'TH', ...result.treeUpdate });
  if (result.ok && result.floraUpdate) bc({ t: 'FU', ...result.floraUpdate });
  if (result.ok && result.caveMiningUpdate) bc({ t: 'CM', ...result.caveMiningUpdate });
  if (result.ok && result.resourceNodesUpdate) bc({ t: 'RN', ...result.resourceNodesUpdate });
  if (result.ok && result.damage && result.damage.broken) profile.me.gear = { ...(profile.me.gear || {}), [result.damage.itemId]: false };
  if (result.ok && request.action === 'drop') {
    world.itemDrops = ItemDrops.expire([...world.itemDrops, ...dropEntries], now);
    result.drops = dropEntries;
    ledger.history.set(request.requestId, result);
    for (const drop of dropEntries) sendItemDropNearby(drop, now);
  } else if (result.ok && request.action === 'pickup') {
    world.itemDrops = ItemDrops.take(world.itemDrops, request.dropId, now).drops;
    result.pickedDropId = request.dropId;
    ledger.history.set(request.requestId, result);
    bc({ t: 'IX', id: request.dropId });
  }
  if (result.ok && result.gear) profile.me.gear = result.gear;
  if (result.ok && result.damage && result.damage.broken) {
    profile.me.gear = { ...(profile.me.gear || {}), [result.damage.itemId]: false };
    result.gear = profile.me.gear;
  }
  syncInventoryProfile(profile, ledger);
  save();
  tx(c, { t: 'ITR', ...result });
}
let activeAdminDockTarget = -1;
let adminRouteOverrideUntil = 0;
let vesselInput = null;
let vesselInputHostId = 0;
let lastVesselHostId = 0;
let lastVesselTickAt = Date.now();
let lastVesselFuelSyncAt = 0;
let lastVesselSaveAt = Date.now();
function clearAdminDockIfDiscovered(story) {
  if (activeAdminDockTarget < 0 || !Array.isArray(story?.r) || story.r[activeAdminDockTarget] !== 1) return false;
  activeAdminDockTarget = -1;
  adminRouteOverrideUntil = 0;
  bc({ t: 'AT', i: -1 });
  return true;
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
    c.x = num(m.x); c.y = num(m.y); c.z = num(m.z); c.r = num(m.r); c.safeSurface = m.safe === true; c.lastPosAt = now;
    bc({ t: 'p', id: c.id, n: c.n, x: c.x, y: c.y, z: c.z, r: c.r }, c);
  } else if (m.t === 'c' && typeof m.m === 'string') {
    const x = clean(m.m, 120); if (x) bc({ t: 'c', n: c.n, m: x });
  } else if (m.t === 'A') {                            // command chat khusus admin; tujuan dihitung server
    if (!AdminCore.isAdmin(c)) return tx(c, { t: 'AC', ok: false, m: 'Command / hanya bisa dipakai admin.' });
    const command = AdminCore.parseChatCommand(m.cmd);
    if (command?.type === 'island-showcase') return tx(c, { t: 'AC', ok: true, action: 'test-start', m: 'Mode /tes dimulai: 8 pulau acak · 20 detik. Tekan Esc atau ketik /tes stop untuk menghentikan.' });
    if (command?.type === 'island-showcase-stop') return tx(c, { t: 'AC', ok: true, action: 'test-stop', m: 'Mode /tes dihentikan.' });
    if (!command || command.type !== 'island-teleport') return tx(c, { t: 'AC', ok: false, m: 'Command tidak dikenal. Gunakan /tes, /tes stop, atau /pulau1 sampai /pulau5.' });
    const island = IslandWorld.allIslands()[command.index];
    const destination = IslandWorld.dockingProgress(command.index, 0, 8);
    if (!island || !Number.isFinite(destination)) return tx(c, { t: 'AC', ok: false, m: 'Lokasi pulau belum tersedia.' });
    const previous = world.s || { D: 0, i: 0, r: [], cut: [], X: 0, H: 0, rd: 0, tr: .5, th: 1, rv: 2 };
    const next = { D: Math.max(0, Math.min(MPSEC.MAX_WORLD_DISTANCE, destination)), i: command.index,
      r: Array.from({ length: 16 }, (_, index) => previous.r?.[index] ? 1 : 0),
      cut: Array.isArray(previous.cut) ? previous.cut.slice(0, MPSEC.MAX_TREE_CUTS) : [], X: Math.max(-MPSEC.MAX_WORLD_COURSE, Math.min(MPSEC.MAX_WORLD_COURSE, island.x)),
      H: Number.isFinite(previous.H) ? previous.H : 0, rd: Number.isFinite(previous.rd) ? previous.rd : 0,
      tr: Number.isFinite(previous.tr) ? previous.tr : .5, th: Number.isFinite(previous.th) ? previous.th : 1, rv: 2 };
    activeAdminDockTarget = command.index;
    adminRouteOverrideUntil = now + 10000;
    vesselInput = null; vesselInputHostId = 0; lastVesselHostId = 0; lastVesselTickAt = now;
    world.s = next; save();
    // Target dulu agar klien tahu story berikutnya adalah perpindahan admin, bukan progres rute biasa.
    bc({ t: 'AT', i: command.index });
    bc({ t: 'S', s: next });
    tx(c, { t: 'AC', ok: true, m: `Rakit dipindahkan ke Pulau ${command.number} · ${island.name}. Dunia dan pulau tetap di koordinatnya.` });
  } else if (m.t === 'm') {                            // posisi pemain relatif pulau
    if (!Number.isInteger(m.i)) return;
    if (m.i === -1) { c.il = null; c.safeSurface = false; return; }
    const i = m.i, x = m.x, z = m.z;
    if (i < 0 || !MPSEC.validIslandPosition(i, x, z)) return;
    if (Number.isFinite(m.tod) && m.tod >= 0 && m.tod < 1) c.tod = m.tod;
    // Pemain baru hanya dapat mulai dari pulau awal; setelah server punya jarak pelayaran,
    // pulau yang dilaporkan harus berada dekat posisi rakit yang disetujui host.
    if (c.lastIsland === -1 && !world.s && i !== 0) return;
    const alreadyDiscovered = Array.isArray(world.s?.r) && world.s.r[i] === 1;
    if (world.s && !alreadyDiscovered && !MPSEC.validIslandTravelDistance(i, world.s.D, 180, Number.isFinite(world.s.X) ? world.s.X : 0)) return;
    if (c.lastIsland !== -1 && c.lastIsland !== i) {
      if (!MPSEC.validIslandTransition(c.lastIsland, i) || now - c.lastIslandAt < 5000) return;
      c.lastIsland = i; c.lastIslandAt = now;
    } else if (c.lastIsland === -1) { c.lastIsland = i; c.lastIslandAt = now; }
    const caveId = typeof m.caveId === 'string' ? m.caveId : null, y = Number.isFinite(m.y) ? m.y : null;
    if (caveId && (y === null || !CaveCore.isInsideRoom(i, caveId, x, y, z))) return;
    const caveTransition = (c.il?.caveId || null) !== caveId;
    if (c.il && c.il.i === i && !caveTransition && !MPSEC.validMovement(c.il, { x, z }, now - c.il.t)) return;
    c.il = { i, x, y, z, caveId, t: now };
    if (i >= 16) ensureProceduralFauna(i);
  } else if (m.t === 'E') {                            // klaim peti katalog/procedural: server menjadi otoritas tunggal
    const i = m.i, cache = m.c, island = c.il;
    if (!Number.isSafeInteger(i) || i < 0 || !Number.isInteger(cache) || cache < 0 || cache > 2
      || !island || island.i !== i || now - island.t > 1200) return tx(c, { t: 'ED', i, c: cache, m: 'Posisi peti tidak valid.' });
    const info = IslandWorld.getIsland(i);
    const isLegacyCache = i < ACTIVE_ISLAND_COUNT;
    if (!info || (!isLegacyCache && (!info.infinite || i < 16))) return tx(c, { t: 'ED', i, c: cache, m: 'Peti tidak tersedia di pulau ini.' });
    const offset = isLegacyCache ? IslandWorld.cacheOffsets(i)[cache] : ProceduralCaches.position(i, cache);
    if (!offset || Math.hypot(island.x - offset.x, island.z - offset.z) > 3.2) return tx(c, { t: 'ED', i, c: cache, m: 'Dekati peti untuk membukanya.' });
    const alreadyClaimed = isLegacyCache ? !!world.e[i * 3 + cache] : ProceduralCaches.isClaimed(world.proceduralCaches, i, cache);
    if (alreadyClaimed) return tx(c, { t: 'ED', i, c: cache, m: 'Peti ini sudah dibuka oleh pemain lain.' });
    const baseReward = isLegacyCache ? IslandWorld.cacheReward(i, cache) : ProceduralCaches.reward(i, cache);
    const kind = IslandCatalog.classify(info, IslandWorld.DEFAULT_SEED);
    const reward = baseReward && IslandCatalog.withBonus(baseReward, kind, cache);
    if (!reward) return tx(c, { t: 'ED', i, c: cache, m: 'Peti tidak ditemukan.' });
    const profile = players[c.uid];
    // A newly registered profile may not have sent its first validated P snapshot yet.
    // Never grant into a half-initialised profile or dereference a null legacy player state.
    if (!profile || !profile.me || !isPlayerState(profile.me)) {
      return tx(c, { t: 'ED', i, c: cache, m: 'Inventaris belum siap. Sinkronkan karakter terlebih dahulu.' });
    }
    const granted = addRewards(profile, reward, c.uid);
    if (!granted.ok) return tx(c, { t: 'ED', i, c: cache, m: granted.reason });
    if (isLegacyCache) world.e[i * 3 + cache] = 1;
    else world.proceduralCaches = ProceduralCaches.markClaimed(world.proceduralCaches, i, cache);
    save();
    bc({ t: 'E', i, c: cache, dynamic: !isLegacyCache });
    const rewardPacket = { t: 'L', it: reward, inventory: ItemInventory.toLegacy(granted.ledger.state, profile.me.inventory || {}), inventoryState: granted.ledger.state,
      revision: granted.ledger.state.revision, m: '🎒 Perbekalan ' + (info.name || 'pulau') + ' (' + kind.name + ' · ' + kind.size + ' · ' + '★'.repeat(kind.difficulty) + '):' };
    if (!ok(c)) console.warn('[Raft Cache] Reward packet deferred: client socket is not writable.', c.uid);
    else tx(c, rewardPacket);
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
    const dropPosition = playerDropPosition(c);
    const drop = DeathCore.createDrop({ id: crypto.randomBytes(12).toString('hex'), owner: c.n, items: contents,
      x: dropPosition.x, y: dropPosition.y, z: dropPosition.z, island: dropPosition.island, attachment: dropPosition.attachment, now });
    if (!drop) return tx(c, { t: 'KD', ok: false, m: 'Peti kematian gagal dibuat; inventaris belum diubah.' });
    c.deathAt = now; world.deaths = DeathCore.expireDrops([...world.deaths, drop], now);
    ledger.state = ItemInventory.createEmpty(ledger.state.revision + 1);
    syncInventoryProfile(player, ledger);
    profile.status = { ...profile.status, hp: 70, f: 60, w: 60, s: 100 };
    save(); const projectedDrop = resolveVesselDrop(drop);
    tx(c, { t: 'KD', ok: true, drop: projectedDrop || drop, inventory: profile.inventory, inventoryState: ledger.state, m: 'Peti kematian dibuat. Akan hilang dalam 15 menit.' });
    bc({ t: 'GD', drop: projectedDrop || drop }, c);
  } else if (m.t === 'Y') {                            // claim death chest: server checks island, distance, TTL and inventory merge
    if (typeof m.id !== 'string') return tx(c, { t: 'YD', ok: false, m: 'ID peti tidak valid.' });
    const storedDrop = world.deaths.find(q => q.id === m.id);
    if (!storedDrop || !DeathCore.validDrop(storedDrop, now)) { world.deaths = DeathCore.expireDrops(world.deaths, now); save(); return tx(c, { t: 'YD', ok: false, id: m.id, m: 'Peti sudah kedaluwarsa atau tidak ditemukan.' }); }
    const drop = resolveVesselDrop(storedDrop);
    if (!drop) return tx(c, { t: 'YD', ok: false, id: m.id, m: 'Posisi peti pada rakit tidak dapat dipulihkan.' });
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
  } else if (m.t === 'h') {                            // serangan hewan dan mob divalidasi server
    if (m.target === 'shark') {
      const player = players[c.uid], profile = player && player.me;
      if (!profile || !isPlayerState(profile) || (c.il && now - c.il.t <= 1200) || world.shark.deadUntil > now) return;
      const ledger = inventoryLedger(c.uid, player), rule = MPSEC.getWeaponRule(m.weapon, profile.gear || {});
      const owns = m.weapon === 'tangan' || (ledger && ItemInventory.count(ledger.state, m.weapon) > 0);
      if (!rule || !owns || now - (c.lh || 0) < rule.cooldown) return;
      const dx = world.shark.x - c.x, dz = world.shark.z - c.z, distance = Math.hypot(dx, dz);
      const facing = Math.sin(c.r || 0) * dx + Math.cos(c.r || 0) * dz;
      const maxRange = m.weapon === 'busur' ? 40 : rule.range + 1.3;
      if (distance > maxRange || facing <= 0 || facing / Math.max(distance, .001) < .35) return;
      let next = ledger ? ledger.state : null, ammoId = null, weaponWear = null;
      if (m.weapon === 'busur') {
        ammoId = m.ammo === 'panahbesi' ? 'panahbesi' : m.ammo === 'panah' ? 'panah' : null;
        if (!ammoId || !next || ItemInventory.count(next, ammoId) < 1) return;
        const spent = ItemInventory.remove(next, ammoId, 1); if (!spent.ok) return; next = spent.state;
      }
      const instance = next && next.slots.find(slot => slot.id === m.weapon && ItemInventory.isDurable(m.weapon));
      if (instance) { const worn = ItemInventory.damage(next, instance.uid, 1); if (!worn.ok) return; next = worn.state; weaponWear = worn; }
      const damage = m.weapon === 'busur' && ammoId === 'panahbesi' ? 30 : rule.damage;
      const willKill = world.shark.hp - damage <= 0;
      let rewardDrops = [], rewardItems = null;
      if (willKill) {
        const rewardMap = { ikan: 3, kulit: 1 }; let rewarded = next;
        for (const [id, quantity] of Object.entries(rewardMap)) { const added = ItemInventory.add(rewarded, id, quantity, { capacity: ItemSystem.DEFAULT_CAPACITY }); if (!added.ok) { rewarded = null; break; } rewarded = added.state; }
        if (rewarded) { next = rewarded; rewardItems = rewardMap; }
        else {
          rewardDrops = Object.entries(rewardMap).flatMap(([id, quantity]) => ItemDrops.createDrops(id, quantity, { x: world.shark.x, y: 0, z: world.shark.z, island: -1 }, now));
          if (!rewardDrops.length || world.itemDrops.length + rewardDrops.length > ItemDrops.MAX_DROPS) return;
        }
      }
      c.lh = now; world.shark.hp = Math.max(0, world.shark.hp - damage);
      if (willKill) { world.shark.deadUntil = now + 75000; world.shark.fleeUntil = 0; }
      else world.shark.fleeUntil = now + 4000;
      if (ledger && next) { ledger.state = { ...next, revision: ledger.state.revision + 1 }; if (weaponWear?.broken) profile.gear = { ...(profile.gear || {}), [m.weapon]: false }; syncInventoryProfile(player, ledger); }
      if (rewardDrops.length) { world.itemDrops = ItemDrops.expire([...world.itemDrops, ...rewardDrops], now); rewardDrops.forEach(drop => sendItemDropNearby(drop, now)); }
      if (ledger) tx(c, { t: 'IS', inventoryState: ledger.state, inventory: profile.inventory, durability: profile.durability, gear: profile.gear, revision: ledger.state.revision });
      if (rewardItems) tx(c, { t: 'L', it: rewardItems, inventory: profile.inventory, inventoryState: ledger.state, revision: ledger.state.revision, m: 'Hiu ditaklukkan. Loot diberikan.' });
      else if (willKill) tx(c, { t: 'c', n: 'Server', m: 'Loot hiu dijatuhkan di sekitar rakit.' });
      save();
      bc({ t: 'SH', shark: world.shark });
    } else {
    const i = m.i, il = c.il;
    if (!Number.isSafeInteger(i) || i < 0 || !IslandWorld.getIsland(i) || !Number.isInteger(m.id) || typeof m.weapon !== 'string'
      || !il || il.i !== i || now - il.t > 1200) return;
    const playerProfile = players[c.uid], profile = playerProfile && playerProfile.me;
    const weaponLedger = profile ? inventoryLedger(c.uid, playerProfile) : null;
    const ownsWeapon = m.weapon === 'tangan' || (weaponLedger && ItemInventory.count(weaponLedger.state, m.weapon) > 0);
    const rule = MPSEC.getWeaponRule(m.weapon, profile && profile.gear);
    if (!rule || !ownsWeapon || now - c.lh < rule.cooldown) return;
    const faunaGroup = getFaunaGroup(i);
    if (!faunaGroup) return;
    const mo = faunaGroup.find(q => q.id === m.id);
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
          world.itemDrops = ItemDrops.expire([...world.itemDrops, ...drops], now); drops.forEach(drop => sendItemDropNearby(drop, now));
        }
        tx(c, { t: 'L', it: {}, m: 'Tas penuh; loot dijatuhkan di dekatmu.' });
      } else {
        tx(c, { t: 'L', it, inventory: ItemInventory.toLegacy(reward.ledger.state, players[c.uid].me.inventory), inventoryState: reward.ledger.state,
          revision: reward.ledger.state.revision, m: '🏆 ' + T.n + ' tumbang! Loot berhasil didapat.' });
      }
      // Simpan status mob mati bersama loot agar restart tidak menghidupkan ulang target yang sudah memberi hadiah.
      persistFauna();
      save();
    }
    }
  } else if (m.t === 'vc') {                           // voice chat: status nyala/mati
    c.vc = m.on ? 1 : 0; bc({ t: 'vc', id: c.id, on: c.vc }, c);
  } else if (m.t === 'V') {                            // voice chat: relay sinyal WebRTC antar pemain
    const o = cl.get(m.to | 0);
    if (o && o.j && o.vc && m.d && JSON.stringify(m.d).length < 8000) tx(o, { t: 'V', from: c.id, d: m.d });
  } else if (m.t === 'W') {                            // server memvalidasi dan mengesahkan perubahan rakit langsung
    if (!okRaft(m.w)) return sendWorldCorrection(c, 'Snapshot rakit tidak valid; dunia disinkronkan ulang.');
    if (m.base !== world.rev) return sendWorldCorrection(c);
    // Persetujuan pemain/host tidak diperlukan. Server tetap memeriksa delta,
    // material, riset, batas struktur, dan refund berdasarkan inventaris pemilik aksi.
    acceptWorld(c, m.w, c.uid);
  } else if (m.t === 'N') {                            // input navigasi; server menghitung gerak dan heading kapal
    const host = getHost();
    if (host !== c || now < adminRouteOverrideUntil) return;
    const input = VesselSimulation.cleanInput(m.v);
    if (!input) return;
    const course = Object.prototype.hasOwnProperty.call(m.v, 'course') ? input.course : (vesselInputHostId === c.id ? vesselInput?.course ?? null : null);
    vesselInput = { ...input, course, receivedAt: now };
    vesselInputHostId = c.id;
  } else if (m.t === 'S') {                            // metadata cerita saja; koordinat kapal tidak pernah diterima dari client
    const host = getHost();
    if (!validStory(m.s)) return;
    if (host === c) {
      if (now < adminRouteOverrideUntil && world.s) return tx(c, { t: 'S', s: world.s });
      const current = world.s || { D: 0, i: 0, r: [], cut: [], X: 0, H: 0, rd: 0, tr: .5, th: 0, rv: 2 };
      const r = Array.from({ length: Math.min(16, ACTIVE_ISLAND_COUNT) }, (_, index) => current.r?.[index] || m.s.r[index] ? 1 : 0);
      const cut = Array.isArray(current.cut) ? current.cut.slice(0, MPSEC.MAX_TREE_CUTS) : [];
      for (const key of m.s.cut || []) if (cut.length < MPSEC.MAX_TREE_CUTS && !cut.includes(key)) cut.push(key);
      const next = { ...current, i: Math.max(0, Math.min(ACTIVE_ISLAND_COUNT, Math.max(current.i || 0, m.s.i || 0))), r, cut, rv: 2 };
      if (!world.s || JSON.stringify(next.r) !== JSON.stringify(current.r || []) || JSON.stringify(next.cut) !== JSON.stringify(current.cut || []) || next.i !== current.i) {
        world.s = next; save(); bc({ t: 'S', s: next }); clearAdminDockIfDiscovered(next);
      }
    } else if (c.il && now - c.il.t <= 1200) {
      const islandIndex = c.il.i, current = world.s || { D: 0, i: 0, r: [], cut: [], X: 0, H: 0, rd: 0, tr: .5, th: 1 };
      const next = { D: current.D || 0, i: current.i || 0, r: current.r.slice(), cut: Array.isArray(current.cut) ? current.cut.slice() : [],
        X: Number.isFinite(current.X) ? current.X : 0, H: Number.isFinite(current.H) ? current.H : 0,
        rd: Number.isFinite(current.rd) ? current.rd : 0, tr: Number.isFinite(current.tr) ? current.tr : .5,
        th: Number.isFinite(current.th) ? current.th : 1, rv: current.rv === 2 ? 2 : 1 };
      let changed = false;
      if (m.s.r[islandIndex] && !next.r[islandIndex]) { next.r[islandIndex] = 1; changed = true; }
      const prefix = islandIndex + ':';
      for (const key of (m.s.cut || [])) {
        if (next.cut.length >= MPSEC.MAX_TREE_CUTS) break;
        if (key.startsWith(prefix) && !next.cut.includes(key)) { next.cut.push(key); changed = true; }
      }
      if (changed) { world.s = next; save(); bc({ t: 'S', s: next }, c); clearAdminDockIfDiscovered(next); }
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
        profile.me = { ...m.me, researched: profile.me.researched || {}, gear: sanitiseItemGear({ ...(profile.me.gear || {}), ...(m.me.gear || {}) }, ledger.state), inventory: ItemInventory.toLegacy(ledger.state, profile.me.inventory || {}), durability: ItemInventory.durabilityMap(ledger.state) };
        syncInventoryProfile(profile, ledger);
      }
      save();
      const ledger = inventoryLedger(c.uid, profile);
      tx(c, { t: 'IS', inventoryState: ledger.state, inventory: profile.me.inventory, durability: profile.me.durability, gear: profile.me.gear, revision: ledger.state.revision });
    }
  }
}


// ===== simulasi kapal otoritatif server (10x/detik) =====
const STORY_REQUIRED_GEAR = Object.freeze(['', 'penerima', 'penerima', 'antena', 'antena', 'mesin', 'mesin', 'kemudi']);
function vesselRouteBlocker(story) {
  if (!story || story.i >= 8) return null;
  let best = null;
  for (let index = 0; index < Math.min(8, ACTIVE_ISLAND_COUNT); index++) {
    if (story.r?.[index]) continue;
    const island = IslandWorld.getIsland(index);
    if (!island) continue;
    const clearance = IslandWorld.dockClearance(index, island.x - (story.X || 0), 8);
    if (clearance === null) continue;
    const progress = Math.max(0, island.distance - clearance);
    if (progress < story.D - .5) continue;
    if (!best || progress < best.progress) best = { index, progress };
  }
  return best;
}
function vesselRequiresGear(story, host) {
  if (!story || story.i >= 8) return false;
  const required = STORY_REQUIRED_GEAR[Math.max(0, Math.min(7, story.i || 0))];
  if (!required) return false;
  const profile = host && players[host.uid];
  return !profile?.me?.gear?.[required];
}
let vesselTickTimer = setInterval(() => {
  const now = Date.now(), host = getHost();
  const elapsed = Math.max(0, Math.min(250, now - lastVesselTickAt));
  lastVesselTickAt = now;
  if (!host || !world.s || now < adminRouteOverrideUntil || elapsed <= 0) {
    if (!host) { vesselInput = null; vesselInputHostId = 0; lastVesselHostId = 0; }
    return;
  }
  if (lastVesselHostId !== host.id) {
    lastVesselHostId = host.id; vesselInput = null; vesselInputHostId = host.id;
    return;
  }
  if (!vesselInput || vesselInputHostId !== host.id || !Number.isFinite(vesselInput.receivedAt)) return;
  const stale = now - vesselInput.receivedAt > VesselSimulation.INPUT_STALE_MS;
  const input = stale ? { rudder: 0, trim: Number.isFinite(world.s.tr) ? world.s.tr : .5, throttle: 0, course: null } : vesselInput;
  const blocker = vesselRouteBlocker(world.s);
  const docked = !!(host.il && now - host.il.t <= 1200 && world.s.r?.[host.il.i]
    && Math.hypot(host.il.x, host.il.z) > 14 && IslandWorld.isLand(host.il.i, host.il.x, host.il.z));
  const result = VesselSimulation.step(world.s, input, elapsed, world.w, {
    anchored: vesselRequiresGear(world.s, host) || docked,
    maxProgress: blocker ? blocker.progress : undefined,
    maxCourse: MPSEC.MAX_WORLD_COURSE, maxDistance: MPSEC.MAX_WORLD_DISTANCE
  });
  if (!result.ok) return;
  const previous = world.s;
  world.s = { ...result.story, i: previous.i || 0, r: previous.r || [], cut: previous.cut || [], rv: 2 };
  if (input.course !== null && result.targetReached && vesselInput) vesselInput = { ...vesselInput, course: null };
  if (result.fuelUsed > 0 && result.engineId && world.w?.props) {
    const engine = world.w.props.find(prop => prop && prop.t === 26
      && `${prop.t}:${Number(prop.level) || 0}:${Number(prop.x).toFixed(3)}:${Number(prop.z).toFixed(3)}` === result.engineId);
    if (engine) {
      engine.fuel = Math.max(0, Math.min(VesselEngineAuthority.FUEL_CAPACITY, Number(result.fuelAfter) || 0));
      if (now - lastVesselFuelSyncAt >= 500) {
        lastVesselFuelSyncAt = now; bc({ t: 'WU', id: result.engineId, prop: engine });
      }
    }
  }
  bc({ t: 'S', s: world.s });
  if (now - lastVesselSaveAt >= 1000) { lastVesselSaveAt = now; save(); }
}, 100);
vesselTickTimer.unref?.();

// ===== simulasi fauna (10x/detik): AI sesuai jadwal, reproduksi dan batas populasi =====
let faunaSaveAt = Date.now(), faunaBreedCheckAt = Date.now() + 5000;
setInterval(() => {
  const now = Date.now(), dt = .1;
  const previousTod = faunaClock.tod;
  faunaClock.tod = ((faunaClock.tod + dt / 1200) % 1 + 1) % 1;
  if (faunaClock.tod < previousTod) faunaClock.day++;
  for (const [i, L] of [...mons.entries(), ...proceduralMons.entries()]) {
    const near = [...cl.values()].filter(c => c.j && AdminCore.canBeAttackedByMob(c) && c.il && c.il.i === i && now - c.il.t < 3000);
    // Fauna on unvisited islands is dormant; resume full AI when a player streams that island.
    // This keeps the larger archipelago from simulating every habitat on every server tick.
    if (!near.length) continue;
    const localTod = near.find(c => Number.isFinite(c.tod))?.tod ?? faunaClock.tod;
    const newBorns = [];
    for (const m of L.slice()) {
      const T = MT[m.ty];
      if (!T) continue;
      m.ageMs = Math.min(31536000000, (m.ageMs || 0) + 100);
      if (m.hp <= 0) { FaunaPopulation.respawnMob(m, T, now, i); continue; }
      m.hunger = FaunaEcosystem.advanceHunger(m.hunger, dt);
      if (m.cd > 0) m.cd -= dt;
      let tg = null, bd = 1e9;
      for (const c of near) { const d = Math.hypot(c.il.x - m.x, c.il.z - m.z); if (d < bd) { bd = d; tg = c; } }
      const activeBySchedule = Fauna.isActive(T.activity, localTod);
      const ecologyProfile = FaunaEcosystem.profileFor(m.ty);
      const incomingPredator = activeBySchedule ? FaunaEcosystem.nearestPredator(m, L, 10, (id, candidate) => {
        const hunter = MT[id]; return !!hunter && Fauna.isActive(hunter.activity, localTod) && FaunaEcosystem.isHungry(candidate);
      }) : null;
      const huntTarget = activeBySchedule && FaunaEcosystem.isHungry(m) ? FaunaEcosystem.nearestPrey(m, L, 12) : null;
      let dx, dz, sp, ecologyMode = 'roam';
      const passiveFlee = activeBySchedule && (T.style === 'passive' || T.style === 'shy') && tg && bd < T.flee;
      if (incomingPredator) {
        // Prey flee from hungry predators, not merely from nearby animals of another species.
        dx = m.x - incomingPredator.x; dz = m.z - incomingPredator.z; sp = T.sp * 1.45; m.tg = 0; ecologyMode = 'flee';
      } else if (tg && activeBySchedule && (passiveFlee || bd < (m.tg === tg.id ? T.aggro + 7 : T.aggro))) {
        m.tg = tg.id;
        dx = tg.il.x - m.x; dz = tg.il.z - m.z; sp = T.sp;
        const fleeing = passiveFlee || (T.style === 'skittish' && m.hp < T.hp * .45);
        if (T.style === 'passive' || T.style === 'shy') sp *= 1.35;
        if (T.style === 'charge' && bd < 7) sp *= 1.7;
        if (T.style === 'heavy' && bd < 10) sp *= 1.35;
        if (fleeing) { dx = m.x - tg.il.x; dz = m.z - tg.il.z; sp *= 1.25; }
        if (!fleeing && T.d > 0 && bd < T.reach + T.sc * .25) { sp = 0; if (m.cd <= 0) { m.cd = T.cd; const damage = Math.round(T.d * (.85 + Math.random() * .3)); tx(tg, { t: 'D', d: damage, s: T.n, fx: T.style === 'venom' ? 'venom' : T.style === 'heavy' ? 'stagger' : T.style === 'charge' ? 'charge' : '' }); } }
      } else if (huntTarget) {
        // Predation is server-authoritative and does not create player loot or combat rewards.
        dx = huntTarget.x - m.x; dz = huntTarget.z - m.z; sp = T.sp * 1.28; m.tg = 0; ecologyMode = 'hunt';
      } else {
        if (bd > Math.max(T.aggro + 7, (T.flee || 0) + 2) || !tg || !activeBySchedule) m.tg = 0;
        const hungryForager = ecologyProfile?.forage && FaunaEcosystem.isHungry(m);
        if (now > m.wt) {
          const a = Math.random() * 6.28, r = hungryForager ? 2.2 + Math.random() * 2.2 : Math.random() * 9;
          m.wt = now + (hungryForager ? 8500 : 2500 + Math.random() * 3000);
          m.tx = m.x + Math.cos(a) * r; m.tz = m.z + Math.sin(a) * r;
          if (hungryForager && (T.habitat === 'land' || T.habitat === 'shore') && IslandWorld.isLand && !IslandWorld.isLand(i, m.tx, m.tz)) {
            m.tx = m.x; m.tz = m.z;
          }
        }
        dx = m.tx - m.x; dz = m.tz - m.z; sp = T.sp * (activeBySchedule ? .3 : .08);
        if (hungryForager && Math.hypot(dx, dz) < 1.15 && now >= (m.ecoCd || 0)) {
          FaunaEcosystem.feed(m, .12); m.ecoCd = now + 6500; m.wt = now + 2500; ecologyMode = 'feed';
        }
      }
      if (ecologyMode === 'roam' || ecologyMode === 'feed') {
        const pack = FaunaEcosystem.groupSteering(m, L, T.habitat === 'air' || T.habitat === 'underwater' ? 11 : 8);
        if (pack.count) { const weight = T.habitat === 'air' || T.habitat === 'underwater' ? 1.25 : .42; dx += pack.x * weight; dz += pack.z * weight; }
      }
      const d = Math.hypot(dx, dz);
      if (ecologyMode === 'hunt' && huntTarget && d < 1.25 + ((MT[huntTarget.ty] || {}).sc || .5) * .3) {
        const bite = Math.max(4, Math.round((T.d || 7) * .42));
        FaunaEcosystem.applyPredation(m, huntTarget, now, { radius:1.25 + ((MT[huntTarget.ty] || {}).sc || .5) * .3, damage:bite, cooldownMs:2200, respawnMs:120000 });
      }
      if (d > .2 && sp) { m.x += dx / d * sp * dt; m.z += dz / d * sp * dt; m.ry = Math.atan2(dx, dz); }
      const habitat = Fauna.getSpecies(m.ty)?.habitat, rr = Math.hypot(m.x, m.z);
      const islandRadius = ISR[i] || IslandWorld.getIsland(i)?.radius || 40;
      const lim = islandRadius * (habitat === 'land' ? .84 : habitat === 'air' ? .76 : .995);
      if (rr > lim) { m.x *= lim / rr; m.z *= lim / rr; }
      if (d > .2 && sp && (habitat === 'land' || habitat === 'shore')) m.y = IslandWorld.terrainHeight(i, m.x, m.z);
      if (now >= faunaBreedCheckAt && T.breedable && L.length + newBorns.length < (i >= 16 ? FaunaPopulation.MAX_PROCEDURAL_PER_ISLAND : FaunaPopulation.MAX_PER_ISLAND)) {
        const baby = FaunaPopulation.tryBreed(L, m, now, Math.random, mid, i);
        if (baby) { newBorns.push(baby); mid++; }
      }
    }
    if (newBorns.length) L.push(...newBorns);
    if (near.length && now - (faunaSyncAt.get(i) || 0) >= 200) { faunaSyncAt.set(i, now); const pk = { t: 'M', i, m: L.map(m => [m.id, m.ty, +m.x.toFixed(2), +m.z.toFixed(2), m.hp, +m.ry.toFixed(2), +m.y.toFixed(2)]) }; near.forEach(c => tx(c, pk)); }
  }
  if (now >= faunaBreedCheckAt) faunaBreedCheckAt = now + 5000;
  if (now - faunaSaveAt >= 5000) { faunaSaveAt = now; persistFauna(); save(); }
  const villageClients = new Map();
  for (const client of cl.values()) if (client.j && client.il && now - client.il.t < 3000 && IslandWorld.isVillageEligible(client.il.i)) {
    if (!villageClients.has(client.il.i)) villageClients.set(client.il.i, []);
    villageClients.get(client.il.i).push(client);
  }
  for (const [islandIndex, clients] of villageClients) {
    if (now - (villageSyncAt.get(islandIndex) || 0) < 1800) continue;
    villageSyncAt.set(islandIndex, now);
    const schedule = VillageSimulation.snapshot(islandIndex, faunaClock.tod);
    if (schedule) { const packet = { t:'VI', i:islandIndex, phase:schedule.phase, people:schedule.people }; clients.forEach(client => tx(client, packet)); }
  }
}, 100);

let worldTickAt = Date.now(), worldProcessAt = worldTickAt, sharkSyncAt = 0, nextOceanLootAt = Date.now() + 9000, itemDropSyncAt = 0, deathDropSyncAt = 0;
let sharkVelocity = { x: 0, z: 0 }, sharkTargetUid = null, oceanMotionSaveAt = 0;
const MAX_OCEAN_DROPS = 36;
setInterval(() => {
  const now = Date.now();
  const dt = Math.max(.05, Math.min(1.5, (now - worldTickAt) / 1000)); worldTickAt = now;
  if (world.w && now - worldProcessAt >= 950) {
    const processDt = Math.min(2, (now - worldProcessAt) / 1000); worldProcessAt = now;
    const advanced = WorldAuthority.advanceWorld(world.w, processDt);
    if (advanced.changed.length) {
      world.w = advanced.world;
      for (const update of advanced.changed) bc({ t: 'WU', id: update.id, prop: update.prop });
      save();
    }
  }
  const connected = [...cl.values()].filter(client => client.j && now - (client.lastPosAt || 0) < 2500);
  const active = connected.filter(client => !client.il || now - client.il.t > 1200);
  // Send only per-client nearby drops. The authoritative world still retains all valid drops.
  if (now - itemDropSyncAt >= 1000) {
    itemDropSyncAt = now;
    for (const client of connected) tx(client, { t: 'DS', drops: clientItemDropSnapshot(client, now) });
  }
  // Reproject deck-bound death crates from their persisted local coordinates whenever heading changes.
  if (now - deathDropSyncAt >= 1000) {
    deathDropSyncAt = now;
    const drops = deathDropSnapshot();
    if (drops.length) for (const client of connected) tx(client, { t: 'GS', drops });
  }
  const sharkTargets = active.filter(client => AdminCore.canBeAttackedByMob(client) && SharkTargets.canBeTargeted(client, world.w));
  const shark = world.shark;
  if (shark.deadUntil > 0 && now >= shark.deadUntil) {
    shark.deadUntil = 0; shark.hp = 100; shark.fleeUntil = 0; shark.biteUntil = now + 1200;
    sharkVelocity.x = 0; sharkVelocity.z = 0; sharkTargetUid = null; save();
  }
  if (!shark.deadUntil && active.length) {
    const center = active.reduce((sum, client) => ({ x: sum.x + client.x / active.length, z: sum.z + client.z / active.length }), { x: 0, z: 0 });
    const target = SharkMotion.selectTarget(sharkTargets, sharkTargetUid, shark, .78);
    sharkTargetUid = target ? target.uid : null;
    const best = target ? Math.hypot(target.x - shark.x, target.z - shark.z) : Infinity;
    shark.angle += dt * .24;
    const chasing = !!target && best < 34 && shark.fleeUntil <= now;
    const tx = chasing ? target.x + Math.cos(shark.angle) * 1.2 : center.x + Math.cos(shark.angle) * 20;
    const tz = chasing ? target.z + Math.sin(shark.angle) * 1.2 : center.z + Math.sin(shark.angle) * 20;
    SharkMotion.stepTowards(shark, sharkVelocity, { x: tx, z: tz }, dt, chasing ? 5.4 : 2.6, 3.2, 3.4);
    if (chasing && best < 3.2 && now >= shark.biteUntil) {
      shark.biteUntil = now + 1850;
      txSafe(target, { t: 'D', d: 12, s: 'Hiu', fx: 'shark' });
    }
  } else if (!shark.deadUntil) {
    sharkTargetUid = null; sharkVelocity.x *= .92; sharkVelocity.z *= .92;
  }
  if (now - sharkSyncAt >= 250) { sharkSyncAt = now; bc({ t: 'SH', shark: { x: shark.x, z: shark.z, ry: shark.ry, hp: shark.hp, deadUntil: shark.deadUntil } }); }

  // Server authority owns floating loot motion; clients only interpolate these snapshots.
  if (world.itemDrops.some(drop => drop.floating === true)) {
    ItemDrops.driftFloating(world.itemDrops, dt, now);
    const prunedOcean = ItemDrops.pruneDistantFloating(world.itemDrops, active, now, 120, 45000);
    if (prunedOcean.removed.length) {
      world.itemDrops = prunedOcean.drops;
      prunedOcean.removed.forEach(drop => bc({ t: 'IX', id: drop.id }));
      save();
    }
    if (now - oceanMotionSaveAt >= 5000) { oceanMotionSaveAt = now; save(); }
  }
  const floatingCount = world.itemDrops.reduce((count, drop) => count + (drop.floating === true ? 1 : 0), 0);
  if (now >= nextOceanLootAt && active.length && floatingCount < MAX_OCEAN_DROPS && world.itemDrops.length < ItemDrops.MAX_DROPS - 8) {
    nextOceanLootAt = now + 4500 + Math.floor(Math.random() * 2000);
    const player = active[Math.floor(Math.random() * active.length)];
    const loot = ItemSystem.rollEnvironment('ocean', Math.random, { draws: 2 });
    let added = 0;
    for (const [itemId, quantity] of Object.entries(loot)) {
      if (!ItemInventory.isId(itemId) || !Number.isSafeInteger(quantity) || quantity <= 0 || floatingCount + added >= MAX_OCEAN_DROPS) continue;
      const angle = Math.random() * Math.PI * 2, radius = 10 + Math.random() * 16;
      const driftAngle = Math.random() * Math.PI * 2, speed = .28 + Math.random() * .48;
      const drops = ItemDrops.createDrops(itemId, quantity, {
        x: player.x + Math.cos(angle) * radius, y: 0, z: player.z + Math.sin(angle) * radius,
        island: -1, floating: true, vx: Math.cos(driftAngle) * speed, vz: Math.sin(driftAngle) * speed
      }, now);
      const room = Math.min(drops.length, MAX_OCEAN_DROPS - floatingCount - added, ItemDrops.MAX_DROPS - world.itemDrops.length - added);
      if (room > 0) { world.itemDrops.push(...drops.slice(0, room)); added += room; }
    }
    if (added) { world.itemDrops = ItemDrops.expire(world.itemDrops, now); save(); }
  }
}, 100).unref();
function txSafe(client, payload) { if (client && client.j) tx(client, payload); }
setInterval(() => cl.forEach(c => { if (!c.alive) return c.s.destroy(); c.alive = 0; if (ok(c)) c.s.write(Buffer.from([0x89, 0])); }), 30000);
setInterval(() => { const before = world.deaths.map(d => d.id); world.deaths = DeathCore.expireDrops(world.deaths, Date.now()); const alive = new Set(world.deaths.map(d => d.id)); const expired = before.filter(id => !alive.has(id)); if (expired.length) { save(); for (const id of expired) bc({ t: 'GX', id }); } }, 5000).unref();
