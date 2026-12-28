const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const vegetationStart = source.indexOf('/* 3) Vegetasi progresif:');
const vegetationEnd = source.indexOf('/* 4) Peti pulau:', vegetationStart);
assert.ok(vegetationStart >= 0 && vegetationEnd > vegetationStart, 'progressive vegetation module must exist');
const vegetation = source.slice(vegetationStart, vegetationEnd);

assert.match(vegetation, /treeLayouts=islands\.map\(\(q,k\)=>world\.treeLayout\(k\)\)/, 'tree layouts should be prepared as light metadata');
assert.match(vegetation, /floraLayouts=islands\.map\(\(q,k\)=>world\.floraLayout\(k\)\)/, 'flora layouts should be prepared as light metadata');
assert.match(vegetation, /const trunkGeo=new N\.CylinderGeometry\([\s\S]*?leafGeo=new N\.PlaneGeometry/, 'tree geometry should be shared');
assert.match(vegetation, /function pump\(\)[\s\S]*?done<2[\s\S]*?performance\.now\(\)-startAt\)<3\.5/, 'vegetation should use a small per-frame build budget');
assert.match(vegetation, /requestIsland:queueIsland/, 'vegetation streaming API should be exposed');
assert.match(vegetation, /new N\.Mesh\(trunkGeo,trunkMat\)/, 'tree meshes should be created by queued tasks');
assert.match(vegetation, /new N\.Mesh\(floraGeo\.leaf,m\)/, 'flora meshes should use shared geometry');
assert.match(vegetation, /get plants\(\)\{return FLORA\}/, 'flora consumers should see the live built-plant list');
assert.match(source, /window\.RAFT_VEGETATION\?\.requestIsland\(k\)/, 'nearby islands should request vegetation lazily');

const mobStart = source.indexOf('const mobBuildQueue=[];');
const mobEnd = source.indexOf('// ----- pesan dari server -----', mobStart);
assert.ok(mobStart >= 0 && mobEnd > mobStart, 'mob render queue should exist');
const mob = source.slice(mobStart, mobEnd);
assert.match(mob, /mobBuildQueue\.push\(/, 'mob models should be queued');
assert.match(mob, /if\(near&&!o\.g&&!o\.pending\)/, 'mob queue should prevent duplicate model creation');
assert.match(mob, /row\.g=mk\(row\.ty\)/, 'queued mob model should be created in its scheduled task');
assert.match(mob, /mobBuildEpoch\+\+;mobBuildQueue\.length=0/, 'mob queue should be cancelled on island changes');
assert.doesNotMatch(mob, /if\(near&&!o\.g\)\{o\.g=mk\(/, 'mob sync must not create all nearby models synchronously');

console.log('PASS progressive Raft world streaming: vegetation and fauna models are built incrementally');
