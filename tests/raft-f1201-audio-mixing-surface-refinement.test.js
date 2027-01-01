'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../game/raft/js/ambient-audio-core.js');
const root = path.join(__dirname, '../game/raft');
const startup = fs.readFileSync(path.join(root, 'js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'js/raft.js'), 'utf8');

for (const name of ['footstep_wet_wood', 'footstep_wet_sand', 'footstep_mud', 'footstep_gravel', 'footstep_snow']) {
  assert.ok(api.CUE_SPECS[name], 'surface cue exists: ' + name);
}
const surfaceSettings = api.normalizeSettings({ masterVolume: 36, ambienceVolume: 48, effectsVolume: 54, softMode: false });
assert.equal(surfaceSettings.masterVolume, 36);
assert.equal(surfaceSettings.ambienceVolume, 48);
assert.equal(surfaceSettings.effectsVolume, 54);
const underwaterMix = api.mixFor({ biome: 'coral', active: true, underwater: true, rain: 1, wind: 1, night: true });
assert.ok(underwaterMix.underwater > 0);
assert.equal(underwaterMix.forest, 0);
assert.equal(underwaterMix.insects, 0);
assert.ok(underwaterMix.wind < .01 && underwaterMix.rain < .01);
const caveMix = api.mixFor({ biome: 'mangrove', active: true, inCave: true, rain: 1, wind: 1, night: true });
assert.ok(caveMix.cave > 0);
assert.equal(caveMix.forest, 0);
assert.equal(caveMix.insects, 0);
const underwaterAcoustics = api.acousticsFor({ biome: 'tropical', underwater: true });
const caveAcoustics = api.acousticsFor({ biome: 'tropical', inCave: true, occlusion: .25 });
assert.ok(underwaterAcoustics.cutoff < 800);
assert.ok(caveAcoustics.cutoff < api.acousticsFor({ biome: 'tropical' }).cutoff);
assert.ok(api.acousticsFor({ biome: 'tropical', occlusion: .8 }).rolloff > api.acousticsFor({ biome: 'tropical' }).rolloff);
assert.ok(startup.includes('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation'));
assert.ok(startup.indexOf('./js/ambient-audio-core.js?v=f1208-acoustic-occlusion-dynamics-moving-source-attenuation') < startup.indexOf('./js/raft.js?v='));
assert.ok(raft.includes("surface=wetSurface?'wet_wood':'wood'"));
assert.ok(raft.includes("surface='mud'"));
assert.ok(raft.includes("surface='snow'"));
assert.ok(raft.includes("?'gravel':'stone'"));
console.log('RAFT F12.01 audio mixing and surface refinement tests passed');
