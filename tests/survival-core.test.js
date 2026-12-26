'use strict';
const assert = require('node:assert/strict');
const S = require('../game/raft/js/survival-core.js');

assert.deepEqual(S.normalizeStatus({ hp: 80, f: 70, w: 60, s: 50 }), { hp: 80, f: 70, w: 60, s: 50 });
assert.deepEqual(S.normalizeStatus({ hp: -5, f: 150, w: NaN, s: Infinity }), { hp: 0, f: 100, w: 100, s: 100 });
assert.deepEqual(S.normalizeStatus({ hp: 55, f: 44, w: 33 }), { hp: 55, f: 44, w: 33, s: 100 }, 'save lama mendapat stamina awal');
assert.deepEqual(S.normalizeStatus(null), { hp: 100, f: 100, w: 100, s: 100 });

assert.deepEqual(S.applyFood({ hp: 90, f: 50, w: 50, s: 40 }, [20, 30, 'makan', 5, 15]), { hp: 95, f: 70, w: 80, s: 55 });
assert.deepEqual(S.applyFood({ hp: 99, f: 95, w: 90, s: 95 }, [20, 30, '', 10, 20]), { hp: 100, f: 100, w: 100, s: 100 }, 'efek makanan tidak melewati batas');
assert.deepEqual(S.applyFood({ hp: 20, f: 20, w: 20, s: 20 }, [5, 0, 'old']), { hp: 20, f: 25, w: 20, s: 20 }, 'resep makanan lama tanpa stamina tetap aman');
assert.equal(S.canSprint({ s: 0.5 }), false);
assert.equal(S.canSprint({ s: 0.51 }), true);

const idle = S.advance({ hp: 100, f: 100, w: 100, s: 50 }, 1, { active: true });
assert.equal(idle.status.f, 99.88);
assert.equal(idle.status.w, 99.82);
assert.equal(idle.status.s, 68, 'stamina pulih saat diam');
assert.equal(idle.status.hp, 100);

const sprint = S.advance({ hp: 100, f: 100, w: 100, s: 50 }, 1, { active: true, moving: true, sprintRequested: true });
assert.equal(sprint.sprinting, true);
assert.equal(sprint.status.s, 32, 'lari menguras stamina');
const exhausted = S.advance({ hp: 100, f: 100, w: 100, s: 0.2 }, 1, { active: true, moving: true, sprintRequested: true });
assert.equal(exhausted.sprinting, false, 'stamina habis mencegah lari');
assert.equal(exhausted.status.s, 9.2, 'stamina mulai pulih saat lari tak lagi diizinkan');

const swim = S.advance({ hp: 100, f: 100, w: 100, s: 50 }, 1, { active: true, moving: true, sprintRequested: true, inWater: true });
assert.equal(swim.sprinting, false, 'lari tidak aktif saat berenang');
assert.equal(swim.status.s, 59, 'stamina pulih saat tidak berlari');

const starvation = S.advance({ hp: 50, f: 0, w: 50, s: 50 }, 1, { active: true });
assert.equal(starvation.status.hp, 48, 'kelaparan/kehausan mengurangi HP');
const recovery = S.advance({ hp: 50, f: 50, w: 50, s: 50 }, 1, { active: true });
assert.equal(recovery.status.hp, 50.8, 'HP pulih perlahan saat kebutuhan terpenuhi');

const lowNeeds = S.advance({ hp: 100, f: 10, w: 10, s: 50 }, 1, { active: true, moving: true });
assert.equal(lowNeeds.status.s, 54.95, 'stamina pulih lebih lambat saat lapar/haus');
const dead = S.advance({ hp: 1, f: 0, w: 0, s: 5 }, 1, { active: true, starvationDamage: 2 });
assert.equal(dead.dead, true, 'HP nol memicu status mati');
assert.equal(dead.fainted, false, 'kematian tidak lagi disamarkan sebagai pingsan');
assert.equal(dead.status.hp, 0, 'HP tidak dipulihkan otomatis setelah kematian');
const remainsDead = S.advance(dead.status, 1, { active: true });
assert.equal(remainsDead.dead, true, 'karakter tidak bangkit sendiri karena regenerasi HP');
assert.equal(remainsDead.status.hp, 0, 'HP nol tetap terminal hingga respawn');

console.log('survival-core: 24 pemeriksaan lulus');
