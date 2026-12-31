'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function freePort() { return new Promise((resolve, reject) => { const server = net.createServer(); server.once('error', reject); server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); }); }); }
function post(port, url, body) { return new Promise((resolve, reject) => { const request = http.request({ host: '127.0.0.1', port, path: url, method: 'POST', headers: { 'Content-Type': 'application/json' } }, response => { const chunks = []; response.on('data', chunk => chunks.push(chunk)); response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') })); }); request.on('error', reject); request.end(JSON.stringify(body)); }); }
async function cookieFor(port, username) { const password = 'VesselRecovery_2026_Test'; let response = await post(port, '/api/raft/auth/login', { username, password }); if (response.status === 401) { const registered = await post(port, '/api/raft/auth/register', { username, password }); assert.equal(registered.status, 201, `register ${username}: ${registered.body}`); response = await post(port, '/api/raft/auth/login', { username, password }); } assert.equal(response.status, 200, `login ${username}: ${response.body}`); const cookie = response.headers['set-cookie']?.find(value => value.startsWith('raft_session=')); const match = cookie && /^raft_session=([^;]+)/.exec(cookie); assert.ok(match, 'login returns session cookie'); return `raft_session=${match[1]}`; }
function clientFrame(value) { const payload = Buffer.from(JSON.stringify(value)); let header; if (payload.length < 126) header = Buffer.from([0x81, 0x80 | payload.length]); else { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 0x80 | 126; header.writeUInt16BE(payload.length, 2); } const mask = Buffer.from([0x31, 0x42, 0x53, 0x64]); const masked = Buffer.from(payload); for (let index = 0; index < masked.length; index++) masked[index] ^= mask[index & 3]; return Buffer.concat([header, mask, masked]); }
class Peer {
  constructor(socket) { this.socket = socket; this.buffer = Buffer.alloc(0); this.waiters = []; this.error = null; socket.on('data', data => { this.buffer = Buffer.concat([this.buffer, data]); this.wake(); }); socket.on('error', error => { this.error = error; this.wake(true); }); socket.on('close', () => { this.error ||= new Error('socket closed'); this.wake(true); }); }
  wake(force = false) { for (let index = this.waiters.length - 1; index >= 0; index--) { const waiter = this.waiters[index]; if (this.buffer.length >= waiter.length || force) { this.waiters.splice(index, 1); clearTimeout(waiter.timer); if (this.buffer.length >= waiter.length) waiter.resolve(); else waiter.reject(this.error || new Error('socket closed')); } } }
  async read(length, timeout = 4000) { if (this.buffer.length < length) await new Promise((resolve, reject) => { const waiter = { length, resolve, reject, timer: setTimeout(() => { this.waiters = this.waiters.filter(item => item !== waiter); reject(new Error('WebSocket read timeout')); }, timeout) }; this.waiters.push(waiter); }); const output = this.buffer.subarray(0, length); this.buffer = this.buffer.subarray(length); return output; }
  async frame(timeout = 4000) { const first = await this.read(2, timeout); let length = first[1] & 127; if (length === 126) length = (await this.read(2, timeout)).readUInt16BE(0); else if (length === 127) throw new Error('unexpected large frame'); const payload = await this.read(length, timeout); return (first[0] & 15) === 1 ? JSON.parse(payload.toString('utf8')) : { t: 'control' }; }
  send(value) { this.socket.write(clientFrame(value)); }
  async next(predicate, timeout = 4000) { const end = Date.now() + timeout; while (Date.now() < end) { const message = await this.frame(Math.max(1, end - Date.now())); if (predicate(message)) return message; } throw new Error('expected WebSocket message missing'); }
  close() { try { this.socket.destroy(); } catch (_) {} }
}
async function connect(port, cookie) { const socket = net.createConnection({ host: '127.0.0.1', port }); await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); }); const peer = new Peer(socket), key = Buffer.from('f1173-session-key').subarray(0, 16).toString('base64'); socket.write([`GET /game/raft/ HTTP/1.1`, `Host: 127.0.0.1:${port}`, 'Upgrade: websocket', 'Connection: keep-alive, Upgrade', `Sec-WebSocket-Key: ${key}`, 'Sec-WebSocket-Version: 13', `Cookie: ${cookie}`, '', ''].join('\r\n')); let header = ''; while (!header.includes('\r\n\r\n')) header += (await peer.read(1)).toString('utf8'); assert.match(header, /101 Switching Protocols/); return peer; }
(async () => {
  const port = await freePort(), dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'raft-f1173-reconnect-'));
  fs.writeFileSync(path.join(dataDir, 'world.json'), JSON.stringify({ v: 1, w: null, s: null }));
  let child = null; const peers = []; let navTimer = null;
  const start = () => new Promise((resolve, reject) => { child = spawn(process.execPath, ['index.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, NODE_ENV: 'test', PORT: String(port), RAFT_DATA_DIR: dataDir }, stdio: ['ignore', 'pipe', 'pipe'] }); let output = ''; child.stdout.on('data', data => { output += data; }); const end = Date.now() + 6000; const check = () => { if (output.includes('berjalan')) return resolve(); if (child.exitCode !== null) return reject(new Error('server failed: ' + output)); if (Date.now() >= end) return reject(new Error('server startup timeout: ' + output)); setTimeout(check, 25); }; check(); });
  const stop = async () => { if (!child || child.exitCode !== null) return; child.kill('SIGTERM'); await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('server shutdown timeout')), 5000); child.once('exit', code => { clearTimeout(timer); assert.equal(code, 0); resolve(); }); }); };
  try {
    await start();
    const cookieA = await cookieFor(port, 'RecoverHostA'), cookieB = await cookieFor(port, 'RecoverPlayerB');
    const a1 = await connect(port, cookieA); peers.push(a1); a1.send({ t: 'j' }); const welcomeA = await a1.next(message => message.t === 'w'); await a1.next(message => message.t === 'hi');
    assert.equal(welcomeA.host, welcomeA.id, 'first player becomes host');
    const raft = { cells: ['-2,-2', '-2,2', '2,-2', '2,2'], floors: [], decks: [], fences: [], rg: {}, props: [{ k: '2,2', t: 26, x: 6, z: 6, fuel: 250 }] };
    a1.send({ t: 'W', w: raft, base: 0 }); await a1.next(message => message.t === 'W' && message.rev === 1);
    a1.send({ t: 'S', s: { D: 999, i: 0, r: [], cut: [], X: 999, H: 2.4, rd: 1, tr: .5, th: 1, rv: 2 } });
    const origin = await a1.next(message => message.t === 'S' && message.s?.rv === 2);
    assert.equal(origin.s.X, 0, 'server seeds canonical origin rather than client story coordinates');
    await delay(180);

    const b = await connect(port, cookieB); peers.push(b); b.send({ t: 'j' }); const welcomeB = await b.next(message => message.t === 'w'); await b.next(message => message.t === 'hi');
    assert.equal(welcomeB.host, welcomeA.id, 'joining second player does not displace the host');
    navTimer = setInterval(() => a1.send({ t: 'N', v: { rd: 0, tr: .5, th: 1, course: Math.PI / 2 } }), 115);
    const moved = await b.next(message => message.t === 'S' && message.s?.D > .12 && message.s?.H > 0, 6000);
    clearInterval(navTimer); navTimer = null;
    const authoritativeBeforeReconnect = { X: moved.s.X, D: moved.s.D, H: moved.s.H };

    // Reconnect the same account while its old WebSocket is still alive. The old
    // connection must be removed from host election before the new welcome frame.
    const a2 = await connect(port, cookieA); peers.push(a2); a2.send({ t: 'j' });
    const resumed = await a2.next(message => message.t === 'w'); await a2.next(message => message.t === 'hi');
    assert.equal(resumed.id === welcomeA.id, false, 'reconnect creates a fresh connection identity');
    assert.equal(resumed.host, welcomeB.id, 'replaced old host cannot remain host during duplicate-session race');
    assert.ok(resumed.s && Math.abs(resumed.s.X - authoritativeBeforeReconnect.X) < .05
      && Math.abs(resumed.s.D - authoritativeBeforeReconnect.D) < .05
      && Math.abs(resumed.s.H - authoritativeBeforeReconnect.H) < .05,
    'reconnect welcome contains current canonical vessel state');
    assert.ok(resumed.w && resumed.rev === 1, 'reconnect welcome contains complete authoritative raft snapshot');

    // The reconnecting old host is now a non-host. Its stale navigation packet
    // must be ignored while the remaining player keeps control.
    a2.send({ t: 'N', v: { rd: -1, tr: 0, th: 0, course: -Math.PI / 2 } });
    navTimer = setInterval(() => b.send({ t: 'N', v: { rd: 0, tr: .5, th: 1, course: Math.PI / 2 } }), 115);
    const continued = await a2.next(message => message.t === 'S' && message.s?.H > authoritativeBeforeReconnect.H + .03, 6000);
    clearInterval(navTimer); navTimer = null;
    assert.ok(continued.s.X > authoritativeBeforeReconnect.X, 'new elected host continues server-authored vessel movement');
    assert.ok(continued.s.H > authoritativeBeforeReconnect.H, 'reconnected former host cannot reverse server heading');

    // Confirm the server persisted the canonical state when stopped.
    await stop();
    const persisted = JSON.parse(fs.readFileSync(path.join(dataDir, 'world.json'), 'utf8'));
    assert.ok(Math.abs(persisted.s.X - continued.s.X) < .4 && Math.abs(persisted.s.D - continued.s.D) < .4,
      'canonical vessel position is persisted after reconnect/host handoff');
    console.log('raft-f1173-session-recovery-integration: PASS (same-account duplicate reconnect, old-host exclusion, canonical welcome snapshot, host election and movement continuity, persisted vessel state)');
  } finally {
    if (navTimer) clearInterval(navTimer);
    for (const peer of peers) peer.close();
    if (child && child.exitCode === null && !child.killed) child.kill('SIGKILL');
    if (child && child.exitCode === null) await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(1000)]);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
