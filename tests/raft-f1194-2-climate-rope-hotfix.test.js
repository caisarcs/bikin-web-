'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const THREE = require('../game/raft/assets/vendor/three.r128.min.js');

const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const ropeCore = fs.readFileSync('game/raft/js/hook-rope-core.js', 'utf8');
const html = fs.readFileSync('game/raft/index.html', 'utf8');

// The climate sampler is private to the navigation IIFE. The render loop must use
// the deliberately published, narrow API instead of an out-of-scope identifier.
assert.match(raft, /window\.RAFT_BIOME_TRANSITION_CLIMATE=Object\.freeze\(\{sample:sampleLocalBiomeTransitionClimate\}\)/);
assert.match(raft, /const biomeClimate=window\.RAFT_BIOME_TRANSITION_CLIMATE\?\.sample\?\.\(tm\)\|\|null/);
assert.doesNotMatch(raft, /const biomeClimate=sampleLocalBiomeTransitionClimate\(tm\)/);

const climateStart = raft.indexOf('const IWC=window.RAFT_ISLAND_WORLD;');
const climateEnd = raft.indexOf("if(!IWC)throw new Error('Generator pulau F8 tidak dimuat');", climateStart);
assert.ok(climateStart >= 0 && climateEnd > climateStart, 'climate sampler setup remains in the navigation IIFE');
const climateSetup = raft.slice(climateStart, climateEnd);
let sampleCalls = 0;
const sampledClimate = { weather: { fog: 0.82, wind: 1.35 }, biome: 'mangrove' };
const sandbox = {
  window: {
    RAFT_ISLAND_WORLD: {
      BIOME_BLEND_VERSION: 2,
      biomeFieldSample(index, x, z) {
        sampleCalls++;
        return { ...sampledClimate, island: index, x, z };
      }
    },
    ISX: [{ index: 7, R: 80, g: { visible: true, position: { x: 10, z: 20 } } }]
  },
  P: { p: { x: 15, z: 28 } }
};
const sampled = vm.runInNewContext(`(()=>{${climateSetup};return window.RAFT_BIOME_TRANSITION_CLIMATE.sample(1)})()`, sandbox);
assert.equal(sampled.island, 7);
assert.equal(sampled.x, 5);
assert.equal(sampled.z, 8);
assert.deepEqual({ fog: sampled.weather.fog, wind: sampled.weather.wind }, { fog: .82, wind: 1.35 });
const cached = vm.runInNewContext('window.RAFT_BIOME_TRANSITION_CLIMATE.sample(1.2)', sandbox);
assert.equal(cached.island, 7);
assert.equal(sampleCalls, 1, 'local climate sampling remains throttled by the existing cache cadence');

// The hook eye is a real attachment object and the rope uses a dedicated
// world-space solver rather than adding camera-world vectors to arm-local positions.
assert.match(raft, /const ropeHandAnchor=new T\.Object3D\(\);ropeHandAnchor\.name='raftHookRopeHandAnchor'/);
assert.match(raft, /hookRopeEyeAnchor\.name='raftHookRopeEyeAnchor'/);
assert.match(raft, /RAFT_HOOK_ROPE_CORE\?\.attachHeldHook\(T,arm,C,ropeHandAnchor,hk,hookRopeEyeAnchor,aim/);
assert.match(raft, /RAFT_HOOK_ROPE_CORE\?\.drawSegments\(T,S,rope,hand,_top,k\)/);
assert.match(raft, /C\.updateMatrixWorld\(true\);arm\.updateMatrixWorld\(true\);const hand=ropeHandAnchor\.getWorldPosition\(_hand\)/);
assert.doesNotMatch(raft, /hk\.position\.copy\(ropeHandAnchor\.position\)\.addScaledVector\(dir/,
  'mixed camera-world and arm-local hook placement is removed');
assert.match(raft, /S\.attach\(hk\)/, 'launch preserves world pose when detaching the hook from the viewmodel');
assert.match(raft, /RAFT_HOOK_ROPE_CORE\?\.setWorldPosition\(T,hk,H\.p\)/, 'flying/reeling hook remains in world coordinates');
assert.match(ropeCore, /mesh\.scale\.set\(1, length \* 1\.035, 1\)/, 'rope segment scale is rebuilt from current endpoints every frame');
assert.doesNotMatch(raft, /arm\.localToWorld\(V\(0,-\.04,-\.1\)\)/, 'the old palm-interior anchor is removed');

// Exercise the existing hand anchor world transform using Three.js r128.
{
  const camera = new THREE.Group();
  camera.position.set(4, 2, -3);
  camera.rotation.set(.35, .2, 0);
  const arm = new THREE.Group();
  arm.position.set(.3, -.34, -.5);
  arm.rotation.set(.35, .2, 0);
  camera.add(arm);
  const anchor = new THREE.Object3D();
  anchor.position.set(0, -.012, -.205);
  arm.add(anchor);
  camera.updateMatrixWorld(true);
  const world = anchor.getWorldPosition(new THREE.Vector3());
  assert.ok(Number.isFinite(world.x) && Number.isFinite(world.y) && Number.isFinite(world.z));
  arm.position.x += .1;
  camera.updateMatrixWorld(true);
  const moved = anchor.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(moved.x - world.x) > .05, 'rope hand endpoint follows arm/camera motion');
}

assert.match(startup, /f1194\.2=climate-rope-hotfix/);
assert.match(startup, /hook-rope-core\.js\?v=f1195\.1-world-space-hook-rope/);
assert.match(html, /f1194\.2=climate-rope-hotfix/);
console.log('raft-f1194.2-climate-rope-hotfix: PASS');
