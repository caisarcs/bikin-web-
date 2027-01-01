'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Core = require('../game/raft/js/raft-island-test-core.js');
const Admin = require('../game/raft/js/raft-admin-core.js');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

// Selection must contain eight different island identities, even when the input repeats rows.
const rows = Array.from({ length: 24 }, (_, index) => ({ id: index % 12, name: `Island ${index % 12}` }));
const selected = Core.selectUnique(rows, 8, () => .37);
assert.equal(selected.length, 8);
assert.equal(new Set(selected.map(row => row.id)).size, 8);
assert.deepEqual(Core.selectUnique(rows.slice(0, 3), 8).length, 3, 'selection is bounded by available unique islands');
assert.deepEqual(Core.selectUnique(null, 8), []);
assert.deepEqual(Admin.parseChatCommand('/tes'), { type: 'island-showcase' });
assert.deepEqual(Admin.parseChatCommand(' /TES STOP '), { type: 'island-showcase-stop' });
assert.equal(Admin.parseChatCommand('/tes semua'), null, 'unsupported showcase arguments are rejected');

// Camera orbit completes one full revolution and remains above the island reference height.
const first = Core.orbitPose(180, 0, 0);
const last = Core.orbitPose(180, 1, 0);
assert.ok(Math.abs(first.x - last.x) < 1e-8);
assert.ok(Math.abs(first.z - last.z) < 1e-8);
assert.ok(first.height > 180 && first.radius > 180);
assert.ok(Core.orbitPose(180, .5).height > 180);

const tally = Core.summarize([
  { status: 'PASS' }, { status: 'WARNING' }, { status: 'FAIL' }, { status: 'unknown' }
]);
assert.deepEqual(tally, { pass: 1, warning: 2, fail: 1, total: 4 });

const admin = read('game/raft/js/raft-admin-core.js');
const server = read('index.js');
const client = read('game/raft/js/raft.js');
const startup = read('game/raft/js/startup-auth.js');
const html = read('game/raft/index.html');
const packageJson = JSON.parse(read('package.json'));
assert.match(admin, /command === '\/tes'.*island-showcase/);
assert.match(admin, /command === '\/tes stop'.*island-showcase-stop/);
assert.match(server, /if \(!AdminCore\.isAdmin\(c\)\) return tx\(c/);
assert.match(server, /action: 'test-start'/);
assert.match(server, /action: 'test-stop'/);
assert.ok(server.indexOf("if (!AdminCore.isAdmin(c))") < server.indexOf("command?.type === 'island-showcase'"), 'server validates admin before accepting showcase command');
assert.match(client, /activeIslandIndex=window\.RAFT_EXPLORATION\?\.getIsland\?\.\(\)/, 'ambient audio reads active island through public accessor, not private isl variable');
const ambientStart = client.indexOf('function updateAmbientAudio');
const ambientEnd = client.indexOf('const ROE=', ambientStart);
assert.ok(ambientStart >= 0 && ambientEnd > ambientStart, 'ambient audio function is located');
assert.doesNotMatch(client.slice(ambientStart, ambientEnd), /\bisl\b/, 'ambient audio no longer references private isl');
assert.match(client, /RAFT_HOOK_ROPE_DIAGNOSTICS=Object\.freeze/);
assert.match(client, /RAFT_HOOK_ROPE_CORE\?\.drawSegments\(T,S,rope,hand,_top,k\)/);
assert.match(client, /RAFT_ISLAND_TEST_ACCESS=Object\.freeze/);
assert.match(client, /selectUnique\(pool,8\)/);
assert.match(client, /elapsed>=20000/);
assert.match(client, /Math\.floor\(elapsed\/2500\)/);
assert.match(client, /orbitPose\(radius,local,slot\*\.61\)/);
assert.match(client, /raft-admin-island-showcase-clouds/);
assert.match(client, /cloudGroup\.position\.set\(cx,baseY\+radius\*1\.62,cz\)/, 'camera orbit runs through the island cloud layer');
assert.match(client, /socket\?\.readyState===1/, 'multiplayer diagnostic checks an open socket rather than a socket object');
assert.match(client, /event\.code==='Escape'/);
assert.match(client, /access\.restoreCreated\(createdIds\)/);
assert.match(client, /for\(const type of \['click','pointerdown','touchstart'\]\)/, 'gameplay interactions are blocked while showcase runs');
assert.match(client, /sky\.position\.copy\(C\.position\);W\.position\.set/, 'sky and ocean follow the showcase camera');
assert.match(client, /updateShadowAnchor\(C\.position\)/, 'directional shadow anchor follows the island showcase camera');
for (const name of ['Inventory & crafting','Building & konstruksi','Survival pemain','Fauna, AI & hiu','Goa & pertambangan','Flora & panen','Pelayaran & kapal','Item drop & pickup']) assert.ok(client.includes(name), 'admin diagnostics include '+name);
assert.match(client, /case 'AC':if\(m\.ok&&m\.action==='test-start'/);
assert.match(client, /window\.RAFT_ISLAND_SHOWCASE\.queueStory\(m\.s\)/);
assert.match(client, /const showcaseRunning=window\.RAFT_ISLAND_SHOWCASE\?\.isActive\?\.\(\)===true/);
assert.match(client, /q\.g\.visible=false/);
assert.match(client, /RAFT_TREE_SHOWCASE=Object\.freeze/ , 'showcase exposes a scoped tree-visibility override');
assert.match(client, /showcaseTreeIslands\.has\(state\.island\)/, 'tree chunk LOD bypasses frustum culling for the selected showcase island');
assert.match(client, /setIslandVisible\?\.\(current\.q\.index,true\)/, 'the current island enables its tree chunks during orbit');
assert.match(client, /RAFT_TREE_SHOWCASE\?\.clear\?\.\(\)/, 'tree visibility override is cleared when showcase restores gameplay');

assert.ok(startup.indexOf("'./js/raft-admin-core.js?v=f1210-admin-test-commands'") < startup.indexOf("'./js/raft.js?v="));
assert.ok(startup.indexOf("'./js/raft-island-test-core.js?v=f1210-admin-island-showcase'") < startup.indexOf("'./js/raft.js?v="));
assert.match(startup, /f1211=admin-island-showcase-vegetation-lod-fix/);
assert.match(html, /f1211=admin-island-showcase-vegetation-lod-fix/);
assert.match(packageJson.scripts.test, /raft-f1210-admin-island-showcase\.test\.js/);
console.log('raft-f1210-admin-island-showcase: PASS (8 unique islands, 20s/2.5s per island orbit, direct admin command parsing, server admin gating, restore, ambient scope, hook-rope diagnostics)');
