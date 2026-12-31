'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = require('../game/raft/js/graphics-core.js');
const THREE = require('../game/raft/assets/vendor/three.r128.min.js');
const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const index = fs.readFileSync('game/raft/index.html', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

const uniforms = {
  raftWaterTime: { value: 0 },
  raftWaterFoamStrength: { value: .5 },
  raftWaterWindStrength: { value: 1 },
  raftWaterSunColor: { value: new THREE.Color(0xffe0ba) },
  raftWaterSunEnergy: { value: .5 }
};
const shader = {
  uniforms: {},
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader
};
assert.equal(core.patchWaterSurfaceShader(shader, uniforms), true, 'shader air standard Three.js r128 menerima patch F11.74');
for (const key of Object.keys(uniforms)) assert.equal(shader.uniforms[key], uniforms[key], key + ' uniform tersambung');
assert.match(shader.vertexShader, /vRaftWaterWorldPosition = \(modelMatrix \* vec4\(transformed, 1\.0\)\)/);
assert.match(shader.fragmentShader, /raftWaterWindStrength/);
assert.match(shader.fragmentShader, /raftWaterSunColor/);
assert.match(shader.fragmentShader, /raftWaterSunEnergy/);
assert.match(shader.fragmentShader, /raftWaterWaveSignal/);
assert.match(shader.fragmentShader, /raftWaterCrest/);
assert.match(shader.fragmentShader, /raftWaterFoamEdge/);
assert.match(shader.fragmentShader, /directionalLights\[0\]\.direction/);
assert.match(shader.fragmentShader, /raftWaterGlint/);
assert.doesNotMatch(shader.fragmentShader, /texture2D\(/, 'refinement permukaan tidak menambah texture fetch');

assert.match(graphics, /raft-water-surface-v2/);
assert.match(graphics, /raftWaterSunColor: \{ value: new T\.Color/);
assert.match(graphics, /waterUniforms\.raftWaterSunColor\.value\.copy\(ctx\.sun\.color\)/);
assert.match(graphics, /waterUniforms\.raftWaterSunEnergy\.value = Math\.max/);
assert.match(graphics, /typeof ctx\.wind === 'function'/);
assert.match(graphics, /raftWaterWindStrength\.value = Number\.isFinite\(wind\)/);
assert.match(raft, /water:W,rain,wind:\(\)=>WS/);
assert.match(startup, /graphics-core\.js\?v=f1175-mali-gpu-optimization/);
assert.match(startup, /graphics\.js\?v=f1175-mali-gpu-optimization/);
assert.match(startup, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/);
assert.match(index, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);
assert.match(pkg.scripts.test, /raft-f1175-mali-gpu-optimization\.test\.js/);
console.log('raft-f1175-mali-gpu-optimization: r128 shader hook, wind-aware whitecaps, day/night sun response, no extra texture fetch, and cache busting PASS');
