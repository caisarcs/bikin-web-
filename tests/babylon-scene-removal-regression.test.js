'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const vendor = read('game/raft/assets/vendor/babylon.js');
const runtime = read('game/raft/js/babylon-native-runtime.js');
const raft = read('game/raft/js/raft.js');

function makeCanvas() {
  return { width: 96, height: 96, clientWidth: 96, clientHeight: 96, style: {},
    addEventListener(){}, removeEventListener(){}, setAttribute(){}, getContext(){ return null; } };
}
const context = {
  console,
  navigator: { userAgent: 'Raft Babylon scene-removal regression' },
  document: { createElement: makeCanvas, addEventListener(){}, removeEventListener(){}, documentElement: { style: {} } },
  URL, Blob, performance, setTimeout, clearTimeout,
  requestAnimationFrame(){ return 1; }, cancelAnimationFrame(){},
  addEventListener(){}, removeEventListener(){},
  innerWidth: 96, innerHeight: 96, devicePixelRatio: 1
};
context.window = context;
context.self = context;
vm.createContext(context);
vm.runInContext(vendor, context, { filename: 'babylon.js', timeout: 30000 });
const B = context.BABYLON;
B.Engine = class NullEngineBackedBrowserEngine extends B.NullEngine {
  constructor(canvas) { super({ renderWidth: 96, renderHeight: 96, textureSize: 96 }); this._raftCanvas = canvas; }
  getRenderingCanvas() { return this._raftCanvas; }
};
vm.runInContext(runtime, context, { filename: 'babylon-native-runtime.js', timeout: 30000 });
const renderer = context.RAFT_BABYLON_NATIVE.createRenderer({ BABYLON:B, canvas:makeCanvas(), coarse:true, pixelRatio:1 });
const N = context.RAFT_BABYLON_NATIVE.getApi();
const scene = renderer.scene;

// Parent.remove is used for temporary reparenting, so it must detach/disable;
// adding the node under its new parent must restore visibility.
const parent = new N.Group();
const child = new N.Mesh(new N.BoxGeometry(1,1,1), new N.MeshStandardMaterial({color:0xffffff}));
parent.add(child); scene.add(parent);
assert.equal(child.isEnabled(), true);
parent.remove(child);
assert.equal(child.parent, null);
assert.equal(child.isEnabled(), false, 'a detached Babylon mesh must not remain visible as a scene root');
parent.add(child);
assert.equal(child.parent, parent);
assert.equal(child.isEnabled(), true, 'reparenting must reactivate a detached node');

// Scene.remove is the permanent-removal path; disposing a root must recursively
// remove descendant meshes from Babylon's scene and native runtime tracking.
const before = scene.meshes.length;
scene.remove(parent);
assert.ok(parent.isDisposed?.() || parent._isDisposed, 'removed root group should be disposed');
assert.equal(scene.meshes.length, before - 1, 'descendant mesh should leave the active Babylon scene');
assert.ok(child.isDisposed?.() || child._isDisposed, 'descendant mesh should be disposed with its parent');

function between(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `expected source range ${start}`);
  return source.slice(a,b);
}
const bake = between(raft, 'function bake(root){', '\nfunction part(');
assert.match(bake, /del\.forEach\(o=>S\.remove\(o\)\)/,
  'baked source meshes must be permanently removed instead of merely detached');
// Execute the production bake() function against real Babylon NullEngine meshes.
const bakeRoot = new N.Group(), sourceMaterial = new N.MeshStandardMaterial({color:0xffffff}), sourceMeshes = [];
for (let i = 0; i < 2; i++) {
  const mesh = new N.Mesh(new N.BoxGeometry(1,1,1), sourceMaterial);
  mesh.position.x = i * 1.25; bakeRoot.add(mesh); sourceMeshes.push(mesh);
}
scene.add(bakeRoot);
const runBake = vm.runInNewContext('(' + bake + ')', { N, S:scene }, { timeout:10000 });
runBake(bakeRoot);
assert.equal(bakeRoot.children.length, 1, 'bake should leave only the merged mesh below its root');
assert.equal(scene.meshes.length, 1, 'bake must remove both source meshes from the scene, retaining only its merged mesh');
assert.ok(sourceMeshes.every(mesh=>mesh.isDisposed?.()||mesh._isDisposed), 'all source meshes must be disposed after geometry is merged');
scene.remove(bakeRoot);

const clear = between(raft, 'function clearWorldForLoad(){', '\nfunction* restoreWorldOps');
assert.match(clear, /raft\.children\.slice\(\)\.forEach\(child=>S\.remove\(child\)\)/,
  'loading a save must dispose old raft roots before rebuilding the saved raft');
assert.match(clear, /mg=null/,
  'the disposed transport model reference must be reset before world restoration');
// Execute the real clearWorldForLoad() body with a nested 2x2-style raft mesh.
const testRaft = new N.Group(), oldTile = new N.Group();
oldTile.add(new N.Mesh(new N.BoxGeometry(1,1,1), new N.MeshStandardMaterial({color:0xffffff})));
testRaft.add(oldTile); scene.add(testRaft);
const cleanupContext = { drivingBoat:null, boatExitButton:null, raft:testRaft, S:scene,
  cells:new Map(), cellSamples:[], cellCoordSum:{x:0,z:0}, props:[], fences:[], floors:new Set(), decks:new Set(),
  floorMeshes:new Map(), deckMeshes:new Map(), doors:[], sorters:[], items:[], gh:null, bgl:null, mg:null };
vm.runInNewContext(clear + '; clearWorldForLoad();', cleanupContext, { timeout:10000 });
assert.equal(testRaft.children.length, 0, 'world restoration must empty the old raft root');
assert.equal(scene.meshes.length, 0, 'old raft tile meshes must leave the Babylon scene before replacement tiles are added');
const ghost = between(raft, 'function setGhost(){', '\nconst EDGE=');
assert.match(ghost, /if\(gh\)S\.remove\(gh\)/,
  'replacing the building ghost must remove the previous model from the scene');
const mobs = between(raft, 'const clr=()=>{', '\nfunction mk(ty)');
assert.match(mobs, /S\.remove\(o\.g\)/,
  'island mob cleanup must not leave detached models in the active scene');
const boatUpgrade = between(raft, 'function rebuildBoatModel(p){', '\nfunction boardBoat(');
assert.match(boatUpgrade, /disposeDemolishedResources\(old\);S\.remove\(old\)/,
  'upgrading a boat must dispose its old visual node after resources are released');
const demolition = between(raft, 'function demolishTarget(){', '\nfunction rotB(');
assert.match(demolition, /disposeDemolishedResources\(mesh\);S\.remove\(mesh\)/,
  'demolishing an object must remove its native mesh subtree from the scene');
const worldVisual = read('game/raft/js/f10.2-world.js');
assert.match(worldVisual, /function destroyVisual\(id\)[\s\S]*?g\.dispose\?\.\(false,false\)/,
  'streamed world visuals must dispose their mesh subtree after geometry/material cleanup');

renderer.dispose();
console.log('babylon-scene-removal-regression: NullEngine detach/reparent, recursive scene disposal, baked mesh cleanup, raft restore and mob cleanup PASS');
