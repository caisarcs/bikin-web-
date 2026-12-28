'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');

const stepStart = source.indexOf('function step(dt){');
const loopStart = source.indexOf('function loop(now)', stepStart);
assert.ok(stepStart >= 0 && loopStart > stepStart, 'main simulation step and render loop must exist');
const stepSource = source.slice(stepStart, loopStart);
assert.match(stepSource, /\/\/ pemain/, 'player movement must stay within the main step scope');
assert.doesNotMatch(source, /function updatePlayerMovement\(/, 'movement must not be extracted into a helper with hidden step locals');
assert.match(stepSource, /const gb=base\(P\.p\.x,P\.p\.z\)/, 'ground base must be declared in the same step scope');
assert.match(stepSource, /for\(const d of doors\).*?\(gb==null\?0:gb\)/s, 'door motion must use the in-scope raft ground height');
assert.match(source, /const wh=\(x,z,t\)=>window\.RAFT_WATER_CORE\?RAFT_WATER_CORE\.sampleWave\(x,z,t,WS\)/, 'shared analytical water core supplies the legacy wave height');
assert.match(stepSource, /p\.h=wh\(p\.x,p\.z,tm\)/, 'raft flotation samples the shared physical water surface');
assert.match(stepSource, /const wy=wh\(P\.p\.x,P\.p\.z,tm\)/, 'player water contact uses the same physical wave function');
assert.match(source, /raftFrameError=\{stage,message,location,stack:stack\.slice\(0,2400\),at:Date\.now\(\)\}/, 'frame diagnostics must retain a bounded stack for root-cause reports');
console.log('raft-simulation-safety: movement scope, door update, shared water-wave core, flotation sampling, diagnostics PASS');
