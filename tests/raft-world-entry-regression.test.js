'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');

function between(source, start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `expected source range ${start}`);
  return source.slice(a, b);
}
const startGame = between(raft, 'function startGame(){', '// ===== SIMPAN / MUAT GAME =====');
assert.match(startGame, /RAFT_ITEM_TX&&window\.RAFT_ITEM_TX\.online&&window\.RAFT_ITEM_TX\.online\(\)/, 'online-only gate must still enforce server authority');
assert.match(startGame, /return false/, 'startGame must report when the multiplayer session is unavailable');
assert.match(startGame, /started=true[\s\S]*return true/, 'successful startup must be reported to its caller');

const loadGame = between(raft, 'function loadGame(sourceData){', 'function continueGame(){');
assert.match(loadGame, /sourceData&&typeof sourceData==='object'/, 'server-provided save state should be loaded without writing it over localStorage');
assert.match(loadGame, /for\(const key of \['cells','floors','decks','fences','props','items'\]\)/, 'world collections must be normalized before restore');
assert.match(loadGame, /catch\(e\)\{startupDiagnostics\?\.recordError\(e,'raft\.js:loadGame:restore'\);console\.error\('\[RAFT loadGame: restore\]'/, 'restore failures must be caught and reported');
assert.match(loadGame, /return false/, 'load failure must reach the entry controller');

const continueGame = between(raft, 'async function continueGame(){', 'async function pauseAction');
assert.match(continueGame, /if\(!startGameDeferred\(\)\)[\s\S]*?return false/, 'continue must not load a world after startup is rejected');
assert.match(continueGame, /await loadGameProgressive\(/, 'continue must restore saves progressively while loading');
assert.match(continueGame, /return true/, 'continue must report success only after the save has loaded');

const enter = between(raft, 'async function enter(m){', '// ----- monster -----');
assert.match(enter, /if\(!sock\|\|sock\.readyState!==1\)/, 'world entry must wait for an open WebSocket');
assert.match(enter, /if\(!startGameDeferred\(\)\)throw/, 'world entry must stop if online startup fails');
assert.match(enter, /if\(!await loadGameProgressive\(d,/, 'world entry must stop if the server world cannot be restored');
assert.match(enter, /pendingEntryMessages=worldEntryMessages\.splice\(0\)/, 'server deltas received during async restore must be replayed in order');
assert.doesNotMatch(enter, /localStorage\.setItem\(SAVE_KEY/, 'server join must not temporarily overwrite the player local save');
assert.match(enter, /P\.p\.set\(cen\.x,2\.5,cen\.z\)[\s\S]*ov\.remove\(\)[\s\S]*return true/, 'the world overlay is dismissed only after world state is loaded');
assert.match(enter, /catch\(e\)\{[\s\S]*joined=false[\s\S]*menu=true[\s\S]*ov\.style\.display='flex'/, 'failed entry must reset state and keep a visible retry overlay');

assert.match(server, /window\.RAFT_REQUIRE_ONLINE=true;window\.MP=1/, 'server route must inject the multiplayer mode gate');
assert.match(raft, /location\.host\+'\/game\/raft\//, 'client WebSocket must use the same allowed Raft route as the server');
console.log('raft-world-entry-regression: online gate, safe load, WebSocket entry and failure recovery PASS');
