'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const root = process.cwd();
const files = [
  'game/raft/js/water-wave-core.js',
  'game/raft/js/babylon-ocean.js',
  'game/raft/js/babylon-player-camera.js',
  'game/raft/js/babylon-preview.js',
  'game/raft/babylon-preview.html',
  'game/raft/index.html'
];
for (const file of files) assert.ok(fs.existsSync(file), `migration file exists: ${file}`);
for (const file of files.slice(0, 3)) {
  const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  assert.equal(check.status, 0, `${file} syntax: ${check.stderr}`);
}
const html = fs.readFileSync('game/raft/babylon-preview.html', 'utf8');
assert.ok(html.indexOf('water-wave-core.js') < html.indexOf('babylon-ocean.js'));
assert.ok(html.indexOf('babylon-ocean.js') < html.indexOf('babylon-preview.js'));
const preview = fs.readFileSync('game/raft/js/babylon-preview.js', 'utf8');
const previewHtml = fs.readFileSync('game/raft/babylon-preview.html', 'utf8');
assert.ok(previewHtml.indexOf('babylon-ocean.js') < previewHtml.indexOf('babylon-player-camera.js'));
assert.ok(previewHtml.indexOf('babylon-player-camera.js') < previewHtml.indexOf('babylon-preview.js'));
assert.match(preview, /RAFT_BABYLON_OCEAN\.create/);
assert.match(preview, /ocean\.update\(/);
assert.match(preview, /ocean\.dispose\(/);
const live = fs.readFileSync('game/raft/index.html', 'utf8');
assert.ok(live.indexOf('water-wave-core.js') < live.indexOf('./js/raft.js'), 'shared water math loads before production Raft runtime');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
assert.match(raft, /RAFT_WATER_CORE\.sampleWave/, 'existing gameplay samples the same shared wave formula');

// Exercise the Babylon ocean adapter with a small test double so the dynamic-buffer contract is covered without a GPU.
const oceanApi = require('../game/raft/js/babylon-ocean.js');
const waterCore = require('../game/raft/js/water-wave-core.js');
const old = global.RAFT_WATER_CORE;
global.RAFT_WATER_CORE = waterCore;
class MockMesh {
  constructor(name, scene) { this.name = name; this.scene = scene; this.position = { x: 0, y: 0, z: 0 }; this.updated = {}; }
  updateVerticesData(kind, data) { this.updated[kind] = data; }
  dispose() { this.disposed = true; }
}
class MockVertexData { applyToMesh(mesh, updatable) { mesh.vertexData = this; mesh.updatable = updatable; } }
class MockMaterial { constructor(name) { this.name = name; this.clearCoat = {}; } dispose() { this.disposed = true; } }
class MockTexture { constructor() { this.context = { createImageData: size => ({ data: new Uint8ClampedArray(size * size * 4) }), putImageData() {} }; }
  getContext() { return this.context; } update() {} dispose() { this.disposed = true; } }
const B = {
  Mesh: MockMesh,
  VertexData: MockVertexData,
  PBRMaterial: MockMaterial,
  Color3: class { constructor(r, g, b) { Object.assign(this, { r, g, b }); } },
  DynamicTexture: MockTexture,
  Texture: { BILINEAR_SAMPLINGMODE: 1, WRAP_ADDRESSMODE: 2 },
  VertexBuffer: { PositionKind: 'position', NormalKind: 'normal', ColorKind: 'color' }
};
const ocean = oceanApi.create(B, {}, { coarse: true, segments: 6, extent: 24 });
assert.ok(ocean.mesh.updatable);
ocean.update({ time: 4, centerX: 11, centerZ: -7, waveScale: 1.4, nightGlow: .3 });
assert.ok(ocean.mesh.updated.position && ocean.mesh.updated.normal && ocean.mesh.updated.color);
assert.ok(Number.isFinite(ocean.mesh.position.x) && Number.isFinite(ocean.mesh.position.z));
ocean.dispose();
assert.ok(ocean.mesh.disposed && ocean.material.disposed);
if (old === undefined) delete global.RAFT_WATER_CORE; else global.RAFT_WATER_CORE = old;
console.log('babylon-ocean-renderer: Babylon mesh buffers, shared waves, resize-follow origin, update and disposal PASS');
