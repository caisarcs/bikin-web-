'use strict';
const assert = require('node:assert/strict');
const core = require('../game/raft/js/atmosphere-core.js');

const finiteArray = value => Array.isArray(value) && value.length === 3 && value.every(n => Number.isFinite(n) && n >= 0 && n <= 1);
const near = (a,b,eps=1e-6) => Math.abs(a-b) <= eps;

for (const timeOfDay of [0, .25, .5, .75, 1, -4, 9, NaN, Infinity]) {
  const state = core.resolveEnvironment({ timeOfDay, weather: { cv: .25, rn: 0, fg: 0 }, biome: 'tropical', sunDirection: {x:0,y:1,z:0} });
  for (const key of ['skyTop','horizon','fogColor','shadowTint']) assert.ok(finiteArray(state[key]), `${key} must be finite normalized RGB at time=${timeOfDay}`);
  for (const key of ['fogDensity','sunIntensity','hemiIntensity','cloudCoverage']) assert.ok(Number.isFinite(state[key]), `${key} must be finite at time=${timeOfDay}`);
  assert.ok(state.fogDensity >= 0 && state.fogDensity <= .03);
  assert.ok(state.sunIntensity >= 0 && state.sunIntensity <= 2);
  assert.ok(state.hemiIntensity >= 0 && state.hemiIntensity <= 1.5);
  assert.ok(state.cloudCoverage >= 0 && state.cloudCoverage <= 1);
}

const midnight = core.resolveEnvironment({timeOfDay:0, weather:'Cerah', biome:'tropical'});
const noon = core.resolveEnvironment({timeOfDay:.5, weather:'Cerah', biome:'tropical'});
const sunset = core.resolveEnvironment({timeOfDay:.75, weather:'Cerah', biome:'tropical'});
assert.ok(noon.sunIntensity > midnight.sunIntensity, 'noon must have stronger sunlight than midnight');
assert.ok(noon.hemiIntensity > midnight.hemiIntensity, 'noon must have stronger ambient fill than midnight');
assert.ok(sunset.horizon[0] > sunset.horizon[2], 'sunset horizon must retain a warm red/orange bias');
assert.ok(midnight.fogColor[2] >= midnight.fogColor[0] * .8, 'night fog must remain cool rather than warm');

const clear = core.resolveEnvironment({timeOfDay:.5,weather:{cv:.1,rn:0,fg:0},biome:'tropical'});
const storm = core.resolveEnvironment({timeOfDay:.5,weather:{cv:1,rn:1,fg:.01,ws:1.9},biome:'tropical'});
assert.ok(storm.cloudCoverage > clear.cloudCoverage, 'storm should increase cloud coverage');
assert.ok(storm.fogDensity > clear.fogDensity, 'storm should increase distance fog');
assert.ok(storm.sunIntensity < clear.sunIntensity, 'storm should dim direct sun');
assert.ok(storm.shadowTint[2] >= storm.shadowTint[0], 'storm ambient shadow tint should be cool');

const tropical = core.resolveEnvironment({timeOfDay:.5,weather:'Cerah',biome:'tropical'});
const reef = core.resolveEnvironment({timeOfDay:.5,weather:'Cerah',biome:'reef'});
assert.notDeepEqual(tropical.horizon, reef.horizon, 'known biome palettes should produce a visible horizon variation');

const schemes = ['realistic','tropical','sunset','storm'].map(name => core.resolveColorScheme(name));
assert.equal(new Set(schemes.map(x => x.name)).size, 4, 'all four schemes should normalize to distinct names');
assert.equal(core.resolveColorScheme('unknown').name, 'realistic', 'unknown scheme must safely fall back to realistic');
assert.notDeepEqual(schemes[0].horizonTint, schemes[1].horizonTint);
assert.notDeepEqual(schemes[1].horizonTint, schemes[2].horizonTint);
assert.notDeepEqual(schemes[2].horizonTint, schemes[3].horizonTint);

const pathologicalA = core.resolveEnvironment({timeOfDay:NaN,weather:{cv:Infinity,rn:NaN,fg:-Infinity},biome:{name:'reef'},sunDirection:{x:NaN,y:Infinity,z:-Infinity}});
const pathologicalB = core.resolveEnvironment({timeOfDay:NaN,weather:{cv:Infinity,rn:NaN,fg:-Infinity},biome:{name:'reef'},sunDirection:{x:NaN,y:Infinity,z:-Infinity}});
assert.deepEqual(pathologicalA, pathologicalB, 'sanitized pathological inputs must remain deterministic');
assert.ok(finiteArray(pathologicalA.fogColor));
assert.equal(pathologicalA.colorScheme, 'realistic');

console.log('atmosphere-core: deterministic day/night/weather/biome palettes and finite normalized output PASS');
