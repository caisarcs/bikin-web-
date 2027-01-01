'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const raft = read('game/raft/js/raft.js');
const startup = read('game/raft/js/startup-auth.js');
const navigation = read('game/raft/js/navigation-core.js');
const server = read('index.js');
const security = read('game/raft/js/multiplayer-security-core.js');
const moduleCore = require('../game/raft/js/vessel-navigation-core.js');
const MPSEC = require('../game/raft/js/multiplayer-security-core.js');

const modules = Array.from(startup.matchAll(/["'](\.\/js\/[^"']+)["']/g), match => match[1]);
assert.ok(modules.indexOf('./js/vessel-navigation-core.js?v=f1167-vessel-helm-wind-engine') < modules.indexOf('./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'),
  'vessel navigation core loads before the game runtime');
assert.match(raft, /D:0,i:0,r:\[\],cut:\[\],e:\[\],pc:\{\},X:0,H:0,rd:0,tr:\.5,th:1,rv:2/);
assert.match(raft, /navCore\?\.advance\(/, 'route simulation uses the vessel physics core');
assert.match(raft, /SG\.X=window\.RAFT_NAV_CORE\.courseX\(SG\.X\+vessel\.dx\)/, 'vessel moves along world X');
assert.match(raft, /const nextD=SG\.D\+vessel\.dd;SG\.D=Math\.max\(-limit,Math\.min\(limit,blocker\?Math\.min\(blocker\.progress,nextD\):nextD\)\)/, 'vessel can travel both directions but cannot pass a story island before docking');
assert.match(raft, /window\.RAFT_NAV=Object\.freeze\([\s\S]*setRudder,setTrim,setThrottle/);
assert.match(raft, /Kemudi kiri[\s\S]*Trim layar −[\s\S]*Throttle mesin \+/);
assert.match(raft, /H:window\.RAFT_VESSEL_NAV\?\.heading\(SGX\.H\)/, 'network snapshots include vessel heading');
assert.match(raft, /tr:SGX\.tr\?\?\.5,th:SGX\.th\?\?1/, 'network snapshots include sail trim and throttle');
assert.match(raft, /SG\.H=window\.RAFT_VESSEL_NAV\?\.heading\(d&&Number\.isFinite\(d\.H\)\?d\.H:0\)/, 'older saves receive a safe default heading');
assert.match(navigation, /z:-\(Number\.isFinite\(d\)\?Math\.max\(-MAX_COURSE/,
  'floating origin supports signed world coordinates');
assert.match(security, /value\.D >= -MAX_WORLD_DISTANCE/);
assert.match(security, /value\.H === undefined/);
assert.match(security, /value\.rd === undefined/);
assert.match(security, /value\.tr === undefined/);
assert.match(security, /value\.th === undefined/);
assert.match(server, /VesselSimulation\.step\(world\.s, input, elapsed, world\.w/, 'server ticks vessel physics from server-held navigation input');
assert.match(server, /m\.t === 'N'[\s\S]*?host !== c[\s\S]*?VesselSimulation\.cleanInput\(m\.v\)/, 'only the current host can submit bounded navigation input');
assert.match(server, /m\.t === 'S'[\s\S]*?metadata cerita saja; koordinat kapal tidak pernah diterima dari client/, 'story snapshots no longer own vessel coordinates');
assert.doesNotMatch(server.match(/m\.t === 'S'[\s\S]*?else if \(m\.t === 'P'\)/)?.[0] || '', /m\.s\.X|m\.s\.D|m\.s\.H/, 'host story metadata cannot overwrite server-computed position or heading');

assert.equal(MPSEC.validStory({ D: -100, i: 0, r: [], X: 4, H: Math.PI, rd: -1, tr: 1, th: 0, rv: 2 }), true,
  'signed world route and bounded navigation controls validate');
assert.equal(MPSEC.validStory({ D: 0, i: 0, r: [], H: 20, rv: 2 }), false, 'heading outside safe range is rejected');
assert.equal(MPSEC.validStory({ D: 0, i: 0, r: [], rd: 2, rv: 2 }), false, 'rudder outside safe range is rejected');
assert.equal(MPSEC.validStory({ D: 0, i: 0, r: [], tr: 2, rv: 2 }), false, 'sail trim outside safe range is rejected');
assert.equal(MPSEC.validStory({ D: 0, i: 0, r: [], th: -1, rv: 2 }), false, 'engine throttle outside safe range is rejected');
assert.equal(MPSEC.validVesselTravel({ D: 0, X: 0 }, { D: 8, X: 0 }, 500, 18, 4), true);
assert.equal(MPSEC.validVesselTravel({ D: 0, X: 0 }, { D: 100, X: 0 }, 500, 18, 4), false,
  'server rejects a route teleport beyond the speed envelope');
assert.equal(MPSEC.validVesselTravel({ D: 0, X: 0 }, { D: 0, X: 100 }, 500, 18, 4), false,
  'server checks lateral travel as well as forward progress');
assert.ok(Math.abs(moduleCore.courseTo(0, 0, 0, -100) + Math.PI) < 1e-9, 'southbound target is normalized');
console.log('raft-f1167-vessel-navigation: PASS (27 assertions; UI, persistence, multiplayer and server validation)');
