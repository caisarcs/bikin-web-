/* Server-owned survival rules and safe profile reconciliation. */
'use strict';
const Survival = require('./survival-core.js');

const DIFFICULTY = Object.freeze({
  Mudah: Object.freeze({ drain: .6, damage: 8 }),
  Normal: Object.freeze({ drain: 1, damage: 14 }),
  Sulit: Object.freeze({ drain: 1.4, damage: 20 }),
  'Bertahan Hidup': Object.freeze({ drain: 1.9, damage: 28 }),
  'Raja Hiu': Object.freeze({ drain: 2.2, damage: 40 })
});

// This is the canonical server copy of the client food effects. Client-supplied
// foodEffect arrays are never used to mutate authoritative status.
const FOOD = Object.freeze({
  kelapa: Object.freeze([25, 30, 'Segar!', 3, 8]),
  kaleng: Object.freeze([30, 5, 'Kenyang!', 6, 4]),
  ikan: Object.freeze([18, 0, 'Ikan mentah', 2, 2]),
  ikanmatang: Object.freeze([35, 0, 'Ikan matang!', 8, 10]),
  air: Object.freeze([0, 45, 'Air bersih menyegarkan!', 0, 8]),
  kentang: Object.freeze([15, 0, 'Kentang mentah', 0, 3]),
  bit: Object.freeze([14, 5, 'Bit segar', 0, 4]),
  nanas: Object.freeze([18, 12, 'Nanas segar', 1, 8]),
  semangka: Object.freeze([12, 30, 'Semangka segar', 1, 12]),
  mangga: Object.freeze([18, 10, 'Mangga segar', 1, 8]),
  jusbuah: Object.freeze([10, 40, 'Jus buah segar!', 2, 15]),
  supikan: Object.freeze([42, 18, 'Sup ikan hangat!', 12, 20]),
  kentangpanggang: Object.freeze([28, 0, 'Kentang panggang!', 3, 8]),
  bitpanggang: Object.freeze([25, 5, 'Bit panggang!', 3, 8]),
  daging: Object.freeze([22, 0, 'Daging mentah, lumayan mengenyangkan!', 2, 4]),
  dagingpanggang: Object.freeze([38, 0, 'Daging panggang memulihkan tenaga!', 8, 14]),
  perbanherbal: Object.freeze([0, 0, 'Perban herbal memulihkan kesehatan dan menetralkan racun.', 38, 8])
});

function difficulty(name) { return DIFFICULTY[name] || DIFFICULTY.Normal; }
function normalizeStatus(status) {
  const source = status && typeof status === 'object' && !Array.isArray(status) ? status : {};
  const normalized = Survival.normalizeStatus(source);
  normalized.venom = typeof source.venom === 'number' && Number.isFinite(source.venom)
    ? Math.max(0, Math.min(60, source.venom)) : 0;
  return normalized;
}
function foodEffect(itemId) { return Object.hasOwn(FOOD, itemId) ? [...FOOD[itemId]] : null; }
function applyFood(status, itemId) {
  const effect = foodEffect(itemId);
  if (!effect) return null;
  const next = normalizeStatus(Survival.applyFood(status, effect));
  next.venom = itemId === 'perbanherbal' ? 0 : normalizeStatus(status).venom;
  return next;
}
function mergeSnapshot(existing, incoming) {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return null;
  const previous = existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : null;
  const next = { ...incoming };
  // Once a profile exists, only server simulation/transactions may change status.
  next.status = normalizeStatus(previous && previous.status ? previous.status : incoming.status);
  // Difficulty is a persisted server profile setting, not an every-12-second client update.
  next.difficulty = previous && DIFFICULTY[previous.difficulty]
    ? previous.difficulty
    : (DIFFICULTY[incoming.difficulty] ? incoming.difficulty : 'Normal');
  return next;
}
function applyDamage(status, baseDamage, difficultyName, gear = {}) {
  const config = difficulty(difficultyName);
  const armorId = gear && gear.zirahkuat ? 'zirahkuat' : gear && gear.zirah ? 'zirah' : null;
  const armor = armorId === 'zirahkuat' ? .62 : armorId === 'zirah' ? .38 : 0;
  const damage = Math.max(0, Math.min(100, Number.isFinite(baseDamage) ? baseDamage : 0))
    * (config.damage / 14) * (1 - armor);
  const next = normalizeStatus(status);
  next.hp = Math.max(0, next.hp - damage);
  return { status: next, damage, armorId };
}
function measureMovement(previous, current, elapsedMs, safeSurface = false) {
  if (!previous || !current || ![previous.x, previous.z, current.x, current.z].every(Number.isFinite)
    || !Number.isFinite(elapsedMs) || elapsedMs < 60 || elapsedMs > 1500) {
    return { speed: 0, moving: false, sprintRequested: false, inWater: Number.isFinite(Number(current && current.y)) && Number(current && current.y) < .5 };
  }
  const distance = Math.hypot(current.x - previous.x, current.z - previous.z);
  const speed = Math.min(30, distance / (elapsedMs / 1000));
  // Do not trust the client-provided safe-surface flag for survival; depth is derived from the accepted Y sample.
  const inWater = Number.isFinite(current.y) && current.y < .5;
  return {
    speed,
    moving: speed > .6,
    sprintRequested: !inWater && speed >= 5.2 && speed <= 8.2,
    inWater
  };
}
function advance(status, dt, options = {}) {
  const result = Survival.advance(status, dt, options);
  const normalized = normalizeStatus(result.status);
  normalized.venom = normalizeStatus(status).venom;
  return { ...result, status: normalized };
}

module.exports = Object.freeze({ DIFFICULTY, FOOD, difficulty, foodEffect, normalizeStatus, applyFood, mergeSnapshot, applyDamage, measureMovement, advance });
