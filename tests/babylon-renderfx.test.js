'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const B = require('../game/raft/assets/vendor/babylon.js');
const FX = require('../game/raft/js/babylon-renderfx.js');

const points = [
  { x: 0, y: 2, z: 0 },
  { x: 1, y: 1.5, z: 0.2 },
  { x: 2, y: 1, z: 0.4 },
  { x: 3, y: 0.8, z: 0.6 }
];
const buffers = FX.buildRopeBuffers(points, 8, 0.01);
assert.equal(buffers.positions.length, points.length * 8 * 3);
assert.equal(buffers.normals.length, buffers.positions.length);
assert.equal(buffers.uvs.length, points.length * 8 * 2);
assert.equal(buffers.indices.length, (points.length - 1) * 8 * 6);
assert.ok([...buffers.positions, ...buffers.normals, ...buffers.uvs].every(Number.isFinite), 'procedural tube buffers contain only finite values');
assert.ok([...buffers.normals].some(v => Math.abs(v) > 0.9), 'tube normals are normalized around the rope');
const i0 = Array.from(buffers.indices.slice(0, 3));
const v0 = i0.map(i => [buffers.positions[i * 3], buffers.positions[i * 3 + 1], buffers.positions[i * 3 + 2]]);
const ab = v0[1].map((v, i) => v - v0[0][i]), ac = v0[2].map((v, i) => v - v0[0][i]);
const face = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
const normal = [0, 1, 2].map(i => buffers.normals[i0[0] * 3 + i]);
assert.ok(face.reduce((sum, v, i) => sum + v * normal[i], 0) > 0, 'tube winding faces outward for PBR backface culling');
const reused = FX.buildRopeBuffers(points, 8, 0.01, buffers);
assert.equal(reused.positions, buffers.positions, 'geometry buffers are reused instead of allocated every frame');
assert.equal(reused.indices, buffers.indices, 'static tube indices are reused');

const engine = new B.NullEngine({ renderWidth: 96, renderHeight: 64, textureSize: 128 });
const scene = new B.Scene(engine);
const camera = new B.FreeCamera('renderfx-test-camera', new B.Vector3(0, 2, -4), scene);
camera.setTarget(new B.Vector3(0, 0, 0));
const skyMaterial = { fragmentShader: 'void main(){vec3 d=normalize(vec3(0.,1.,0.));vec3 s=normalize(vec3(.2,.8,-.3));vec3 c=vec3(.4,.6,.8);gl_FragColor=vec4(c,1.);}' };
const fx = FX.create(B, scene, camera, { coarse: true, skyMaterial });
assert.match(skyMaterial.fragmentShader, /raftRayleighPhase/);
assert.match(skyMaterial.fragmentShader, /raftMiePhase/);
const rope = fx.createRope();
const start = new B.Vector3(-1, 2, 0), end = new B.Vector3(2, 1, 3);
rope.update(start, end, 0.15);
assert.equal(rope.mesh.isVisible, true);
assert.ok(rope.mesh.getTotalVertices() > 0, 'procedural hook rope creates a native Babylon mesh');
rope.setVisible(false);
assert.equal(rope.mesh.isVisible, false);
fx.update({ time: 2.5, coverage: 0.8, sunDirection: new B.Vector3(0.2, 0.8, -0.3), emitterPosition: new B.Vector3(1, 0.5, 2) });
const stats = fx.stats();
assert.equal(stats.cloudSteps, 3, 'mobile cloud raymarch uses three steps to reduce fragment cost');
assert.equal(typeof fx.setCloudQuality, 'function', 'existing cloud controller exposes quality control without creating a second shell');
fx.setCloudQuality(0);
assert.equal(fx.stats().cloudSteps, 0, 'quality zero uses sky haze only and disables the volumetric shell');
assert.equal(fx.stats().cloudQuality, 0);
assert.equal(fx.stats().cloudShellCount, 1, 'the original single cloud shell is reused');
fx.setCloudQuality(2);
assert.equal(fx.stats().cloudSteps, 3, 'coarse device caps detail quality at three raymarch steps');
assert.match(B.Effect.ShadersStore.raftVolumetricCloudFragmentShader, /uniform float uSteps/);
assert.match(B.Effect.ShadersStore.raftVolumetricCloudFragmentShader, /for\(int i=0;i<6;i\+\+\)/, 'one shader supports bounded dynamic quality without recompiling duplicate cloud shells');
assert.match(B.Effect.ShadersStore.raftVolumetricCloudFragmentShader, /smoothstep\(0\.48-uCoverage\*0\.12/);
assert.match(B.Effect.ShadersStore.raftVolumetricCloudFragmentShader, /accumulated\*1\.48/);
assert.equal(stats.rope, 'single dynamic braided PBR mesh');
assert.equal(rope.mesh.material.getClassName(), 'PBRMaterial', 'hook line uses a PBR material');
assert.ok(['gpu', 'cpu'].includes(stats.particles));
rope.dispose();
fx.dispose();
scene.dispose();
engine.dispose();
console.log('babylon-renderfx: procedural rope buffers, buffer reuse, PBR mesh creation, atmosphere injection, volumetric cloud setup and particle fallback PASS');
