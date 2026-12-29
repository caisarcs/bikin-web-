'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const renderfx = fs.readFileSync(path.join(root, 'game/raft/js/babylon-renderfx.js'), 'utf8');

assert.match(html, /atmosphere-core\.js[\s\S]*atmosphere-renderer\.js[\s\S]*raft\.js/, 'atmosphere modules load before game scene bootstrap');
assert.match(raft, /function getAtmosphereFrame\(timeOfDay,\s*weather,\s*biome,\s*sunDirection,\s*colorScheme\)/, 'game scene exposes one read-only atmosphere projection helper');
assert.match(raft, /getAtmosphereFrame\(tod,wea,currentAtmosphereBiome\(\),sunD,GFX\.state\?\.\(\)\.effective\?\.colorSchemeName\|\|'tropical'\)/, 'time, weather and the selected color scheme reach the same environment state');
assert.match(raft, /atmosphere\.setEnvironment\(atmosphereFrame\)/, 'normalized environment is forwarded into the active scene adapter');
assert.match(raft, /atmosphere\.update\(\{\s*time:\s*tm/, 'atmosphere applies changes on a bounded simulation-time cadence');
assert.match(raft, /tod\s*\+=\s*dt\/1200/, 'existing world-time authority remains unchanged');
assert.match(raft, /for\(const p of\['cv','rn','fg','ws'\]\)wea\[p\]\+=/, 'existing weather simulation remains authoritative');
assert.match(renderfx, /setCloudQuality/, 'the active cloud shell accepts atmosphere quality settings');
assert.match(renderfx, /cloudShellCount:\s*clouds\.mesh\s*\?\s*1\s*:\s*0/, 'atmosphere integration keeps exactly one existing volumetric cloud shell');
console.log('atmosphere-raft-integration: load order, bounded state forwarding and unchanged simulation authority PASS');
