// Run: node tests/raft-softbox-key-light.test.js
const assert = require('node:assert/strict');
require('../game/raft/js/softbox-key-light.js');
const api = globalThis.RAFT_SOFTBOX_KEY_LIGHT;
assert.ok(api && typeof api.create === 'function', 'softbox module registers a public factory');

class Vec3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
  crossVectors(a, b) { return this.set(a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x); }
  lengthSq() { return this.x*this.x + this.y*this.y + this.z*this.z; }
  normalize() { const n = Math.sqrt(this.lengthSq()) || 1; return this.set(this.x/n, this.y/n, this.z/n); }
  addScaledVector(v, s) { this.x += v.x*s; this.y += v.y*s; this.z += v.z*s; return this; }
}
class Color {
  constructor(value = 0xffffff) { this.value = value; }
  clone() { return new Color(this.value); }
  copy(other) { this.value = other.value; return this; }
  lerp(other) { this.value = other.value; return this; }
}
class DirectionalLight {
  constructor(color, intensity) {
    this.color = new Color(color); this.intensity = intensity; this.position = new Vec3();
    this.target = { position: new Vec3() }; this.castShadow = false; this.visible = true; this.userData = {};
  }
}
const THREE = { Vector3: Vec3, Color, DirectionalLight };
const scene = { children: [], add(o) { this.children.push(o); }, remove(o) { this.children = this.children.filter(x => x !== o); } };
const sun = new DirectionalLight(0xfff0d0, 1.6);
sun.position.set(0, 40, -30); sun.target.position.set(0, 0, 0);
const rig = api.create(THREE, scene, sun);
assert.ok(rig, 'factory creates rig when required Three.js primitives exist');
assert.equal(scene.children.length, 4, 'four reusable samples are allocated once');
assert.ok(scene.children.every(light => light.castShadow === false && light.target === sun.target), 'samples reuse sun target and never cast shadows');

const expectedSamples = [0, 1, 2, 3, 4];
for (const q of expectedSamples) {
  assert.equal(rig.setQuality(q), q, 'quality tier clamps and is applied');
  assert.equal(rig.state().samples, api.layouts[q], 'sample count follows quality tier');
  assert.equal(scene.children.filter(light => light.visible).length, api.layouts[q], 'only samples for current tier are visible');
}
rig.setQuality(4);
rig.update(sun);
const visible = scene.children.filter(light => light.visible);
assert.equal(visible.length, 4);
assert.ok(visible.every(light => light.intensity > 0), 'daylight activates softbox samples');
assert.ok(new Set(visible.map(light => [light.position.x, light.position.y, light.position.z].join(','))).size > 1, 'panel samples use distinct source offsets');

sun.intensity = 0;
rig.update(sun);
assert.ok(scene.children.every(light => !light.visible && light.intensity === 0), 'softbox fades out with the sun at night');
sun.intensity = 1.2;
rig.update(sun);
assert.ok(scene.children.some(light => light.visible), 'softbox returns when daylight returns');

rig.dispose();
assert.equal(scene.children.length, 0, 'dispose removes all softbox lights');
assert.equal(rig.state().disposed, true, 'dispose marks rig inactive');
assert.equal(api.clampQuality(99), 4);
assert.equal(api.clampQuality(-2), 0);
assert.equal(api.create(null, scene, sun), null, 'missing Three.js surface fails safely');
console.log('raft-softbox-key-light: all checks passed');
