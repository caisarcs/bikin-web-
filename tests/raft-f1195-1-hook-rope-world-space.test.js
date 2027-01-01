'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const THREE = require('../game/raft/assets/vendor/three.r128.min.js');
const Rope = require('../game/raft/js/hook-rope-core.js');
const raft = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const startup = fs.readFileSync(path.join(__dirname, '../game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');

assert.equal(typeof Rope.attachHeldHook, 'function');
assert.equal(typeof Rope.drawSegments, 'function');
assert.match(raft, /hookRopeEyeAnchor\.name='raftHookRopeEyeAnchor'/);
assert.match(raft, /RAFT_HOOK_ROPE_CORE\?\.attachHeldHook\(T,arm,C,ropeHandAnchor,hk,hookRopeEyeAnchor,aim/);
assert.match(raft, /RAFT_HOOK_ROPE_CORE\?\.drawSegments\(T,S,rope,hand,_top,k\)/);
assert.doesNotMatch(raft, /hk\.position\.copy\(ropeHandAnchor\.position\)\.addScaledVector\(dir/,
  'old mixed local/world direction calculation must remain removed');
assert.doesNotMatch(raft, /S\.worldToLocal\(H\.p\)/, 'hook simulation coordinates remain world-space');
assert.match(startup, /hook-rope-core\.js\?v=f1195\.1-world-space-hook-rope/);
assert.match(startup, /f1195\.1=world-space-hook-rope/);
assert.match(html, /f1195\.1=world-space-hook-rope/);

// Exercise a full long-lived first-person animation: repeated camera yaw/pitch,
// arm sway, and viewmodel movement must not accumulate a growing rope-eye offset.
{
  const camera = new THREE.Group();
  const arm = new THREE.Group();
  camera.add(arm);
  arm.position.set(.3, -.34, -.5);
  const hand = new THREE.Object3D();
  hand.position.set(0, -.012, -.205);
  arm.add(hand);
  const hook = new THREE.Group();
  const eye = new THREE.Object3D();
  eye.position.set(0, .29, 0);
  hook.add(eye);
  arm.add(hook);
  const aimLocal = new THREE.Vector3(0, -.8, -.5).normalize();
  let maxGapError = 0;
  for (let frame = 0; frame < 6000; frame++) {
    const t = frame / 60;
    camera.position.set(Math.sin(t * .7) * 4, 2 + Math.sin(t * .4) * .3, Math.cos(t * .7) * 4);
    camera.rotation.set(Math.sin(t * .8) * .25, t * .9, Math.cos(t * .6) * .08);
    arm.position.set(.3 + Math.sin(t * 2) * .05, -.34 + Math.cos(t * 1.8) * .02, -.5 + Math.sin(t * 1.2) * .06);
    arm.rotation.set(.35 + Math.sin(t * 1.3) * .35, .2 + Math.cos(t * 1.1) * .2, Math.sin(t * 1.7) * .12);
    const result = Rope.attachHeldHook(THREE, arm, camera, hand, hook, eye, aimLocal,
      { separation: .045, scale: .5 });
    assert.ok(result && Number.isFinite(result.gap));
    maxGapError = Math.max(maxGapError, Math.abs(result.gap - .045));
    assert.ok(result.gap < .0451, `frame ${frame}: eye remains tied within 4.51 cm of grip`);
  }
  assert.ok(maxGapError < 1e-5, `no cumulative attachment drift (max error ${maxGapError})`);
}

// Recompute the world line every frame; no integration or additive movement is used.
{
  const scene = new THREE.Scene();
  const start = new THREE.Vector3(1, 2, 3);
  const end = new THREE.Vector3(8, 4, -2);
  const segments = Array.from({ length: 10 }, () => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 1, 5), new THREE.MeshBasicMaterial());
    scene.add(mesh);
    return mesh;
  });
  for (let frame = 0; frame < 1200; frame++) {
    start.set(Math.sin(frame * .03), 2 + Math.cos(frame * .02), Math.cos(frame * .03));
    end.set(5 + Math.cos(frame * .01), 1 + Math.sin(frame * .04), -4 + Math.sin(frame * .02));
    assert.equal(Rope.drawSegments(THREE, scene, segments, start, end, .07), true);
    const firstEnd = segments[0].position.clone();
    assert.ok(Number.isFinite(firstEnd.x) && Number.isFinite(firstEnd.y) && Number.isFinite(firstEnd.z));
    assert.ok(segments.every(segment => segment.visible && Number.isFinite(segment.scale.y)));
  }
}
console.log('raft-f1195.1-hook-rope-world-space: PASS (6000 animated frames, no cumulative drift)');
