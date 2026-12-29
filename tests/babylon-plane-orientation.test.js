'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const waterSource = fs.readFileSync(path.join(root, 'game/raft/js/babylon-water-renderer.js'), 'utf8');
function canvas() { return { width: 64, height: 64, clientWidth: 64, clientHeight: 64, style: {}, addEventListener(){}, removeEventListener(){}, setAttribute(){}, getContext(){ return null; } }; }
const context = {
  console,
  navigator: { userAgent: 'Raft plane orientation regression' },
  document: { createElement: canvas, addEventListener(){}, removeEventListener(){}, documentElement: { style: {} } },
  URL, Blob, performance, setTimeout, clearTimeout,
  requestAnimationFrame(){ return 1; }, cancelAnimationFrame(){},
  addEventListener(){}, removeEventListener(){},
  innerWidth: 64, innerHeight: 64, devicePixelRatio: 1
};
context.window = context; context.self = context; vm.createContext(context);
vm.runInContext(vendor, context, { filename: 'babylon.js', timeout: 30000 });
const B = context.BABYLON;
assert.equal(B.Engine.Version, '9.40.0');
B.Engine = class extends B.NullEngine {
  constructor(c) { super({ renderWidth: 64, renderHeight: 64, textureSize: 64 }); this.canvas = c; }
  getRenderingCanvas() { return this.canvas; }
};
vm.runInContext(runtime, context, { filename: 'babylon-native-runtime.js', timeout: 30000 });
const renderer = context.RAFT_BABYLON_NATIVE.createRenderer({ BABYLON: B, canvas: canvas(), coarse: true, pixelRatio: 1 });
const N = context.RAFT_BABYLON_NATIVE.getApi();

// Exercise the adapter's plane orientation, and assert the live water renderer uses Babylon ground geometry.
const waterPlane = N.PlaneGeometry(2, 2, 1, 1);
assert.ok(waterPlane.attributes.normal.array[2] > .99, 'native plane front face must point +Z');
waterPlane.rotateX(-Math.PI / 2);
assert.ok(waterPlane.attributes.normal.array[1] > .99, 'rotated water plane normal must point upward +Y');
waterPlane.dispose();
assert.match(waterSource, /CreateGround\('raft-ocean-surface'/, 'live ocean uses an up-facing Babylon ground mesh');
assert.match(raft, /baseY:-\.22/, 'ocean is positioned just below raft deck height');
assert.match(raft, /entryNeedsFraming=!Number\.isFinite\(P\.pitch\)\|\|P\.pitch>-\.26\|\|P\.pitch<-.42\|\|!Number\.isFinite\(P\.yaw\)\|\|Math\.abs\(P\.yaw\)>\.75;if\(entryNeedsFraming\)\{P\.pitch=-\.34;P\.yaw=0;\}/, 'mobile multiplayer entries correct old extreme pitch and frame both raft and water');
assert.match(raft, /function frameInitialCamera\(\)\{if\(!COARSE\)return false;const p=Number\(P\.pitch\),y=Number\(P\.yaw\);if\(Number\.isFinite\(p\)&&p<=-\.26&&p>=-\.42&&Number\.isFinite\(y\)&&Math\.abs\(y\)<\.75\)return false;P\.pitch=-\.34;P\.yaw=0;/, 'touch devices get a shallow downward sea-and-deck view while older extreme saved pitch is corrected');
assert.match(raft, /const MON_RENDER_DISTANCE=COARSE\?22:36/, 'mobile fauna distance is reduced while desktop range is preserved');
renderer.dispose();
console.log('babylon-plane-orientation: actual adapter mesh normals, water orientation, entry camera framing, and fauna range PASS');
