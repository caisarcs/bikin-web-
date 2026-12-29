/* F8: deterministic archipelago layout and server-authoritative supply caches.
 * Pure JavaScript: safe to load in a browser and require() on the server.
 */
(function (root) {
  'use strict';

  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const DEFAULT_SEED = 0x5a17f8;
  const ALL_ISLANDS_CACHE = new Map();
  const LANDSCAPE_CACHE = new Map();
  const WORLD_DISTANCE_SCALE = 5;
  const ISLAND_RADIUS_SCALE = 6;
  const BASE_STORY = Object.freeze([
    { id: 'radio-tower', name: 'Menara Radio', distance: 150, x: -14, radius: 53, biome: 'rocky' },
    { id: 'vasagatan', name: 'Vasagatan', distance: 420, x: 14, radius: 59, biome: 'wreck' },
    { id: 'balboa', name: 'Balboa', distance: 760, x: -14, radius: 62, biome: 'lush' },
    { id: 'caravan', name: 'Caravan Island', distance: 1160, x: 14, radius: 62, biome: 'mangrove' },
    { id: 'tangaroa', name: 'Tangaroa', distance: 1640, x: -14, radius: 67, biome: 'urban' },
    { id: 'varuna', name: 'Varuna Point', distance: 2200, x: 14, radius: 62, biome: 'coral' },
    { id: 'temperance', name: 'Temperance', distance: 2840, x: -14, radius: 67, biome: 'cold' },
    { id: 'utopia', name: 'Utopia', distance: 3560, x: 0, radius: 73, biome: 'oasis' }
  ]);
  const STORY = Object.freeze(BASE_STORY.map(row => Object.freeze({ ...row,
    distance: row.distance * WORLD_DISTANCE_SCALE, radius: row.radius * ISLAND_RADIUS_SCALE })));
  const BIOMES = Object.freeze({
    tropical: Object.freeze({ name: 'Tropis', land: 0xd9c18c, grass: 0x4c9b49, leaf: 0x30954a, pool: ['kayu', 'daun', 'kelapa', 'nanas', 'mangga', 'seednanas', 'seedaloe'] }),
    rocky: Object.freeze({ name: 'Karang Batu', land: 0xb9a58a, grass: 0x78916c, leaf: 0x5c865b, pool: ['batu', 'pasir', 'tanahliat', 'bijihbesi', 'bijihtembaga'] }),
    mangrove: Object.freeze({ name: 'Bakau', land: 0xb7aa76, grass: 0x65884c, leaf: 0x427a44, pool: ['kayu', 'daun', 'rumputlaut', 'tanahliat', 'kelapa', 'seedrami'] }),
    coral: Object.freeze({ name: 'Laguna Karang', land: 0xe5d0a0, grass: 0x69a66b, leaf: 0x449b60, pool: ['pasir', 'rumputlaut', 'batu', 'kerang', 'bunga'] }),
    lush: Object.freeze({ name: 'Hutan Subur', land: 0xd9c18c, grass: 0x438c3d, leaf: 0x267e37, pool: ['kayu', 'kelapa', 'bunga', 'nanas', 'mangga', 'seedmangga', 'seedaloe', 'seedrami'] }),
    cold: Object.freeze({ name: 'Batu Dingin', land: 0xc3c9c8, grass: 0x9aac9b, leaf: 0x637e70, pool: ['batu', 'bijihbesi', 'bijihtembaga', 'bulu', 'kulit'] }),
    wreck: Object.freeze({ name: 'Pantai Bangkai Kapal', land: 0xc7b58f, grass: 0x73956b, leaf: 0x4c8457, pool: ['besi', 'plastik', 'kayu', 'tali', 'baut'] }),
    urban: Object.freeze({ name: 'Pulau Beton', land: 0xb8b9a8, grass: 0x75906e, leaf: 0x5d8e55, pool: ['besi', 'baut', 'engsel', 'ingotbesi', 'papanSirkuit'] }),
    oasis: Object.freeze({ name: 'Oasis', land: 0xe4cf98, grass: 0x68a55d, leaf: 0x3a9b4c, pool: ['kelapa', 'air', 'bunga', 'nanas', 'semangka', 'mangga'] })
  });
  const EXTRA_DISTANCE = Object.freeze([290, 590, 960, 1410, 1920, 2490, 3190, 4020].map(value => value * WORLD_DISTANCE_SCALE));
  const EXTRA_NAMES = Object.freeze([
    'Pulau Serpihan', 'Laguna Sunyi', 'Hutan Bakau', 'Tanjung Besi',
    'Atol Hijau', 'Karang Senja', 'Punggung Es', 'Oasis Terpencil'
  ]);
  const EXTRA_BIOMES = Object.freeze(['tropical', 'coral', 'mangrove', 'rocky', 'lush', 'coral', 'cold', 'oasis']);

  function hashSeed(seed) {
    let h = Number(seed) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function rng(seed) {
    let a = hashSeed(seed) || 0x6d2b79f5;
    return function random() {
      a += 0x6d2b79f5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function generateExtras(seed = DEFAULT_SEED) {
    const random = rng(seed);
    return EXTRA_DISTANCE.map((distance, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      return Object.freeze({
        id: `explore-${String(i + 1).padStart(2, '0')}`,
        index: STORY.length + i,
        name: EXTRA_NAMES[i],
        description: `Pulau opsional dengan bioma ${BIOMES[EXTRA_BIOMES[i]].name.toLowerCase()}. Jelajahi pantai dan peti perbekalannya untuk mengumpulkan material.`,
        distance,
        x: Number((side * (18 + random() * 5)).toFixed(2)),
        radius: Number(((50 + random() * 18) * ISLAND_RADIUS_SCALE).toFixed(2)),
        biome: EXTRA_BIOMES[i]
      });
    });
  }
  function allIslands(seed = DEFAULT_SEED) {
    const key = Number(seed) >>> 0;
    if (!ALL_ISLANDS_CACHE.has(key)) ALL_ISLANDS_CACHE.set(key, STORY.concat(generateExtras(key)));
    return ALL_ISLANDS_CACHE.get(key);
  }
  function radii(seed = DEFAULT_SEED) {
    return allIslands(seed).map(island => island.radius);
  }
  // The old project had no active player saves when the world-scale reset shipped.
  // New fauna now uses the expanded physical island radius, not the legacy footprint.
  function legacyRadii(seed = DEFAULT_SEED) {
    return allIslands(seed).map(island => island.radius);
  }
  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1)));
    return t * t * (3 - 2 * t);
  }
  function landscapeLayout(index, seed = DEFAULT_SEED) {
    const cacheKey = `${Number(seed) >>> 0}:${index}`;
    if (LANDSCAPE_CACHE.has(cacheKey)) return LANDSCAPE_CACHE.get(cacheKey);
    const island = allIslands(seed)[index];
    if (!island) return null;
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x6d2b79f5) ^ 0xA17A4D);
    const count = 2 + (index % 3);
    const peaks = Array.from({ length: count }, (_, slot) => {
      const angle = random() * Math.PI * 2;
      const radial = island.radius * (0.25 + random() * 0.22);
      return Object.freeze({
        x: Number((Math.cos(angle) * radial).toFixed(3)),
        z: Number((Math.sin(angle) * radial).toFixed(3)),
        height: Number((island.radius * (0.17 + random() * 0.13)).toFixed(3)),
        width: Number((island.radius * (0.13 + random() * 0.075)).toFixed(3)),
        kind: slot % 3 === 0 ? 'summit' : slot % 3 === 1 ? 'ridge' : 'crag'
      });
    });
    const waterfalls = Array.from({ length: 1 + index % 3 }, (_, slot) => {
      const angle = Math.atan2(peaks[slot % peaks.length].z, peaks[slot % peaks.length].x) + (random() - .5) * .85;
      const topRadius = island.radius * (0.64 + random() * .09);
      return Object.freeze({ angle: Number(angle.toFixed(5)), radius: Number(topRadius.toFixed(3)),
        width: Number((island.radius * (0.026 + random() * .022)).toFixed(3)),
        fall: Number((island.radius * (0.075 + random() * .045)).toFixed(3)) });
    });
    const buildings = 4 + index % 5;
    const ruins = 5 + index % 6;
    const villagers = 2 + index % 4;
    const settlementRadius = island.radius * (0.11 + (index % 3) * 0.018);
    const settlement = Array.from({ length: buildings }, (_, slot) => {
      const angle = (slot / buildings) * Math.PI * 2 + random() * .36;
      const radius = settlementRadius * (0.52 + random() * .48);
      return Object.freeze({ x: Number((Math.cos(angle) * radius).toFixed(3)),
        z: Number((Math.sin(angle) * radius).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)),
        width: Number((7 + random() * 5).toFixed(2)),
        height: Number((5.5 + random() * 3.5).toFixed(2)),
        depth: Number((6 + random() * 4).toFixed(2)),
        state: slot % 3 === 0 ? 'intact' : slot % 3 === 1 ? 'weathered' : 'ruined' });
    });
    const ruinSites = Array.from({ length: ruins }, (_, slot) => {
      const angle = random() * Math.PI * 2;
      const radius = island.radius * (0.26 + random() * 0.43);
      return Object.freeze({ x: Number((Math.cos(angle) * radius).toFixed(3)),
        z: Number((Math.sin(angle) * radius).toFixed(3)),
        height: Number((3 + random() * 9).toFixed(2)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), type: slot % 3 });
    });
    const people = Array.from({ length: villagers }, (_, slot) => {
      const angle = (slot / villagers) * Math.PI * 2 + random() * .45;
      const radius = settlementRadius * (0.28 + random() * .92);
      return Object.freeze({ x: Number((Math.cos(angle) * radius).toFixed(3)),
        z: Number((Math.sin(angle) * radius).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), role: slot % 3 === 0 ? 'scout' : slot % 3 === 1 ? 'gatherer' : 'builder' });
    });
    const result = Object.freeze({ peaks: Object.freeze(peaks), waterfalls: Object.freeze(waterfalls),
      buildings: Object.freeze(settlement), ruins: Object.freeze(ruinSites), people: Object.freeze(people),
      settlementRadius: Number(settlementRadius.toFixed(3)), treeClearRadius: Number((island.radius * .22).toFixed(3)) });
    LANDSCAPE_CACHE.set(cacheKey, result);
    return result;
  }
  function terrainHeight(index, x, z, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island || !Number.isFinite(x) || !Number.isFinite(z)) return 1.62;
    const radius = Math.hypot(x, z), r = radius / island.radius;
    const layout = landscapeLayout(index, seed);
    let height = 1.62 + island.radius * .115 * (1 - smoothstep(.24, .94, r)) + island.radius * .012 * Math.exp(-Math.pow(radius / (island.radius * .42), 2));
    for (const peak of layout.peaks) {
      const d = Math.hypot(x - peak.x, z - peak.z);
      const t = d / peak.width;
      height += peak.height * Math.exp(-.5 * t * t);
    }
    // A gently rolling forest floor surrounds the mountain massifs.
    height += island.radius * .008 * (Math.sin(x * .017 + index) + Math.cos(z * .014 - index * .7));
    // The final ring becomes a steep coastal escarpment rather than a flat cylinder.
    height -= (island.radius * .024 + 2.5) * smoothstep(.88, 1.015, r);
    return Number(height.toFixed(3));
  }
  function cacheOffsets(index, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    return [0, 1, 2].map(k => {
      const angle = index + k * 2.1 + 1;
      return Object.freeze({ x: Number((Math.cos(angle) * island.radius * 0.58).toFixed(4)),
        z: Number((Math.sin(angle) * island.radius * 0.58).toFixed(4)) });
    });
  }
  function cacheReward(index, cacheIndex, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island || !Number.isInteger(cacheIndex) || cacheIndex < 0 || cacheIndex > 2) return null;
    const biome = BIOMES[island.biome] || BIOMES.tropical;
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(cacheIndex + 1, 0x85ebca6b));
    const pool = biome.pool;
    const reward = {};
    const count = 2 + Math.floor(random() * 2);
    for (let n = 0; n < count; n++) {
      const id = pool[Math.floor(random() * pool.length)];
      reward[id] = (reward[id] || 0) + 1 + Math.floor(random() * 2);
    }
    const environment = ({ coral: 'reef' })[island.biome] || island.biome;
    const contextual = ItemSystem.rollEnvironment(environment, random, { draws: 1 });
    for (const [id, amount] of Object.entries(contextual)) reward[id] = (reward[id] || 0) + amount;
    return reward;
  }
  const TREES_BY_BIOME = Object.freeze({
    tropical: Object.freeze(['palm', 'broadleaf', 'broadleaf']),
    rocky: Object.freeze(['hardwood', 'pine', 'hardwood']),
    mangrove: Object.freeze(['mangrove', 'mangrove', 'palm']),
    coral: Object.freeze(['palm', 'broadleaf']),
    lush: Object.freeze(['broadleaf', 'broadleaf', 'palm', 'mangrove']),
    cold: Object.freeze(['pine', 'pine', 'hardwood']),
    wreck: Object.freeze(['palm', 'broadleaf']),
    urban: Object.freeze(['broadleaf', 'hardwood']),
    oasis: Object.freeze(['palm', 'palm', 'broadleaf'])
  });
  function treeCount(index) { return Number.isInteger(index) && index >= 0 && index < 16 ? 34 + index % 9 : 0; }
  function treeLayout(index, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x27d4eb2d));
    const count = treeCount(index);
        const pool = TREES_BY_BIOME[island.biome] || TREES_BY_BIOME.tropical;
    return Array.from({ length: count }, () => Object.freeze({
      angle: Number((random() * Math.PI * 2).toFixed(6)),
      radius: Number((island.radius * (0.24 + Math.sqrt(random()) * 0.53)).toFixed(4)),
      height: Number((6.2 + random() * 5.8).toFixed(4)),
      scale: Number((0.78 + random() * 0.82).toFixed(4)),
      species: pool[Math.floor(random() * pool.length)]
    }));
  }
  function rockLayout(index, radius, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    const r = Number.isFinite(radius) ? Math.max(8, radius) : island.radius;
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x165667b1) ^ 0x52C0A11);
    const count = 26 + index % 13;
    return Array.from({ length: count }, () => {
      const angle = random() * Math.PI * 2;
      const radial = r * (0.48 + Math.sqrt(random()) * 0.46);
      const normalized = radial / r;
      const groundY = terrainHeight(index, Math.cos(angle) * radial, Math.sin(angle) * radial, seed);
      return Object.freeze({
        angle: Number(angle.toFixed(6)), radius: Number(radial.toFixed(3)),
        x: Number((Math.cos(angle) * radial).toFixed(3)),
        z: Number((Math.sin(angle) * radial).toFixed(3)),
        y: Number((groundY + 0.1).toFixed(3)),
        scaleX: Number((0.52 + random() * 1.18).toFixed(3)),
        scaleY: Number((0.38 + random() * 0.92).toFixed(3)),
        scaleZ: Number((0.48 + random() * 1.08).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)),
        variant: random() < 0.34 ? 0 : random() < 0.5 ? 1 : 2
      });
    });
  }

  const FLORA_BY_BIOME = Object.freeze({
    tropical: Object.freeze(['grass', 'flower', 'fern', 'aloe', 'poison']),
    rocky: Object.freeze(['grass', 'fern', 'cactus', 'poison']),
    mangrove: Object.freeze(['grass', 'fern', 'mangrove', 'aloe', 'poison']),
    coral: Object.freeze(['grass', 'flower', 'coral', 'aloe']),
    lush: Object.freeze(['grass', 'flower', 'fern', 'aloe', 'rami', 'poison']),
    cold: Object.freeze(['grass', 'fern', 'iceflower']),
    wreck: Object.freeze(['grass', 'fern', 'flower', 'poison']),
    urban: Object.freeze(['grass', 'flower', 'fern']),
    oasis: Object.freeze(['grass', 'flower', 'aloe', 'cactus'])
  });
  function floraLayout(index, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x165667b1));
    const pool = FLORA_BY_BIOME[island.biome] || FLORA_BY_BIOME.tropical;
    const count = 64 + (index % 17);
        return Array.from({ length: count }, (_, slot) => {
      const angle = random() * Math.PI * 2;
      const radius = island.radius * (0.22 + Math.sqrt(random()) * 0.61);
      let type = pool[Math.floor(random() * pool.length)];
      if (slot === 0 && pool.includes('poison')) type = 'poison';
      return Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(3)),
        type, scale: Number((0.58 + random() * 0.95).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        y: terrainHeight(index, Math.cos(angle) * radius, Math.sin(angle) * radius, seed) });
    });
  }
  function routeOrder(seed = DEFAULT_SEED) {
    return allIslands(seed).map((island, index) => ({ index, distance: island.distance }))
      .sort((a, b) => a.distance - b.distance).map(item => item.index);
  }
  function adjacentIslands(a, b, maxSteps = 2, seed = DEFAULT_SEED) {
    const order = routeOrder(seed), ai = order.indexOf(a), bi = order.indexOf(b);
    return ai >= 0 && bi >= 0 && ai !== bi && Math.abs(ai - bi) <= maxSteps;
  }
  function withinTravelWindow(index, distance, margin = 180, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    return !!island && Number.isFinite(distance) && Number.isFinite(margin) && margin >= 0
      && Math.abs(distance - island.distance) <= island.radius + margin;
  }
  const api = Object.freeze({ DEFAULT_SEED, WORLD_DISTANCE_SCALE, ISLAND_RADIUS_SCALE, BASE_STORY, STORY, BIOMES, EXTRA_DISTANCE, EXTRA_NAMES, EXTRA_BIOMES, TREES_BY_BIOME,
    generateExtras, allIslands, radii, legacyRadii, landscapeLayout, terrainHeight, cacheOffsets, cacheReward, treeCount, treeLayout, rockLayout, floraLayout, FLORA_BY_BIOME, routeOrder, adjacentIslands, withinTravelWindow, hashSeed });
  root.RAFT_ISLAND_WORLD = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
