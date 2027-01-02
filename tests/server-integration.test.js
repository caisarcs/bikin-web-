'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const FaunaPopulation = require('../game/raft/js/fauna-population-core.js');
const MPSEC = require('../game/raft/js/multiplayer-security-core.js');

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); });
  });
}
async function cookieFor(port, username = 'F5ProbeA') {
  const password = 'IntegrationTestPass_2026';
  const body = JSON.stringify({ username, password });
  let response = await postHttp(port, '/api/raft/auth/login', {
    'Content-Type': 'application/json'
  }, body);
  if (response.statusCode === 401) {
    const created = await postHttp(port, '/api/raft/auth/register', {
      'Content-Type': 'application/json'
    }, body);
    assert.equal(created.statusCode, 201, `akun tes ${username} gagal dibuat: ${created.body}`);
    response = await postHttp(port, '/api/raft/auth/login', {
      'Content-Type': 'application/json'
    }, body);
  }
  assert.equal(response.statusCode, 200, `login akun tes ${username} gagal: ${response.body}`);
  const value = response.headers['set-cookie']?.find(item => item.startsWith('raft_session='));
  const match = value && /^raft_session=([^;]+)/.exec(value);
  if (!match) throw new Error(`server tidak memberi sesi akun ${username}`);
  return `raft_session=${match[1]}`;
}

function getHttp(port, requestPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: '127.0.0.1', port, path: requestPath, method: 'GET', headers }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ statusCode: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    request.on('error', reject);
    request.end();
  });
}

function postHttp(port, requestPath, headers, body) {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: '127.0.0.1', port, path: requestPath, method: 'POST', headers }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ statusCode: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    request.on('error', reject);
    request.end(body);
  });
}

class Reader {
  constructor(socket) {
    this.socket = socket; this.buffer = Buffer.alloc(0); this.waiters = []; this.error = null;
    socket.on('data', data => { this.buffer = Buffer.concat([this.buffer, data]); this.wake(); });
    socket.on('error', error => { this.error = error; this.wake(true); });
    socket.on('close', () => { this.error ||= new Error('socket closed'); this.wake(true); });
  }
  wake(force = false) {
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const waiter = this.waiters[i];
      if (this.buffer.length >= waiter.length || force) {
        this.waiters.splice(i, 1); clearTimeout(waiter.timer);
        if (this.buffer.length >= waiter.length) waiter.resolve(); else waiter.reject(this.error || new Error('socket closed'));
      }
    }
  }
  async need(length, timeout = 1200) {
    if (this.buffer.length >= length) return;
    if (this.error) throw this.error;
    await new Promise((resolve, reject) => {
      const waiter = { length, resolve, reject, timer: setTimeout(() => {
        this.waiters = this.waiters.filter(item => item !== waiter); reject(new Error(`timeout waiting for ${length} bytes`));
      }, timeout) };
      this.waiters.push(waiter);
    });
  }
  async read(length) {
    await this.need(length);
    const result = this.buffer.subarray(0, length);
    this.buffer = this.buffer.subarray(length);
    return result;
  }
  async readUntil(marker = Buffer.from('\r\n\r\n')) {
    for (;;) {
      const at = this.buffer.indexOf(marker);
      if (at >= 0) { const out = this.buffer.subarray(0, at + marker.length); this.buffer = this.buffer.subarray(at + marker.length); return out.toString(); }
      await this.need(this.buffer.length + 1);
    }
  }
  async nextFrame(timeout = 5000) {
    const oldNeed = this.need.bind(this);
    const need = async length => {
      if (this.buffer.length >= length) return;
      if (this.error) throw this.error;
      await new Promise((resolve, reject) => {
        const waiter = { length, resolve, reject, timer: setTimeout(() => {
          this.waiters = this.waiters.filter(item => item !== waiter); reject(new Error('frame timeout'));
        }, timeout) };
        this.waiters.push(waiter);
      });
    };
    await need(2);
    const header = await this.read(2);
    const opcode = header[0] & 0x0f;
    assert.equal(header[1] & 0x80, 0, 'server frames must not be masked');
    let length = header[1] & 0x7f;
    if (length === 126) length = (await this.read(2)).readUInt16BE(0);
    else if (length === 127) { const n = (await this.read(8)).readBigUInt64BE(0); assert.ok(n < 2n ** 31n); length = Number(n); }
    await need(length);
    const payload = await this.read(length);
    if (opcode === 1) return { type: 'text', data: JSON.parse(payload.toString('utf8')) };
    if (opcode === 10) return { type: 'pong', data: payload };
    if (opcode === 8) return { type: 'close', data: payload };
    return { type: `opcode-${opcode}`, data: payload };
  }
  sendRaw(buffer) { this.socket.write(buffer); }
  sendJson(value) { this.sendRaw(clientFrame(1, JSON.stringify(value))); }
  close() { try { this.socket.destroy(); } catch (_) {} }
}

function clientFrame(opcode, input, options = {}) {
  const data = Buffer.isBuffer(input) ? input : Buffer.from(input || '');
  const fin = options.fin !== false, mask = options.masked !== false;
  let head;
  if (data.length < 126) head = Buffer.from([(fin ? 0x80 : 0) | opcode, (mask ? 0x80 : 0) | data.length]);
  else if (data.length <= 65535) { head = Buffer.alloc(4); head[0] = (fin ? 0x80 : 0) | opcode; head[1] = (mask ? 0x80 : 0) | 126; head.writeUInt16BE(data.length, 2); }
  else throw new Error('test frame too large');
  if (!mask) return Buffer.concat([head, data]);
  const key = Buffer.from([0x12, 0x34, 0x56, 0x78]);
  const copy = Buffer.from(data); for (let i = 0; i < copy.length; i++) copy[i] ^= key[i & 3];
  return Buffer.concat([head, key, copy]);
}
async function connect(port, options = {}) {
  const cookie = options.cookie || await cookieFor(port, options.username || 'F5ProbeA');
  const socket = net.createConnection({ host: '127.0.0.1', port });
  await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  const reader = new Reader(socket); reader.cookie = cookie;
  const key = Buffer.from('1234567890abcdef').toString('base64');
  const headers = [
    `GET ${options.path || '/game/raft/'} HTTP/1.1`, `Host: 127.0.0.1:${port}`, 'Upgrade: websocket', 'Connection: keep-alive, Upgrade',
    `Sec-WebSocket-Key: ${key}`, 'Sec-WebSocket-Version: 13', `Cookie: ${cookie}`
  ];
  if (options.origin) headers.push(`Origin: ${options.origin}`);
  socket.write(headers.concat('', '').join('\r\n'));
  const response = await reader.readUntil();
  assert.match(response, /101 Switching Protocols/);
  return reader;
}
async function nextJson(reader, predicate, timeout = 5000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const remaining = Math.max(1, end - Date.now());
    const frame = await reader.nextFrame(remaining);
    if (frame.type === 'text' && predicate(frame.data)) return frame.data;
  }
  throw new Error('message not received before timeout');
}

