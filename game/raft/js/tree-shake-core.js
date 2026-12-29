/* Deterministic tree-hit animation update shared by browser runtime and tests. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.RAFT = root.RAFT || {};
    root.RAFT.treeShakeCore = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function updateOne(tree, dt) {
    if (!tree || !tree.g || !tree.g.rotation) return false;
    const delta = Number.isFinite(dt) && dt > 0 ? dt : 0;
    const current = Number.isFinite(tree.sh) && tree.sh > 0 ? tree.sh : 0;
    const remaining = Math.max(0, current - delta);
    tree.sh = remaining;
    const angle = remaining > 0 ? Math.sin(remaining * 60) * 0.06 * (remaining / 0.35) : 0;
    // Terrain-aligned trees retain their slope quaternion while the local trunk
    // pivots during a hit. Legacy tree groups keep the original Euler behavior.
    const base = tree.baseQuaternion || tree.g.userData?.raftBaseQuaternion;
    if (base && tree.g.quaternion && typeof tree.g.quaternion.setFromAxisAngle === 'function') {
      const shake = tree.shakeQuaternion || (tree.shakeQuaternion = tree.g.quaternion.clone());
      shake.setFromAxisAngle(tree.shakeAxis || (tree.shakeAxis = { x: 0, y: 0, z: 1 }), angle);
      tree.g.quaternion.copy(base).multiply(shake);
    } else tree.g.rotation.z = angle;
    return remaining > 0;
  }

  function update(trees, dt) {
    let active = 0;
    const rows = Array.isArray(trees) ? trees : [];
    for (const tree of rows) if (updateOne(tree, dt)) active++;
    return active;
  }

  return Object.freeze({ update, updateOne });
});
