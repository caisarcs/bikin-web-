'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const compat = require('../game/raft/js/babylon-lookat-compat.js');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');

assert.ok(html.indexOf('babylon-lookat-compat.js') < html.indexOf('babylon-native-runtime.js'),
  'lookAt adapter must load before Babylon scene runtime');
assert.match(runtime, /RAFT_BABYLON_LOOKAT_COMPAT[\s\S]*?\.install\(node,B\)/,
  'runtime must override Babylon native lookAt with the legacy xyz-compatible adapter');

const context = {
  console,
  navigator: { userAgent: 'Node Babylon lookAt compatibility test' },
  document: { createElement() { return {}; } },
  URL, Blob, performance,
  setTimeout, clearTimeout,
  requestAnimationFrame() {}, cancelAnimationFrame() {}
};
context.window = context;
context.self = context;
vm.createContext(context);
vm.runInContext(vendor, context, { filename: 'babylon.js', timeout: 30000 });
const B = context.BABYLON;
assert.equal(B.Engine.Version, '9.40.0');
assert.equal(typeof B.Quaternion.FromLookDirectionRH, 'function', 'RH look direction quaternion API is available');

// Reproduce the exact failure on a real Babylon 9.40 Mesh before installing
// the adapter, then verify the adapter fixes the same native TransformNode.
{
  const engine = new B.NullEngine();
  const scene = new B.Scene(engine);
  const mesh = new B.Mesh('legacy-lookat-repro', scene);
  mesh.position.set(1, 2, 3);
  assert.throws(() => mesh.lookAt(3, 2, 9), /subtractToRef is not a function/,
    'Babylon native lookAt must reproduce the numeric-argument exception');
  compat.install(mesh, B);
  assert.equal(mesh.lookAt(3, 2, 9), mesh, 'real Babylon Mesh accepts legacy numeric lookAt after adaptation');
  assert.ok(mesh.rotationQuaternion instanceof B.Quaternion);
}

function makeNode() {
  return {
    position: new B.Vector3(1, 2, 3),
    rotationQuaternion: null,
    // Simulate Babylon TransformNode's existing vector-only lookAt method.
    lookAt(target) {
      if (!target || typeof target.subtractToRef !== 'function') {
        throw new TypeError('native Babylon lookAt expects a Vector3 target');
      }
      throw new Error('native implementation should have been replaced');
    },
    getAbsolutePosition() { return this.position; }
  };
}

{
  const node = makeNode();
  compat.install(node, B);
  assert.equal(node.lookAt(3, 2, 9), node, 'legacy lookAt(x, y, z) returns the node');
  assert.ok(node.rotationQuaternion instanceof B.Quaternion, 'legacy numeric target produces a Babylon quaternion');
  for (const value of [node.rotationQuaternion.x, node.rotationQuaternion.y, node.rotationQuaternion.z, node.rotationQuaternion.w]) {
    assert.ok(Number.isFinite(value), 'orientation quaternion components must be finite');
  }
}

{
  const node = makeNode();
  compat.install(node, B);
  const target = new B.Vector3(-2, 4, 8);
  assert.equal(node.lookAt(target), node, 'Babylon Vector3 target remains supported');
  assert.ok(node.rotationQuaternion instanceof B.Quaternion);
}

{
  const node = makeNode();
  compat.install(node, B);
  const before = node.rotationQuaternion;
  assert.equal(node.lookAt(1, 2, 3), node, 'zero-length lookAt target is a safe no-op');
  assert.equal(node.rotationQuaternion, before);
}

console.log('babylon-lookat-compat: Babylon 9.40 TransformNode numeric/vector lookAt compatibility PASS');
