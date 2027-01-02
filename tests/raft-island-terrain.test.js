const assert = require('assert');
const C = require('../game/raft/js/island-terrain-core.js');
for (let seed = 1; seed <= 25; seed++) {
  const a = C.create(seed), b = C.create(seed);
  assert.strictEqual(a.height(12, -7), b.height(12, -7));
  assert.ok(a.radius >= 135 && a.pool && a.falls.length >= 1);
}
console.log('island terrain OK');
// Modul tampilan hanya jalan di browser; minimal sintaksnya harus sah.
new (require('vm').Script)(require('fs').readFileSync(require('path').join(__dirname, '../game/raft/js/island-scenery.js'), 'utf8'));
