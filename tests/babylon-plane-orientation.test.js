'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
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

// Exercise the actual geometry adapter, not just a reimplementation of its winding math.
const waterPlane = N.PlaneGeometry(2, 2, 1, 1);
assert.ok(waterPlane.attributes.normal.array[2] > .99, 'native plane front face must point +Z');
waterPlane.rotateX(-Math.PI / 2);
assert.ok(waterPlane.attributes.normal.array[1] > .99, 'rotated water plane normal must point upward +Y');
waterPlane.dispose();
assert.match(raft, /WG\.rotateX\(-Math\.PI\/2\)/, 'water plane must rotate into the horizontal XZ plane');
assert.match(raft, /entryNeedsFraming=!Number\.isFinite\(P\.pitch\)\|\|Math\.abs\(P\.pitch\)<\.08;if\(entryNeedsFraming\)P\.pitch=-\.38/, 'straight-ahead multiplayer entries must frame the raft and nearby water');
assert.match(raft, /if\(entryNeedsFraming\)\{const sx=shark\.position\.x-P\.p\.x,sz=shark\.position\.z-P\.p\.z;if\(Math\.hypot\(sx,sz\)>2\)P\.yaw=Math\.atan2\(-sx,-sz\)\}/, 'first-entry camera must face the authoritative shark position so it enters the view');
assert.match(raft, /const MON_RENDER_DISTANCE=52/, 'nearby island fauna must remain visible across the expanded render radius');
renderer.dispose();
console.log('babylon-plane-orientation: actual adapter mesh normals, water orientation, entry camera framing, and fauna range PASS');
