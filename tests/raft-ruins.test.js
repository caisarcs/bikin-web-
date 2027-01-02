const assert = require('assert');
const Ruins = require('../game/raft/js/ruins-core.js');
const World = require('../game/raft/js/island-world-core.js');
let built = 0;
World.allIslands().forEach((island, i) => {
  const h = (x, z) => World.terrainHeight(i, x, z);
  const a = Ruins.layout(island, i, h, 5), b = Ruins.layout(island, i, h, 5);
  assert.deepStrictEqual(a, b);
  assert.ok(a.parts.every(p => [p.x, p.y, p.z].every(Number.isFinite)) && a.parts.length < 600);
  if (a.parts.length) built++;
});
assert.ok(built >= World.allIslands().length / 2);
console.log('ruins OK', built);
