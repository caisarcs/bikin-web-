'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Core = require('../game/raft/js/building-approval-core.js');
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('✓ ' + name); };
const base = { cells: ['0,0'], floors: [], decks: [], fences: [], props: [], rg: {} };
const target = { i: 1, j: 0, k: '1,0', key: '1,0', level: 0, pos: [3, 0, 0], rot: 0, ax: 1, dx: 1, dz: 0, o: { hx: .8, hz: .55 } };
check('foundation snapshot adds cell without mutating original', () => {
  const next = Core.addPlacement(base, target, 0);
  assert.deepEqual(next.cells, ['0,0', '1,0']); assert.deepEqual(base.cells, ['0,0']);
});
check('edge building snapshot serializes wall fence', () => {
  const next = Core.addPlacement(base, target, 3);
  assert.equal(next.fences.length, 1); assert.equal(next.fences[0].t, 3); assert.equal(next.fences[0].k, target.key);
});
check('floor and deck placement snapshot uses existing world schema', () => {
  assert.deepEqual(Core.addPlacement(base, target, 8).floors, ['1,0']);
  const upper = Core.addPlacement(base, { ...target, level: 1 }, 8);
  assert.deepEqual(upper.decks, [{ k: '1,0', level: 2 }]);
});
check('pillar and station placement snapshots keep collision footprint', () => {
  const pillar = Core.addPlacement(base, target, 6);
  assert.equal(pillar.props[0].key, target.key); assert.equal(pillar.props[0].hx, .22);
  const station = Core.addPlacement(base, { ...target, o: { hx: .8, hz: .55 } }, 13);
  assert.deepEqual(station.props[0].storage, {}); assert.equal(station.props[0].t, 13);
});
check('invalid and duplicate placements are rejected', () => {
  assert.equal(Core.addPlacement(base, target, 99), null);
  assert.equal(Core.addPlacement(base, { ...target, k: '0,0', i: 0 }, 0), null);
  assert.equal(Core.addPlacement(base, { ...target, pos: [NaN, 0, 0] }, 0), null);
});
check('all other connected players must approve', () => {
  let p = Core.createProposal({ token: 1, requesterId: 10, voters: [10, 11, 12], snapshot: base, base: 4, createdAt: 100 });
  let result = Core.recordVote(p, 11, true, 101); p = result.proposal;
  assert.equal(result.status, 'pending');
  result = Core.recordVote(p, 12, true, 102);
  assert.equal(result.status, 'approved');
});
check('first rejection rejects proposal', () => {
  const p = Core.createProposal({ token: 2, requesterId: 10, voters: [11, 12], snapshot: base, base: 4, createdAt: 100 });
  assert.equal(Core.recordVote(p, 11, false, 101).status, 'rejected');
});
check('non-voters and duplicate votes cannot approve', () => {
  const p = Core.createProposal({ token: 3, requesterId: 10, voters: [11], snapshot: base, base: 4, createdAt: 100 });
  assert.equal(Core.recordVote(p, 10, true, 101).reason, 'not-a-voter');
  const yes = Core.recordVote(p, 11, true, 101);
  assert.equal(Core.recordVote(yes.proposal, 11, true, 102).reason, 'proposal-not-pending');
});
check('proposal times out and disconnect cancels pending participants', () => {
  const p = Core.createProposal({ token: 4, requesterId: 10, voters: [11, 12], snapshot: base, base: 4, createdAt: 100, ttl: 50 });
  assert.equal(Core.isExpired(p, 150), true);
  assert.equal(Core.cancelForDisconnect(p, 12), true);
  assert.equal(Core.cancelForDisconnect(p, 99), false);
});
check('solo player proposal is immediately ready', () => {
  const p = Core.createProposal({ token: 5, requesterId: 10, voters: [], snapshot: base, base: 4, createdAt: 100 });
  assert.equal(p.status, 'ready');
});
const game = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, '../index.js'), 'utf8');
check('multiplayer placement asks server before local material consumption', () => {
  const body = game.slice(game.indexOf('function place(){'), game.indexOf('function toggleDemolitionMode'));
  assert.ok(body.indexOf('RAFT_MP_BUILD_REQUEST') >= 0);
  assert.ok(body.indexOf('RAFT_MP_BUILD_REQUEST') < body.indexOf('pay(B[bt].c)'));
});
check('hammer build packet commits directly through server authority without player votes', () => {
  const start = server.indexOf("} else if (m.t === 'BP')");
  const end = server.indexOf("} else if (m.t === 'BV')", start);
  const branch = server.slice(start, end);
  assert.match(branch, /m\.base !== world\.rev/, 'stale world revisions are rejected');
  assert.match(branch, /okRaft\(m\.w\)/, 'server validates the raft snapshot');
  assert.match(branch, /acceptWorld\(c, m\.w, c\.uid\)/, 'server validates materials and commits the build immediately');
  assert.match(branch, /status: accepted \? 'accepted' : 'rejected'/);
  assert.doesNotMatch(branch, /createProposal|voters|pendingBuildProposals|t: 'BR'/, 'new builds do not open an approval proposal');
});
console.log(`building-approval-core: ${passed} checks passed`);
