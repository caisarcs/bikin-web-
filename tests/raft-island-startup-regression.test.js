const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');

assert.match(source, /const SN=ST\.map\(row=>row\.slice\(\)\);[\s\S]*?EXTRA\.forEach\(q=>SN\.push/, 'story island catalogue must be initialized before appending extra islands');
assert.match(source, /const IS=SN\.map\([\s\S]*?biome:MAP\[i\]\?\.biome\|\|'tropical'/, 'island descriptors must use the complete catalogue and safe biome lookup');
assert.match(source, /waitFor\(k,timeoutMs=3000\)[\s\S]*?if\(!q\)\{finish\(false\);return\}[\s\S]*?performance\.now\(\)-started[\s\S]*?finish\(false\)/, 'island wait must reject missing islands and have a finite timeout');
assert.match(source, /q\.coreFailed=true;q\.coreError=String\(/, 'mesh build errors must be recorded instead of causing infinite retries');
assert.match(source, /stats\(\)\{return\{built:IS\.filter\(q=>q\.coreBuilt\)\.length,failed:IS\.filter\(q=>q\.coreFailed\)\.length,errors:/, 'island stream diagnostics must identify failed island indexes and errors');
assert.match(source, /async function waitForInitialWorld\([\s\S]*?await stream\.waitFor\(index,20000\)[\s\S]*?if\(!ready\)[\s\S]*?throw new Error/, 'game entry must reject when the required initial island did not build');
assert.match(source, /async function confirmGameReady\([\s\S]*?R\.getStats\(\)\.renderFrame[\s\S]*?Babylon scene tidak berhasil menyelesaikan frame render/, 'GAME_READY must wait for a rendered Babylon frame after initial island construction');
const startupEntry = source.slice(source.indexOf('async function startNewGame'), source.indexOf('function mconf'));
assert.doesNotMatch(startupEntry, /worldLoading\.update\((?:76|88|100),/, 'startup loading percentages must not use hard-coded completion claims');
assert.match(source, /for\(let k=0;k<SN\.length;k\+\+\)\{const row=SN\[k\]/, 'map rendering must support extra islands without indexing beyond story metadata');
assert.match(html, /raft\.js\?v=f1156-world-space-hook-rope-ocean-glint-honey-deck/, 'browser cache must be invalidated for startup diagnostics and strict island readiness');
console.log('PASS island catalogue declaration, bounded stream wait, mesh error handling and extra-island map bounds');
