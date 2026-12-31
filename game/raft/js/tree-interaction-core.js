/* Deterministic, versioned tree-chop feedback and rewards. Server owns all outcomes. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.RAFT = root.RAFT || {};
    root.RAFT.treeInteractionCore = api;
    root.RAFT_TREE_INTERACTION = api;
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';
  const VERSION = 2;
  const REQUIRED_HITS = 5;
  const FAMILY_FRUIT = Object.freeze({ coconut: 'kelapa', mango: 'mangga' });
  const FAMILY_CONFIG = Object.freeze({
    coconut: Object.freeze({ barkResistance: .72, shake: 1.12, woodBonus: 0, fruitChance: .56 }),
    banyan: Object.freeze({ barkResistance: 1.08, shake: .78, woodBonus: 1, fruitChance: 0 }),
    mango: Object.freeze({ barkResistance: .86, shake: .96, woodBonus: 0, fruitChance: .46 }),
    banana: Object.freeze({ barkResistance: .48, shake: 1.18, woodBonus: 0, fruitChance: 0 }),
    bamboo: Object.freeze({ barkResistance: .40, shake: 1.24, woodBonus: 0, fruitChance: 0 }),
    mangrove: Object.freeze({ barkResistance: 1.02, shake: .84, woodBonus: 1, fruitChance: 0 }),
    hardwood: Object.freeze({ barkResistance: 1.16, shake: .74, woodBonus: 1, fruitChance: 0 }),
    conifer: Object.freeze({ barkResistance: .94, shake: .91, woodBonus: 0, fruitChance: 0 }),
    generic: Object.freeze({ barkResistance: .82, shake: 1, woodBonus: 0, fruitChance: 0 })
  });
  const STAGES = Object.freeze({
    juvenile: Object.freeze({ resistance: .72, woodScale: .72 }),
    young: Object.freeze({ resistance: .86, woodScale: .88 }),
    mature: Object.freeze({ resistance: 1, woodScale: 1 }),
    'old-growth': Object.freeze({ resistance: 1.16, woodScale: 1.18 })
  });
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const validIdentity = identity => !!identity && identity.treeInteractionVersion === VERSION;
  function hash32(seed, island, slot, hit = 0, salt = 0) {
    let value = (Number(seed) >>> 0) ^ Math.imul((Number(island) + 1) | 0, 0x9e3779b1)
      ^ Math.imul((Number(slot) + 1) | 0, 0x85ebca6b) ^ Math.imul((Number(hit) + 1) | 0, 0xc2b2ae35) ^ (salt >>> 0);
    value ^= value >>> 16; value = Math.imul(value, 0x7feb352d);
    value ^= value >>> 15; value = Math.imul(value, 0x846ca68b); value ^= value >>> 16;
    return value >>> 0;
  }
  function roll(seed, island, slot, hit, salt = 0) { return hash32(seed, island, slot, hit, salt) / 0x100000000; }
  function profileFor(tree, identity) {
    if (!validIdentity(identity) || !tree || typeof tree !== 'object') return null;
    const family = Object.prototype.hasOwnProperty.call(FAMILY_CONFIG, tree.treeFamily) ? tree.treeFamily : 'generic';
    const familyProfile = FAMILY_CONFIG[family], stage = STAGES[tree.growthStage] || STAGES.mature;
    const scale = clamp(Number.isFinite(tree.scale) ? tree.scale : 1, .45, 2.4);
    const stageWood = tree.growthStage === 'old-growth' ? 1 : 0;
    const fruitItemId = tree.fruiting === true ? (FAMILY_FRUIT[family] || null) : null;
    const fruitChance = fruitItemId ? familyProfile.fruitChance : 0;
    const totalWoodBonus = familyProfile.woodBonus + stageWood + (scale >= 1.55 ? 1 : 0);
    return Object.freeze({ version: VERSION, family, growthStage: STAGES[tree.growthStage] ? tree.growthStage : 'mature',
      barkResistance: Number((familyProfile.barkResistance * stage.resistance).toFixed(3)),
      shakeStrength: Number((familyProfile.shake * (1.08 - Math.min(1.5, scale) * .08)).toFixed(3)),
      woodBonus: clamp(totalWoodBonus, 0, 2), woodScale: stage.woodScale, fruitItemId,
      fruitChance: Number(fruitChance.toFixed(3)), hitsRequired: REQUIRED_HITS });
  }
  function damageStage(hits) {
    const count = clamp(Number.isInteger(hits) ? hits : 0, 0, REQUIRED_HITS);
    return ['intact', 'scored', 'notched', 'split', 'severed', 'falling'][count];
  }
  function impactFor(tree, hit, identity) {
    const profile = profileFor(tree, identity);
    if (!profile) return null;
    const stage = damageStage(hit);
    return Object.freeze({ version: VERSION, hit, hitsRequired: REQUIRED_HITS, damageStage: stage,
      impactStrength: Number(clamp(profile.shakeStrength / profile.barkResistance, .42, 1.55).toFixed(3)),
      barkResistance: profile.barkResistance, family: profile.family, growthStage: profile.growthStage });
  }
  function rewardFor(tree, context = {}) {
    const identity = context.identity, profile = profileFor(tree, identity);
    if (!profile) return null;
    const seed = Number.isSafeInteger(context.seed) ? context.seed : 0;
    const island = Number.isSafeInteger(context.island) ? context.island : 0;
    const slot = Number.isSafeInteger(context.slot) ? context.slot : 0;
    const hit = clamp(Number.isInteger(context.hit) ? context.hit : 1, 1, REQUIRED_HITS);
    const rewards = { kayu: 1 };
    if (roll(seed, island, slot, hit, 0xF1194A01) < .4) rewards.daun = 1;
    if (hit >= REQUIRED_HITS) {
      rewards.kayu += 3 + profile.woodBonus;
      if (profile.fruitItemId && roll(seed, island, slot, hit, 0xF1194A02) < profile.fruitChance) rewards[profile.fruitItemId] = 1;
    }
    return Object.freeze(rewards);
  }
  function fallMotion(seed, island, slot, tree, identity) {
    const profile = profileFor(tree, identity);
    if (!profile) return null;
    const value = hash32(seed, island, slot, REQUIRED_HITS, 0xF1194A03);
    const yaw = (value / 0x100000000) * Math.PI * 2;
    const scale = clamp(Number.isFinite(tree.scale) ? tree.scale : 1, .45, 2.4);
    return Object.freeze({ version: VERSION, axisX: Number(Math.cos(yaw).toFixed(5)), axisY: 0,
      axisZ: Number(Math.sin(yaw).toFixed(5)), duration: Number(clamp(1.05 + scale * .22 + profile.barkResistance * .08, 1.15, 1.82).toFixed(3)),
      maxAngle: Number((Math.PI * (.43 + Math.min(.07, scale * .025))).toFixed(4)), direction: Number(yaw.toFixed(5)) });
  }
  function cooldownMs(weapon) { return weapon === 'kapakbesi' ? 460 : weapon === 'kapak' ? 560 : 700; }
  function cooldownRemaining(lastAt, now, weapon) {
    if (!Number.isFinite(now) || !Number.isFinite(lastAt) || lastAt <= 0) return 0;
    return Math.max(0, cooldownMs(weapon) - Math.max(0, now - lastAt));
  }
  return Object.freeze({ VERSION, REQUIRED_HITS, validIdentity, hash32, roll, profileFor, damageStage, impactFor, rewardFor, fallMotion, cooldownMs, cooldownRemaining });
});
