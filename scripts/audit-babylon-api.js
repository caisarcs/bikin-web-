'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const raftDir = path.join(root, 'game/raft');
const html = fs.readFileSync(path.join(raftDir, 'index.html'), 'utf8');
const required = [
  ['Babylon 9.40.0 local runtime', /\.\/assets\/vendor\/babylon\.js/],
  ['Babylon native runtime script', /\.\/js\/babylon-native-runtime\.js/],
  ['Raft entry script', /\.\/js\/raft\.js/],
  ['F10.2 world gameplay extension', /\.\/js\/f10\.2-world\.js/]
];
for (const [name, re] of required) {
  if (!re.test(html)) throw new Error(`Missing ${name} in game/raft/index.html`);
}
const localBabylon = path.join(raftDir, 'assets/vendor/babylon.js');
if (!fs.existsSync(localBabylon)) throw new Error('Missing local Babylon.js runtime asset');
const localBabylonHeader = fs.readFileSync(localBabylon, 'utf8').slice(0, 2_000_000);
if (!/_CdnVersion="9\.40\.0"/.test(localBabylonHeader)) throw new Error('Local Babylon.js bundle version is not 9.40.0');
const forbiddenHtml = [/three(?:\.r128)?\.min\.js/i, /three-fallback\.js/i, /babylon-renderer-bridge\.js/i, /RAFT_FORCE_THREE_RENDERER/i];
for (const re of forbiddenHtml) if (re.test(html)) throw new Error(`Legacy Three.js runtime reference remains in index.html: ${re}`);
const scriptPaths = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)]
  .map(m => m[1])
  .filter(src => src.startsWith('./') && src.split('?')[0].endsWith('.js') && !src.startsWith('./assets/vendor/'))
  .map(src => path.resolve(raftDir, src.split('?')[0]));
for (const file of scriptPaths) {
  if (!fs.existsSync(file)) throw new Error(`Missing runtime script ${path.relative(root, file)}`);
  const source = fs.readFileSync(file, 'utf8');
  if (/\bwindow\.THREE\b|\bTHREE\s*\.|\bnew\s+THREE\b/.test(source)) {
    throw new Error(`Three.js namespace use in active runtime: ${path.relative(root, file)}`);
  }
}
const raft = fs.readFileSync(path.join(raftDir, 'js/raft.js'), 'utf8');
if (!/nativeRuntime\.createRenderer\(/.test(raft) || !/window\.RAFT_BABYLON_NATIVE/.test(raft)) throw new Error('raft.js does not create the native Babylon renderer');
if (/RAFT_BABYLON_RENDERER|RAFT_FORCE_THREE_RENDERER|\bTHREE\s*\./.test(raft)) throw new Error('Legacy renderer path remains in raft.js');
const runtime = fs.readFileSync(path.join(raftDir, 'js/babylon-native-runtime.js'), 'utf8');
for (const [name, re] of [
  ['BABYLON Engine', /new B\.Engine\(/], ['BABYLON Scene', /new B\.Scene\(/],
  ['BABYLON Mesh', /new B\.Mesh\(/], ['BABYLON VertexData', /new B\.VertexData\(/],
  ['BABYLON PBRMaterial', /new B\.PBRMaterial\(/], ['BABYLON ShadowGenerator', /new B\.ShadowGenerator\(/],
  ['BABYLON ReflectionProbe', /new B\.ReflectionProbe\(/], ['BABYLON ShaderMaterial', /new B\.ShaderMaterial\(/]
]) if (!re.test(runtime)) throw new Error(`Native runtime missing ${name}`);
if (/\bTHREE\s*\.|window\.THREE|three\.r128|WebGLRenderer/.test(runtime)) throw new Error('Three.js API/runtime found in Babylon native runtime');
const rollback = path.join(root, 'backup/F11.21-threejs-rollback');
if (!fs.existsSync(rollback)) throw new Error('Historical Three.js rollback files were not preserved');
process.stdout.write(`Babylon native audit: ${scriptPaths.length} production JS scripts inspected; no Three.js runtime, namespace, bridge or fallback is loaded.\n`);
