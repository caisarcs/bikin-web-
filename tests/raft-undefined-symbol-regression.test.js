'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const raftPath = path.join(root, 'game/raft/js/raft.js');
const htmlPath = path.join(root, 'game/raft/index.html');
const source = fs.readFileSync(raftPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');

// The shark detail mesh must use the material declared in its constructor scope.
assert.match(source, /const lateral=new N\.Mesh\(new N\.TubeGeometry\([^;]+,gm2\)/);
assert.doesNotMatch(source, /\blineM\b/);

// The rendering singleton is published by graphics.js under window.RAFT.
assert.match(source, /const GFX=window\.RAFT\?\.graphics\|\|/);
assert.doesNotMatch(source, /\bRAFN\.graphics\b/);

// Desktop keeps the procedural water normal map; coarse/mobile renderers skip it and guard animation.
assert.match(source, /const nmT=COARSE\?null:\(\(\)=>/);
assert.match(source, /normalMap:nmT\|\|undefined/);
assert.match(source, /if\(nmT\)\{nmT\.offset\.x\+=dt/);
assert.doesNotMatch(source, /\bnmN\b/);

// Food categories are stored in CAT, not the never-declared CAN symbol.
assert.match(source, /CAT\.daging='c'/);
assert.doesNotMatch(source, /\bCAN\.daging\b/);

// The fauna factory needs a fallback accent for reptiles and marine creatures too.
assert.match(source, /const mat=\(color,roughness=\.82\)=>new N\.MeshStandardMaterial\(\{color,roughness\}\),accent=mat\(d\.accent\|\|0xc58b55\)/);

// Values that are used by later inline IIFEs must be explicitly exported.
assert.match(source, /window\.RAFT_OPEN_CHEST_REWARD=loot/);
assert.match(source, /window\.RAFT_OPEN_CHEST_REWARD\?\.\(n\.k,n\.ci\)/);
assert.match(source, /if\(state\.e\[idx\]\)return false;if\(!window\.RAFT_OPEN_CHEST_REWARD\?\.\(n\.k,n\.ci\)\)return false;state\.e\[idx\]=1/);
assert.match(source, /window\.RAFT_REMOTE_PLAYERS=RP/);
assert.match(source, /window\.RAFT_REMOTE_PLAYERS\|\|\{\}/);
const remoteAnimationBlock = source.slice(source.indexOf('/* 6) Animasi pemain lain'), source.indexOf('/* 7) Logika: simpan otomatis'));
assert.match(remoteAnimationBlock, /window\.RAFT_REMOTE_PLAYERS\|\|\{\}/);
assert.doesNotMatch(remoteAnimationBlock, /\bfor\(const k in RP\)/);

// Graphics must be initialized before the main scene script; no test-only NullEngine shim.
assert.ok(html.indexOf('./js/graphics.js') < html.indexOf('./js/raft.js?v=f1143-mobile-water-renderer'));
assert.doesNotMatch(html, /NullEngine-test|__raftCanvas/);

console.log('raft-undefined-symbol-regression: 15 pemeriksaan lulus');
