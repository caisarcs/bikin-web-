'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); });
  });
}
function cookieFor(port) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: '/' }, response => {
      response.resume();
      const value = response.headers['set-cookie']?.find(item => item.startsWith('rid='));
      const match = value && /^rid=([a-f0-9]{24})/.exec(value);
      if (match) resolve(`rid=${match[1]}`); else reject(new Error('server tidak memberi cookie rid'));
    }).on('error', reject);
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
  async nextFrame(timeout = 1000) {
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
async function connect(port) {
  const cookie = await cookieFor(port);
  const socket = net.createConnection({ host: '127.0.0.1', port });
  await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  const reader = new Reader(socket);
  const key = Buffer.from('1234567890abcdef').toString('base64');
  socket.write([
    'GET /game/raft/ HTTP/1.1', `Host: 127.0.0.1:${port}`, 'Upgrade: websocket', 'Connection: keep-alive, Upgrade',
    `Sec-WebSocket-Key: ${key}`, 'Sec-WebSocket-Version: 13', `Cookie: ${cookie}`, '', ''
  ].join('\r\n'));
  const response = await reader.readUntil();
  assert.match(response, /101 Switching Protocols/);
  return reader;
}
async function nextJson(reader, predicate, timeout = 1000) {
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
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'raft-f5-server-'));
  const child = spawn(process.execPath, ['index.js'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, PORT: String(port), RAFT_DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', data => { stdout += data; }); child.stderr.on('data', data => { stderr += data; });
  const readers = [];
  try {
    const readyUntil = Date.now() + 4000;
    while (!stdout.includes('berjalan') && Date.now() < readyUntil) await delay(25);
    assert.match(stdout, /berjalan/, `server gagal start: ${stdout}\n${stderr}`);

    const a = await connect(port), b = await connect(port); readers.push(a, b);
    a.sendJson({ t: 'j', n: 'F5ProbeA' });
    assert.equal((await nextJson(a, m => m.t === 'w')).n, 'F5ProbeA');
    await nextJson(a, m => m.t === 'hi');
    b.sendJson({ t: 'j', n: 'F5ProbeB' });
    assert.equal((await nextJson(b, m => m.t === 'w')).n, 'F5ProbeB');
    await nextJson(b, m => m.t === 'hi');
    await nextJson(a, m => m.t === 'c' && /F5ProbeB bergabung/.test(m.m));

    const ping = Buffer.from('f5-ping');
    a.sendRaw(clientFrame(9, ping));
    const pong = await a.nextFrame();
    assert.equal(pong.type, 'pong'); assert.deepEqual(pong.data, ping);

    // Send one chat as two RFC-compliant text fragments. It must be delivered exactly once.
    const chatPayload = '{"t":"c","m":"f5-single-delivery"}';
    a.sendRaw(Buffer.concat([clientFrame(1, chatPayload.slice(0, 12), { fin: false }), clientFrame(0, chatPayload.slice(12), { fin: true })]));
    const delivered = await nextJson(b, m => m.t === 'c' && m.m === 'f5-single-delivery');
    assert.equal(delivered.n, 'F5ProbeA');
    let duplicates = 0;
    try { while (true) { const m = await nextJson(b, x => x.t === 'c' && x.m === 'f5-single-delivery', 180); if (m) duplicates++; } }
    catch (_) { /* no second delivery before timeout */ }
    assert.equal(duplicates, 0, 'satu chat hanya menghasilkan satu event broadcast');

    const raft = { cells: ['0,0'], floors: [], fences: [], props: [{ k: '0,0', t: 13, x: 0, z: 0, storage: { kayu: 5 }, cook: null }], rg: {} };
    a.sendJson({ t: 'W', w: raft });
    const received = await nextJson(b, m => m.t === 'W');
    assert.deepEqual(received.w, raft, 'snapshot dunia yang valid disebarkan');
    a.sendJson({ t: 'W', w: { ...raft, props: [{ ...raft.props[0], t: 999 }] } });
    let invalidBroadcast = false;
    try { await nextJson(b, m => m.t === 'W', 180); invalidBroadcast = true; } catch (_) {}
    assert.equal(invalidBroadcast, false, 'snapshot dengan tipe bangunan asing tidak disebarkan');

    const profile = { inventory: { kayu: 4 }, gear: { kapak: 1 }, researched: { kayu: true },
      status: { hp: 100, f: 90, w: 85 }, hotbar: ['hook', 'kapak', null, null, null], selected: 1, difficulty: 'Normal' };
    a.sendJson({ t: 'P', me: profile });
    a.sendJson({ t: 'P', me: { ...profile, admin: true } });
    await delay(40);

    // Invalid unmasked client frame must close the peer.
    const bad = await connect(port); readers.push(bad);
    bad.sendRaw(clientFrame(1, 'unmasked', { masked: false }));
    const closed = await bad.nextFrame(1000).catch(() => ({ type: 'socket-closed' }));
    assert.ok(closed.type === 'socket-closed' || closed.type === 'close', 'unmasked frame ditolak');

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
    assert.deepEqual(probe.me, profile, 'payload profil ekstra tidak tersimpan');
    assert.deepEqual(savedWorld.w, raft, 'snapshot dunia tersimpan saat shutdown cepat');
    console.log('server-integration: HTTP startup, WebSocket handshake/join, ping, single chat, world validation/broadcast, player validation, unmasked-frame rejection, immediate shutdown persistence PASS');
  } finally {
    readers.forEach(reader => reader.close());
    if (child.exitCode === null && !child.killed) child.kill('SIGKILL');
    if (child.exitCode === null) await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(1000)]);
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
