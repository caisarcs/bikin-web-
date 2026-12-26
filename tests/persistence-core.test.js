'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const P = require('../game/raft/js/persistence-core.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'raft-persist-'));
try {
  const fallback = { fresh: true };
  assert.equal(P.readJsonFile(dir, 'missing.json', fallback), fallback, 'file yang memang belum ada memakai default');
  const valid = { source: 'disk' };
  fs.writeFileSync(path.join(dir, 'valid.json'), JSON.stringify(valid));
  assert.deepEqual(P.readJsonFile(dir, 'valid.json', null), valid, 'JSON yang valid dibaca dari disk');
  const corrupt = '{not-json';
  fs.writeFileSync(path.join(dir, 'corrupt.json'), corrupt);
  assert.throws(() => P.readJsonFile(dir, 'corrupt.json', fallback), /JSON persistence rusak.*corrupt.json/, 'JSON rusak memicu error, bukan default kosong');
  assert.equal(fs.readFileSync(path.join(dir, 'corrupt.json'), 'utf8'), corrupt, 'pembacaan tidak mengubah file yang rusak');
  assert.throws(() => P.readJsonFile(dir, '../escape.json', fallback), /Nama file persistence tidak valid/, 'nama file tidak boleh keluar dari folder data');
  const deniedFs = Object.create(fs);
  deniedFs.readFileSync = () => { const error = new Error('permission denied'); error.code = 'EACCES'; throw error; };
  assert.throws(() => P.readJsonFile(dir, 'private.json', fallback, deniedFs), error => error.code === 'EACCES',
    'kesalahan izin baca tidak boleh diganti dengan data default');
  assert.throws(() => P.writeJsonAtomic(dir, '../escape.json', fallback), /Nama file persistence tidak valid/,
    'penulisan juga menolak nama file yang keluar dari folder data');

  const first = { players: { alice: { n: 'Alice' } } };
  P.writeJsonAtomic(dir, 'players.json', first);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'players.json'), 'utf8')), first,
    'JSON baru tersimpan lengkap');
  const second = { players: { alice: { n: 'Alice', coins: 4 } } };
  P.writeJsonAtomic(dir, 'players.json', second);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'players.json'), 'utf8')), second,
    'file lama diganti atomik dengan versi baru');
  assert.deepEqual(fs.readdirSync(dir).filter(name => name.endsWith('.tmp')), [], 'tidak ada file temp yang tertinggal');

  const failingFs = Object.create(fs);
  failingFs.writeFileSync = fs.writeFileSync.bind(fs);
  failingFs.renameSync = () => { throw new Error('simulated rename failure'); };
  failingFs.unlinkSync = fs.unlinkSync.bind(fs);
  assert.throws(() => P.writeJsonAtomic(dir, 'broken.json', { ok: false }, failingFs), /simulated rename failure/,
    'kegagalan rename diteruskan ke pemanggil');
  assert.equal(fs.existsSync(path.join(dir, 'broken.json')), false, 'target tidak tertulis sebagian');
  assert.deepEqual(fs.readdirSync(dir).filter(name => name.endsWith('.tmp')), [], 'file temp dibersihkan setelah kegagalan');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('persistence-core: 13 pemeriksaan lulus');
