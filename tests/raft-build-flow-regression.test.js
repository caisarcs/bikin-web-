'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const client = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');

// Any valid raft snapshot is sent directly through server validation and charged
// to the player who submitted it; host/player confirmation is no longer required.
const worldHandlerStart = server.indexOf("} else if (m.t === 'W')");
const worldHandlerEnd = server.indexOf("} else if (m.t === 'S')", worldHandlerStart);
assert.ok(worldHandlerStart >= 0 && worldHandlerEnd > worldHandlerStart, 'server world snapshot handler exists');
const worldHandler = server.slice(worldHandlerStart, worldHandlerEnd);
assert.match(worldHandler, /if \(!okRaft\(m\.w\)\) return sendWorldCorrection\(c/);
assert.match(worldHandler, /if \(m\.base !== world\.rev\) return sendWorldCorrection\(c\)/);
assert.match(worldHandler, /acceptWorld\(c, m\.w, c\.uid\)/, 'server auto-accepts validated changes under submitting player inventory');
assert.doesNotMatch(server, /pendingWorldProposals|nextWorldProposal/, 'host approval queue removed');
assert.doesNotMatch(worldHandler, /getHost\(\)|t: 'WP'|m\.proposal/, 'world building no longer waits for host approval');

// A correction must restore server inventory as well as world state after a
// stale/invalid proposal, so optimistic local material deductions cannot stick.
assert.match(server, /inventoryState: ledger \? ledger\.state : null/);
assert.match(client, /case 'WR':[\s\S]*?applyServerInventory\(m\);if\(m\.w\)applyWorld\(m\.w\)/);

// Rebuilding the scene after a server snapshot must keep hammer mode, selected
// build item and demolition mode, and recreate the preview/grid objects.
const restoreStart = client.indexOf('function restoreWorld(d){');
const restoreEnd = client.indexOf('\nfunction loadGame(){', restoreStart);
assert.ok(restoreStart >= 0 && restoreEnd > restoreStart, 'world restore function exists');
const restoreWorld = client.slice(restoreStart, restoreEnd);
assert.doesNotMatch(restoreWorld, /bm\s*=\s*false/, 'server sync must not switch off build mode');
assert.match(restoreWorld, /if\(bm\)\{setGhost\(\);if\(gh\)gh\.visible=!demolitionMode;gridRef\(\)/);
assert.match(restoreWorld, /\$\('bb'\)\.style\.display='flex'/, 'build palette remains visible after server sync');
assert.match(restoreWorld, /\$\('bBuild'\)\.classList\.add\('on'\)/, 'hammer toggle remains active after server sync');

// Legacy clients can harmlessly ignore an old proposal message, but the new
// server never emits one.
assert.match(client, /case 'WP':break/);
console.log('raft-build-flow-regression: server auto-approval, authoritative inventory rollback, hammer preview persistence PASS');
