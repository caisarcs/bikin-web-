/* Deterministic swimming-depth controls shared by the game and Node tests. */
(function (root) {
  'use strict';
  const MIN_DEPTH = -0.55; // slightly above the surface while actively swimming up
  const MAX_DEPTH = 22;
  const SWIM_SPEED = 5.2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function inWater(playerY, surfaceY, swimmingUp = false) {
    if (!Number.isFinite(playerY) || !Number.isFinite(surfaceY)) return false;
    return playerY < surfaceY - 0.15 || (swimmingUp === true && playerY < surfaceY + 0.7);
  }
  function enterDepth(surfaceY, playerY) {
    if (!Number.isFinite(surfaceY) || !Number.isFinite(playerY)) return 0.45;
    return clamp(surfaceY - playerY, 0.45, MAX_DEPTH);
  }
  // axis: +1 = ascend, -1 = dive, 0 = hold current depth.
  function stepDepth(depth, axis, dt) {
    const current = Number.isFinite(depth) ? depth : 0.45;
    const direction = Number.isFinite(axis) ? clamp(axis, -1, 1) : 0;
    const elapsed = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    return clamp(current - direction * SWIM_SPEED * elapsed, MIN_DEPTH, MAX_DEPTH);
  }
  function targetY(surfaceY, depth) {
    if (!Number.isFinite(surfaceY)) return 0;
    const d = Number.isFinite(depth) ? clamp(depth, MIN_DEPTH, MAX_DEPTH) : 0.45;
    return surfaceY - d;
  }
  const api = Object.freeze({ MIN_DEPTH, MAX_DEPTH, SWIM_SPEED, inWater, enterDepth, stepDepth, targetY });
  root.RAFT_SWIM_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
