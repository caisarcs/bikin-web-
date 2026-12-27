'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const sourcePath = 'game/raft/js/pbr-materials.js';
const syntax = spawnSync(process.execPath, ['--check', sourcePath], { encoding: 'utf8' });
assert.equal(syntax.status, 0, `pbr-materials.js harus valid JavaScript: ${syntax.stderr}`);

class FakeCanvasTexture {
  constructor(canvas) {
    this.image = canvas;
    this.repeat = { x: 1, y: 1, set(x, y) { this.x = x; this.y = y; } };
    this.needsUpdate = false;
  }
}
class FakeVector2 {
  constructor(x = 1, y = 1) { this.x = x; this.y = y; }
  set(x, y) { this.x = x; this.y = y; return this; }
}
class FakeMaterial {
  constructor(parameters = {}) {
    Object.assign(this, parameters);
    this.isMeshStandardMaterial = true;
    this.userData = {};
    this.roughness = parameters.roughness == null ? 1 : parameters.roughness;
    this.metalness = parameters.metalness == null ? 0 : parameters.metalness;
    this.normalScale = new FakeVector2();
    this.needsUpdate = false;
  }
}
const THREE = {
  CanvasTexture: FakeCanvasTexture,
  MeshStandardMaterial: FakeMaterial,
  Vector2: FakeVector2,
  RepeatWrapping: 1000,
  LinearEncoding: 3000,
  sRGBEncoding: 3001
};
const stored = new Map();
const document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');
    const canvas = { width: 0, height: 0, pixels: null };
    canvas.getContext = () => ({
      createImageData(width, height) { return { data: new Uint8ClampedArray(width * height * 4), width, height }; },
      putImageData(image) { canvas.pixels = image.data; }
    });
    return canvas;
  }
};
const window = {
  THREE,
  document,
  matchMedia: () => ({ matches: false }),
  localStorage: {
    getItem(key) { return stored.get(key) || null; },
    setItem(key, value) { stored.set(key, value); }
  }
};
const context = { window, THREE, document, module: { exports: {} }, console, Math, Number, Object, Array, Float32Array, Uint8ClampedArray, Set, Map, JSON };
vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), context, { filename: sourcePath });
const PBR = window.RaftPBR;
assert.ok(PBR, 'API PBR harus terpasang pada window.RaftPBR');

const wood = PBR.createMaterial({ color: 0x9a7444 }, 'wood');
assert.equal(wood.roughness, 0.90);
assert.equal(wood.metalness, 0);
assert.ok(wood.normalMap && wood.roughnessMap, 'kayu memiliki normal dan roughness map');
assert.equal(wood.metalnessMap, null, 'kayu tidak boleh memakai metalness map');

const metal = PBR.createMaterial({ color: 0x68727a }, 'metal');
assert.equal(metal.roughness, 0.28);
assert.equal(metal.metalness, 0.90);
assert.ok(metal.map && metal.normalMap && metal.roughnessMap && metal.metalnessMap,
  'logam memiliki albedo, normal, roughness, dan metalness map');

const plastic = PBR.createMaterial({ color: 0x2d6fc7 }, 'plastic');
assert.equal(plastic.roughness, 0.45);
assert.equal(plastic.metalness, 0.02);
assert.ok(plastic.map && plastic.normalMap && plastic.roughnessMap);
assert.equal(plastic.metalnessMap, null);

const rough = PBR.createMaterial({ color: 0x7a5230 }, 'rough');
assert.equal(rough.roughness, 0.95);
assert.ok(rough.normalMap && rough.roughnessMap);

const glass = PBR.createMaterial({ color: 0x8fd7f2, transparent: true, opacity: 0.62 }, 'glass');
assert.equal(glass.roughness, 0.08);
assert.equal(glass.metalness, 0);
assert.equal(glass.normalMap, null);
assert.equal(glass.roughnessMap, null);

assert.equal(PBR.inferKind({ metalness: 0.8, roughness: 0.4 }), 'metal');
assert.equal(PBR.inferKind({ transparent: true, opacity: 0.5 }), 'glass');
assert.equal(PBR.inferKind({ roughness: 0.92 }), 'rough');
assert.equal(PBR.inferKind({ roughness: 0.4 }), 'plastic');

assert.equal(wood.normalMap.encoding, THREE.LinearEncoding);
assert.equal(metal.roughnessMap.encoding, THREE.LinearEncoding);
assert.equal(metal.map.encoding, THREE.sRGBEncoding);
assert.equal(wood.normalMap.wrapS, THREE.RepeatWrapping);

assert.equal(PBR.setCategory('metal', { roughness: 0.35, metalness: 0.82 }), true);
assert.equal(metal.roughness, 0.35, 'perubahan kategori memperbarui material aktif');
assert.equal(metal.metalness, 0.82);
assert.equal(PBR.getSettings().metal.roughness, 0.35);
assert.ok(stored.has(PBR.storageKey), 'pengaturan PBR tersimpan dengan kunci terpisah');
assert.equal(PBR.setCategory('unknown', { roughness: 0.5 }), false);

const stats = PBR.getStats();
assert.equal(stats.enabled, true);
assert.equal(stats.size, 256);
assert.ok(stats.materialCount >= 5);
assert.ok(stats.textures.some(t => t.kind === 'metal' && t.mapType === 'metalness'));
PBR.forget(metal);
assert.equal(PBR.getStats().materialCount, stats.materialCount - 1, 'registry bisa melepas material yang dihancurkan');

const html = fs.readFileSync('game/raft/index.html', 'utf8');
assert.ok(html.indexOf('three-fallback.js') < html.indexOf('pbr-materials.js'), 'PBR dimuat sesudah Three.js');
assert.ok(html.indexOf('pbr-materials.js') < html.indexOf('raft.js'), 'PBR dimuat sebelum game utama');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
assert.match(raft, /function pbrMat\(/, 'material factory terpasang di game');
assert.match(raft, /const W=new T\.Mesh\(WG,new T\.MeshStandardMaterial\(/, 'material air dengan normal map khusus tidak tertimpa preset PBR');
assert.ok((raft.match(/pbrMat\(/g) || []).length >= 70, 'material utama, alat, fauna dan vegetasi diarahkan ke factory PBR');
const lateWorld = fs.readFileSync('game/raft/js/f10.2-world.js', 'utf8');
assert.match(lateWorld, /pbr\.createMaterial/, 'peti kematian yang muncul belakangan ikut memakai PBR');

console.log('pbr-materials: map PBR, preset kasar/mengilap, persistensi, cleanup, dan integrasi Raft lulus');
