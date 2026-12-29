'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const start = source.indexOf('function mk(ty){');
const end = source.indexOf('\nconst W3=new T.Vector3();', start);
assert.ok(start >= 0 && end > start, 'fungsi pembuat fauna ditemukan');
const mkSource = source.slice(start, end) + '\nthis.__mk = mk;';

function set3() { return { set() { return this; }, setScalar() { return this; } }; }
class Group {
  constructor() { this.children = []; this.userData = {}; this.position = set3(); this.rotation = set3(); }
  add(o) { this.children.push(o); o.parent = this; }
}
class Geometry { constructor(...args) { this.args = args; this.transforms = []; } translate(...args) { this.transforms.push(args); return this; } }
class Material { constructor(options = {}) { Object.assign(this, options); } }
class Mesh {
  constructor(geometry, material) { this.geometry = geometry; this.material = material; this.position = set3(); this.scale = set3(); this.rotation = set3(); this.userData = {}; }
}
class Sprite extends Mesh {}
const T = {
  Group, Mesh, Sprite, MeshStandardMaterial: Material, SpriteMaterial: Material,
  BoxGeometry: Geometry, SphereGeometry: Geometry, CylinderGeometry: Geometry,
  ConeGeometry: Geometry, TorusGeometry: Geometry, CanvasTexture: class { constructor(canvas) { this.image = canvas; } }
};
const mt = {
  crab: { sc: 1, c: 0xc76a43, accent: 0xe69a63, family: 'crustacean', n: 'Kepiting', e: '🦀', hp: 20 },
  lobster: { sc: .68, c: 0xb94a37, accent: 0xf3a34d, family: 'crustacean', n: 'Lobster', e: '🦞', hp: 30 },
  iguana: { sc: 1, c: 0x6d9a54, accent: 0x9ab66a, family: 'reptile', n: 'Iguana', e: '🦎', hp: 24 }
};
const document = {
  createElement(name) {
    assert.equal(name, 'canvas');
    return { width: 0, height: 0, getContext() { return { font: '', textAlign: '', lineWidth: 0, strokeStyle: '', fillStyle: '', strokeText() {}, fillText() {} }; } };
  }
};
const context = { T, mt, document, Math, Number, Object, Array };
vm.runInNewContext(mkSource, context, { filename: 'raft.js#mk' });
for (const type of ['crab', 'lobster', 'iguana']) {
  const model = context.__mk(type);
  assert.ok(model && model.children.length > 0, `${type} berhasil dibuat`);
  assert.equal(model.userData.mobType, type);
  assert.ok(model.userData.h, `${type} memiliki health bar`);
}
console.log('raft-fauna-accent-regression: crab, lobster, iguana model factory PASS');
