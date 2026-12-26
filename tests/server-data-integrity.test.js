'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const cases = [
  { name: 'JSON players rusak', file: 'players.json', contents: '{broken' },
  { name: 'JSON world rusak', file: 'world.json', contents: '{broken' },
  { name: 'root players bukan object', file: 'players.json', contents: '[]' },
  { name: 'snapshot rakit invalid', file: 'world.json', contents: JSON.stringify({ v: 2, rev: 7, w: { cells: [], props: [] }, s: null }) },
  { name: 'status peti invalid', file: 'world.json', contents: JSON.stringify({ v: 2, rev: 7, w: null, s: null, e: ['opened'] }) }
];

for (const testCase of cases) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'raft-data-guard-'));
  try {
    const target = path.join(dir, testCase.file);
    fs.writeFileSync(target, testCase.contents);
    const before = fs.readFileSync(target);
    if (testCase.file === 'players.json') fs.writeFileSync(path.join(dir, 'world.json'), JSON.stringify({ v: 2, rev: 0, w: null, s: null, e: Array(48).fill(0), deaths: [] }));
    else fs.writeFileSync(path.join(dir, 'players.json'), '{}');
    const result = spawnSync(process.execPath, ['index.js'], {
      cwd: root,
      env: { ...process.env, PORT: '0', RAFT_DATA_DIR: dir },
      encoding: 'utf8',
      timeout: 5000
    });
    assert.equal(result.error, undefined, `${testCase.name}: proses harus berhenti normal, bukan timeout`);
    assert.notEqual(result.status, 0, `${testCase.name}: server harus menolak data yang tidak aman`);
    assert.equal(fs.readFileSync(target).compare(before), 0, `${testCase.name}: file asli tidak berubah`);
    assert.match(result.stderr, /dipertahankan|save/i, `${testCase.name}: error menjelaskan bahwa data dipertahankan`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
console.log(`server-data-integrity: ${cases.length} skenario menolak save rusak tanpa menulis ulang file`);
