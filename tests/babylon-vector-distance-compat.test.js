'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
function canvas() {
  return {
    width: 64, height: 64, clientWidth: 64, clientHeight: 64, style: {},
    addEventListener() {}, removeEventListener() {}, setAttribute() {},
    getContext() { return null; }
  };
}
const context = {
  console,
  navigator: { userAgent: 'Raft Babylon 9.40 Vector3 distance compatibility test' },
  document: {
    createElement: canvas,
    addEventListener() {}, removeEventListener() {},
    documentElement: { style: {} }
  },
  URL, Blob, performance, setTimeout, clearTimeout,
  requestAnimationFrame() { return 1; }, cancelAnimationFrame() {},
  addEventListener() {}, removeEventListener() {},
  innerWidth: 64, innerHeight: 64, devicePixelRatio: 1
};
context.window = context;
context.self = context;
vm.createContext(context);
vm.runInContext(vendor, context, { filename: 'babylon.js', timeout: 30000 });
const B = context.BABYLON;
assert.equal(B.Engine.Version, '9.40.0');
B.Engine = class extends B.NullEngine {
  constructor(c) { super({ renderWidth: 64, renderHeight: 64, textureSize: 64 }); this.canvas = c; }
  getRenderingCanvas() { return this.canvas; }
};
vm.runInContext(runtime, context, { filename: 'babylon-native-runtime.js', timeout: 30000 });
const renderer = context.RAFT_BABYLON_NATIVE.createRenderer({
  BABYLON: B, canvas: canvas(), coarse: true, pixelRatio: 1
});
const N = context.RAFT_BABYLON_NATIVE.getApi();

// Exact operation used by raft.js drawRope(): endpoint.distanceTo(hand).
const top = new N.Vector3(1, 2, 3);
const hand = new N.Vector3(4, 6, 15);
assert.equal(typeof top.distanceTo, 'function');
assert.equal(typeof top.distanceToSquared, 'function');
assert.equal(typeof top.distanceSquared, 'function');
assert.equal(top.distanceToSquared(hand), 169);
assert.equal(top.distanceSquared(hand), 169);
assert.equal(top.distanceTo(hand), 13);
assert.equal(hand.distanceTo(top), 13, 'distance must be symmetric');
assert.equal(top.distanceTo(top), 0, 'distance to self must be zero');

// localToWorld must return transformed coordinates and support a reusable output vector.
const hookParent = new N.Group();
hookParent.position.set(5, 6, 7);
const hookNode = new N.Group();
hookNode.position.set(0, .29, 0);
hookParent.add(hookNode);
hookParent.updateMatrixWorld(true);
const localEyelet = new N.Vector3(0, 0, 0), worldEyelet = new N.Vector3();
assert.equal(hookNode.localToWorld(localEyelet, worldEyelet), worldEyelet, 'world transform returns the provided reusable vector');
assert.deepEqual(Array.from(worldEyelet.asArray(), v => Number(v.toFixed(4))), [5, 6.29, 7], 'local eyelet is transformed through every parent to world space');
assert.deepEqual(Array.from(hookNode.localToWorld(localEyelet).asArray(), v => Number(v.toFixed(4))), [5, 6.29, 7], 'legacy one-argument localToWorld still returns a transformed vector');

// Verify non-integer coordinates and no mutation of either endpoint.
const a = new N.Vector3(-1.5, 2.25, .5);
const b = new N.Vector3(2.5, -1.75, 3.5);
const beforeA = a.asArray().slice();
const beforeB = b.asArray().slice();
assert.ok(Math.abs(a.distanceTo(b) - Math.sqrt(41)) < 1e-10);
assert.deepEqual(a.asArray(), beforeA);
assert.deepEqual(b.asArray(), beforeB);

assert.match(raft, /function drawRope\(hand\)[\s\S]*?_top\.distanceTo\(hand\)/,
  'rope rendering must continue to use the tested Vector3 distance compatibility method');
assert.match(runtime, /define\(vp, 'distanceToSquared'[\s\S]*?dx \* dx \+ dy \* dy \+ dz \* dz/,
  'distance squared must be computed directly from coordinates');
assert.match(runtime, /define\(vp, 'distanceSquared'[\s\S]*?this\.distanceToSquared\(v\)/,
  'legacy compatibility alias must resolve to the self-contained implementation');
assert.match(html, /babylon-native-runtime\.js\?v=f1156-local-to-world-output-fix/,
  'runtime cache key must change when the compatibility shim changes');

renderer.dispose();
console.log('babylon-vector-distance-compat: Babylon 9.40 NullEngine Vector3 distance and rope endpoint regression PASS');
