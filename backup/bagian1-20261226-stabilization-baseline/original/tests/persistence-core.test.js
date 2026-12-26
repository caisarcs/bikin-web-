'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const P = require('../game/raft/js/persistence-core.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'raft-persist-'));
try {
  const first = { players: { alice: { n: 'Alice' } } };
  P.writeJsonAtomic(dir, 'players.json', first);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'players.json'), 'utf8')), first,
    'JSON baru tersimpan lengkap');
  const second = { players: { alice: { n: 'Alice', coins: 4 } } };
  P.writeJsonAtomic(dir, 'players.json', second);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'players.json'), 'utf8')), second,
    'file lama diganti atomik dengan versi baru');
  assert.deepEqual(fs.readdirSync(dir), ['players.json'], 'tidak ada file temp yang tertinggal');

  const failingFs = Object.create(fs);
  failingFs.writeFileSync = fs.writeFileSync.bind(fs);
  failingFs.renameSync = () => { throw new Error('simulated rename failure'); };
  failingFs.unlinkSync = fs.unlinkSync.bind(fs);
  assert.throws(() => P.writeJsonAtomic(dir, 'broken.json', { ok: false }, failingFs), /simulated rename failure/,
    'kegagalan rename diteruskan ke pemanggil');
  assert.equal(fs.existsSync(path.join(dir, 'broken.json')), false, 'target tidak tertulis sebagian');
  assert.deepEqual(fs.readdirSync(dir), ['players.json'], 'file temp dibersihkan setelah kegagalan');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('persistence-core: 6 pemeriksaan lulus');
