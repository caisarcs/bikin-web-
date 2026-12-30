'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const shaderPath = 'game/raft/shaders/sky.js';
assert.ok(fs.existsSync(shaderPath), 'file shader langit terpisah tersedia');
const source = fs.readFileSync(shaderPath, 'utf8');
assert.doesNotMatch(source, /\$\{/, 'file shader tidak memakai interpolasi template literal');

const window = {};
vm.runInNewContext(source, { window }, { filename: shaderPath });
assert.ok(window.RAFT_SHADERS, 'registry global dibuat');
assert.equal(typeof window.RAFT_SHADERS['sky.vert'], 'string', 'vertex shader didaftarkan');
assert.equal(typeof window.RAFT_SHADERS['sky.frag'], 'string', 'fragment shader didaftarkan');
assert.match(window.RAFT_SHADERS['sky.vert'], /void\s+main\s*\(/);
assert.match(window.RAFT_SHADERS['sky.frag'], /#if\s+RAFT_SKY_LOW\s*==\s*1/);
assert.match(window.RAFT_SHADERS['sky.frag'], /#define|FBN/);
assert.match(window.RAFT_SHADERS['sky.frag'], /for\s*\(\s*int\s+i\s*=\s*0\s*;\s*i\s*<\s*FBN\s*;/);
assert.doesNotMatch(window.RAFT_SHADERS['sky.frag'], /\$\{/);

const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const shaderTag = startup.indexOf("'./shaders/sky.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles'");
const raftTag = startup.indexOf("'./js/raft.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles'");
assert.ok(shaderTag >= 0 && raftTag > shaderTag, 'shader dimuat berurutan setelah autentikasi dan sebelum js/raft.js');

const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
assert.match(raft, /skyShaders\[['"]sky\.vert['"]\]/);
assert.match(raft, /skyShaders\[['"]sky\.frag['"]\]/);
assert.match(raft, /const skyShaders=window\.RAFT_SHADERS/);
assert.match(raft, /defines\s*:/);
assert.doesNotMatch(raft, /for\s*\(int\s+i=0;i<\$\{FBN\}/, 'GLSL lama dengan interpolasi tidak tersisa di raft.js');

console.log('raft-shader-registry: registrasi, GLSL tanpa interpolasi, define kualitas, dan urutan pemuatan lulus');
