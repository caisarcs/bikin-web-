'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function freePort() { return new Promise((resolve, reject) => { const server = net.createServer(); server.once('error', reject); server.listen(0, '127.0.0.1', () => { const p = server.address().port; server.close(() => resolve(p)); }); }); }
function post(port, url, body) { return new Promise((resolve, reject) => { const req = http.request({ host: '127.0.0.1', port, path: url, method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => { const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') })); }); req.on('error', reject); req.end(JSON.stringify(body)); }); }
async function cookieFor(port, username) { const password = 'EngineFuelIntegration_2026'; let result = await post(port, '/api/raft/auth/login', { username, password }); if (result.status === 401) { const registered = await post(port, '/api/raft/auth/register', { username, password }); assert.equal(registered.status, 201, `register ${username}: ${registered.body}`); result = await post(port, '/api/raft/auth/login', { username, password }); } assert.equal(result.status, 200, `login ${username}: ${result.body}`); const value = result.headers['set-cookie']?.find(row => row.startsWith('raft_session=')); const match = value && /^raft_session=([^;]+)/.exec(value); assert.ok(match, 'login returns a session cookie'); return `raft_session=${match[1]}`; }
function clientFrame(data) { const payload = Buffer.from(JSON.stringify(data)); let head; if (payload.length < 126) head = Buffer.from([0x81, 0x80 | payload.length]); else { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 0x80 | 126; head.writeUInt16BE(payload.length, 2); } const mask = Buffer.from([0x21, 0x43, 0x65, 0x87]); const masked = Buffer.from(payload); for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i & 3]; return Buffer.concat([head, mask, masked]); }
class Peer { constructor(socket) { this.socket = socket; this.buffer = Buffer.alloc(0); this.waiters = []; this.error = null; socket.on('data', data => { this.buffer = Buffer.concat([this.buffer, data]); this.wake(); }); socket.on('error', error => { this.error = error; this.wake(true); }); socket.on('close', () => { this.error ||= new Error('socket closed'); this.wake(true); }); }
  wake(force = false) { for (let i = this.waiters.length - 1; i >= 0; i--) { const w = this.waiters[i]; if (this.buffer.length >= w.length || force) { this.waiters.splice(i, 1); clearTimeout(w.timer); if (this.buffer.length >= w.length) w.resolve(); else w.reject(this.error || new Error('socket closed')); } } }
  async read(length, timeout = 4000) { if (this.buffer.length < length) await new Promise((resolve, reject) => { const waiter = { length, resolve, reject, timer: setTimeout(() => { this.waiters = this.waiters.filter(x => x !== waiter); reject(new Error('WebSocket frame timeout')); }, timeout) }; this.waiters.push(waiter); }); const out = this.buffer.subarray(0, length); this.buffer = this.buffer.subarray(length); return out; }
  async frame(timeout = 4000) { const first = await this.read(2, timeout); const opcode = first[0] & 15; let size = first[1] & 127; if (size === 126) size = (await this.read(2, timeout)).readUInt16BE(0); else if (size === 127) throw new Error('unexpected large frame'); const payload = await this.read(size, timeout); return opcode === 1 ? JSON.parse(payload.toString('utf8')) : { t: 'control', opcode }; }
  send(data) { this.socket.write(clientFrame(data)); }
  async next(predicate, timeout = 4000) { const end = Date.now() + timeout; while (Date.now() < end) { const message = await this.frame(Math.max(1, end - Date.now())); if (predicate(message)) return message; } throw new Error('expected server message not received'); }
  close() { try { this.socket.destroy(); } catch (_) {} }
}
async function connect(port, cookie) { const socket = net.createConnection({ host: '127.0.0.1', port }); await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); }); const peer = new Peer(socket), key = Buffer.from('f1171-server-check').subarray(0, 16).toString('base64'); socket.write([`GET /game/raft/ HTTP/1.1`, `Host: 127.0.0.1:${port}`, 'Upgrade: websocket', 'Connection: keep-alive, Upgrade', `Sec-WebSocket-Key: ${key}`, 'Sec-WebSocket-Version: 13', `Cookie: ${cookie}`, '', ''].join('\r\n')); let header = ''; while (!header.includes('\r\n\r\n')) header += (await peer.read(1)).toString('utf8'); assert.match(header, /101 Switching Protocols/); return peer; }
function profile(inventory) { return { inventory, gear: {}, researched: {}, status: { hp: 100, f: 90, w: 90 }, hotbar: [null, null, null, null, null], selected: 0, difficulty: 'Normal' }; }
const readFuel = world => world?.props?.find(row => row.t === 26)?.fuel;
(async () => {
  const port = await freePort(), dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'raft-f1172-vessel-'));
  fs.writeFileSync(path.join(dataDir, 'world.json'), JSON.stringify({ v: 1, w: null, s: null }));
  let child = null; const peers = [];
  const start = () => new Promise((resolve, reject) => {
    child = spawn(process.execPath, ['index.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, NODE_ENV: 'test', PORT: String(port), RAFT_DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; child.stdout.on('data', data => { out += data; });
    const until = Date.now() + 5000;
    const check = () => { if (out.includes('berjalan')) return resolve(); if (child.exitCode !== null) return reject(new Error('server failed: ' + out)); if (Date.now() >= until) return reject(new Error('server startup timeout: ' + out)); setTimeout(check, 25); };
    check();
  });
  const stop = async () => { if (!child || child.exitCode !== null) return; child.kill('SIGTERM'); await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('server shutdown timeout')), 4000); child.once('exit', code => { clearTimeout(timer); assert.equal(code, 0); resolve(); }); }); };
  let navTimer = null;
  try {
    await start();
    const a = await connect(port, await cookieFor(port, 'FuelHostA')); peers.push(a); a.send({ t: 'j' }); await a.next(m => m.t === 'w'); await a.next(m => m.t === 'hi');
    const raft = { cells: ['-2,-2', '-2,2', '2,-2', '2,2'], floors: [], decks: [], fences: [], rg: {}, props: [{ k: '2,2', t: 26, x: 6, z: 6, fuel: 20 }] };
    a.send({ t: 'W', w: raft, base: 0 }); const acceptedWorld = await a.next(m => m.t === 'W' && m.rev === 1); assert.equal(readFuel(acceptedWorld.w), 20, 'legacy engine fuel is preserved on first world import');
    const forgedStory = { D: 9999, i: 0, r: [], cut: [], X: 9999, H: 2.5, rd: 1, tr: .5, th: 1, rv: 2 };
    a.send({ t: 'S', s: forgedStory });
    const seeded = await a.next(m => m.t === 'S' && m.s && m.s.rv === 2);
    assert.equal(seeded.s.X, 0, 'client story coordinates are ignored when server initializes the canonical vessel state');
    assert.equal(seeded.s.D, 0, 'client distance is ignored when server initializes the canonical vessel state');
    assert.equal(seeded.s.H, 0, 'client heading is ignored when server initializes the canonical vessel state');
    await delay(180); // allow the fixed-step loop to bind its current host id before input begins

    const b = await connect(port, await cookieFor(port, 'FuelPlayerB')); peers.push(b); b.send({ t: 'j' }); await b.next(m => m.t === 'w'); await b.next(m => m.t === 'hi');
    b.send({ t: 'P', me: profile({ bahanbakar: 6 }) });
    const inventory = await b.next(m => m.t === 'IS' && m.inventoryState && Number.isSafeInteger(m.revision));
    b.send({ t: 's', x: 6, y: 2.5, z: 6, r: 0 }); await delay(150);
    b.send({ t: 'IT', requestId: 'f1172_refuel_tx_001', baseRevision: inventory.revision, action: 'refuelEngine', propId: '26:0:6.000:6.000', fuel: 999999 });
    const refuel = await b.next(m => m.t === 'ITR' && m.requestId === 'f1172_refuel_tx_001');
    assert.equal(refuel.ok, true, 'non-host player can refuel through the server inventory ledger: ' + (refuel.reason || 'no reason')); 
    assert.equal(refuel.propUpdate.prop.fuel, 100, 'server applies fixed +80 seconds, ignoring forged amount');
    assert.equal(refuel.inventory.bahanbakar, 4, 'exactly two inventory items are consumed');
    await a.next(m => m.t === 'WU' && m.id === '26:0:6.000:6.000' && m.prop.fuel === 100);

    navTimer = setInterval(() => a.send({ t: 'N', v: { rd: 0, tr: .5, th: 1, course: Math.PI / 2 } }), 115);
    // Try to inject position/heading again through the legacy story packet while the server is moving.
    a.send({ t: 'S', s: { D: 5000, i: 0, r: [], cut: [], X: 5000, H: -2.5, rd: 0, tr: .5, th: 0, rv: 2 } });
    const moved = await b.next(m => m.t === 'S' && m.s && m.s.X > .08 && m.s.H > 0, 6000);
    assert.ok(moved.s.D > 0 && moved.s.D < 5, 'server derives forward distance from physics rather than client snapshot');
    assert.ok(moved.s.X < 5, 'host cannot teleport vessel with story coordinates');
    const spent = await b.next(m => m.t === 'WU' && m.id === '26:0:6.000:6.000' && m.prop.fuel < 100, 5000);
    assert.ok(spent.prop.fuel > 98 && spent.prop.fuel < 100, 'server charges fuel only as it simulates accepted movement');

    // Non-host navigation packets cannot take control away from the current host.
    const headingBeforeSpoof = moved.s.H;
    b.send({ t: 'N', v: { rd: -1, tr: 0, th: 0, course: -Math.PI / 2 } });
    await delay(400);
    const hostState = await b.next(m => m.t === 'S' && m.s && m.s.H > headingBeforeSpoof, 3000);
    assert.ok(hostState.s.H > headingBeforeSpoof, 'non-host steering packet is ignored');
    clearInterval(navTimer); navTimer = null;
    const staleState = await b.next(m => m.t === 'S' && m.s && m.s.th === 0 && m.s.rd === 0, 4000);
    assert.equal(staleState.s.th, 0, 'server neutralizes throttle when host navigation input becomes stale');
    assert.equal(staleState.s.rd, 0, 'server neutralizes rudder when host navigation input becomes stale');

    const canonicalFuel = spent.prop.fuel;
    const forgedWorld = { ...raft, props: raft.props.map(row => ({ ...row, fuel: 9999999 })) };
    b.send({ t: 'W', w: forgedWorld, base: 1 });
    const correctedWorld = await a.next(m => m.t === 'W' && m.rev === 2);
    const snapshotFuel = readFuel(correctedWorld.w);
    assert.ok(snapshotFuel <= canonicalFuel && snapshotFuel > 0 && snapshotFuel < 100, 'later client raft snapshots cannot overwrite server-owned fuel');

    const savedState = { X: staleState.s.X, D: staleState.s.D, H: staleState.s.H };
    await stop();
    const saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'world.json'), 'utf8'));
    const finalFuel = readFuel(saved.w);
    assert.ok(finalFuel > 0 && finalFuel <= snapshotFuel && snapshotFuel - finalFuel <= .25, 'server fuel is persisted from the final authoritative tick on shutdown');
    assert.ok(Math.abs(saved.s.X - savedState.X) < .35 && Math.abs(saved.s.D - savedState.D) < .35,
      'server-derived vessel position is persisted on shutdown');
    assert.ok(Math.abs(saved.s.H - savedState.H) < 0.03, 'server-derived heading is persisted on shutdown');

    await start();
    const resumed = await connect(port, await cookieFor(port, 'FuelPlayerB')); peers.push(resumed); resumed.send({ t: 'j' });
    const welcome = await resumed.next(m => m.t === 'w');
    assert.equal(readFuel(welcome.w), finalFuel, 'server hydrates canonical engine fuel after restart');
    assert.ok(Math.abs(welcome.s.X - savedState.X) < 0.02 && Math.abs(welcome.s.D - savedState.D) < 0.02,
      'server hydrates canonical vessel coordinates after restart');
    assert.ok(Math.abs(welcome.s.H - savedState.H) < 0.03, 'server hydrates canonical vessel heading after restart');
    console.log('raft-f1172-server-integration: PASS (host input authority; client coordinate spoof rejection; server physics; two-player refuel; fuel burn; non-host navigation rejection; stale-input neutralization; snapshot protection; vessel/fuel restart persistence)');
  } finally {
    if (navTimer) clearInterval(navTimer);
    peers.forEach(peer => peer.close());
    if (child && child.exitCode === null && !child.killed) child.kill('SIGKILL');
    if (child && child.exitCode === null) await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(1000)]);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
