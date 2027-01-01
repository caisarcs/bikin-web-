/* World-space fishing-hook attachment and rope segment placement. */
(function (root, factory) {
  'use strict';
  const api = factory();
  root.RAFT_HOOK_ROPE_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function attachHeldHook(THREE, arm, camera, handAnchor, hook, eyeAnchor, aimCameraLocal,
    options = {}) {
    if (!THREE || !arm || !camera || !handAnchor || !hook || !eyeAnchor
      || !aimCameraLocal || typeof aimCameraLocal.clone !== 'function') return null;
    const separation = Number.isFinite(options.separation) ? Math.max(0, Math.min(.2, options.separation)) : .045;
    const scale = Number.isFinite(options.scale) ? Math.max(.1, Math.min(2, options.scale)) : .5;
    camera.updateMatrixWorld(true);
    arm.updateMatrixWorld(true);

    const handWorld = handAnchor.getWorldPosition(new THREE.Vector3());
    const cameraWorldQ = camera.getWorldQuaternion(new THREE.Quaternion());
    const aimWorld = aimCameraLocal.clone().applyQuaternion(cameraWorldQ).normalize();
    if (!Number.isFinite(aimWorld.x) || !Number.isFinite(aimWorld.y) || !Number.isFinite(aimWorld.z)
      || aimWorld.lengthSq() < 1e-8) return null;

    // Hook +Y points back toward the hand/line eye; both pose and translation
    // are solved in world space before converting into the animated arm frame.
    const hookWorldQ = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), aimWorld.clone().negate());
    const armWorldQ = arm.getWorldQuaternion(new THREE.Quaternion());
    hook.scale.setScalar(scale);
    hook.quaternion.copy(armWorldQ.invert().multiply(hookWorldQ));

    const eyeOffsetWorld = eyeAnchor.position.clone().multiplyScalar(scale).applyQuaternion(hookWorldQ);
    const desiredEyeWorld = handWorld.clone().addScaledVector(aimWorld, separation);
    const hookOriginWorld = desiredEyeWorld.sub(eyeOffsetWorld);
    hook.position.copy(arm.worldToLocal(hookOriginWorld));
    arm.updateMatrixWorld(true);
    hook.updateMatrixWorld(true);
    const eyeWorld = eyeAnchor.getWorldPosition(new THREE.Vector3());
    return Object.freeze({ handWorld, eyeWorld, aimWorld, gap: handWorld.distanceTo(eyeWorld) });
  }

  function setWorldPosition(THREE, object, worldPosition) {
    if (!THREE || !object || !worldPosition) return false;
    if (object.parent) {
      object.parent.updateMatrixWorld(true);
      object.position.copy(object.parent.worldToLocal(worldPosition.clone()));
    } else object.position.copy(worldPosition);
    return true;
  }

  function setWorldQuaternion(THREE, object, worldQuaternion) {
    if (!THREE || !object || !worldQuaternion) return false;
    if (object.parent) {
      object.parent.updateMatrixWorld(true);
      const parentWorldQ = object.parent.getWorldQuaternion(new THREE.Quaternion());
      object.quaternion.copy(parentWorldQ.invert().multiply(worldQuaternion));
    } else object.quaternion.copy(worldQuaternion);
    return true;
  }

  function drawSegments(THREE, scene, segments, startWorld, endWorld, sagFactor = .07) {
    if (!THREE || !scene || !Array.isArray(segments) || !startWorld || !endWorld) return false;
    scene.updateMatrixWorld(true);
    const distance = startWorld.distanceTo(endWorld);
    if (!Number.isFinite(distance)) return false;
    const sag = distance * Math.max(0, Math.min(.3, Number(sagFactor) || 0));
    const previous = new THREE.Vector3();
    const current = new THREE.Vector3();
    const delta = new THREE.Vector3();
    const count = segments.length;
    const localize = point => scene.worldToLocal(point.clone());
    let previousWorld = startWorld.clone();
    previous.copy(localize(previousWorld));

    for (let i = 0; i < count; i++) {
      const t = (i + 1) / count;
      current.copy(startWorld).lerp(endWorld, t);
      current.y -= sag * 4 * t * (1 - t);
      const currentLocal = localize(current);
      const mesh = segments[i];
      delta.copy(currentLocal).sub(previous);
      const length = delta.length();
      if (length < 1e-5) {
        mesh.visible = false;
        previous.copy(currentLocal);
        continue;
      }
      mesh.visible = true;
      mesh.position.copy(previous).addScaledVector(delta, .5);
      mesh.scale.set(1, length * 1.035, 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.multiplyScalar(1 / length));
      previous.copy(currentLocal);
    }
    return true;
  }

  return Object.freeze({ attachHeldHook, setWorldPosition, setWorldQuaternion, drawSegments });
});
