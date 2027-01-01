/* F11.95: deterministic surface resource outcrops and server-authoritative mining. */
(function (root, factory) {
  'use strict';
  const world = typeof module === 'object' && module.exports
    ? require('./island-world-core.js')
    : root.RAFT_ISLAND_WORLD;
  const api = factory(world);
  root.RAFT_RESOURCE_NODE_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function (IslandWorld) {
  'use strict';
  const VERSION = 1;
  const DISTRIBUTION_VERSION = Number(IslandWorld?.RESOURCE_DISTRIBUTION_VERSION) === 2 ? 2 : 1;
  const MINING_COOLDOWN_MS = 460;
  const MAX_HITS_REQUIRED = 7;
  const MAX_NODE_RECORDS = 100000;
  const ITEM_BY_MINERAL = Object.freeze({
    'iron-ore': 'bijihbesi',
    'copper-ore': 'bijihtembaga',
    clay: 'tanahliat',
    shell: 'kerang'
  });
  const plain = value => !!value && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  const finite = (...values) => values.every(Number.isFinite);

  function itemForMineral(mineral) {
    return ITEM_BY_MINERAL[mineral] || 'batu';
  }

  function stableUnit(island, seed, slot, salt) {
    const derived = IslandWorld.deriveIslandSeed(seed, island, (salt ^ Math.imul(slot + 1, 0x9e3779b1)) >>> 0);
    return (IslandWorld.hashSeed(derived) >>> 0) / 0x100000000;
  }

  function resourceDistributionProfile(island, seed) {
    if (DISTRIBUTION_VERSION < 2 || !Number.isSafeInteger(island) || island < 0) return null;
    const descriptor = IslandWorld.getIsland(island, seed);
    if (!descriptor) return null;
    const architecture = IslandWorld.biomeArchitectureProfile?.(island, seed);
    const resources = architecture?.resources || Object.create(null);
    const rare = IslandWorld.rareIslandProfile?.(island, seed);
    const volcanic = IslandWorld.volcanicProfile?.(island, seed);
    const shape = IslandWorld.islandShape?.(island, seed);
    const shellAffinity = descriptor.biome === 'coral' ? .76
      : shape?.form === 'atoll' || shape?.form === 'crescent' ? .62
        : descriptor.biome === 'mangrove' ? .24 : .08;
    const weights = Object.freeze({
      batu: Math.max(.08, Number(resources.stone) || .40),
      tanahliat: Math.max(.04, Number(resources.clay) || .20),
      bijihbesi: Math.max(.04, Number(resources.iron) || .18),
      bijihtembaga: Math.max(.04, Number(resources.copper) || .16),
      kerang: shellAffinity
    });
    const rarityBias = rare?.eligible ? (rare.rarity === 'mythic' ? .18 : .10) : volcanic?.eligible ? .035 : 0;
    return Object.freeze({ version: DISTRIBUTION_VERSION, biome: architecture?.biome || descriptor.biome,
      baseBiome: descriptor.biome, landform: shape?.form || 'lowland', rareTheme: rare?.eligible ? rare.theme : null,
      rareIslandTier: rare?.eligible ? rare.rarity : null, volcanic: !!volcanic?.eligible,
      rarityBias, weights });
  }

  function selectResourceItem(island, seed, slot, deposit, profile) {
    if (DISTRIBUTION_VERSION < 2 || !profile) return itemForMineral(deposit.mineral);
    const baseItem = itemForMineral(deposit.mineral);
    const candidates = Object.entries(profile.weights).map(([itemId, weight]) => ({
      itemId, weight: Math.max(.01, weight) * (itemId === baseItem ? 1.55 : 1)
    }));
    const total = candidates.reduce((sum, row) => sum + row.weight, 0);
    let roll = stableUnit(island, seed, slot, 0xF1196A01) * total;
    for (const row of candidates) {
      roll -= row.weight;
      if (roll <= 0) return row.itemId;
    }
    return candidates[candidates.length - 1]?.itemId || baseItem;
  }

  function rarityForNode(island, seed, slot, deposit, profile) {
    if (DISTRIBUTION_VERSION < 2) return null;
    const random = stableUnit(island, seed, slot, 0xF1196A02);
    const score = Math.max(0, Math.min(1, deposit.richness * .68 + random * .32 + (profile?.rarityBias || 0)));
    let rarity = score >= .91 ? 'epic' : score >= .75 ? 'rare' : score >= .54 ? 'uncommon' : 'common';
    // A rare exploration island always has one meaningful resource discovery.
    if (slot === 0 && profile?.rareIslandTier === 'mythic') rarity = 'epic';
    else if (slot === 0 && profile?.rareIslandTier === 'rare' && (rarity === 'common' || rarity === 'uncommon')) rarity = 'rare';
    const finalScore = slot === 0 && profile?.rareIslandTier === 'mythic' ? Math.max(score, .96)
      : slot === 0 && profile?.rareIslandTier === 'rare' ? Math.max(score, .82) : score;
    return Object.freeze({ rarity, score: Number(finalScore.toFixed(3)) });
  }

  function nodeLayout(island, seed) {
    if (!IslandWorld || !Number.isSafeInteger(island) || island < 0
      || IslandWorld.GEOLOGY_VERSION < 2 || typeof IslandWorld.geologyDepositLayout !== 'function') return Object.freeze([]);
    const worldSeed = seed === undefined ? IslandWorld.DEFAULT_SEED : seed;
    if (!Number.isSafeInteger(worldSeed) || worldSeed < 0 || worldSeed > 0xffffffff) return Object.freeze([]);
    const descriptor = IslandWorld.getIsland(island, worldSeed);
    const profile = descriptor && IslandWorld.geologyProfile(island, worldSeed);
    if (!descriptor || !profile) return Object.freeze([]);
    const deposits = IslandWorld.geologyDepositLayout(island, worldSeed);
    const distribution = resourceDistributionProfile(island, worldSeed);
    const rows = [];
    for (let slot = 0; slot < deposits.length; slot++) {
      const deposit = deposits[slot];
      if (!deposit || !finite(deposit.x, deposit.z, deposit.radius, deposit.richness)
        || !IslandWorld.isLand(island, deposit.x, deposit.z, worldSeed)) continue;
      const grade = deposit.grade === 'rich' || deposit.grade === 'moderate' ? deposit.grade : 'trace';
      const rarityInfo = rarityForNode(island, worldSeed, slot, deposit, distribution);
      const rarity = rarityInfo?.rarity;
      const itemId = selectResourceItem(island, worldSeed, slot, deposit, distribution);
      const surfaceY = IslandWorld.terrainHeight(island, deposit.x, deposit.z, worldSeed);
      if (!Number.isFinite(surfaceY)) continue;
      const formation = profile.formations?.[0] || profile.form || 'bedrock';
      const baseHits = grade === 'rich' ? 5 : grade === 'moderate' ? 4 : 3;
      const baseQuantity = grade === 'rich' ? 3 : grade === 'moderate' ? 2 : 1;
      const rarityRank = rarity === 'epic' ? 3 : rarity === 'rare' ? 2 : rarity === 'uncommon' ? 1 : 0;
      const hitsRequired = DISTRIBUTION_VERSION >= 2 ? Math.min(MAX_HITS_REQUIRED, baseHits + (rarityRank >= 2 ? 1 : rarityRank === 1 ? 0 : 0)) : baseHits;
      const quantity = DISTRIBUTION_VERSION >= 2 ? Math.min(5, baseQuantity + (rarityRank >= 3 ? 2 : rarityRank >= 2 ? 1 : 0)) : baseQuantity;
      rows.push(Object.freeze({
        id: `outcrop-${slot}`,
        island,
        x: deposit.x,
        y: Number(surfaceY.toFixed(3)),
        z: deposit.z,
        radius: Number(Math.max(1.15, Math.min(2.2, deposit.radius * .22)).toFixed(3)),
        mineral: deposit.mineral,
        itemId,
        hostRock: deposit.hostRock,
        biome: descriptor.biome,
        landform: profile.form,
        formation,
        grade,
        ...(DISTRIBUTION_VERSION >= 2 ? { rarity, rarityScore: rarityInfo.score, distributionVersion: DISTRIBUTION_VERSION,
          resourceBiome: distribution?.biome || descriptor.biome, rareTheme: distribution?.rareTheme || null } : {}),
        richness: deposit.richness,
        hitsRequired,
        reward: Object.freeze({ itemId, quantity })
      }));
    }
    return Object.freeze(rows);
  }

  function keyFor(island, nodeId) { return `${island}:${nodeId}`; }

  function getNode(island, nodeId, seed) {
    if (typeof nodeId !== 'string') return null;
    return nodeLayout(island, seed).find(row => row.id === nodeId) || null;
  }

  function isNearNode(island, nodeId, x, y, z, range = 5.2, seed) {
    if (!finite(x, z, range) || range <= 0 || (y !== null && y !== undefined && !Number.isFinite(y))) return false;
    const node = getNode(island, nodeId, seed);
    if (!node || Math.hypot(x - node.x, z - node.z) > range) return false;
    return y === null || y === undefined || Math.abs(y - node.y) <= 6.5;
  }

  function miningCooldownRemaining(lastAt, now, interval = MINING_COOLDOWN_MS) {
    if (!Number.isFinite(now) || !Number.isFinite(interval) || interval <= 0 || !Number.isFinite(lastAt)) return 0;
    return Math.max(0, interval - Math.max(0, now - lastAt));
  }

  function applyHit(snapshot, island, nodeId, seed) {
    const current = plain(snapshot) ? snapshot : Object.create(null);
    const node = getNode(island, nodeId, seed);
    if (!node) return { ok: false, reason: 'Endapan mineral permukaan tidak ditemukan.' };
    const key = keyFor(island, nodeId), previous = current[key] || { hits: 0, depleted: false };
    if (!plain(previous) || !Number.isInteger(previous.hits) || previous.hits < 0
      || previous.hits >= node.hitsRequired || previous.depleted === true) {
      return { ok: false, reason: 'Endapan mineral ini sudah habis ditambang.' };
    }
    const hits = previous.hits + 1;
    const depleted = hits >= node.hitsRequired;
    return {
      ok: true,
      key,
      update: Object.freeze({ island, nodeId, hits, depleted, hitsRequired: node.hitsRequired }),
      reward: depleted ? node.reward : null
    };
  }

  function validateSnapshot(snapshot, seed) {
    if (snapshot === undefined || snapshot === null) return true;
    if (!plain(snapshot)) return false;
    const entries = Object.entries(snapshot);
    if (entries.length > MAX_NODE_RECORDS) return false;
    for (const [key, row] of entries) {
      const match = /^(\d{1,9}):(outcrop-\d{1,2})$/.exec(key);
      if (!match || !plain(row) || !Number.isInteger(row.hits) || row.hits < 1
        || typeof row.depleted !== 'boolean') return false;
      const island = Number(match[1]), node = getNode(island, match[2], seed);
      if (!node || row.hits > node.hitsRequired || row.hits > MAX_HITS_REQUIRED
        || row.depleted !== (row.hits >= node.hitsRequired)) return false;
    }
    return true;
  }

  return Object.freeze({ VERSION, DISTRIBUTION_VERSION, MINING_COOLDOWN_MS, MAX_NODE_RECORDS, MAX_HITS_REQUIRED, itemForMineral,
    resourceDistributionProfile, nodeLayout, getNode, keyFor, isNearNode, miningCooldownRemaining, applyHit, validateSnapshot });
});
