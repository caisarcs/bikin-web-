/* Legacy lookAt(x, y, z) adapter for native Babylon TransformNodes. */
(function (root) {
  'use strict';

  function finite(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function install(node, BABYLON) {
    if (!node || !BABYLON || typeof BABYLON.Vector3 !== 'function' || !BABYLON.Quaternion) {
      throw new TypeError('Babylon lookAt compatibility requires a node, Vector3 and Quaternion');
    }

    // Three.js-style call sites use lookAt(x, y, z), while Babylon's native
    // TransformNode.lookAt expects one Vector3 target. Convert both supported
    // shapes to a fresh Babylon Vector3 before calculating the direction.
    Object.defineProperty(node, 'lookAt', {
      configurable: true,
      writable: true,
      value: function (x, y, z) {
        const target = x && typeof x === 'object'
          ? new BABYLON.Vector3(finite(x.x), finite(x.y), finite(x.z))
          : new BABYLON.Vector3(finite(x), finite(y), finite(z));
        const current = typeof this.getAbsolutePosition === 'function'
          ? this.getAbsolutePosition()
          : this.position;
        if (!current) return this;

        const direction = new BABYLON.Vector3(
          target.x - finite(current.x),
          target.y - finite(current.y),
          target.z - finite(current.z)
        );
        if (!Number.isFinite(direction.lengthSquared()) || direction.lengthSquared() < 1e-12) return this;
        direction.normalize();
        const up = typeof BABYLON.Vector3.Up === 'function'
          ? BABYLON.Vector3.Up()
          : new BABYLON.Vector3(0, 1, 0);
        this.rotationQuaternion = typeof BABYLON.Quaternion.FromLookDirectionRH === 'function'
          ? BABYLON.Quaternion.FromLookDirectionRH(direction, up)
          : BABYLON.Quaternion.FromLookDirectionLH(direction, up);
        return this;
      }
    });
    return node;
  }

  const api = Object.freeze({ install });
  root.RAFT_BABYLON_LOOKAT_COMPAT = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
