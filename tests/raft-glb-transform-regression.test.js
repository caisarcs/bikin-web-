#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
require('../game/raft/js/island-model-loader.js');
const api = globalThis.RAFT_GLTF_ISLAND_LOADER;

const parent = api.nodeLocalMatrix({ translation: [10, 2, -4], rotation: [0, 0, 0, 1], scale: [2, 2, 2] });
const child = api.nodeLocalMatrix({ translation: [1, 0, 3], rotation: [0, 0, 0, 1], scale: [1, 1, 1] });
const world = api.multiplyMatrices(parent, child);
const point = api.transformPoint([1, 2, 3], world);
assert.deepEqual(point.map(v => Number(v.toFixed(6))), [14, 6, 8], 'parent * local must transform local coordinates exactly once');

const matrixNode = api.nodeLocalMatrix({
  matrix: [0, 0, -2, 0, 0, 3, 0, 0, 4, 0, 0, 0, 7, 8, 9, 1]
});
const matrixPoint = api.transformPoint([1, 2, 3], matrixNode);
assert.deepEqual(matrixPoint, [19, 14, 7], 'explicit glTF MAT4 must be respected as column-major');

const rotation = api.nodeLocalMatrix({ rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2] });
const rotated = api.transformPoint([1, 0, 0], rotation);
assert.ok(Math.abs(rotated[0]) < 1e-6 && Math.abs(rotated[2] + 1) < 1e-6,
  'glTF quaternion rotation must use the right-handed Y-up convention');

console.log('raft-glb-transform-regression: PASS (parent/local TRS, explicit MAT4, quaternion rotation)');
