'use strict';
const assert = require('node:assert/strict');
const W = require('../game/raft/js/water-wave-core.js');

function legacy(x, z, t, scale) {
  return scale * (Math.sin(x * .08 + z * .05 + t * .6) * .4 +
    Math.sin(x * .21 + t * 1.1) * .3 +
    Math.sin(z * .17 + t * .9 + 1) * .25 +
    Math.sin((x + z) * .45 + t * 1.9) * .1 +
    Math.sin((x - z * .7) * .9 + t * 2.6) * .045);
}

for (const [x, z, t, scale] of [[0, 0, 0, 1], [12.4, -8.2, 5.7, 1.5], [-92, 33, 100.25, .8], [1.5, 1.5, 12, 1.9]]) {
  assert.ok(Math.abs(W.sampleWave(x, z, t, scale) - legacy(x, z, t, scale)) < 1e-12, 'wave output must preserve the live Raft formula');
  const e = 1e-4;
  const gx = (legacy(x + e, z, t, scale) - legacy(x - e, z, t, scale)) / (2 * e);
  const gz = (legacy(x, z + e, t, scale) - legacy(x, z - e, t, scale)) / (2 * e);
  const gradient = W.sampleGradient(x, z, t, scale);
  assert.ok(Math.abs(gradient.x - gx) < 1e-6, 'x gradient matches finite difference');
  assert.ok(Math.abs(gradient.z - gz) < 1e-6, 'z gradient matches finite difference');
  const n = W.sampleNormal(x, z, t, scale);
  assert.ok(n.y > 0 && Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-12, 'surface normal must be normalized and face upward');
}

const grid = W.createGrid(8, 40);
assert.equal(grid.positions.length, 9 * 9 * 3);
assert.equal(grid.normals.length, 9 * 9 * 3);
assert.equal(grid.colors.length, 9 * 9 * 4);
assert.equal(grid.indices.length, 8 * 8 * 6);
W.fillGrid(grid, { time: 7.5, scale: 1.2, originX: 30, originZ: -14, nightGlow: .4 });
assert.ok(grid.positions.every(Number.isFinite));
assert.ok(grid.normals.every(Number.isFinite));
assert.ok(grid.colors.every(Number.isFinite));
assert.ok(grid.indices.every(i => i >= 0 && i < 81));
assert.ok(grid.normals[1] > 0.97, 'wave normals should remain near upward on gentle sea');
const c = W.sampleColor(0, 0.5);
assert.ok(c.r >= 0 && c.g >= 0 && c.b >= 0 && c.a === 1);
console.log('water-wave-core: exact legacy wave parity, analytical gradients, normals and dynamic grid PASS');
