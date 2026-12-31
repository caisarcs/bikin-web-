/* F11.69 — deterministic vessel-local/world coordinate transforms.
 * Heading convention matches the Raft scene: 0 faces local/world -Z;
 * positive heading turns the bow toward world +X. Local +X is starboard.
 */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const normalizeHeading = value => {
    const n = finite(value);
    return ((n + Math.PI) % TAU + TAU) % TAU - Math.PI;
  };
  function frame(value = {}) {
    return Object.freeze({
      x: finite(value.x),
      y: finite(value.y),
      z: finite(value.z),
      heading: normalizeHeading(value.heading)
    });
  }
  function localToWorld(point = {}, rawFrame = {}) {
    const f = frame(rawFrame), x = finite(point.x), y = finite(point.y), z = finite(point.z);
    const c = Math.cos(f.heading), s = Math.sin(f.heading);
    return Object.freeze({ x: f.x + c * x - s * z, y: f.y + y, z: f.z + s * x + c * z });
  }
  function worldToLocal(point = {}, rawFrame = {}) {
    const f = frame(rawFrame), dx = finite(point.x) - f.x, dy = finite(point.y) - f.y, dz = finite(point.z) - f.z;
    const c = Math.cos(f.heading), s = Math.sin(f.heading);
    return Object.freeze({ x: c * dx + s * dz, y: dy, z: -s * dx + c * dz });
  }
  function localDirectionToWorld(direction = {}, rawFrame = {}) {
    const f = frame(rawFrame), x = finite(direction.x), z = finite(direction.z);
    const c = Math.cos(f.heading), s = Math.sin(f.heading);
    return Object.freeze({ x: c * x - s * z, z: s * x + c * z });
  }
  function worldDirectionToLocal(direction = {}, rawFrame = {}) {
    const f = frame(rawFrame), x = finite(direction.x), z = finite(direction.z);
    const c = Math.cos(f.heading), s = Math.sin(f.heading);
    return Object.freeze({ x: c * x + s * z, z: -s * x + c * z });
  }
  const api = Object.freeze({ normalizeHeading, frame, localToWorld, worldToLocal, localDirectionToWorld, worldDirectionToLocal });
  root.RAFT_VESSEL_COORDINATES = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
