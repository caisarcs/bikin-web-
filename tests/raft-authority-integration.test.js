'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('game/raft/index.html');
const game = read('game/raft/js/raft.js');
const world = read('game/raft/js/f10.2-world.js');
const server = read('index.js');
const authority = read('game/raft/js/survival-authority-core.js');

assert.ok(html.indexOf('story-state-core.js') >= 0 && html.indexOf('story-state-core.js') < html.indexOf('raft.js?'),
  'story state helper loads before the Raft game runtime');
assert.match(game, /async function loadGameProgressive[\s\S]*?restoreWorldProgressive\(d,onProgress\)[\s\S]*?RAFT_STORY_SYNC\.restore\(d\.story\)/,
  'progressive restore restores story state after world data');
assert.match(game, /saveData=function\(\)\{const o=_sd\(\);o\.story=window\.RAFT_STORY_SYNC/,
  'local saves serialize the full 16-island story state');
assert.match(game, /case 'S':if\(joined\)applyStory\(m\.s\)/,
  'multiplayer story snapshots merge through the story state core');
assert.match(game, /if\(started\)\{joined=true;paused=false;menu=false;ov\.remove\(\);if\(m\.s&&typeof m\.s==='object'\)applyStory\(m\.s\);if\(Array\.isArray\(m\.e\)\)window\.RAFT_CACHE_SYNC\?\.apply\(m\.e\);if\(m\.me\?\.status&&typeof m\.me\.status==='object'\)/,
  'reconnecting clients merge server story/cache state and restore authoritative survival status');
assert.ok(game.includes('if(started&&!window.RAFT_ITEM_TX?.online()){const result=SURVIVAL.advance(st,dt'),
  'client survival simulation only runs offline');
assert.ok(world.includes('window.RAFT_ITEM_TX?.online()||now<lastPoisonAt)return'),
  'client does not apply poison-plant effects in online mode');
assert.match(server, /function tickAuthoritativeIslandHazard[\s\S]*?IslandWorld\.floraLayout\(island\.i\)[\s\S]*?world\.harvestedFlora/,
  'server checks deterministic, unharvested poison flora');
assert.match(server, /tickAuthoritativeIslandHazard\(c, now\)/,
  'accepted island position samples trigger server-side hazard checks');
assert.match(server, /SurvivalAuthority\.mergeSnapshot\(profile\.me, m\.me\)/,
  'periodic client snapshots cannot overwrite server survival status');
assert.match(server, /profile\.status\.hp > 0/,
  'death requests are rejected until authoritative server HP reaches zero');
assert.ok(server.includes('function rejectDeath(c, player, message) {')
  && server.includes('...(ledger?.state ? { inventoryState: ledger.state, revision: ledger.state.revision } : {})')
  && server.includes('...(profile?.durability ? { durability: profile.durability } : {})')
  && server.includes('...(profile?.gear ? { gear: profile.gear } : {})'),
  'all rejected optimistic death requests restore authoritative inventory, gear and durability');
assert.ok(server.includes('if (now - (c.deathAt || 0) < 2500) return rejectDeath'),
  'death cooldown rejection also returns the authoritative player state');
assert.match(authority, /perbanherbal[\s\S]*?next\.venom = itemId === 'perbanherbal' \? 0/,
  'canonical herbal bandage consumption clears venom on server');
assert.match(server, /if \(request\.itemId === 'perbanherbal'\) \{ c\.venomUntil = 0/,
  'herbal bandage terminates server venom timer');

console.log('raft-authority-integration: 16-island story persistence, server survival authority, poison hazard and herbal cleanse PASS');
