(function (root) {
  'use strict';

  function createPlayerCamera(B, scene, canvas, options = {}) {
    if (!B || typeof B.UniversalCamera !== 'function' || typeof B.Vector3 !== 'function') {
      throw new Error('Babylon.js UniversalCamera dan Vector3 diperlukan');
    }
    if (!scene || typeof scene.pickWithRay !== 'function') {
      throw new Error('Babylon.js Scene dengan pickWithRay diperlukan');
    }
    if (!canvas || typeof canvas.addEventListener !== 'function') {
      throw new Error('Canvas input kamera tidak valid');
    }

    const doc = options.document || root.document || null;
    const win = options.window || root.window || null;
    const coarse = options.coarse === true;
    const mouseSensitivity = Number.isFinite(options.mouseSensitivity) && options.mouseSensitivity > 0 ? options.mouseSensitivity : 0.0023;
    const touchSensitivity = Number.isFinite(options.touchSensitivity) && options.touchSensitivity > 0 ? options.touchSensitivity : 0.004;
    const pitchLimit = Number.isFinite(options.pitchLimit) && options.pitchLimit > 0 ? Math.min(1.55, options.pitchLimit) : 1.5;
    const initial = options.initialPose || {};
    let pose = {
      x: Number.isFinite(initial.x) ? initial.x : 0,
      y: Number.isFinite(initial.y) ? initial.y : 2,
      z: Number.isFinite(initial.z) ? initial.z : 0,
      yaw: Number.isFinite(initial.yaw) ? initial.yaw : 0,
      pitch: Number.isFinite(initial.pitch) ? Math.max(-pitchLimit, Math.min(pitchLimit, initial.pitch)) : 0
    };
    const camera = new B.UniversalCamera(options.name || 'raftPlayerCamera', new B.Vector3(pose.x, pose.y, pose.z), scene);
    camera.rotationQuaternion = null;
    camera.minZ = Number.isFinite(options.minZ) && options.minZ > 0 ? options.minZ : 0.08;
    camera.maxZ = Number.isFinite(options.maxZ) && options.maxZ > camera.minZ ? options.maxZ : 700;
    camera.fov = Number.isFinite(options.fov) && options.fov > 0 ? options.fov : 72 * Math.PI / 180;
    camera.inertia = 0;
    camera.speed = 0;
    camera.checkCollisions = false;
    camera.applyGravity = false;
    camera.rotation.set(pose.pitch, pose.yaw, 0);

    let enabled = options.enabled !== false;
    let pointerLocked = false;
    let activePointerId = null;
    let activePointerKind = null;
    let lastX = 0;
    let lastY = 0;
    let disposed = false;

    function applyRotation(dx, dy, sensitivity) {
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      pose.yaw += dx * sensitivity;
      pose.pitch = Math.max(-pitchLimit, Math.min(pitchLimit, pose.pitch + dy * sensitivity));
      camera.rotation.set(pose.pitch, pose.yaw, 0);
    }

    function getPose() {
      return { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch };
    }

    function setPose(next = {}) {
      if (!next || typeof next !== 'object') return getPose();
      if (Number.isFinite(next.x)) pose.x = next.x;
      if (Number.isFinite(next.y)) pose.y = next.y;
      if (Number.isFinite(next.z)) pose.z = next.z;
      if (Number.isFinite(next.yaw)) pose.yaw = next.yaw;
      if (Number.isFinite(next.pitch)) pose.pitch = Math.max(-pitchLimit, Math.min(pitchLimit, next.pitch));
      camera.position.set(pose.x, pose.y, pose.z);
      camera.rotation.set(pose.pitch, pose.yaw, 0);
      return getPose();
    }

    function clearPointer() {
      if (activePointerId !== null && typeof canvas.releasePointerCapture === 'function') {
        try { canvas.releasePointerCapture(activePointerId); } catch (_) {}
      }
      activePointerId = null;
      activePointerKind = null;
    }

    function onPointerLockChange() {
      pointerLocked = !!doc && doc.pointerLockElement === canvas;
      if (pointerLocked) clearPointer();
    }

    function onPointerDown(event) {
      if (!enabled || disposed || (event.button !== undefined && event.button !== 0)) return;
      const kind = event.pointerType || (coarse ? 'touch' : 'mouse');
      if (kind === 'touch' || kind === 'pen') {
        if (activePointerId !== null) return;
        activePointerId = event.pointerId;
        activePointerKind = 'touch';
        lastX = event.clientX;
        lastY = event.clientY;
        if (typeof canvas.setPointerCapture === 'function' && event.pointerId !== undefined) {
          try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
        }
        if (event.cancelable && typeof event.preventDefault === 'function') event.preventDefault();
        return;
      }
      if (kind === 'mouse' && !coarse) {
        activePointerId = event.pointerId;
        activePointerKind = 'mouse';
        lastX = event.clientX;
        lastY = event.clientY;
        if (!pointerLocked && typeof canvas.requestPointerLock === 'function') {
          try {
            const result = canvas.requestPointerLock();
            if (result && typeof result.catch === 'function') result.catch(() => {});
          } catch (_) {
            // Pointer drag remains available when the browser blocks pointer lock.
          }
        }
      }
    }

    function onPointerMove(event) {
      if (!enabled || disposed || pointerLocked || activePointerId === null || event.pointerId !== activePointerId) return;
      if (activePointerKind === 'mouse' && !(event.buttons & 1)) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      applyRotation(dx, dy, activePointerKind === 'touch' ? touchSensitivity : mouseSensitivity);
      if (activePointerKind === 'touch' && event.cancelable && typeof event.preventDefault === 'function') event.preventDefault();
    }

    function onPointerUp(event) {
      if (activePointerId === null || event.pointerId !== activePointerId) return;
      clearPointer();
    }

    function onMouseMove(event) {
      if (!enabled || disposed || !pointerLocked) return;
      applyRotation(event.movementX, event.movementY, mouseSensitivity);
    }

    function onBlur() {
      clearPointer();
    }

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', onPointerUp, { passive: true });
    canvas.addEventListener('pointercancel', onPointerUp, { passive: true });
    canvas.addEventListener('lostpointercapture', onPointerUp, { passive: true });
    if (doc) {
      doc.addEventListener('pointerlockchange', onPointerLockChange);
      doc.addEventListener('mousemove', onMouseMove);
    }
    if (win) win.addEventListener('blur', onBlur);

    function setEnabled(value) {
      if (disposed) return false;
      enabled = !!value;
      if (!enabled) {
        clearPointer();
        if (pointerLocked && doc && doc.pointerLockElement === canvas && typeof doc.exitPointerLock === 'function') {
          try { doc.exitPointerLock(); } catch (_) {}
        }
      }
      return enabled;
    }

    function pickCenter(maxDistance = 6, predicate) {
      if (disposed || !Number.isFinite(maxDistance) || maxDistance <= 0 || typeof camera.getForwardRay !== 'function') return null;
      const ray = camera.getForwardRay(maxDistance);
      if (!ray) return null;
      const isAllowed = mesh => {
        if (!mesh || mesh.isPickable === false || mesh.isVisible === false) return false;
        if (typeof mesh.isEnabled === 'function' && !mesh.isEnabled()) return false;
        return typeof predicate === 'function' ? !!predicate(mesh) : true;
      };
      const result = scene.pickWithRay(ray, isAllowed, false);
      if (!result || !result.hit || !result.pickedMesh || !isAllowed(result.pickedMesh)) return null;
      if (Number.isFinite(result.distance) && result.distance > maxDistance) return null;
      return result;
    }

    function dispose() {
      if (disposed) return;
      setEnabled(false);
      disposed = true;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('lostpointercapture', onPointerUp);
      if (doc) {
        doc.removeEventListener('pointerlockchange', onPointerLockChange);
        doc.removeEventListener('mousemove', onMouseMove);
      }
      if (win) win.removeEventListener('blur', onBlur);
      if (camera && typeof camera.dispose === 'function') camera.dispose();
    }

    if (options.makeActive === true) scene.activeCamera = camera;
    return Object.freeze({ camera, getPose, setPose, setEnabled, pickCenter, dispose });
  }

  const api = Object.freeze({ create: createPlayerCamera });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RAFT_BABYLON_PLAYER_CAMERA = api;
})(typeof window !== 'undefined' ? window : globalThis);
