/* Shared shark movement helpers. CommonJS on the server, browser global in the game. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RAFT_SHARK_MOTION = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const finite = Number.isFinite;
  function distance(a, b) { return Math.hypot((a.x || 0) - (b.x || 0), (a.z || 0) - (b.z || 0)); }
  function selectTarget(candidates, currentUid, shark, switchRatio = 0.78) {
    const rows = Array.isArray(candidates) ? candidates.filter(row => row && typeof row.uid === 'string' && finite(row.x) && finite(row.z)) : [];
    if (!rows.length) return null;
    let nearest = null, nearestDistance = Infinity, current = null, currentDistance = Infinity;
    for (const row of rows) {
      const d = distance(row, shark);
      if (d < nearestDistance) { nearest = row; nearestDistance = d; }
      if (row.uid === currentUid) { current = row; currentDistance = d; }
    }
    // Do not change target for tiny distance fluctuations. Switch only when another
    // player is meaningfully closer; this removes rapid left/right target oscillation.
    if (current && nearest && current !== nearest && nearestDistance > currentDistance * switchRatio) return current;
    return nearest;
  }
  function stepTowards(position, velocity, target, dt, maxSpeed, acceleration = 2.8, turnRate = 3.8) {
    if (!position || !velocity || !target || ![position.x, position.z, velocity.x, velocity.z, target.x, target.z, dt, maxSpeed].every(finite)) return { x: 0, z: 0, speed: 0 };
    const safeDt = Math.max(0, Math.min(.2, dt));
    const dx = target.x - position.x, dz = target.z - position.z, d = Math.hypot(dx, dz);
    const desiredSpeed = d < 1.6 ? 0 : maxSpeed * Math.min(1, Math.max(.2, (d - .8) / 4));
    const desiredX = d > 1e-5 ? dx / d * desiredSpeed : 0;
    const desiredZ = d > 1e-5 ? dz / d * desiredSpeed : 0;
    const alpha = 1 - Math.exp(-Math.max(.1, acceleration) * safeDt);
    velocity.x += (desiredX - velocity.x) * alpha;
    velocity.z += (desiredZ - velocity.z) * alpha;
    const speed = Math.hypot(velocity.x, velocity.z);
    if (speed > maxSpeed) { velocity.x *= maxSpeed / speed; velocity.z *= maxSpeed / speed; }
    position.x += velocity.x * safeDt;
    position.z += velocity.z * safeDt;
    const headingSpeed = Math.hypot(velocity.x, velocity.z);
    if (headingSpeed > .08) {
      const desiredAngle = Math.atan2(velocity.x, velocity.z);
      let delta = desiredAngle - (Number(position.ry) || 0);
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      position.ry = (Number(position.ry) || 0) + delta * (1 - Math.exp(-Math.max(.1, turnRate) * safeDt));
    }
    return { x: velocity.x, z: velocity.z, speed: headingSpeed };
  }
  function smoothValue(current, target, dt, rate = 8) {
    if (!finite(current) || !finite(target)) return finite(target) ? target : current;
    return current + (target - current) * (1 - Math.exp(-Math.max(0, Math.min(.2, dt)) * rate));
  }
  function smoothAngle(current, target, dt, rate = 8) {
    if (!finite(target)) return current;
    let delta = target - current;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    return current + delta * (1 - Math.exp(-Math.max(0, Math.min(.2, dt)) * rate));
  }
  return Object.freeze({ distance, selectTarget, stepTowards, smoothValue, smoothAngle });
});
