'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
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

// Regression: Babylon Camera is a Node and does not expose Three.js-style add().
// The first-person arm therefore uses the native child-parent relationship.
assert.match(raft, /arm\.parent=C;arm\.position\.set\(\.3,-\.34,-\.5\)/);
assert.doesNotMatch(raft, /C\.add\(arm\)/);
const parentEngine = new B.NullEngine({ renderWidth: 320, renderHeight: 200 });
const parentScene = new B.Scene(parentEngine);
const parentCamera = new B.FreeCamera('raft-test-camera', new B.Vector3(1, 2, 3), parentScene);
const cameraArm = new B.TransformNode('raft-test-camera-arm', parentScene);
cameraArm.position.set(.3, -.34, -.5);
cameraArm.parent = parentCamera;
parentCamera.computeWorldMatrix(true);
cameraArm.computeWorldMatrix(true);
assert.equal(cameraArm.parent, parentCamera, 'first-person arm attaches to the active Babylon camera');
const armWorld = cameraArm.getAbsolutePosition();
assert.ok(
  Math.abs(armWorld.x - 1.3) < 1e-5 && Math.abs(armWorld.y - 1.66) < 1e-5 && Math.abs(armWorld.z - 2.5) < 1e-5,
  'camera parenting preserves the local first-person arm transform'
);

console.log('babylon-matrix-compat: Babylon 9.40 native/static MultiplyToRef compatibility and camera-child transform PASS');
