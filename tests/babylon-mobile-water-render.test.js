'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const vendor = fs.readFileSync(path.join(root, 'game/raft/assets/vendor/babylon.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'game/raft/js/babylon-native-runtime.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
function makeCanvas() {
  return {
    width: 96, height: 96, clientWidth: 96, clientHeight: 96,
    style: {}, addEventListener() {}, removeEventListener() {},
    setAttribute() {}, getContext() { return null; }
  };
}
const context = {
  console,
  navigator: { userAgent: 'Raft mobile water render regression' },
  document: { createElement: makeCanvas, addEventListener() {}, removeEventListener() {}, documentElement: { style: {} } },
  URL, Blob, performance, setTimeout, clearTimeout,
  requestAnimationFrame() { return 1; }, cancelAnimationFrame() {},
  addEventListener() {}, removeEventListener() {},
  innerWidth: 96, innerHeight: 96, devicePixelRatio: 1
};
context.window = context;
context.self = context;
vm.createContext(context);
vm.runInContext(vendor, context, { filename: 'babylon.js', timeout: 30000 });
const B = context.BABYLON;
assert.equal(B.Engine.Version, '9.40.0', 'test uses the exact Babylon build shipped by Raft');
B.Engine = class extends B.NullEngine {
  constructor(canvas) {
    super({ renderWidth: 96, renderHeight: 96, textureSize: 64, deterministicLockstep: false });
    this.canvas = canvas;
  }
  getRenderingCanvas() { return this.canvas; }
};
vm.runInContext(runtime, context, { filename: 'babylon-native-runtime.js', timeout: 30000 });
const canvas = makeCanvas();
const renderer = context.RAFT_BABYLON_NATIVE.createRenderer({ BABYLON: B, canvas, coarse: true, pixelRatio: 1 });
const N = context.RAFT_BABYLON_NATIVE.getApi();

// Mirror the mobile water material path used by raft.js after the renderer repair.
const geometry = N.PlaneGeometry(240, 240, 64, 64);
assert.equal(geometry.indices.constructor.name, 'Uint16Array', 'mobile plane indices fit WebGL 1/2 16-bit element buffers');
geometry.rotateX(-Math.PI / 2);
assert.ok(geometry.attributes.normal.array[1] > 0.99, 'water surface normals point upward');
const color = new Float32Array(geometry.attributes.position.count * 3);
for (let i = 0; i < color.length; i += 3) {
  color[i] = 0.02; color[i + 1] = 0.09; color[i + 2] = 0.28;
}
geometry.setAttribute('color', new N.BufferAttribute(color, 3));
const material = N.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, opacity: 1 });
assert.equal(material.alpha, 1, 'water remains fully opaque');
assert.notEqual(material.transparencyMode, B.Material.MATERIAL_ALPHABLEND, 'large ocean plane avoids alpha blend sorting');
assert.equal(material.transparencyMode === B.Material.MATERIAL_ALPHABLEND, false, 'Babylon does not classify water as a transparent material');
assert.equal(material.disableDepthWrite, false, 'opaque water writes depth normally');
assert.equal(material.backFaceCulling, true, 'up-facing opaque ocean uses stable front-face rendering');
assert.equal(material.useVertexColors, true, 'dynamic water colors are enabled');
assert.equal(material.disableLighting, true, 'mobile water uses the unlit StandardMaterial fallback, not PBR shader');
assert.equal(material.getClassName(), 'StandardMaterial', 'mobile water avoids PBR shader compilation');
const desktopMaterial = N.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.3, metalness: 0.02, opacity: 1 });
assert.equal(desktopMaterial.getClassName(), 'PBRMaterial', 'desktop retains the PBR water material');
assert.equal(desktopMaterial.needAlphaBlending(), false, 'desktop water also remains opaque');
const mesh = new N.Mesh(geometry, material);
mesh.receiveShadow = false;
mesh.castShadow = false;
mesh.isPickable = false;
renderer.scene.add(mesh);
assert.ok(mesh.isEnabled() && mesh.isVisible, 'water mesh is active in the Babylon scene');

const positionsBefore = mesh.getVerticesData(B.VertexBuffer.PositionKind);
assert.ok(positionsBefore && positionsBefore.length === geometry.attributes.position.array.length, 'position vertex buffer is attached');
const oldY = positionsBefore[1];
geometry.attributes.position.array[1] += 0.4;
geometry.attributes.position.needsUpdate = true;
renderer.render();
const positionsAfter = mesh.getVerticesData(B.VertexBuffer.PositionKind);
assert.ok(Math.abs(positionsAfter[1] - (oldY + 0.4)) < 1e-5, 'dynamic wave vertex update reaches the native Babylon mesh');
assert.ok(renderer.getStats().renderFrame >= 1, 'Babylon scene render completed');

// Assert the production file cannot silently reintroduce the old transparent ocean setup.
assert.match(raft, /COARSE\?null:\(\(\)=>\{/,'normal-map canvas generation is skipped on touch/mobile mode');
assert.match(raft, /const waterMat=COARSE\?new N\.MeshBasicMaterial\(\{color:0xffffff,vertexColors:true,opacity:1\}\):new N\.MeshStandardMaterial\(/,'production uses opaque unlit water on mobile and PBR water on desktop');
assert.doesNotMatch(raft, /normalMap:nmT,normalScale:[^}]+transparent:true,opacity:\.95/,'old alpha-blended water material is not present');
renderer.dispose();
console.log('babylon-mobile-water-render: opaque unlit mobile fallback, desktop PBR, 16-bit indices, up-facing normals, dynamic vertex buffer and native scene render PASS');
