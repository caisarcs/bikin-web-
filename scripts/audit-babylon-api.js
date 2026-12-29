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
  if (/\.(?:color|diffuse|groundColor|emissiveColor|albedoColor)\.set\(\s*0x/i.test(source)) {
    throw new Error(`Hex integer passed to Babylon Color3.set(r,g,b) in active runtime: ${path.relative(root, file)}`);
  }
}
const raft = fs.readFileSync(path.join(raftDir, 'js/raft.js'), 'utf8');
const runtime = fs.readFileSync(path.join(raftDir, 'js/babylon-native-runtime.js'), 'utf8');
if (!/nativeRuntime\.createRenderer\(/.test(raft) || !/window\.RAFT_BABYLON_NATIVE/.test(raft)) throw new Error('raft.js does not create the native Babylon renderer');
if (/RAFT_BABYLON_RENDERER|RAFT_FORCE_THREE_RENDERER|\bTHREE\s*\./.test(raft)) throw new Error('Legacy renderer path remains in raft.js');
// Keep native Babylon light and Color3 APIs explicit. Three.js Color.set(hex)
// and Light.color are not valid Babylon 9.40 call sites.
if (/\b(?:sun|moon|hemi)\.color\b/.test(raft)) throw new Error('Three.js light.color access remains in active raft.js; use Babylon diffuse/groundColor');
if (/\.(?:color|diffuse|groundColor|emissiveColor|albedoColor)\.set\(\s*0x/i.test(raft)) throw new Error('Hex integer passed to Babylon Color3.set(r,g,b); convert with N.Color(hex) and copyFrom');
for (const [name, re] of [
  ['native directional diffuse update', /sun\.diffuse\.copyFromFloats\(/],
  ['native hemispheric diffuse update', /hemi\.diffuse\.copyFrom\(/],
  ['native hex fog conversion', /S\.fog\.color\.copyFrom\(N\.Color\(0x/],
  ['native hex build ghost conversion', /gm\.color\.copyFrom\(N\.Color\(/]
]) if (!re.test(raft)) throw new Error(`raft.js missing ${name}`);
for (const [name, re] of [
  ['light diffuse adapter', /DirectionalLight:function\(color,intensity\)[\s\S]*?l\.diffuse=toColor3\(B,color\)/],
  ['directional light matrix compatibility adapter', /l\.updateMatrixWorld=function\(force\)\{if\(typeof l\.computeWorldMatrix==='function'\)l\.computeWorldMatrix\(!!force\);return l;\}/],
  ['material color alias', /function aliasMaterial\([\s\S]*?color:\{configurable:true,get\(\)\{return m\.albedoColor\|\|m\.diffuseColor/],
  ['fog Color3 adapter', /const fog = \{ color:new B\.Color3/],
  ['camera world direction adapter', /camera\.getWorldDirection = function/],
  ['camera matrix update adapter', /camera\.updateMatrixWorld = function/],
  ['transform node parent/add adapter', /node\.add = function\(\.\.\.children\)/]
]) if (!re.test(runtime)) throw new Error(`Native runtime missing ${name}`);
if (!/define\(vp, 'distanceToSquared'[\s\S]*?dx \* dx \+ dy \* dy \+ dz \* dz/.test(runtime)) {
  throw new Error('Babylon Vector3 distanceToSquared adapter must calculate coordinate deltas directly');
}
if (!/define\(vp, 'distanceTo'[\s\S]*?Math\.sqrt\(this\.distanceToSquared\(v\)\)/.test(runtime)) {
  throw new Error('Babylon Vector3 distanceTo adapter must use the self-contained distanceToSquared implementation');
}
if (!/babylon-native-runtime\.js\?v=f1158-shadow-frustum-distance/.test(html)) {
  throw new Error('Babylon native runtime cache key is stale for F11.58 shadow frustum distance');
}
if (!/raft\.js\?v=f1158-coherent-atmosphere/.test(html)) {
  throw new Error('Raft gameplay cache key is stale for F11.58 atmosphere integration');
}
if (!/graphics-core\.js\?v=f1158-atmosphere-config-v4/.test(html) || !/graphics\.js\?v=f1158-atmosphere-ui/.test(html)) {
  throw new Error('Graphics atmosphere settings cache keys are stale for F11.58');
}
if (!/getShadowStats\(\)\{return \{[\s\S]*?distance:shadowCasterDistance/.test(runtime) || !/getShadowStats\(\)\{return \{[\s\S]*?lightFrustum:activeShadowLight\?\.shadowFrustumSize/.test(runtime)) {
  throw new Error('Shadow runtime must report the effective frustum/caster distance');
}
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