(async () => {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'raft-f8-server-'));
  // Mulai dari format dunia F7 tanpa field cache `e` untuk menguji kompatibilitas migrasi.
  fs.writeFileSync(path.join(dataDir, 'world.json'), JSON.stringify({ v: 1, w: null, s: null }));
  const child = spawn(process.execPath, ['index.js'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, NODE_ENV: 'test', RAFT_ALLOW_DEFAULT_ADMIN: '1', PORT: String(port), RAFT_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', data => { stdout += data; }); child.stderr.on('data', data => { stderr += data; });
  const readers = [];
  let restartChild = null;
  try {
    const readyUntil = Date.now() + 4000;
    while (!stdout.includes('berjalan') && Date.now() < readyUntil) await delay(25);
    assert.match(stdout, /berjalan/, `server gagal start: ${stdout}\n${stderr}`);
    const identityPersistedAtBoot = JSON.parse(fs.readFileSync(path.join(dataDir, 'world.json'), 'utf8'));
    assert.ok(identityPersistedAtBoot.worldIdentity && Number.isInteger(identityPersistedAtBoot.worldIdentity.seed),
      'identitas dunia ditulis segera saat startup, bahkan sebelum pemain melakukan aksi');

    // Default admin remains usable in test mode without a forced password rotation.
    const adminLogin = await postHttp(port, '/api/raft/auth/login', {
      'Content-Type': 'application/json'
    }, JSON.stringify({ username: 'admin', password: 'admin' }));
    assert.equal(adminLogin.statusCode, 200, `login admin/admin gagal pada mode tes: ${adminLogin.body}`);
    const adminCookieValue = adminLogin.headers['set-cookie']?.find(item => item.startsWith('raft_session='));
    const adminCookieMatch = adminCookieValue && /^raft_session=([^;]+)/.exec(adminCookieValue);
    assert.ok(adminCookieMatch, 'login admin memberikan session cookie');
    const identityWithoutSession = await getHttp(port, '/api/raft/world/identity');
    assert.equal(identityWithoutSession.statusCode, 401, 'seed dunia tidak bocor ke klien tanpa sesi login');
    const identityResponse = await getHttp(port, '/api/raft/world/identity', { Cookie: `raft_session=${adminCookieMatch[1]}` });
    assert.equal(identityResponse.statusCode, 200, 'identitas dunia tersedia melalui endpoint terautentikasi');
    const httpWorldIdentity = JSON.parse(identityResponse.body).identity;
    globalThis.RAFT_WORLD_IDENTITY = httpWorldIdentity;
    const generatorPath = require.resolve('../game/raft/js/open-world-generator-core.js');
    delete require.cache[generatorPath];
    const ServerIslandWorld = require(generatorPath);
    ServerIslandWorld.useSceneryTerrain(require(path.join(path.dirname(generatorPath), 'island-terrain-core.js')));
    assert.equal(ServerIslandWorld.SHAPE_VERSION, httpWorldIdentity.shapeVersion, 'test calculations use the same per-world shape version as the server');
    assert.ok(httpWorldIdentity && Number.isInteger(httpWorldIdentity.seed), 'endpoint mengirim seed integer tersimpan');
    assert.equal(httpWorldIdentity.source, 'generated', 'save template kosong memulai seed dunia baru');
    assert.notEqual(httpWorldIdentity.id, 'legacy-default-5a17f8', 'world baru memiliki ID yang berbeda dari identitas migrasi legacy');
    const admin = await connect(port, { cookie: `raft_session=${adminCookieMatch[1]}` }); readers.push(admin);
    admin.sendJson({ t: 'j' });
    const adminWelcome = await nextJson(admin, m => m.t === 'w');
    assert.equal(adminWelcome.role, 'admin', 'akun admin mempertahankan role admin');
    assert.equal(adminWelcome.isAdmin, true, 'server mengirim status admin yang terautentikasi');
    assert.deepEqual(adminWelcome.worldIdentity, httpWorldIdentity, 'WebSocket dan endpoint HTTP memakai identitas dunia yang sama');
    await nextJson(admin, m => m.t === 'hi');

    const brotli = await postHttp(port, '/api/block-blast/name', {
      'Content-Type': 'application/json', 'Content-Encoding': 'br'
    }, Buffer.from('invalid compressed body'));
    assert.equal(brotli.statusCode, 415, 'request body Brotli ditolak sebelum masuk ke decoder Node.js');

    const a = await connect(port, { username: 'F5ProbeA' }), b = await connect(port, { username: 'F5ProbeB' }); readers.push(a, b);
    a.sendJson({ t: 'j', n: 'F5ProbeA' });
    const welcomeA = await nextJson(a, m => m.t === 'w');
    assert.equal(welcomeA.n, 'F5ProbeA');
    const serverWorldSeed = welcomeA.worldIdentity.seed;
    assert.equal(welcomeA.worldIdentity.id, adminWelcome.worldIdentity.id, 'semua klien menerima identitas dunia yang sama');
    assert.equal(welcomeA.e.length, 48, 'server mengirim 48 status peti untuk 16 pulau');
    await nextJson(a, m => m.t === 'hi');
    b.sendJson({ t: 'j', n: 'F5ProbeB' });
    const welcomeB = await nextJson(b, m => m.t === 'w');
    assert.equal(welcomeB.n, 'F5ProbeB');
    assert.deepEqual(welcomeB.e, welcomeA.e, 'status peti konsisten untuk semua pemain');
    await nextJson(b, m => m.t === 'hi');
    await nextJson(a, m => m.t === 'c' && /F5ProbeB bergabung/.test(m.m));

    // Only the authenticated admin may issue a route command; the server computes the dock.
    b.sendJson({ t: 'A', cmd: '/pulau1' });
    const deniedAdminCommand = await nextJson(b, m => m.t === 'AC');
    assert.equal(deniedAdminCommand.ok, false, 'akun pemain biasa tidak dapat memakai command teleport');
    await delay(1100); // command rate limit is per-connection
    admin.sendJson({ t: 'A', cmd: '/pulau1' });
    const adminTarget = await nextJson(admin, m => m.t === 'AT' && m.i === 0);
    const adminRoute = await nextJson(admin, m => m.t === 'S' && m.s?.rv === 2);
    const adminAck = await nextJson(admin, m => m.t === 'AC');
    assert.equal(adminTarget.i, 0, 'server mengirim target pulau pertama');
    assert.equal(adminRoute.s.D, ServerIslandWorld.dockingProgress(0, 0, 8, serverWorldSeed), 'server menentukan progres dermaga pulau pertama');
    assert.equal(adminRoute.s.X, ServerIslandWorld.allIslands(serverWorldSeed)[0].x, 'server menyelaraskan haluan rakit ke pulau tujuan');
    assert.equal(adminAck.ok, true, 'server mengonfirmasi command admin');
    assert.match(adminAck.m, /Rakit dipindahkan ke Pulau 1/);

    const ping = Buffer.from('f5-ping');
    a.sendRaw(clientFrame(9, ping));
    let pong = null;
    while (!pong || pong.type !== 'pong') pong = await a.nextFrame();
    assert.deepEqual(pong.data, ping);

    // Send one chat as two RFC-compliant text fragments. It must be delivered exactly once.
    const chatPayload = '{"t":"c","m":"f5-single-delivery"}';
    a.sendRaw(Buffer.concat([clientFrame(1, chatPayload.slice(0, 12), { fin: false }), clientFrame(0, chatPayload.slice(12), { fin: true })]));
    const delivered = await nextJson(b, m => m.t === 'c' && m.m === 'f5-single-delivery');
    assert.equal(delivered.n, 'F5ProbeA');
    let duplicates = 0;
    try { while (true) { const m = await nextJson(b, x => x.t === 'c' && x.m === 'f5-single-delivery', 180); if (m) duplicates++; } }
    catch (_) { /* no second delivery before timeout */ }
    assert.equal(duplicates, 0, 'satu chat hanya menghasilkan satu event broadcast');
    a.sendJson({ t: 'c', m: 'f7-chat-too-fast' });
    let fastChatDelivered = false;
    try { await nextJson(b, m => m.t === 'c' && m.m === 'f7-chat-too-fast', 180); fastChatDelivered = true; } catch (_) {}
    assert.equal(fastChatDelivered, false, 'chat yang melampaui batas frekuensi tidak diteruskan');

    const raft = { cells: ['0,0'], floors: [], fences: [], props: [
      { k: '0,0', t: 13, x: 0, z: 0, storage: { kayu: 5 }, cook: null },
      { k: '0,0', t: 11, x: 1, z: 0 }, { k: '0,0', t: 14, x: 2, z: 0 },
      { k: '0,0', t: 21, x: 3, z: 0 }, { k: '0,0', t: 19, x: 4, z: 0 },
      { k: '0,0', t: 16, x: 5, z: 0 }
    ], rg: {} };
    a.sendJson({ t: 'W', w: raft, base: 0 });
    const received = await nextJson(b, m => m.t === 'W');
    assert.deepEqual(received.w, raft, 'snapshot dunia host yang valid disebarkan');
    assert.equal(received.rev, 1, 'revisi dunia bertambah setelah server mengesahkan snapshot awal');
    await delay(300);
    // Non-host changes are validated and accepted by the server immediately;
    // the other player is notified but no WP/WD consent round-trip is sent.
    b.sendJson({ t: 'W', w: raft, base: 1 });
    const autoAccepted = await nextJson(a, m => m.t === 'W' && m.rev === 2);
    assert.deepEqual(autoAccepted.w, raft, 'perubahan pemain non-host langsung disahkan server');
    assert.equal(autoAccepted.rev, 2, 'revisi dunia bertambah tanpa persetujuan host');
    await delay(300);
    b.sendJson({ t: 'W', w: raft, base: 1 });
    const stale = await nextJson(b, m => m.t === 'WR');
    assert.equal(stale.rev, 2, 'snapshot dari revisi lama tetap ditolak dan dikoreksi');
    await delay(300);
    a.sendJson({ t: 'W', w: { ...raft, props: [{ ...raft.props[0], t: 999 }] }, base: 2 });
    let invalidBroadcast = false;
    try { await nextJson(b, m => m.t === 'W', 180); invalidBroadcast = true; } catch (_) {}
    assert.equal(invalidBroadcast, false, 'snapshot dengan tipe bangunan asing tidak disebarkan');

    const profile = { inventory: { kayu: 4 }, gear: { kapak: 1 }, researched: { kayu: true },
      status: { hp: 100, f: 90, w: 85 }, hotbar: ['hook', 'kapak', null, null, null], selected: 1, difficulty: 'Normal' };
    a.sendJson({ t: 'P', me: profile });
    await delay(1050);
    a.sendJson({ t: 'P', me: { ...profile, admin: true } });

    // Klien baru tidak boleh memulai eksplorasi di pulau yang jauh sebelum jarak pelayaran diketahui.
    b.sendJson({ t: 'm', i: 15, x: 0, z: 0 });
    await delay(110);

    // Combat damage is server-derived: the client-supplied d/rg values are ignored.
    const combatProfile = { ...profile, inventory: { kayu: 30, daun: 4, parang: 1, kapak: 1, kaleng: 1,
      ikan: 2, kentang: 1, bit: 1, bijihbesi: 1, batabasah: 1, seedkentang: 1 },
      gear: { parang: 1, kapak: 1 }, hotbar: ['parang', 'kapak', null, null, null] };
    b.sendJson({ t: 'P', me: combatProfile });
    const combatSync = await nextJson(b, m => m.t === 'IS' && m.inventory?.parang === 1);
    assert.equal(combatSync.durability.parang, 120, 'instance senjata dimigrasikan dengan durability penuh');
    const combatMob = FaunaPopulation.createInitial(ServerIslandWorld.allIslands(serverWorldSeed), MPSEC.ISLAND_RADII, serverWorldSeed).islands[0].find(row => row.id === 1);
    assert.ok(combatMob, 'mob awal dengan ID stabil tersedia pada pulau pertama');
    b.sendJson({ t: 'm', i: 0, x: combatMob.x, z: combatMob.z });
    await delay(140);
    b.sendJson({ t: 'h', i: 0, id: 1, weapon: 'parang', d: 999, rg: 999 });
    const combatWear = await nextJson(b, m => m.t === 'IS' && m.durability?.parang === 119);
    assert.equal(combatWear.revision, combatSync.revision + 1, 'serangan mengurangi durability lewat ledger server');
    const afterHit = await nextJson(b, m => m.t === 'M' && Array.isArray(m.m) && m.m.some(row => row[0] === 1 && row[4] === 31));
    assert.ok(afterHit, 'server memakai damage parang 14, bukan damage/range kiriman klien');
    await delay(500);
    b.sendJson({ t: 'h', i: 0, id: 1, weapon: 'pedangbesi', d: 999, rg: 999 });
    await delay(180);
    const afterUnowned = await nextJson(b, m => m.t === 'M' && Array.isArray(m.m) && m.m.some(row => row[0] === 1));
    assert.equal(afterUnowned.m.find(row => row[0] === 1)[4], 31, 'senjata yang tidak ada di profil server tidak memberi damage');

    // Shark combat is server-owned too: client cannot choose damage/range or skip weapon wear.
    await delay(950);
    const sharkBefore = await nextJson(b, m => m.t === 'SH' && m.shark && m.shark.hp === 100, 1500).catch(error => { throw new Error('sharkBefore: ' + error.message); });
    b.sendJson({ t: 'm', i: -1 });
    // Place the test player close enough to the server-simulated shark; face its current direction.
    b.sendJson({ t: 's', x: sharkBefore.shark.x - 2, y: 2.5, z: sharkBefore.shark.z, r: Math.PI / 2 });
    await delay(90);
    b.sendJson({ t: 'h', target: 'shark', weapon: 'parang', d: 999, rg: 999 });
    const sharkWear = await nextJson(b, m => m.t === 'IS' && m.durability?.parang === 118, 2500).catch(error => { throw new Error('sharkWear: ' + error.message); });
    assert.equal(sharkWear.revision, combatWear.revision + 1, 'serangan hiu mengurangi durability di ledger server');
    const sharkDamaged = await nextJson(b, m => m.t === 'SH' && m.shark && m.shark.hp === 86, 1500).catch(error => { throw new Error('sharkDamaged: ' + error.message); });
    assert.equal(sharkDamaged.shark.hp, 86, 'damage hiu ditentukan server sebesar damage parang, bukan angka kiriman klien');

    // F8: lokasi peti dan hadiahnya ditentukan server; statusnya dibagikan dan persisten.
    const chest = ServerIslandWorld.cacheOffsets(0, serverWorldSeed)[0];
    const from = { x: 8.4, z: 0 };
    for (let step = 1; step <= 60; step++) {
      const f = step / 60;
      b.sendJson({ t: 'm', i: 0, x: from.x + (chest.x - from.x) * f, z: from.z + (chest.z - from.z) * f });
      await delay(115);
    }
    b.sendJson({ t: 'E', i: 0, c: 0 });
    await nextJson(b, m => m.t === 'E' && m.i === 0 && m.c === 0);
    const chestLoot = await nextJson(b, m => m.t === 'L' && m.it && m.m && /Perbekalan/.test(m.m));
    const IslandCatalog = require('../game/raft/js/island-catalog-core.js');
    assert.deepEqual(chestLoot.it, IslandCatalog.withBonus(ServerIslandWorld.cacheReward(0, 0, serverWorldSeed), IslandCatalog.classify(ServerIslandWorld.getIsland(0), ServerIslandWorld.DEFAULT_SEED), 0), 'loot peti = hasil generator deterministik + bonus jenis pulau');
    assert.ok(chestLoot.inventoryState && Number.isSafeInteger(chestLoot.revision), 'loot peti mengirim ledger item otoritatif');
    // B2.1-B2.4: server-authoritative crop, station, and storage transactions.
    b.sendJson({ t: 'm', i: -1 });
    b.sendJson({ t: 's', x: 0, y: 2.5, z: 0, r: 0 });
    await delay(120);
    const worldTxn = async (requestId, baseRevision, action, fields = {}) => {
      await delay(195);
      b.sendJson({ t: 'IT', requestId, baseRevision, action, ...fields });
      return nextJson(b, message => message.t === 'ITR' && message.requestId === requestId, 1500);
    };
    let worldItemRevision = chestLoot.revision;
    const deposit = await worldTxn('b2_storage_deposit_01', worldItemRevision, 'storageTransfer', {
      propId: '13:0:0.000:0.000', direction: 'deposit', itemId: 'kayu', quantity: 2
    });
    assert.equal(deposit.ok, true, 'deposit peti dikonfirmasi ledger server');
    assert.equal(deposit.propUpdate.prop.storage.kayu, 7, 'isi peti berubah pada state server');
    worldItemRevision = deposit.revision;
    const withdraw = await worldTxn('b2_storage_withdraw_01', worldItemRevision, 'storageTransfer', {
      propId: '13:0:0.000:0.000', direction: 'withdraw', itemId: 'kayu', quantity: 1
    });
    assert.equal(withdraw.ok, true, 'withdraw peti dikonfirmasi ledger server');
    assert.equal(withdraw.propUpdate.prop.storage.kayu, 6, 'jumlah peti dikurangi secara atomik');
    worldItemRevision = withdraw.revision;
    const grillStart = await worldTxn('b2_grill_start_0001', worldItemRevision, 'startStation', {
      propId: '11:0:1.000:0.000', processKind: 'grill', inputId: 'ikan'
    });
    assert.equal(grillStart.ok, true, 'memasak dimulai dan bahan dipotong server');
    worldItemRevision = grillStart.revision;
    const earlyGrill = await worldTxn('b2_grill_early_001', worldItemRevision, 'collectProcess', { propId: '11:0:1.000:0.000' });
    assert.equal(earlyGrill.ok, false, 'hasil masakan tidak dapat diambil sebelum timer selesai');
    const smeltStart = await worldTxn('b2_smelt_start_0001', worldItemRevision, 'startStation', {
      propId: '14:0:2.000:0.000', processKind: 'smelt', inputId: 'bijihbesi'
    });
    assert.equal(smeltStart.ok, true, 'peleburan memakai bijih dan bahan bakar melalui ledger');
    worldItemRevision = smeltStart.revision;
    const dryStart = await worldTxn('b2_dry_start_00001', worldItemRevision, 'startStation', {
      propId: '21:0:3.000:0.000', processKind: 'dry'
    });
    assert.equal(dryStart.ok, true, 'pengeringan mengonsumsi bata basah pada server');
    worldItemRevision = dryStart.revision;
    const potStart = await worldTxn('b2_pot_start_00001', worldItemRevision, 'startStation', {
      propId: '19:0:4.000:0.000', processKind: 'pot', recipeId: 'supikan'
    });
    assert.equal(potStart.ok, true, 'resep panci divalidasi dan bahan dipotong server');
    worldItemRevision = potStart.revision;
    const plant = await worldTxn('b2_crop_plant_0001', worldItemRevision, 'plantCrop', {
      propId: '16:0:5.000:0.000', seedId: 'seedkentang'
    });
    assert.equal(plant.ok, true, 'benih ditanam melalui transaksi server');
    worldItemRevision = plant.revision;
    const duplicatePlant = await worldTxn('b2_crop_plant_0002', worldItemRevision, 'plantCrop', {
      propId: '16:0:5.000:0.000', seedId: 'seedkentang'
    });
    assert.equal(duplicatePlant.ok, false, 'lahan yang sama tidak dapat ditanami dua kali');
    const earlyHarvest = await worldTxn('b2_crop_harvest_001', worldItemRevision, 'harvestCrop', { propId: '16:0:5.000:0.000' });
    assert.equal(earlyHarvest.ok, false, 'panen ditolak sebelum tanaman siap');

    const testChestPosition = chest;
    const treeSpecs = ServerIslandWorld.treeLayout(0, serverWorldSeed);
    const firstTreeSlot = treeSpecs.reduce((best, row, slot) => {
      const x = Math.cos(row.angle) * row.radius, z = Math.sin(row.angle) * row.radius;
      const distance = Math.hypot(x - testChestPosition.x, z - testChestPosition.z);
      return !best || distance < best.distance ? { slot, distance } : best;
    }, null).slot;
    const firstTreeSpec = treeSpecs[firstTreeSlot];
    const firstTreePosition = { x: Math.cos(firstTreeSpec.angle) * firstTreeSpec.radius, z: Math.sin(firstTreeSpec.angle) * firstTreeSpec.radius };
    const floraSpecs = ServerIslandWorld.floraLayout(0, serverWorldSeed);
    const firstFloraSlot = floraSpecs.reduce((best, row, slot) => {
      const x = Math.cos(row.angle) * row.radius, z = Math.sin(row.angle) * row.radius;
      const distance = Math.hypot(x - firstTreePosition.x, z - firstTreePosition.z);
      return !best || distance < best.distance ? { slot, distance } : best;
    }, null).slot;
    const firstFloraSpec = floraSpecs[firstFloraSlot];
    const firstFloraPosition = { x: Math.cos(firstFloraSpec.angle) * firstFloraSpec.radius, z: Math.sin(firstFloraSpec.angle) * firstFloraSpec.radius };
    const refreshIslandPosition = async position => {
      await delay(115); // hormati rate-limit posisi dan perbarui bukti lokasi server
      b.sendJson({ t: 'm', i: 0, x: position.x, z: position.z });
      await delay(25);
    };
    await refreshIslandPosition(firstFloraPosition);
    const flora = await worldTxn('b2_flora_gather_0001', worldItemRevision, 'gatherFlora', { island: 0, slot: firstFloraSlot });
    assert.equal(flora.ok, true, 'tumbuhan dipanen melalui transaksi server: ' + flora.reason);
    worldItemRevision = flora.revision;
    const duplicateFlora = await worldTxn('b2_flora_gather_0002', worldItemRevision, 'gatherFlora', { island: 0, slot: 0 });
    assert.equal(duplicateFlora.ok, false, 'tumbuhan tidak dapat dipanen dua kali');

    // Tree and flora harvest positions, island slots, durability and rewards are server verified.
    // Move along a plausible island path; the server rejects teleport-style movement.
    const moveDistance = Math.hypot(firstTreePosition.x - firstFloraPosition.x, firstTreePosition.z - firstFloraPosition.z);
    const moveSteps = Math.ceil(moveDistance / 7);
    for (let step = 1; step <= moveSteps; step++) {
      const f = step / moveSteps;
      await delay(510);
      b.sendJson({ t: 'm', i: 0, x: firstFloraPosition.x + (firstTreePosition.x - firstFloraPosition.x) * f,
        z: firstFloraPosition.z + (firstTreePosition.z - firstFloraPosition.z) * f });
    }
    await delay(115);
    for (let hit = 1; hit <= 5; hit++) {
      if (hit > 1) await delay(590); // F11.94: jeda kapak divalidasi server dan tetap berlaku lintas reconnect.
      await refreshIslandPosition(firstTreePosition);
      const chopped = await worldTxn(`b2_tree_chop_${String(hit).padStart(4, '0')}`, worldItemRevision, 'chopTree', { island: 0, slot: firstTreeSlot, weapon: 'kapak' });
      assert.equal(chopped.ok, true, `pukulan pohon ${hit} divalidasi server: ${chopped.reason || 'alasan tidak tersedia'}`);
      worldItemRevision = chopped.revision;
    }
    await refreshIslandPosition(firstTreePosition);
    assert.equal((await worldTxn('b2_tree_chop_0006', worldItemRevision, 'chopTree', { island: 0, slot: 0, weapon: 'kapak' })).ok, false,
      'pohon tidak dapat memberi hadiah setelah ditebang');
    const initialItemRevision = worldItemRevision;
    // B2.2: server owns inventory, crafts once, and rejects forged client snapshots.
    await delay(190); // hormati rate-limit transaksi server (180 ms)
    b.sendJson({ t: 'IT', requestId: 'b2_craft_request_01', baseRevision: initialItemRevision, action: 'craft', recipeId: 'tali' });
    const crafted = await nextJson(b, m => m.t === 'ITR' && m.requestId === 'b2_craft_request_01');
    assert.equal(crafted.ok, true, 'crafting tervalidasi server');
    assert.equal(crafted.inventory.tali, 1, 'hasil crafting tercatat pada inventaris server');
    assert.equal(crafted.revision, initialItemRevision + 1);
    await delay(190); // hormati rate-limit transaksi server (180 ms)
    b.sendJson({ t: 'IT', requestId: 'b2_craft_request_01', baseRevision: initialItemRevision, action: 'craft', recipeId: 'tali' });
    const replayedCraft = await nextJson(b, m => m.t === 'ITR' && m.requestId === 'b2_craft_request_01');
    assert.equal(replayedCraft.replayed, true, 'request identik hanya mengembalikan hasil transaksi sebelumnya');
    assert.equal(replayedCraft.inventory.tali, 1, 'replay tidak menggandakan hasil crafting');
    // A later P message is a legacy profile sync only; its inflated item counts must be ignored.
    b.sendJson({ t: 'P', me: { ...combatProfile, inventory: { kayu: 999999, tali: 999999, koin: 999999 } } });
    const authoritativeSync = await nextJson(b, m => m.t === 'IS' && m.inventory?.tali === 1);
    assert.equal(authoritativeSync.inventory.kayu, crafted.inventory.kayu, 'snapshot klien tidak dapat menambah kayu');
    assert.equal(authoritativeSync.inventory.koin || 0, crafted.inventory.koin || 0, 'snapshot klien tidak dapat mencetak koin');
    // B2.3: physical drops are server-owned, scoped to nearby clients, picked once, and removed atomically.
    // Put both clients on the same island cell area so peer A is legitimately in the sender's interest set.
    await refreshIslandPosition(firstTreePosition);
    a.sendJson({ t: 'm', i: 0, x: firstTreePosition.x, z: firstTreePosition.z });
    await delay(115);
    await delay(190); // hormati rate-limit transaksi server (180 ms)
    b.sendJson({ t: 'IT', requestId: 'b2_drop_request_01', baseRevision: crafted.revision, action: 'drop', itemId: 'kayu', quantity: 1 });
    const itemDrop = await nextJson(b, m => m.t === 'ITR' && m.requestId === 'b2_drop_request_01');
    assert.equal(itemDrop.ok, true);
    assert.equal(itemDrop.inventory.kayu, crafted.inventory.kayu - 1);
    assert.ok(itemDrop.drops && itemDrop.drops.length === 1);
    await nextJson(a, m => m.t === 'ID' && m.drop?.id === itemDrop.drops[0].id);
    await delay(190); // hormati rate-limit transaksi server (180 ms)
    b.sendJson({ t: 'IT', requestId: 'b2_pickup_request_01', baseRevision: itemDrop.revision, action: 'pickup', dropId: itemDrop.drops[0].id });
    const itemPickup = await nextJson(b, m => m.t === 'ITR' && m.requestId === 'b2_pickup_request_01');
    assert.equal(itemPickup.ok, true);
    assert.equal(itemPickup.inventory.kayu, crafted.inventory.kayu, 'pickup mengembalikan jumlah asal tepat satu kali');
    await nextJson(a, m => m.t === 'IX' && m.id === itemDrop.drops[0].id);
    await delay(190); // hormati rate-limit transaksi server (180 ms)
    b.sendJson({ t: 'IT', requestId: 'b2_pickup_replay_01', baseRevision: itemPickup.revision, action: 'pickup', dropId: itemDrop.drops[0].id });
    const duplicatePickup = await nextJson(b, m => m.t === 'ITR' && m.requestId === 'b2_pickup_replay_01');
    assert.equal(duplicatePickup.ok, false, 'drop yang sudah diklaim tidak bisa diambil ulang');
    // Leave one physical drop in the world to verify persistence and reconnect hydration.
    await refreshIslandPosition(firstTreePosition);
    a.sendJson({ t: 'm', i: 0, x: firstTreePosition.x, z: firstTreePosition.z });
    await delay(115);
    await delay(190); // hormati rate-limit transaksi server (180 ms)
    b.sendJson({ t: 'IT', requestId: 'b2_persist_drop_01', baseRevision: itemPickup.revision, action: 'drop', itemId: 'kayu', quantity: 1 });
    const persistentDrop = await nextJson(b, m => m.t === 'ITR' && m.requestId === 'b2_persist_drop_01');
    assert.equal(persistentDrop.ok, true);
    await nextJson(a, m => m.t === 'ID' && m.drop?.id === persistentDrop.drops[0].id);
    await delay(400);
    // Traverse back to the chest in speed-valid steps because the enlarged island spreads landmarks farther apart.
    const chestReturnDistance = Math.hypot(chest.x - firstTreePosition.x, chest.z - firstTreePosition.z);
    const chestReturnSteps = Math.max(1, Math.ceil(chestReturnDistance / 7));
    for (let step = 1; step <= chestReturnSteps; step++) {
      const f = step / chestReturnSteps;
      await delay(510); // maksimal sekitar 14 unit/detik agar bukti posisi diterima server
      b.sendJson({ t: 'm', i: 0, x: firstTreePosition.x + (chest.x - firstTreePosition.x) * f,
        z: firstTreePosition.z + (chest.z - firstTreePosition.z) * f });
    }
    b.sendJson({ t: 'E', i: 0, c: 0 });
    const duplicateChest = await nextJson(b, m => m.t === 'ED' && m.i === 0 && m.c === 0);
    assert.match(duplicateChest.m, /sudah dibuka/, 'peti yang sama tidak bisa diklaim dua kali');

    // F10.2: death creates a 15-minute server-owned drop, clears the profile inventory, and allows one-time recovery.
    const doomedProfile = { inventory: { kayu: 7, plastik: 2 }, gear: { kapak: 1 }, researched: { kayu: true },
      status: { hp: 0, f: 42, w: 35, s: 21 }, hotbar: ['hook', 'kapak', null, null, null], selected: 1, difficulty: 'Normal' };
    // F10.3: death request carries the validated zero-HP profile atomically;
    // no preceding rate-limited P snapshot is required.
    a.sendJson({ t: 'X', me: doomedProfile, y: 1.7 });
    const deathCreated = await nextJson(a, m => m.t === 'KD' && m.ok === true);
    assert.ok(deathCreated.drop, 'server membuat peti kematian berisi item');
    assert.equal(deathCreated.drop.expiresAt - deathCreated.drop.createdAt, 15 * 60 * 1000, 'peti kedaluwarsa tepat 15 menit');
    assert.deepEqual(deathCreated.drop.items, { kayu: 4 }, 'peti kematian mengambil ledger server, bukan item tambahan dari snapshot klien');
    assert.ok(Object.values(deathCreated.inventory).every(value => value === 0), 'inventaris profil dikosongkan sesudah item dipindahkan');
    await nextJson(b, m => m.t === 'GD' && m.drop?.id === deathCreated.drop.id);
    a.sendJson({ t: 'Y', id: deathCreated.drop.id });
    const deathClaimed = await nextJson(a, m => m.t === 'YD' && m.ok === true);
    assert.deepEqual(deathClaimed.items, { kayu: 4 }, 'item peti kembali ke pemilik yang mengambil');
    await nextJson(b, m => m.t === 'GX' && m.id === deathCreated.drop.id);

    // F11.70: a death crate created over the raft deck is persisted in vessel-local coordinates,
    // and later snapshots are projected by the server instead of trusting a client attachment.
    await delay(140); // m memiliki rate-limit 90 ms; pastikan pelepasan status pulau diterima.
    b.sendJson({ t: 'm', i: -1 });
    await delay(100);
    b.sendJson({ t: 's', x: 0, y: 2.5, z: 0, r: 0, safe: true });
    await delay(100);
    b.sendJson({ t: 'P', me: { ...combatProfile, status: { ...combatProfile.status, hp: 100 } } });
    const vesselInventory = await nextJson(b, m => m.t === 'IS' && m.inventoryState && Number.isSafeInteger(m.revision));
    await delay(200); // transaksi item memakai rate-limit server 180 ms.
    b.sendJson({ t: 'IT', requestId: 'f1170_deck_drop_01', baseRevision: vesselInventory.revision,
      action: 'drop', itemId: 'kayu', quantity: 1,
      attachment: { type: 'vessel', version: 1, x: 400, y: 2, z: 400 } });
    const vesselItemCreated = await nextJson(b, m => m.t === 'ITR' && m.requestId === 'f1170_deck_drop_01');
    assert.equal(vesselItemCreated.ok, true, 'server menerima item drop yang dibuat pada deck');
    const attachedItem = vesselItemCreated.drops?.[0];
    assert.ok(attachedItem?.attachment?.type === 'vessel', 'server melampirkan item drop ke frame rakit');
    assert.equal(attachedItem.floating, false, 'item deck tidak menjadi loot laut yang hanyut');
    assert.ok(Math.abs(attachedItem.attachment.x) < 1e-6 && Math.abs(attachedItem.attachment.z) < 1e-6,
      'attachment item dihitung dari posisi pemain, bukan payload attachment palsu');
    await nextJson(a, m => m.t === 'ID' && m.drop?.id === attachedItem.id);
    b.sendJson({ t: 'X', me: { ...combatProfile, status: { ...combatProfile.status, hp: 0 } } });
    const vesselDeathCreated = await nextJson(b, m => m.t === 'KD' && m.ok === true && m.drop?.attachment?.type === 'vessel');
    assert.ok(vesselDeathCreated.drop.attachment, 'death crate on the deck receives a server-computed vessel attachment');
    assert.equal(vesselDeathCreated.drop.island, -1, 'vessel-attached death crate uses world/ocean island scope');
    assert.equal(vesselDeathCreated.drop.attachment.version, 1, 'death crate stores the versioned local-frame schema');
    assert.ok(Math.abs(vesselDeathCreated.drop.attachment.x) < 1e-6 && Math.abs(vesselDeathCreated.drop.attachment.z) < 1e-6,
      'crate at the one-cell raft center stores the expected local deck coordinate');
    const vesselDeathSync = await nextJson(b, m => m.t === 'GS' && (m.drops || []).some(row => row.id === vesselDeathCreated.drop.id), 3500);
    assert.ok(vesselDeathSync.drops.find(row => row.id === vesselDeathCreated.drop.id).attachment,
      'server periodically broadcasts the persisted local attachment to the owner');
    await delay(120);
    b.sendJson({ t: 'm', i: 0, x: firstTreePosition.x, z: firstTreePosition.z });
    await delay(120); // kembali ke pulau agar tes laporan discovery tetap memeriksa jalur lama.

    // A non-host can report discovery only for the island they are currently on.
    await delay(120);
    b.sendJson({ t: 'S', s: { D: 0, i: 0, r: [1, 1], cut: [] } });
    const discovery = await nextJson(a, m => m.t === 'S' && m.s.r && m.s.r[0] === 1);
    assert.equal(Boolean(discovery.s.r[1]), false, 'klien tidak dapat mengaku menemukan pulau yang tidak diinjak');

    // Cross-origin browser WebSocket handshakes must be rejected.
    let originRejected = false;
    try { const badOrigin = await connect(port, { origin: 'https://evil.example' }); readers.push(badOrigin); }
    catch (_) { originRejected = true; }
    assert.equal(originRejected, true, 'origin lintas situs ditolak saat handshake');
    let pathRejected = false;
    try { const badPath = await connect(port, { path: '/not-raft/' }); readers.push(badPath); }
    catch (_) { pathRejected = true; }
    assert.equal(pathRejected, true, 'endpoint selain Raft ditolak untuk WebSocket');

    // Invalid unmasked client frame must close the peer.
    const bad = await connect(port); readers.push(bad);
    bad.sendRaw(clientFrame(1, 'unmasked', { masked: false }));
    const closed = await bad.nextFrame(1000).catch(() => ({ type: 'socket-closed' }));
    assert.ok(closed.type === 'socket-closed' || closed.type === 'close', 'unmasked frame ditolak');

    // When the first player leaves, the next joined player becomes host.
    a.sendRaw(clientFrame(8, Buffer.from([0x03, 0xe8])));
    await a.nextFrame(1000).catch(() => null);
    const hostChange = await nextJson(b, m => m.t === 'H', 1800);
    assert.ok(hostChange.id > 0, 'server mengumumkan host baru');
    b.sendJson({ t: 'W', w: raft, base: 2 });
    const migrated = await nextJson(b, m => m.t === 'W' && m.rev === 3);
    assert.equal(migrated.rev, 3, 'host berpindah otomatis setelah host lama keluar');

    child.kill('SIGTERM');
    const exitCode = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('server shutdown timeout')), 2500);
      child.once('exit', code => { clearTimeout(timer); resolve(code); });
    });
    assert.equal(exitCode, 0, `shutdown gagal: ${stderr}`);
    const savedPlayers = JSON.parse(fs.readFileSync(path.join(dataDir, 'players.json'), 'utf8'));
    const savedWorld = JSON.parse(fs.readFileSync(path.join(dataDir, 'world.json'), 'utf8'));
    const probe = Object.values(savedPlayers).find(p => p.n === 'F5ProbeA');
    assert.ok(probe && probe.me, 'profil valid tersimpan meskipun server berhenti sebelum debounce 4 detik');
    assert.equal(probe.me.inventory.kayu, 4, 'profil setelah respawn/claim memakai saldo ledger server');
    assert.equal(probe.me.inventory.plastik || 0, 0, 'snapshot kematian tidak dapat mencetak item tambahan');
    assert.equal(probe.me.gear.kapak, false, 'gear tanpa instance milik server tidak dapat dipertahankan');
    assert.ok(Object.values(probe.me.gear).every(value => value === false), 'flag gear hanya menyimpan status yang telah disanitasi');
    assert.deepEqual(probe.me.status, { hp: 70, f: 60, w: 60, s: 100 }, 'status respawn tersimpan');
    assert.deepEqual(probe.me.durability, {}, 'durability tanpa instance tidak tersimpan');
    assert.equal(savedWorld.w.cells[0], '0,0', 'fondasi rakit tetap tersimpan');
    assert.equal(savedWorld.w.props.length, raft.props.length, 'semua stasiun dan peti tetap tersimpan');
    assert.equal(savedWorld.w.props.find(row => row.t === 13).storage.kayu, 6, 'isi peti tersimpan dari ledger server');
    assert.equal(savedWorld.w.props.find(row => row.t === 11).cook.out, 'ikanmatang', 'status memasak tersimpan di server');
    assert.equal(savedWorld.w.props.find(row => row.t === 14).job.out, 'ingotbesi', 'status peleburan tersimpan di server');
    assert.ok(savedWorld.w.props.find(row => row.t === 21).dryJob, 'status pengeringan tersimpan di server');
    assert.equal(savedWorld.w.props.find(row => row.t === 19).cook.out, 'supikan', 'status panci tersimpan di server');
    const savedPlayerB = Object.entries(savedPlayers).find(([, row]) => row.n === 'F5ProbeB');
    assert.ok(savedPlayerB, 'akun B tersimpan dengan UID server');
    assert.equal(savedWorld.w.props.find(row => row.t === 16).crop.ownerUid, savedPlayerB[0], 'tanaman menyimpan UID akun pemilik yang benar');
    assert.equal(savedWorld.harvestedTrees[`0:${firstTreeSlot}`].cut, true, 'status pohon hasil panen tersimpan');
    assert.equal(savedWorld.harvestedFlora[`0:${firstFloraSlot}`], true, 'status tumbuhan hasil panen tersimpan');
    assert.equal(savedWorld.rev, 3, 'revisi dunia ikut tersimpan');
    assert.equal(savedWorld.v, 2, 'skema dunia F8 tersimpan');
    assert.deepEqual(savedWorld.worldIdentity, welcomeA.worldIdentity, 'identitas dan seed dunia tersimpan bersama save world');
    assert.equal(savedWorld.e[0], 1, 'klaim peti tersimpan setelah server shutdown');
    assert.equal(savedWorld.deaths.length, 1, 'peti yang belum diklaim tetap tersimpan setelah shutdown');
    assert.equal(savedWorld.deaths[0].id, vesselDeathCreated.drop.id, 'death crate F11.70 tetap memiliki identitas yang sama setelah shutdown');
    assert.deepEqual(savedWorld.deaths[0].attachment, vesselDeathCreated.drop.attachment, 'attachment lokal peti tersimpan tanpa bergantung pada heading saat server mati');
    assert.ok(savedWorld.itemDrops?.some(row => row.id === persistentDrop.drops[0].id), 'item drop dunia tersimpan saat shutdown');
    const savedVesselItem = savedWorld.itemDrops.find(row => row.id === attachedItem.id);
    assert.ok(savedVesselItem && savedVesselItem.attachment?.type === 'vessel', 'item drop deck menyimpan attachment vessel-local setelah shutdown');
    assert.equal(savedWorld.s.r[0], 1, 'penemuan pulau tersimpan di server');
    // Restart on the same save directory: the exact item drop and instance ledger must hydrate.
    const restart = restartChild = spawn(process.execPath, ['index.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, NODE_ENV: 'test', RAFT_ALLOW_DEFAULT_ADMIN: '1', PORT: String(port), RAFT_DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'pipe'] });
    let restartOut = ''; restart.stdout.on('data', data => { restartOut += data; });
    const restartUntil = Date.now() + 4000;
    while (!restartOut.includes('berjalan') && Date.now() < restartUntil) await delay(25);
    assert.match(restartOut, /berjalan/, 'server dapat restart dari save Bagian 2');
    const resumed = await connect(port, { cookie: await cookieFor(port, 'F5ProbeB') }); readers.push(resumed);
    resumed.sendJson({ t: 'j' });
    const resumedWelcome = await nextJson(resumed, m => m.t === 'w');
    assert.deepEqual(resumedWelcome.worldIdentity, savedWorld.worldIdentity, 'seed dan identitas dunia tidak berubah setelah server restart');
    assert.ok(!(resumedWelcome.itemDrops || []).some(row => row.id === persistentDrop.drops[0].id), 'drop jauh tidak dikirim pada paket join');
    assert.ok(resumedWelcome.inventoryState && resumedWelcome.inventoryState.revision > persistentDrop.revision, 'server memuat ulang revisi ledger setelah pemindahan item ke peti kematian vessel');
    assert.ok((resumedWelcome.itemDrops || []).some(row => row.id === attachedItem.id && row.attachment?.type === 'vessel'), 'item drop deck diproyeksikan dan dikirim saat reconnect setelah restart');
    const resumedVesselDeath = (resumedWelcome.deaths || []).find(row => row.id === vesselDeathCreated.drop.id);
    assert.ok(resumedVesselDeath && resumedVesselDeath.attachment?.type === 'vessel', 'death crate vessel-local dipulihkan pada welcome setelah restart');
    // Once the reconnecting client reports a nearby island position, its scoped DS snapshot includes the persistent drop.
    resumed.sendJson({ t: 's', x: firstTreePosition.x, y: 1.6, z: firstTreePosition.z, r: 0, safe: true });
    resumed.sendJson({ t: 'm', i: 0, x: firstTreePosition.x, z: firstTreePosition.z });
    const resumedDropSnapshot = await nextJson(resumed, m => m.t === 'DS' && (m.drops || []).some(row => row.id === persistentDrop.drops[0].id), 2500);
    assert.ok(resumedDropSnapshot.drops.some(row => row.id === persistentDrop.drops[0].id), 'server mengirim ulang drop persisten saat klien masuk ke area minat');
    resumed.sendJson({ t: 'IT', requestId: 'b2_persist_drop_01', baseRevision: resumedWelcome.inventoryState.revision, action: 'drop', itemId: 'kayu', quantity: 1 });
    const restartReplay = await nextJson(resumed, m => m.t === 'ITR' && m.requestId === 'b2_persist_drop_01');
    assert.equal(restartReplay.ok, true, 'receipt request disimpan dan dapat dikenali setelah restart');
    assert.equal(restartReplay.replayed, true, 'request ID lama tidak dieksekusi ulang meski revision klien sekarang cocok');
    assert.equal(restartReplay.drops, undefined, 'replay setelah restart tidak membuat drop kedua');
    assert.equal(restartReplay.inventory.kayu, resumedWelcome.me.inventory.kayu, 'replay setelah restart tidak mengurangi inventaris lagi');
    resumed.sendRaw(clientFrame(8, Buffer.from([0x03, 0xe8])));
    await resumed.nextFrame(1000).catch(() => null);
    restart.kill('SIGTERM');
    const restartExit = await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('restart shutdown timeout')), 2500); restart.once('exit', code => { clearTimeout(timer); resolve(code); }); });
    assert.equal(restartExit, 0);
    console.log('server-integration: server-authoritative storage, crop, cooking, smelting, drying, tree/flora harvest, animal combat validation, loot, crafting, anti-replay across restart, physical drops/pickups, death ledger, F11.70 vessel attachments and multiplayer persistence PASS');
  } finally {
    readers.forEach(reader => reader.close());
    if (child.exitCode === null && !child.killed) child.kill('SIGKILL');
    if (child.exitCode === null) await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(1000)]);
    if (restartChild && restartChild.exitCode === null && !restartChild.killed) restartChild.kill('SIGKILL');
    if (restartChild && restartChild.exitCode === null) await Promise.race([new Promise(resolve => restartChild.once('exit', resolve)), delay(1000)]);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
