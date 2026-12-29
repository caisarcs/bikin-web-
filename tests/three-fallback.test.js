'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const path = 'game/raft/js/three-fallback.js';
const source = fs.readFileSync(path, 'utf8');

const syntax = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
assert.equal(syntax.status, 0, `fallback harus valid JavaScript: ${syntax.stderr}`);

for (const localThreeAvailable of [true, false]) {
  const writes = [];
  const context = {
    window: { THREE: localThreeAvailable ? {} : undefined },
    document: { write: value => writes.push(value) }
  };
  vm.runInNewContext(source, context, { filename: path });
  assert.equal(writes.length, localThreeAvailable ? 0 : 1,
    'CDN fallback hanya dipanggil ketika Three.js lokal tidak tersedia');
  if (writes.length) assert.match(writes[0], /three\.min\.js/);
}

console.log('three-fallback: sintaks + 2 jalur pemuatan lulus');
