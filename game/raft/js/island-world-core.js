/* F8: deterministic archipelago layout and server-authoritative supply caches.
 * Pure JavaScript: safe to load in a browser and require() on the server.
 */
(function (root) {
  'use strict';

  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const DEFAULT_SEED = 0x5a17f8;
  const STORY = Object.freeze([
    { id: 'radio-tower', name: 'Menara Radio', distance: 150, x: -14, radius: 38, biome: 'rocky' },
    { id: 'vasagatan', name: 'Vasagatan', distance: 420, x: 14, radius: 42, biome: 'wreck' },
    { id: 'balboa', name: 'Balboa', distance: 760, x: -14, radius: 44, biome: 'lush' },
    { id: 'caravan', name: 'Caravan Island', distance: 1160, x: 14, radius: 44, biome: 'mangrove' },
    { id: 'tangaroa', name: 'Tangaroa', distance: 1640, x: -14, radius: 48, biome: 'urban' },
    { id: 'varuna', name: 'Varuna Point', distance: 2200, x: 14, radius: 44, biome: 'coral' },
    { id: 'temperance', name: 'Temperance', distance: 2840, x: -14, radius: 48, biome: 'cold' },
    { id: 'utopia', name: 'Utopia', distance: 3560, x: 0, radius: 52, biome: 'oasis' }
  ]);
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
  const EXTRA_DISTANCE = Object.freeze([290, 590, 960, 1410, 1920, 2490, 3190, 4020]);
  const EXTRA_NAMES = Object.freeze([
    'Pulau Serpihan', 'Laguna Sunyi', 'Hutan Bakau', 'Tanjung Besi',
    'Atol Hijau', 'Karang Senja', 'Punggung Es', 'Oasis Terpencil'
  ]);
  const EXTRA_BIOMES = Object.freeze(['tropical', 'coral', 'mangrove', 'rocky', 'lush', 'coral', 'cold', 'oasis']);
  const STORY_RADII = STORY.map(x => x.radius);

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
        radius: Number((36 + random() * 12).toFixed(2)),
        biome: EXTRA_BIOMES[i]
      });
    });
  }
  function allIslands(seed = DEFAULT_SEED) {
    return STORY.concat(generateExtras(seed));
  }
  function radii(seed = DEFAULT_SEED) {
    return allIslands(seed).map(island => island.radius);
  }
  function cacheOffsets(index, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    return [0, 1, 2].map(k => {
      const angle = index + k * 2.1 + 1;
      return Object.freeze({ x: Number((Math.cos(angle) * island.radius * 0.38).toFixed(4)),
        z: Number((Math.sin(angle) * island.radius * 0.38).toFixed(4)) });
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
  function treeLayout(index, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x27d4eb2d));
    const count = 8 + index % 5;
    const maxRadius = Math.max(4, island.radius * 0.7 - 2);
    return Array.from({ length: count }, () => Object.freeze({
      angle: Number((random() * Math.PI * 2).toFixed(6)),
      radius: Number((2.5 + random() * Math.max(0.5, maxRadius - 2.5)).toFixed(4)),
      height: Number((3.4 + random() * 2.2).toFixed(4))
    }));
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
    const count = 14 + (index % 7);
    const maxRadius = Math.max(4, island.radius * 0.68);
    return Array.from({ length: count }, (_, slot) => {
      const angle = random() * Math.PI * 2;
      const radius = 3 + random() * Math.max(1, maxRadius - 3);
      let type = pool[Math.floor(random() * pool.length)];
      if (slot === 0 && pool.includes('poison')) type = 'poison';
      return Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(3)),
        type, scale: Number((0.65 + random() * 0.7).toFixed(3)) });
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
  const api = Object.freeze({ DEFAULT_SEED, STORY, BIOMES, EXTRA_DISTANCE, EXTRA_NAMES, EXTRA_BIOMES,
    generateExtras, allIslands, radii, cacheOffsets, cacheReward, treeLayout, floraLayout, FLORA_BY_BIOME, routeOrder, adjacentIslands, withinTravelWindow, hashSeed });
  root.RAFT_ISLAND_WORLD = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
