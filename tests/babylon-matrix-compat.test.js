'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const context = {
  console,
  navigator: { userAgent: 'Node Babylon compatibility test' },
  document: { createElement() { return {}; } },
  URL, Blob, performance,
  setTimeout, clearTimeout,
  requestAnimationFrame() {}, cancelAnimationFrame() {}
};
context.window = context;
context.self = context;
vm.createContext(context);
vm.runInContext(vendor, context, { filename: 'babylon.js', timeout: 30000 });
vm.runInContext(runtime, context, { filename: 'babylon-native-runtime.js', timeout: 10000 });
const B = context.BABYLON;
assert.equal(B.Engine.Version, '9.40.0', 'test must use the bundled Babylon version');
assert.equal(typeof B.Matrix.MultiplyToRef, 'undefined', 'Babylon native bundle should begin without the legacy static alias');
assert.throws(
  () => context.RAFT_BABYLON_NATIVE.createRenderer({ BABYLON: B }),
  /Canvas Babylon Raft tidak ditemukan/,
  'runtime should patch math before validating the canvas'
);
assert.equal(typeof B.Matrix.MultiplyToRef, 'function', 'runtime must install the static compatibility bridge');
const left = B.Matrix.Identity();
const right = B.Matrix.Translation(2, 3, 4);
const result = B.Matrix.Identity();
assert.equal(B.Matrix.MultiplyToRef(left, right, result), result, 'bridge returns the provided result matrix');
assert.deepEqual(Array.from(result.m.slice(12, 15)), [2, 3, 4], 'bridge writes the expected result into the provided matrix');
console.log('babylon-matrix-compat: Babylon 9.40 native/static MultiplyToRef compatibility PASS');
