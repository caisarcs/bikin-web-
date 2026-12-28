const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');

assert.match(source, /const SN=ST\.map\(row=>row\.slice\(\)\);[\s\S]*?EXTRA\.forEach\(q=>SN\.push/, 'story island catalogue must be initialized before appending extra islands');
assert.match(source, /const IS=SN\.map\([\s\S]*?biome:MAP\[i\]\?\.biome\|\|'tropical'/, 'island descriptors must use the complete catalogue and safe biome lookup');
assert.match(source, /waitFor\(k,timeoutMs=3000\)[\s\S]*?performance\.now\(\)-started[\s\S]*?finish\(false\)/, 'island wait must have a finite timeout');
assert.match(source, /q\.coreFailed=true;q\.coreError=String\(/, 'mesh build errors must be recorded instead of causing infinite retries');
assert.match(source, /async function waitForInitialWorld\([\s\S]*?await stream\.waitFor\(index,3000\)[\s\S]*?return ready/, 'initial world entry must continue when optional island streaming is delayed');
assert.match(source, /for\(let k=0;k<SN\.length;k\+\+\)\{const row=SN\[k\]/, 'map rendering must support extra islands without indexing beyond story metadata');
assert.match(html, /raft\.js\?v=f1134-startup-undefined-symbol-fix/, 'browser cache must be invalidated for the startup hotfix');
console.log('PASS island catalogue declaration, bounded stream wait, mesh error handling and extra-island map bounds');
