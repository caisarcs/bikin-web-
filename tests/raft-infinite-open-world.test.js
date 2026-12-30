'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raft = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, '../index.js'), 'utf8');
const world = fs.readFileSync(path.join(__dirname, '../game/raft/js/open-world-generator-core.js'), 'utf8');
const facade = fs.readFileSync(path.join(__dirname, '../game/raft/js/island-world-core.js'), 'utf8');
const streaming = fs.readFileSync(path.join(__dirname, '../game/raft/js/open-world-streaming-core.js'), 'utf8');
const security = fs.readFileSync(path.join(__dirname, '../game/raft/js/multiplayer-security-core.js'), 'utf8');

assert.match(world, /function nearbyInfiniteIslands\(/, 'world core exposes coordinate-based island lookup');
assert.match(world, /function pairCell\(/, 'generated islands use stable coordinate IDs');
assert.match(world, /INFINITE_MAX_CELL = 1000000/, 'world has a broad numerical safety domain instead of a 16-island cap');
assert.match(world, /const ACTIVE_ISLAND_COUNT = 8/, 'eight story islands remain the campaign, separate from generated exploration');
assert.match(raft, /const ensureInfiniteIslands=\(\)=>openWorldStreaming\.update\(performance\.now\(\)\)/, 'runtime streams generated islands on demand');
assert.match(streaming, /world\.nearbyInfiniteIslands\(x, d, rangeX, rangeD, seed\)/, 'streaming queries only the nearby region');
assert.match(facade, /root\.RAFT_ISLAND_WORLD = api/);
assert.match(raft, /window\.RAFT_INFINITE_FOLIAGE=Object\.freeze/, 'streamed islands attach deterministic trees and flora');
assert.match(raft, /disposeInfiniteIsland/, 'distant generated islands are unloaded');
assert.match(raft, /Dunia terbuka · pulau procedural tanpa batas/, 'campaign completion enables free sailing');
assert.match(raft, /window\.RAFT_GET_ISLAND=getRuntimeIsland/, 'runtime islands are found by stable ID, not array index');
assert.match(server, /MPSEC\.validIslandPosition\(i, x, z\)/, 'server accepts any generated island ID that resolves safely');
assert.match(server, /IslandWorld\.treeLayout\(islandId\)/, 'server validates generated tree harvest slots');
assert.match(server, /IslandWorld\.floraLayout\(islandId\)/, 'server validates generated flora harvest slots');
assert.match(server, /\^\\d\{1,13\}:\\d\{1,5\}\$/, 'persisted harvest keys accept safe generated IDs');
assert.match(security, /if \(a\.infinite \|\| b\.infinite\) return true/, 'dynamic movement does not rely on a fixed island catalogue step');
assert.match(security, /Math\.abs\(island\.x - course\) <= island\.radius \+ margin/, 'island admission remains bounded to actual raft course');

const movementBranch = server.split("} else if (m.t === 'm')")[1]?.split("} else if (m.t === 'E')")[0] || '';
assert.ok(movementBranch.includes('validIslandPosition(i, x, z)'));
assert.ok(movementBranch.includes('validIslandTravelDistance(i, world.s.D'));
assert.ok(!/i\s*>=\s*ACTIVE_ISLAND_COUNT/.test(movementBranch), 'player location is not blocked by a fixed island count');

console.log('raft-infinite-open-world: PASS (streaming, stable IDs, vegetation, free sail and multiplayer authority wiring)');
