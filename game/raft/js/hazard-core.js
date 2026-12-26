/* Small, deterministic world-hazard helpers shared by the browser and tests. */
(function (root) {
  'use strict';
  function touchesPoisonPlant(player, plant, radius = 1.15) {
    if (!player || !plant || plant.type !== 'poison') return false;
    if (![player.x, player.z, plant.x, plant.z, radius].every(Number.isFinite) || radius < 0) return false;
    return Math.hypot(player.x - plant.x, player.z - plant.z) <= radius;
  }
  function canSharkChase(inWater, hasGround, distance, chaseRange) {
    if (inWater !== true || hasGround === true) return false;
    if (![distance, chaseRange].every(Number.isFinite) || distance < 0 || chaseRange <= 0) return false;
    return distance < chaseRange;
  }
  const api = Object.freeze({ touchesPoisonPlant, canSharkChase });
  root.RAFT_HAZARD_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
