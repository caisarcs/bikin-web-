/* Deterministic player collision helpers for static island structures. */
(function (root) {
  'use strict';

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  // Resolve a circular player footprint against one rotated rectangular collider.
  // Returns a corrected world-space point, or null when there is no overlap.
  function resolveCircleAgainstObb(x, z, box, radius = .28) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !box ||
        !Number.isFinite(box.x) || !Number.isFinite(box.z) ||
        !Number.isFinite(box.hx) || !Number.isFinite(box.hz) ||
        box.hx <= 0 || box.hz <= 0 || !Number.isFinite(radius) || radius <= 0) return null;
    const yaw = Number.isFinite(box.yaw) ? box.yaw : 0;
    const c = Math.cos(yaw), s = Math.sin(yaw), dx = x - box.x, dz = z - box.z;
    let lx = c * dx - s * dz, lz = s * dx + c * dz;
    const qx = clamp(lx, -box.hx, box.hx), qz = clamp(lz, -box.hz, box.hz);
    const ex = lx - qx, ez = lz - qz, distance = Math.hypot(ex, ez);
    if (distance >= radius) return null;
    if (distance > 1e-7) {
      const push = (radius - distance) / distance;
      lx += ex * push; lz += ez * push;
    } else {
      const pushX = box.hx + radius - Math.abs(lx);
      const pushZ = box.hz + radius - Math.abs(lz);
      if (pushX <= pushZ) lx = (lx < 0 ? -1 : 1) * (box.hx + radius);
      else lz = (lz < 0 ? -1 : 1) * (box.hz + radius);
    }
    return Object.freeze({ x: box.x + c * lx + s * lz, z: box.z - s * lx + c * lz });
  }

  function resolveAgainstMany(x, z, colliders, radius = .28, passes = 2) {
    if (!Array.isArray(colliders)) return Object.freeze({ x, z, collisions: 0 });
    let px = x, pz = z, collisions = 0;
    const rounds = Math.max(1, Math.min(4, passes | 0));
    for (let round = 0; round < rounds; round++) {
      let changed = false;
      for (const box of colliders) {
        const next = resolveCircleAgainstObb(px, pz, box, radius);
        if (!next) continue;
        px = next.x; pz = next.z; collisions++; changed = true;
      }
      if (!changed) break;
    }
    return Object.freeze({ x: px, z: pz, collisions });
  }

  const api = Object.freeze({ resolveCircleAgainstObb, resolveAgainstMany });
  root.RAFT_ISLAND_COLLISION = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
