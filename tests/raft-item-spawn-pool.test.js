const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');

// All local floating pickups belong to the shared IT weighted pool. A prior
// hotfix accidentally renamed only these registrations to IN, causing a
// ReferenceError during Raft script evaluation before the world could start.
assert.doesNotMatch(source, /\bIN\b/, 'Raft runtime must not reference the removed IN identifier');
assert.equal((source.match(/\bIT\.push\(/g) || []).length >= 8, true,
  'all eight drift-pickup types should be registered in IT');
assert.match(source,
  /function spawn\(init\)\{[^}]*Math\.random\(\)\*IT\.reduce\(\(a,b\)=>a\+b\[2\],0\)[^}]*while\(r>IT\[k\]\[2\]\)r-=IT\[k\+\+\]\[2\];const m=bake\(IT\[k\]\[0\]\(\)\)/,
  'spawn must calculate weights, select entries, and create the mesh from the same IT pool');

console.log('PASS Raft local item spawn pool uses the declared IT catalog');
