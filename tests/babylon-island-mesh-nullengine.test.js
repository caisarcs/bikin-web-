'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const IslandWorld = require('../game/raft/js/island-world-core.js');

function makeCanvas() {
  return { width: 128, height: 128, clientWidth: 128, clientHeight: 128, style: {},
    addEventListener(){}, removeEventListener(){}, setAttribute(){}, getContext(){ return null; } };
}
const context = {
  console,
  navigator: { userAgent: 'Raft Babylon NullEngine regression' },
  document: { createElement: makeCanvas, addEventListener(){}, removeEventListener(){}, documentElement: { style: {} } },
  URL, Blob, performance, setTimeout, clearTimeout,
  requestAnimationFrame(){ return 1; }, cancelAnimationFrame(){},
  addEventListener(){}, removeEventListener(){},
  innerWidth: 128, innerHeight: 128, devicePixelRatio: 1
};
context.window = context;
context.self = context;
vm.createContext(context);
vm.runInContext(vendor, context, { filename: 'babylon.js', timeout: 30000 });
const B = context.BABYLON;
assert.equal(B.Engine.Version, '9.40.0', 'tests must use the exact bundled Babylon runtime');
const NativeEngine = B.Engine;
B.Engine = class NullEngineBackedBrowserEngine extends B.NullEngine {
  constructor(canvas) { super({ renderWidth: 128, renderHeight: 128, textureSize: 128 }); this._raftCanvas = canvas; }
  getRenderingCanvas() { return this._raftCanvas; }
};
vm.runInContext(runtime, context, { filename: 'babylon-native-runtime.js', timeout: 30000 });

const canvas = makeCanvas();
const renderer = context.RAFT_BABYLON_NATIVE.createRenderer({ BABYLON: B, canvas, coarse: true, pixelRatio: 1 });
const N = context.RAFT_BABYLON_NATIVE.getApi();
assert.equal(renderer.isBabylonNative, true);
assert.equal(renderer.getStats().version, '9.40.0');

// Exercise the same exported Babylon-native geometry/material and math adapters used by the game.
const v = new B.Vector3(1, 2, 3);
assert.equal(v.copy(new B.Vector3(3, 2, 1)).lerp(new B.Vector3(5, 4, 3), .5), v);
assert.deepEqual(Array.from([v.x, v.y, v.z]), [4, 3, 2]);
const matrixResult = B.Matrix.Identity();
B.Matrix.MultiplyToRef(B.Matrix.Identity(), B.Matrix.Translation(7, 8, 9), matrixResult);
assert.deepEqual(Array.from(matrixResult.m.slice(12, 15)), [7, 8, 9]);
const quaternion = new B.Quaternion();
quaternion.setFromAxisAngle(new B.Vector3(0, 1, 0), Math.PI / 2);
assert.ok(Math.abs(quaternion.length() - 1) < 1e-8);
const color = new B.Color3().copy(new B.Color3(1, 0, 0)).lerp(new B.Color3(0, 0, 1), .25);
assert.ok(Math.abs(color.r - .75) < 1e-8 && Math.abs(color.b - .25) < 1e-8);

const factoryStart = raft.indexOf('function mk(i){');
const factoryEnd = raft.indexOf('\nconst IS=SN.map', factoryStart);
assert.ok(factoryStart >= 0 && factoryEnd > factoryStart, 'island mesh factory must be found in production source');
const factorySource = raft.slice(factoryStart, factoryEnd).trim();
const MAP = IslandWorld.allIslands(IslandWorld.DEFAULT_SEED);
const SN = MAP.map(item => [item.name, item.distance, item.x, '', item.description, {}, item.radius]);
const IWC = IslandWorld;
const M = (color, geometry, x, y, z, emissive) => {
  const mesh = N.Mesh(geometry, N.MeshStandardMaterial({ color, flatShading: true, roughness: .9 }));
  if (emissive) mesh.material.emissive.setHex(emissive);
  mesh.position.set(x || 0, y || 0, z || 0);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
};
const Y = (a, b, h, segments) => new N.CylinderGeometry(a, b, h, segments || 8);
const X = (w, h, d) => new N.BoxGeometry(w, h, d);
const factoryContext = vm.createContext({ N, SN, MAP, IWC, M, Y, X, Q: Math.PI, Math });
const buildIsland = vm.runInContext('(' + factorySource + ')', factoryContext, { filename: 'raft.js:island-mesh-factory' });
const built = [];
for (let i = 0; i < 16; i++) {
  const core = buildIsland(i);
  const meshCount = core.getChildMeshes(false).length;
  assert.ok(meshCount > 0, `island ${i} must create real Babylon meshes`);
  built.push({ index: i, meshCount });
  core.dispose(false, true);
}
assert.equal(built.length, 16);
assert.ok(built.every(item => item.meshCount >= 2));
renderer.dispose();
console.log('babylon-island-mesh-nullengine: Babylon 9.40 NullEngine; Vector3/Matrix/Quaternion/Color3; PBR mesh factory actually built all 16 island meshes PASS');
