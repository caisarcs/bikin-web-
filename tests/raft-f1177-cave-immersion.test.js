'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const World = require('../game/raft/js/island-world-core.js');
const Cave = require('../game/raft/js/cave-mining-core.js');

const samples = {};
for (let island = 0; island < 1000; island++) {
  const cave = World.caveLayout(island)[0];
  if (cave && !samples[cave.type]) samples[cave.type] = { island, cave };
}
for (const type of ['sea-cave', 'stone-cave', 'ice-cave']) {
  assert.ok(samples[type], `procedural generation should include ${type}`);
  const { island, cave } = samples[type];
  const room = Cave.roomLayout(cave);
  assert.ok(room, 'room layout exists');
  assert.ok(Cave.isInsideRoom(island, cave.id, room.exitPoint.x, room.exitPoint.y, room.exitPoint.z),
    'ladder landing is within the underground room');
  assert.equal(Cave.canExitAt(island, cave.id, room.exitPoint.x, room.exitPoint.y, room.exitPoint.z), true,
    'player can exit from the ladder landing');
  assert.equal(Cave.canExitAt(island, cave.id, room.entry.x, room.entry.y, room.entry.z), false,
    'entry spawn is not an anywhere-exit point');
  assert.equal(Cave.isInsideRoom(island, cave.id, cave.x, cave.y, cave.z), false,
    'surface entrance remains outside the chamber');
  for (const node of Cave.nodeLayout(island, cave)) {
    assert.equal(Cave.isNearNode(island, cave.id, node.id, room.exitPoint.x, room.exitPoint.y, room.exitPoint.z, 4.5), false,
      'ladder landing must not overlap an ore vein');
  }
}
assert.equal(Cave.miningCooldownRemaining(undefined, 1000), 0, 'first mining swing is ready');
assert.equal(Cave.miningCooldownRemaining(1000, 1200), 230, 'server cooldown rejects rapid consecutive swings');
assert.equal(Cave.miningCooldownRemaining(1000, 1430), 0, 'server cooldown expires at its boundary');
assert.equal(Cave.miningCooldownRemaining(1200, 1000), Cave.MINING_COOLDOWN_MS, 'backward clock movement cannot bypass cooldown');

const sea = Cave.nodeLayout(samples['sea-cave'].island, samples['sea-cave'].cave).map(node => node.itemId);
const stone = Cave.nodeLayout(samples['stone-cave'].island, samples['stone-cave'].cave).map(node => node.itemId);
const ice = Cave.nodeLayout(samples['ice-cave'].island, samples['ice-cave'].cave).map(node => node.itemId);
assert.deepEqual(sea, stone, 'existing sea/stone cave vein rewards remain compatible with F11.76 saves');
assert.notDeepEqual(ice, sea, 'ice caves keep their legacy iron-rich ore profile');

const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
assert.match(raft, /new T\.TubeGeometry\(shaftCurve,18,room\.shaftRadius,8,false\)/, 'deep chamber has a modeled passage toward the surface');
assert.match(raft, /new T\.InstancedMesh\(new T\.BoxGeometry\(1\.25,\.13,\.16\),ladderWood,rungCount\)/, 'surface passage has a low-draw-call ladder');
assert.match(raft, /Core\.canExitAt\(active\.island,active\.cave\.id/, 'exit interaction checks the ladder landing');
assert.match(raft, /raftCaveInfo/, 'cave HUD shows the currently targeted ore and its damage progress');
assert.match(raft, /nextCaveMineAt/, 'client mining controls have a swing cooldown');
assert.match(raft, /new T\.Raycaster\(\).*miningCenter/s, 'mining raycaster is reused instead of allocated for each HUD refresh');
assert.match(server, /CaveCore\.miningCooldownRemaining\(c\.lastCaveMineAt, now\)/, 'server enforces a per-player mining cooldown');
assert.match(server, /c\.lastCaveMineAt = now/, 'successful mining swings update the server cooldown');
assert.match(startup, /cave-mining-core\.js\?v=f1177-cave-immersive-tunnel/, 'cave core cache key is refreshed');
assert.match(startup, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/, 'main runtime cache key is refreshed');
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/, 'bootstrap cache key is refreshed');

console.log(`raft-f1177-cave-immersion: PASS (cave types=${Object.keys(samples).length}, cooldown=${Cave.MINING_COOLDOWN_MS}ms)`);
