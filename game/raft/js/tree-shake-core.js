/* Deterministic hit shake and server-triggered fall animation for instanced trees. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.RAFT = root.RAFT || {};
    root.RAFT.treeShakeCore = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function startFall(tree, motion) {
    if (!tree || !tree.g || !tree.g.quaternion || !motion
      || ![motion.axisX, motion.axisY, motion.axisZ, motion.duration, motion.maxAngle].every(Number.isFinite)
      || motion.duration <= 0 || motion.maxAngle <= 0) return false;
    const length = Math.hypot(motion.axisX, motion.axisY, motion.axisZ);
    if (!(length > 0)) return false;
    tree.fallState = { elapsed: 0, duration: Math.max(.6, Math.min(2.2, motion.duration)),
      maxAngle: Math.max(.4, Math.min(1.72, motion.maxAngle)),
      axis: { x: motion.axisX / length, y: motion.axisY / length, z: motion.axisZ / length } };
    tree.fallCompleted = false;
    tree.falling = true;
    tree.sh = 0;
    return true;
  }

  function updateOne(tree, dt) {
    if (!tree || !tree.g || !tree.g.rotation) return false;
    const delta = Number.isFinite(dt) && dt > 0 ? dt : 0;
    const base = tree.baseQuaternion || tree.g.userData?.raftBaseQuaternion;
    if (tree.fallState && base && tree.g.quaternion && typeof tree.g.quaternion.setFromAxisAngle === 'function') {
      const state = tree.fallState;
      state.elapsed = Math.min(state.duration, state.elapsed + Math.min(delta, .1));
      const progress = state.duration > 0 ? state.elapsed / state.duration : 1;
      const eased = progress * progress * (3 - 2 * progress);
      const angle = state.maxAngle * eased;
      const fall = tree.fallQuaternion || (tree.fallQuaternion = tree.g.quaternion.clone());
      fall.setFromAxisAngle(state.axis, angle);
      tree.g.quaternion.copy(base).multiply(fall);
      if (progress >= 1) {
        tree.fallState = null;
        tree.falling = false;
        tree.fallCompleted = true;
        tree.g.visible = false;
        return false;
      }
      return true;
    }
    const current = Number.isFinite(tree.sh) && tree.sh > 0 ? tree.sh : 0;
    const remaining = Math.max(0, current - delta);
    tree.sh = remaining;
    const strength = Number.isFinite(tree.shakeStrength) ? Math.max(.35, Math.min(1.6, tree.shakeStrength)) : 1;
    const angle = remaining > 0 ? Math.sin(remaining * 60) * 0.06 * strength * (remaining / .35) : 0;
    // Terrain-aligned trees retain the slope quaternion while the trunk pivots during a hit.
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

  return Object.freeze({ startFall, update, updateOne });
});
