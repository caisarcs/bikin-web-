'use strict';
const assert = require('node:assert/strict');
const cameraApi = require('../game/raft/js/babylon-player-camera.js');

class FakeEventTarget {
  constructor() { this.listeners = new Map(); }
  addEventListener(name, handler) {
    const list = this.listeners.get(name) || [];
    list.push(handler);
    this.listeners.set(name, list);
  }
  removeEventListener(name, handler) {
    const list = this.listeners.get(name) || [];
    this.listeners.set(name, list.filter(fn => fn !== handler));
  }
  dispatch(name, event = {}) {
    event.target ||= this;
    event.preventDefault ||= () => { event.defaultPrevented = true; };
    for (const handler of [...(this.listeners.get(name) || [])]) handler(event);
  }
  count(name) { return (this.listeners.get(name) || []).length; }
}

class FakeVector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
}

class FakeUniversalCamera {
  constructor(name, position, scene) {
    this.name = name;
    this.position = position;
    this.rotation = new FakeVector3();
    this.scene = scene;
    this.disposed = false;
  }
  getForwardRay(length) {
    const pitch = this.rotation.x;
    const yaw = this.rotation.y;
    const cp = Math.cos(pitch);
    return {
      origin: { x: this.position.x, y: this.position.y, z: this.position.z },
      direction: { x: Math.sin(yaw) * cp, y: -Math.sin(pitch), z: Math.cos(yaw) * cp },
      length
    };
  }
  dispose() { this.disposed = true; }
}

function makeHarness(coarse = false) {
  const canvas = new FakeEventTarget();
  const doc = new FakeEventTarget();
  const win = new FakeEventTarget();
  const scene = {
    activeCamera: { name: 'existing-camera' },
    pickWithRay(ray, predicate, fastCheck) {
      this.lastRay = ray;
      this.lastFastCheck = fastCheck;
      const candidate = this.candidate;
      return candidate && predicate(candidate.mesh) ? candidate : { hit: false };
    }
  };
  canvas.requestPointerLock = () => {
    doc.pointerLockElement = canvas;
    doc.dispatch('pointerlockchange');
  };
  doc.exitPointerLock = () => {
    doc.pointerLockElement = null;
    doc.dispatch('pointerlockchange');
  };
  const B = { UniversalCamera: FakeUniversalCamera, Vector3: FakeVector3 };
  const controller = cameraApi.create(B, scene, canvas, {
    document: doc,
    window: win,
    coarse,
    enabled: false,
    initialPose: { x: 1, y: 2, z: 3, yaw: 0.2, pitch: 0.1 }
  });
  return { canvas, doc, win, scene, controller };
}

{
  const { controller, scene } = makeHarness(false);
  assert.equal(scene.activeCamera.name, 'existing-camera', 'camera tidak mengambil alih scene tanpa diminta');
  assert.deepEqual(controller.getPose(), { x: 1, y: 2, z: 3, yaw: 0.2, pitch: 0.1 });
  controller.setPose({ x: 4, y: 5, z: 6, yaw: 0.7, pitch: 99 });
  assert.deepEqual(controller.getPose(), { x: 4, y: 5, z: 6, yaw: 0.7, pitch: 1.5 }, 'pitch dibatasi agar kamera tidak terbalik');
  controller.setPose({ x: NaN, y: Infinity, z: 7, yaw: NaN, pitch: -0.4 });
  assert.deepEqual(controller.getPose(), { x: 4, y: 5, z: 7, yaw: 0.7, pitch: -0.4 }, 'pose non-finite tidak merusak state kamera');
  assert.deepEqual(controller.setPose(null), { x: 4, y: 5, z: 7, yaw: 0.7, pitch: -0.4 }, 'pose null diabaikan tanpa crash');
  controller.dispose();
}

{
  const { canvas, doc, controller } = makeHarness(false);
  controller.setEnabled(true);
  canvas.dispatch('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0, clientX: 10, clientY: 10 });
  assert.equal(doc.pointerLockElement, canvas, 'klik primer mengaktifkan pointer lock pada desktop');
  doc.dispatch('mousemove', { movementX: 100, movementY: -50 });
  const pose = controller.getPose();
  assert.ok(pose.yaw > 0.2, 'mouse horizontal mengubah yaw');
  assert.ok(pose.pitch < 0.1, 'mouse vertikal mengubah pitch');
  controller.setEnabled(false);
  assert.equal(doc.pointerLockElement, null, 'menonaktifkan controller melepas pointer lock miliknya');
  controller.dispose();
  assert.equal(doc.count('mousemove'), 0, 'dispose melepas listener dokumen');
}

{
  const { canvas, controller } = makeHarness(true);
  controller.setEnabled(true);
  canvas.dispatch('pointerdown', { pointerType: 'touch', pointerId: 9, button: 0, clientX: 20, clientY: 30 });
  canvas.dispatch('pointermove', { pointerType: 'touch', pointerId: 9, buttons: 1, clientX: 120, clientY: 80 });
  const afterDrag = controller.getPose();
  assert.ok(afterDrag.yaw > 0.2, 'drag sentuh mengubah yaw');
  assert.ok(afterDrag.pitch > 0.1, 'drag sentuh mengubah pitch');
  canvas.dispatch('pointerup', { pointerType: 'touch', pointerId: 9 });
  const afterRelease = controller.getPose();
  canvas.dispatch('pointermove', { pointerType: 'touch', pointerId: 9, buttons: 0, clientX: 220, clientY: 180 });
  assert.deepEqual(controller.getPose(), afterRelease, 'kamera berhenti berputar setelah sentuhan dilepas');
  controller.dispose();
}

{
  const { controller, scene } = makeHarness(false);
  const mesh = { isPickable: true, isVisible: true, isEnabled: () => true };
  scene.candidate = { hit: true, distance: 4, pickedMesh: mesh, mesh };
  const hit = controller.pickCenter(8);
  assert.equal(hit.pickedMesh, mesh, 'raycast pusat mengembalikan mesh terdekat yang valid');
  assert.equal(scene.lastRay.length, 8, 'raycast dibatasi jangkauan maksimum');
  assert.equal(scene.lastFastCheck, false, 'raycast memakai hasil terdekat, bukan urutan mesh');
  scene.candidate = { hit: true, distance: 12, pickedMesh: mesh, mesh };
  assert.equal(controller.pickCenter(8), null, 'hit di luar jarak ditolak');
  scene.candidate = { hit: true, distance: 2, pickedMesh: { isPickable: false, isEnabled: () => true }, mesh: { isPickable: false, isEnabled: () => true } };
  assert.equal(controller.pickCenter(8), null, 'mesh non-pickable diabaikan');
  controller.dispose();
}

console.log('babylon-player-camera: pose, clamp, pointer lock, touch drag, listener cleanup and center raycast PASS');
