'use strict';
const assert = require('node:assert/strict');
const A = require('../game/raft/js/survival-authority-core.js');

const prior = { status: { hp: 1, f: 40, w: 35, s: 12 }, difficulty: 'Sulit', inventory: { kayu: 1 } };
const incoming = { status: { hp: 100, f: 100, w: 100, s: 100 }, difficulty: 'Mudah', inventory: { kayu: 99 } };
const merged = A.mergeSnapshot(prior, incoming);
assert.deepEqual(merged.status, { ...prior.status, venom: 0 }, 'snapshot berkala tidak boleh menyembuhkan atau mengisi status');
assert.equal(merged.difficulty, 'Sulit', 'snapshot berkala tidak boleh mengganti tingkat kesulitan server');
assert.deepEqual(merged.inventory, incoming.inventory, 'bagian snapshot non-status tetap dapat diproses jalur lama');
assert.equal(A.mergeSnapshot(null, incoming).status.hp, 100, 'impor awal save lama masih didukung');

assert.deepEqual(A.foodEffect('supikan'), [42, 18, 'Sup ikan hangat!', 12, 20]);
assert.equal(A.foodEffect('kayu'), null, 'material bukan makanan');
assert.deepEqual(A.foodEffect('perbanherbal'), [0, 0, 'Perban herbal memulihkan kesehatan dan menetralkan racun.', 38, 8]);
const herbalUse = A.applyFood({ hp: 90, f: 40, w: 30, s: 10, venom: 3.5 }, 'perbanherbal');
assert.equal(herbalUse.venom, 0, 'perban herbal menghapus racun lewat efek kanonis server');
assert.equal(herbalUse.hp, 100, 'perban herbal memulihkan HP sesuai katalog lama');
assert.equal(herbalUse.s, 18, 'perban herbal tetap memulihkan stamina sesuai katalog lama');
assert.deepEqual(A.applyFood({ hp: 90, f: 40, w: 30, s: 10 }, 'supikan'), { hp: 100, f: 82, w: 48, s: 30, venom: 0 });
assert.equal(A.applyFood({ hp: 90, f: 40, w: 30, s: 10 }, 'kayu'), null);

const damaged = A.applyDamage({ hp: 100, f: 50, w: 50, s: 50 }, 14, 'Normal', { zirah: true });
assert.equal(damaged.armorId, 'zirah');
assert.equal(damaged.status.hp, 91.32);
assert.equal(A.applyDamage({ hp: 3, f: 10, w: 10, s: 10 }, 20, 'Raja Hiu', {}).status.hp, 0);

const walk = A.measureMovement({ x: 0, z: 0 }, { x: .42, y: 1.6, z: 0 }, 100, true);
assert.equal(walk.moving, true);
assert.equal(walk.sprintRequested, false);
const sprint = A.measureMovement({ x: 0, z: 0 }, { x: .63, y: 1.6, z: 0 }, 100, true);
assert.equal(sprint.sprintRequested, true);
const swim = A.measureMovement({ x: 0, z: 0 }, { x: .3, y: -1, z: 0 }, 100, false);
assert.equal(swim.inWater, true);
const forgedSafeSurface = A.measureMovement({ x: 0, z: 0, y: -1 }, { x: .3, y: -1, z: 0 }, 100, true);
assert.equal(forgedSafeSurface.inWater, true, 'klien tidak dapat meniadakan status berenang lewat flag safe palsu');
assert.equal(swim.sprintRequested, false);
const paused = A.advance({ hp: 50, f: 50, w: 50, s: 50 }, .25, { active: false });
assert.deepEqual(paused.status, { hp: 50, f: 50, w: 50, s: 50, venom: 0 });
const running = A.advance({ hp: 100, f: 100, w: 100, s: 50 }, .25, { active: true, moving: true, sprintRequested: true, sprintDrain: 18 });
assert.equal(running.status.s, 45.5);
assert.equal(running.status.venom, 0);
console.log('survival-authority-core: PASS (snapshot server-owned, konsumsi, damage, gerakan, simulasi)');
