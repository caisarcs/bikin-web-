/* Pure survival-state rules. Shared by the game and Node tests. */
(function (root) {
  'use strict';

  const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
  const numeric = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;

  function normalizeStatus(status) {
    const source = status && typeof status === 'object' && !Array.isArray(status) ? status : {};
    return {
      hp: clamp(numeric(source.hp, 100)),
      f: clamp(numeric(source.f, 100)),
      w: clamp(numeric(source.w, 100)),
      s: clamp(numeric(source.s, 100))
    };
  }

  function applyFood(status, food) {
    const next = normalizeStatus(status);
    if (!Array.isArray(food)) return next;
    next.f = clamp(next.f + numeric(food[0], 0));
    next.w = clamp(next.w + numeric(food[1], 0));
    next.hp = clamp(next.hp + numeric(food[3], 0));
    next.s = clamp(next.s + numeric(food[4], 0));
    return next;
  }

  function canSprint(status) {
    return normalizeStatus(status).s > 0.5;
  }

  function advance(status, dt, options = {}) {
    const next = normalizeStatus(status);
    const step = clamp(numeric(dt, 0), 0, 1);
    if (!options || options.active !== true || step === 0) {
      return { status: next, fainted: false, dead: next.hp <= 0, sprinting: false };
    }

    if (next.hp <= 0) return { status: next, fainted: false, dead: true, sprinting: false };

    const difficulty = clamp(numeric(options.difficultyMultiplier, 1), 0.25, 3);
    const hungerDrain = clamp(numeric(options.hungerDrain, 0.12), 0, 10);
    const hydrationDrain = clamp(numeric(options.hydrationDrain, 0.18), 0, 10);
    next.f = clamp(next.f - hungerDrain * difficulty * step);
    next.w = clamp(next.w - hydrationDrain * difficulty * step);

    if (next.f <= 0 || next.w <= 0) {
      next.hp = clamp(next.hp - clamp(numeric(options.starvationDamage, 2), 0, 100) * step);
    } else {
      next.hp = clamp(next.hp + clamp(numeric(options.healthRegen, 0.8), 0, 100) * step);
    }

    const moving = options.moving === true;
    const inWater = options.inWater === true;
    const wantsSprint = options.sprintRequested === true && moving && !inWater;
    const sprinting = wantsSprint && next.s > 0.5;
    if (sprinting) {
      next.s = clamp(next.s - clamp(numeric(options.sprintDrain, 18), 0, 100) * step);
    } else {
      const baseRegen = moving
        ? clamp(numeric(options.regenMoving, 9), 0, 100)
        : clamp(numeric(options.regenIdle, 18), 0, 100);
      const needsLow = next.f < 20 || next.w < 20;
      next.s = clamp(next.s + baseRegen * (needsLow ? 0.55 : 1) * step);
    }

    const dead = next.hp <= 0;
    if (dead) next.hp = 0;
    return { status: next, fainted: false, dead, sprinting };
  }

  const api = Object.freeze({ normalizeStatus, applyFood, canSprint, advance });
  root.RAFT_SURVIVAL_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
