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
assert.match(stepSource, /RAFT_WATER_CORE\?\.sampleGradient\?\.\(X,Z,A,ws\)/, 'water gradient call must be optional');
assert.match(stepSource, /Number\.isFinite\(gr\?\.x\)\?gr\.x:/, 'missing or malformed X gradient must use a finite fallback');
assert.match(stepSource, /Number\.isFinite\(gr\?\.z\)\?gr\.z:/, 'missing or malformed Z gradient must use a finite fallback');
assert.match(source, /raftFrameError=\{stage,message,location,stack:stack\.slice\(0,2400\),at:Date\.now\(\)\}/, 'frame diagnostics must retain a bounded stack for root-cause reports');
console.log('raft-simulation-safety: movement scope, door update, water-gradient fallback, diagnostics PASS');
