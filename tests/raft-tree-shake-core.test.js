'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const TreeShake = require('../game/raft/js/tree-shake-core.js');
const THREE = require('../game/raft/assets/vendor/three.r128.min.js');

function makeTree(sh = .35) {
  return { sh, g: { rotation: { z: 0 } } };
}

{
  const tree = makeTree(.35);
  const active = TreeShake.update([tree], .05);
  assert.equal(active, 1, 'one tree remains in its shake animation');
  assert.ok(Math.abs(tree.sh - .30) < 1e-12, 'shake time decreases by elapsed seconds, not a fixed frame step');
  assert.ok(Number.isFinite(tree.g.rotation.z) && tree.g.rotation.z !== 0, 'tree rotation is updated from remaining time');
}

{
  const results = [30, 60, 120].map(fps => {
    const tree = makeTree(.35);
    const frames = Math.round(fps * .2);
    for (let i = 0; i < frames; i++) TreeShake.update([tree], 1 / fps);
    return tree.sh;
  });
  results.forEach(value => assert.ok(Math.abs(value - .15) < 1e-10, 'same elapsed time must produce the same remaining shake at every FPS'));
}

{
  const tree = makeTree(.35);
  assert.equal(TreeShake.updateOne(tree, .05), true, 'updateOne keeps a live tree shake active');
  assert.ok(Math.abs(tree.sh - .30) < 1e-12, 'updateOne advances only the requested tree');
  assert.equal(TreeShake.updateOne(tree, .5), false, 'updateOne reports an expired tree shake');
}

{
  const tree = makeTree(.02);
  const active = TreeShake.update([tree], .05);
  assert.equal(active, 0, 'expired shake is no longer active');
  assert.equal(tree.sh, 0, 'shake timer never becomes negative');
  assert.equal(tree.g.rotation.z, 0, 'expired tree returns exactly to neutral rotation');
}

{
  const tree = makeTree(.1);
  TreeShake.update([tree], NaN);
  assert.equal(tree.sh, .1, 'invalid delta does not poison animation state');
  TreeShake.update([tree], -1);
  assert.equal(tree.sh, .1, 'negative delta does not increase shake time');
}


{
  const root = path.resolve(__dirname, '..');
  const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
  const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
  const coreScript = startup.indexOf("'./js/tree-shake-core.js'");
  const raftScript = startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'");
  assert.ok(coreScript >= 0 && raftScript > coreScript, 'tree-shake core loads before the main game script');
  assert.match(raft, /RAFT_TREE_SHAKE_UPDATE\(dt\)/, 'main simulation loop updates tree shake with elapsed time');
  assert.match(raft, /ACTIVE_TREE_SHAKES\.size\)return 0/, 'idle frames skip the full tree collection');
  assert.match(raft, /ACTIVE_TREE_SHAKES\.add\(best\)/, 'local tree hits register only their active animation');
  assert.doesNotMatch(raft, /requestAnimationFrame\(shk\)/, 'no second perpetual tree-shake animation loop remains');
}


{
  const g = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(.25, .96, .08).normalize();
  g.quaternion.setFromUnitVectors(up, slope);
  const base = g.quaternion.clone();
  const tree = { sh: .35, g, baseQuaternion: base, shakeQuaternion: new THREE.Quaternion(), shakeAxis: new THREE.Vector3(0,0,1) };
  TreeShake.updateOne(tree, .05);
  assert.ok(Math.abs(g.quaternion.length() - 1) < 1e-9, 'terrain-aligned tree quaternion remains normalized while shaking');
  assert.notDeepEqual(g.quaternion.toArray(), base.toArray(), 'tree hit adds a local shake to its terrain alignment');
  TreeShake.updateOne(tree, .5);
  assert.ok(g.quaternion.angleTo(base) < 1e-8, 'tree returns to its original ground-aligned orientation');
}

console.log('raft-tree-shake-core: elapsed-time animation, 30/60/120 FPS consistency, expiry, and invalid delta PASS');
