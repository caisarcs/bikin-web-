const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');

assert.match(source, /#raftWorldLoading[\s\S]*?raftLoadWave[\s\S]*?data-percent/, 'animated sea loading screen must exist');
assert.match(source, /function\* restoreWorldOps\(d\)/, 'save restoration must be represented as resumable operations');
assert.match(source, /async function restoreWorldProgressive\(d,onProgress/, 'save restoration must yield between batches');
assert.match(source, /await restoreWorldProgressive\(d,onProgress\)/, 'entry loader must use progressive restoration');
assert.match(source, /async function continueGame\([\s\S]*?loadGameProgressive/, 'continue-game entry must show progress while restoring');
assert.match(source, /async function enter\(m\)[\s\S]*?loadGameProgressive/, 'multiplayer entry must use the progressive loader');
assert.match(source, /if\(enteringWorld&&m\.t!==\'w\'\)\{worldEntryMessages\.push\(m\);return\}/, 'multiplayer deltas must queue without silently dropping updates during restoration');
assert.match(source, /const IS=SN\.map\(\(s,i\)=>\{const g=new N\.Group\(\)/, 'island descriptors must not synchronously call the full island mesh factory');
assert.match(source, /function requestIslandCore\(k\)[\s\S]*?const core=mk\(k\)/, 'island core meshes must be built by the deferred queue');
assert.match(source, /window\.RAFT_ISLAND_STREAM=Object\.freeze/, 'island streaming API must be exposed');
assert.match(source, /window\.RAFT_ISLAND_STREAM\?\.request\(k\)/, 'visible islands must request their core meshes');
assert.match(html, /assets\/vendor\/babylon\.js[\s\S]*?babylon-native-runtime\.js[\s\S]*?raft\.js/, 'Babylon native runtime must remain the production renderer');
assert.doesNotMatch(html, /three\.r128|three\.min\.js/i, 'Three.js must not return to the production page');

console.log('PASS progressive save restore, streamed island cores, multiplayer queue and animated loading UI');
