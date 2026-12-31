/* F8: deterministic archipelago layout and server-authoritative supply caches.
 * Pure JavaScript: safe to load in a browser and require() on the server.
 */
(function (root) {
  'use strict';

  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  // Legacy GLB heightmaps remain bundled, but runtime island generation no longer loads them.
  const MODEL_HEIGHTMAPS = root.RAFT_ISLAND_MODEL_HEIGHTMAPS || null;
  const NOISE = root.RAFT_PROCEDURAL_NOISE || (typeof module === 'object' && module.exports ? require('./procedural-noise-core.js') : null);
  const DEFAULT_SEED = 0x5a17f8;
  const ALL_ISLANDS_CACHE = new Map();
  const LANDSCAPE_CACHE = new Map();
  const SHAPE_CACHE = new Map();
  const TREE_LAYOUT_CACHE = new Map();
  const SHRUB_CACHE = new Map();
  const WATERWAY_CACHE = new Map();
  const NATURAL_LAKE_CACHE = new Map();
  const CAVE_CACHE = new Map();
  const BIOME_TRANSITION_CACHE = new Map();
  const INFINITE_CELL_SIZE = 1450;
  // Persistent harvested-tree keys are bounded so multiplayer saves remain finite even in an unlimited world.
  const MAX_STORED_TREE_CUTS = 65536;
  const INFINITE_ID_BASE = 16;
  const INFINITE_START_CELL = 18;
  const INFINITE_OCCUPANCY = 0.76;
  const INFINITE_MAX_CELL = 1000000;
  const INFINITE_WORLD_LIMIT = INFINITE_MAX_CELL * INFINITE_CELL_SIZE + 260;
  // New signed X/Z cell IDs live in a separate safe-integer namespace. Legacy
  // forward-route IDs remain byte-for-byte stable for existing saves/harvest keys.
  const WORLD_CELL_ID_BASE = 4600000000000000;
  // A second, disjoint ID namespace adds large/giant exploration islands without
  // resizing existing radial islands whose tree/flora harvest slots may be saved.
  const WORLD_LARGE_CELL_ID_BASE = 6000000000000000;
  const WORLD_CELL_COORD_LIMIT = INFINITE_MAX_CELL;
  const WORLD_MIN_RADIUS = INFINITE_CELL_SIZE * 5;
  const LARGE_ISLAND_OCCUPANCY = 0.58;
  const LARGE_ISLAND_MIN_RADIUS = 375;
  const LARGE_ISLAND_MAX_RADIUS = 595;
  const SEA_LEVEL = 0.095;
  const LAND_FORMS = Object.freeze(['volcanic', 'crescent', 'ridge', 'mesa', 'karst', 'atoll', 'jagged', 'lowland']);
  const WORLD_DISTANCE_SCALE = 5;
  const ROUTE_SPACING_SCALE = 1.6;
  // The eight story islands remain the campaign spine; generated exploration islands have no catalogue limit.
  const ACTIVE_ISLAND_COUNT = 8;
  const ISLAND_RADIUS_SCALE = 6;
  // Menara Radio memiliki danau kawah kecil di tengah pulau. Nilai rasio
  // dipakai bersama loader GLB, penempatan objek, dan sistem interaksi.
  const LAKES = Object.freeze({ 0: Object.freeze({ radiusRatio: 0.06, maskRatio: 0.075, waterRadiusRatio: 0.073, cutRatio: 0.071, surfaceY: 1.0 }) });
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
    distance: row.distance * WORLD_DISTANCE_SCALE * ROUTE_SPACING_SCALE, radius: row.radius * ISLAND_RADIUS_SCALE })));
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
  const EXTRA_DISTANCE = Object.freeze([290, 590, 960, 1410, 1920, 2490, 3190, 4020].map(value => value * WORLD_DISTANCE_SCALE * ROUTE_SPACING_SCALE));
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
  // Mix both halves of a safe integer island ID. Plain Math.imul(index, ...) would
  // discard high ID bits and repeat procedural layouts in distant regions.
  function deriveIslandSeed(seed, index, salt = 0) {
    if (!Number.isSafeInteger(index) || index < 0) return hashSeed((Number(seed) >>> 0) ^ (Number(salt) >>> 0));
    const low = index >>> 0;
    const high = Math.floor(index / 4294967296) >>> 0;
    return hashSeed((Number(seed) >>> 0) ^ low ^ Math.imul(high, 0x9e3779b1) ^ (Number(salt) >>> 0));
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

  function cacheSet(cache, key, value, limit = 256) {
    cache.set(key, value);
    while (cache.size > limit) cache.delete(cache.keys().next().value);
    return value;
  }
  const zigzag = value => value >= 0 ? value * 2 : (-value * 2) - 1;
  const unZigzag = value => (value & 1) ? -((value + 1) >> 1) : (value >> 1);
  function pairCell(cellX, cellD) {
    if (!Number.isInteger(cellX) || !Number.isInteger(cellD) || cellD < INFINITE_START_CELL
      || cellD > INFINITE_MAX_CELL || Math.abs(cellX) > 1000000) return null;
    const a = zigzag(cellX), b = cellD, sum = a + b;
    const index = (sum * (sum + 1)) / 2 + b;
    return Number.isSafeInteger(index) ? INFINITE_ID_BASE + index : null;
  }
  function unpairCell(index) {
    if (!Number.isSafeInteger(index) || index < INFINITE_ID_BASE) return null;
    const n = index - INFINITE_ID_BASE;
    const w = Math.floor((Math.sqrt(8 * n + 1) - 1) / 2);
    const t = (w * (w + 1)) / 2;
    const b = n - t, a = w - b;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < INFINITE_START_CELL || b > INFINITE_MAX_CELL || a > 2000000) return null;
    const cellX = unZigzag(a);
    return Math.abs(cellX) <= 1000000 ? { cellX, cellD: b } : null;
  }
  function pairWorldCell(cellX, cellZ) {
    if (!Number.isInteger(cellX) || !Number.isInteger(cellZ)
      || Math.abs(cellX) > WORLD_CELL_COORD_LIMIT || Math.abs(cellZ) > WORLD_CELL_COORD_LIMIT) return null;
    // Keep the existing southern/forward sector on its original ID scheme.
    if (cellZ <= -INFINITE_START_CELL) return pairCell(cellX, -cellZ);
    const a = zigzag(cellX), b = zigzag(cellZ), sum = a + b;
    const id = WORLD_CELL_ID_BASE + (sum * (sum + 1)) / 2 + b;
    return Number.isSafeInteger(id) && id >= WORLD_CELL_ID_BASE ? id : null;
  }
  function pairLargeWorldCell(cellX, cellZ) {
    if (!Number.isInteger(cellX) || !Number.isInteger(cellZ)
      || Math.abs(cellX) > WORLD_CELL_COORD_LIMIT || Math.abs(cellZ) > WORLD_CELL_COORD_LIMIT) return null;
    const a = zigzag(cellX), b = zigzag(cellZ), sum = a + b;
    const id = WORLD_LARGE_CELL_ID_BASE + (sum * (sum + 1)) / 2 + b;
    return Number.isSafeInteger(id) && id >= WORLD_LARGE_CELL_ID_BASE ? id : null;
  }
  function unpairLargeWorldCell(index) {
    if (!Number.isSafeInteger(index) || index < WORLD_LARGE_CELL_ID_BASE) return null;
    const n = index - WORLD_LARGE_CELL_ID_BASE;
    if (!Number.isSafeInteger(n) || n < 0) return null;
    const w = Math.floor((Math.sqrt(8 * n + 1) - 1) / 2);
    const t = (w * (w + 1)) / 2;
    const b = n - t, a = w - b;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0
      || a > WORLD_CELL_COORD_LIMIT * 2 || b > WORLD_CELL_COORD_LIMIT * 2) return null;
    const cellX = unZigzag(a), cellZ = unZigzag(b);
    return Math.abs(cellX) <= WORLD_CELL_COORD_LIMIT && Math.abs(cellZ) <= WORLD_CELL_COORD_LIMIT
      ? { cellX, cellZ, large: true } : null;
  }
  function unpairWorldCell(index) {
    if (!Number.isSafeInteger(index) || index < INFINITE_ID_BASE) return null;
    if (index >= WORLD_LARGE_CELL_ID_BASE) return unpairLargeWorldCell(index);
    if (index < WORLD_CELL_ID_BASE) {
      const legacy = unpairCell(index);
      return legacy ? { cellX: legacy.cellX, cellZ: -legacy.cellD, legacy: true } : null;
    }
    const n = index - WORLD_CELL_ID_BASE;
    if (!Number.isSafeInteger(n) || n < 0) return null;
    const w = Math.floor((Math.sqrt(8 * n + 1) - 1) / 2);
    const t = (w * (w + 1)) / 2;
    const b = n - t, a = w - b;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0
      || a > WORLD_CELL_COORD_LIMIT * 2 || b > WORLD_CELL_COORD_LIMIT * 2) return null;
    const cellX = unZigzag(a), cellZ = unZigzag(b);
    if (Math.abs(cellX) > WORLD_CELL_COORD_LIMIT || Math.abs(cellZ) > WORLD_CELL_COORD_LIMIT
      || cellZ <= -INFINITE_START_CELL) return null;
    return { cellX, cellZ, legacy: false };
  }
  function infiniteIslandForCell(cellX, cellD, seed = DEFAULT_SEED) {
    const id = pairCell(cellX, cellD);
    if (id === null) return null;
    const baseSeed = (Number(seed) >>> 0) ^ Math.imul(cellX + 0x4000, 0x45d9f3b) ^ Math.imul(cellD + 1, 0x27d4eb2d);
    const random = rng(baseSeed);
    if (random() > INFINITE_OCCUPANCY) return null;
    const x = cellX * INFINITE_CELL_SIZE + (random() - .5) * 520;
    const distance = cellD * INFINITE_CELL_SIZE + (random() - .5) * 520;
    const radius = 112 + random() * 88;
    // Preserve the existing forward-route catalogue exclusion and island IDs.
    const worldZ = -distance;
    for (const story of STORY) {
      if (Math.hypot(x - story.x, worldZ + story.distance) < radius + story.radius + 180) return null;
    }
    const climateSeed = baseSeed ^ 0x7f4a7c15;
    const moisture = NOISE?.valueNoise ? NOISE.valueNoise(cellX * .13, cellD * .13, climateSeed) : random();
    const temperature = NOISE?.valueNoise ? NOISE.valueNoise(cellX * .071 + 31, cellD * .071 - 17, climateSeed ^ 0x51ed270b) : random();
    let biome;
    if (temperature < .22) biome = moisture > .55 ? 'cold' : 'rocky';
    else if (moisture < .18) biome = temperature > .72 ? 'oasis' : 'rocky';
    else if (moisture > .78) biome = temperature > .42 ? 'mangrove' : 'cold';
    else if (moisture > .60) biome = 'lush';
    else if (moisture > .42) biome = 'tropical';
    else biome = temperature > .72 ? 'coral' : 'wreck';
    const nameBits = ['Kabut','Nirwana','Karang','Rimba','Senja','Embun','Batu','Daun','Mutiara','Purnama','Cendana','Angin'];
    const name = `${nameBits[Math.floor(random() * nameBits.length)]} ${nameBits[Math.floor(random() * nameBits.length)]}`;
    return Object.freeze({ id: `infinite-${cellX}-${cellD}`, index: id, name, description: `Kepulauan procedural · bioma ${BIOMES[biome].name.toLowerCase()}.`,
      distance: Number(distance.toFixed(2)), x: Number(x.toFixed(2)), worldX: Number(x.toFixed(2)), worldZ: Number(worldZ.toFixed(2)),
      cellX, cellD, radius: Number(radius.toFixed(2)), biome, seed: hashSeed(baseSeed), infinite: true });
  }
  function infiniteIslandForWorldCell(cellX, cellZ, seed = DEFAULT_SEED) {
    const id = pairWorldCell(cellX, cellZ);
    if (id === null) return null;
    if (cellZ <= -INFINITE_START_CELL) return infiniteIslandForCell(cellX, -cellZ, seed);
    const baseSeed = (Number(seed) >>> 0) ^ Math.imul(cellX + 0x4000, 0x45d9f3b)
      ^ Math.imul(cellZ + 0x4000, 0x27d4eb2d);
    const random = rng(baseSeed);
    if (random() > INFINITE_OCCUPANCY) return null;
    const x = cellX * INFINITE_CELL_SIZE + (random() - .5) * 520;
    const worldZ = cellZ * INFINITE_CELL_SIZE + (random() - .5) * 520;
    const radius = 112 + random() * 88;
    // Keep the starting waters readable and avoid overlapping any catalogued island.
    if (Math.hypot(x, worldZ) < WORLD_MIN_RADIUS) return null;
    for (const protectedIsland of allIslands(seed)) {
      if (Math.hypot(x - protectedIsland.x, worldZ + protectedIsland.distance)
        < radius + protectedIsland.radius + 180) return null;
    }
    const climateSeed = baseSeed ^ 0x7f4a7c15;
    const moisture = NOISE?.valueNoise ? NOISE.valueNoise(cellX * .13, cellZ * .13, climateSeed) : random();
    const temperature = NOISE?.valueNoise ? NOISE.valueNoise(cellX * .071 + 31, cellZ * .071 - 17, climateSeed ^ 0x51ed270b) : random();
    let biome;
    if (temperature < .22) biome = moisture > .55 ? 'cold' : 'rocky';
    else if (moisture < .18) biome = temperature > .72 ? 'oasis' : 'rocky';
    else if (moisture > .78) biome = temperature > .42 ? 'mangrove' : 'cold';
    else if (moisture > .60) biome = 'lush';
    else if (moisture > .42) biome = 'tropical';
    else biome = temperature > .72 ? 'coral' : 'wreck';
    const nameBits = ['Kabut','Nirwana','Karang','Rimba','Senja','Embun','Batu','Daun','Mutiara','Purnama','Cendana','Angin'];
    const name = `${nameBits[Math.floor(random() * nameBits.length)]} ${nameBits[Math.floor(random() * nameBits.length)]}`;
    return Object.freeze({ id: `world-${cellX}-${cellZ}`, index: id, name,
      description: `Kepulauan procedural 360° · bioma ${BIOMES[biome].name.toLowerCase()}.`,
      distance: Number((-worldZ).toFixed(2)), x: Number(x.toFixed(2)), worldX: Number(x.toFixed(2)),
      worldZ: Number(worldZ.toFixed(2)), cellX, cellZ, radius: Number(radius.toFixed(2)),
      biome, seed: hashSeed(baseSeed), infinite: true, spatial: true });
  }
  function largeIslandForWorldCell(cellX, cellZ, seed = DEFAULT_SEED) {
    const id = pairLargeWorldCell(cellX, cellZ);
    if (id === null) return null;
    // Large islands occupy a sparse 2×2-cell lattice. Existing small/medium
    // islands keep their original IDs, positions and sizes; a large island is
    // only added when its own legacy cell is empty. The spacing guarantees a
    // shoreline buffer from adjacent legacy cells and other large-layer cells.
    if (cellX % 2 !== 0 || cellZ % 2 !== 0) return null;
    if (infiniteIslandForWorldCell(cellX, cellZ, seed)) return null;
    const baseSeed = (Number(seed) >>> 0) ^ Math.imul(cellX + 0x4000, 0x1b873593)
      ^ Math.imul(cellZ + 0x4000, 0x85ebca6b) ^ 0x6c617267;
    const occupancyRoll = hashSeed(baseSeed ^ 0x4c415247) / 4294967296;
    if (occupancyRoll > LARGE_ISLAND_OCCUPANCY) return null;
    const random = rng(baseSeed ^ 0x6d2b79f5);
    const isGiant = random() < 0.29;
    const radius = isGiant
      ? 505 + random() * 90
      : LARGE_ISLAND_MIN_RADIUS + random() * 100;
    const x = cellX * INFINITE_CELL_SIZE + (random() - .5) * 180;
    const worldZ = cellZ * INFINITE_CELL_SIZE + (random() - .5) * 180;
    if (Math.hypot(x, worldZ) < WORLD_MIN_RADIUS + radius * .45) return null;
    for (const protectedIsland of allIslands(seed)) {
      if (Math.hypot(x - protectedIsland.x, worldZ + protectedIsland.distance)
        < radius + protectedIsland.radius + 180) return null;
    }
    const climateSeed = baseSeed ^ 0x7f4a7c15;
    const moisture = NOISE?.valueNoise ? NOISE.valueNoise(cellX * .13, cellZ * .13, climateSeed) : random();
    const temperature = NOISE?.valueNoise ? NOISE.valueNoise(cellX * .071 + 31, cellZ * .071 - 17, climateSeed ^ 0x51ed270b) : random();
    let biome;
    if (temperature < .22) biome = moisture > .55 ? 'cold' : 'rocky';
    else if (moisture < .18) biome = temperature > .72 ? 'oasis' : 'rocky';
    else if (moisture > .78) biome = temperature > .42 ? 'mangrove' : 'cold';
    else if (moisture > .60) biome = 'lush';
    else if (moisture > .42) biome = 'tropical';
    else biome = temperature > .72 ? 'coral' : 'wreck';
    const nameBits = ['Rimba Raya','Teluk Agung','Puncak','Nusantara','Lembah','Cakrawala','Hutan Besar','Telaga'];
    const name = `${nameBits[Math.floor(random() * nameBits.length)]} ${['Timur','Barat','Utara','Selatan','Senja','Fajar','Biru','Hijau'][Math.floor(random() * 8)]}`;
    return Object.freeze({ id: `large-${cellX}-${cellZ}`, index: id, name,
      description: `Pulau besar procedural 360° · bioma ${BIOMES[biome].name.toLowerCase()}.`,
      distance: Number((-worldZ).toFixed(2)), x: Number(x.toFixed(2)), worldX: Number(x.toFixed(2)),
      worldZ: Number(worldZ.toFixed(2)), cellX, cellZ, radius: Number(radius.toFixed(2)), biome,
      seed: hashSeed(baseSeed), infinite: true, spatial: true, worldLayer: 'large-procedural', generationVersion: 2 });
  }
  function getIsland(index, seed = DEFAULT_SEED) {
    if (!Number.isSafeInteger(index) || index < 0) return null;
    const catalog = allIslands(seed);
    if (index < catalog.length) return catalog[index] || null;
    const cell = unpairWorldCell(index);
    if (!cell) return null;
    if (cell.large) return largeIslandForWorldCell(cell.cellX, cell.cellZ, seed);
    return cell.legacy ? infiniteIslandForCell(cell.cellX, -cell.cellZ, seed)
      : infiniteIslandForWorldCell(cell.cellX, cell.cellZ, seed);
  }
  function nearbyWorldIslands(centerX, centerZ, rangeX = 5200, rangeZ = 5800, seed = DEFAULT_SEED) {
    const x = Number(centerX), z = Number(centerZ), rx = Number(rangeX), rz = Number(rangeZ);
    if (![x, z, rx, rz].every(Number.isFinite) || rx < 0 || rz < 0) return [];
    const padding = LARGE_ISLAND_MAX_RADIUS + 40;
    const minX = Math.max(-WORLD_CELL_COORD_LIMIT, Math.floor((x - rx - padding) / INFINITE_CELL_SIZE));
    const maxX = Math.min(WORLD_CELL_COORD_LIMIT, Math.floor((x + rx + padding) / INFINITE_CELL_SIZE));
    const minZ = Math.max(-WORLD_CELL_COORD_LIMIT, Math.floor((z - rz - padding) / INFINITE_CELL_SIZE));
    const maxZ = Math.min(WORLD_CELL_COORD_LIMIT, Math.floor((z + rz + padding) / INFINITE_CELL_SIZE));
    const rows = [], seen = new Set();
    for (let cellZ = minZ; cellZ <= maxZ; cellZ++) {
      for (let cellX = minX; cellX <= maxX; cellX++) {
        const island = infiniteIslandForWorldCell(cellX, cellZ, seed);
        if (island && Math.hypot(island.x - x, island.worldZ - z) <= Math.max(rx, rz) + island.radius) {
          rows.push(island.index); seen.add(island.index);
        }
        const large = largeIslandForWorldCell(cellX, cellZ, seed);
        if (large && !seen.has(large.index)
          && Math.hypot(large.x - x, large.worldZ - z) <= Math.max(rx, rz) + large.radius) {
          rows.push(large.index); seen.add(large.index);
        }
      }
    }
    return rows.sort((a, b) => {
      const aa = getIsland(a, seed), bb = getIsland(b, seed);
      return Math.hypot(aa.x - x, aa.worldZ - z) - Math.hypot(bb.x - x, bb.worldZ - z);
    });
  }
  // Compatibility projection: legacy sailing progress D maps to global world Z = -D.
  function nearbyInfiniteIslands(centerX, centerDistance, rangeX = 5200, rangeD = 5800, seed = DEFAULT_SEED) {
    const d = Number(centerDistance);
    if (!Number.isFinite(d)) return [];
    return nearbyWorldIslands(centerX, -d, rangeX, rangeD, seed);
  }
  function islandShape(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return null;
    const key = `${Number(seed) >>> 0}:${index}`;
    if (SHAPE_CACHE.has(key)) return SHAPE_CACHE.get(key);
    const random = rng(deriveIslandSeed(seed, index, 0x1A51A7D));
    const form = LAND_FORMS[Math.floor(random() * LAND_FORMS.length)];
    const aspectX = 0.86 + random() * 0.28;
    const aspectZ = 0.86 + random() * 0.28;
    const shape = Object.freeze({
      form, aspectX, aspectZ, rotation: random() * Math.PI * 2,
      lobes: 5 + Math.floor(random() * 5), phase: random() * Math.PI * 2,
      notchAngle: random() * Math.PI * 2, edgeAmplitude: 0.055 + random() * 0.065,
      relief: 0.78 + random() * 0.62, ridgeAngle: random() * Math.PI * 2,
      areaFactor: Math.max(0.48, Math.min(0.82, aspectX * aspectZ * 0.72))
    });
    return cacheSet(SHAPE_CACHE, key, shape, 512);
  }
  function coastRadius(index, angle, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape || !Number.isFinite(angle)) return 0;
    const a = angle - shape.rotation, ca = Math.cos(a), sa = Math.sin(a);
    const ellipse = 1 / Math.sqrt((ca * ca) / (shape.aspectX * shape.aspectX) + (sa * sa) / (shape.aspectZ * shape.aspectZ));
    const offsetX = (index + 1) * 13.17, offsetZ = (index + 1) * -7.91, seedValue = deriveIslandSeed(seed, index, 0x45d9f3b);
    const low = NOISE && NOISE.valueNoise ? NOISE.valueNoise(ca * 3.6 + offsetX, sa * 3.6 + offsetZ, seedValue) : 0.5;
    const high = NOISE && NOISE.valueNoise ? NOISE.valueNoise(ca * 8.8 - offsetZ, sa * 8.8 + offsetX, seedValue ^ 0x27d4eb2d) : 0.5;
    const lobes = Math.sin(a * shape.lobes + shape.phase) * 0.052 + Math.sin(a * (shape.lobes + 3) - shape.phase * 0.73) * 0.026;
    const rough = ((low - 0.5) * 0.72 + (high - 0.5) * 0.28) * shape.edgeAmplitude;
    let notch = 0;
    if (shape.form === 'crescent') {
      const delta = Math.atan2(Math.sin(angle - shape.notchAngle), Math.cos(angle - shape.notchAngle));
      notch = 0.22 * Math.exp(-Math.pow(delta / 0.62, 2));
    }
    const factor = Math.max(0.66, Math.min(1.035, 0.91 * ellipse + lobes + rough - notch));
    return island.radius * factor;
  }
  function landAreaEstimate(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    return island && shape ? Math.PI * island.radius * island.radius * shape.areaFactor : 0;
  }
  // Area-based classes keep village eligibility independent from island IDs or story order.
  // Current catalogue islands remain large/giant; radial exploration islands stay tiny/small.
  const ISLAND_SIZE_THRESHOLDS = Object.freeze({ tiny: 40000, small: 85000, medium: 200000, large: 350000 });
  function islandSize(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return Object.freeze({ sizeClass: 'unknown', radius: 0, landArea: 0 });
    const landArea = landAreaEstimate(index, seed);
    const sizeClass = landArea < ISLAND_SIZE_THRESHOLDS.tiny ? 'tiny'
      : landArea < ISLAND_SIZE_THRESHOLDS.small ? 'small'
      : landArea < ISLAND_SIZE_THRESHOLDS.medium ? 'medium'
      : landArea < ISLAND_SIZE_THRESHOLDS.large ? 'large' : 'giant';
    return Object.freeze({ sizeClass, radius: island.radius, landArea: Number(landArea.toFixed(2)) });
  }
  function isVillageEligible(index, seed = DEFAULT_SEED) {
    const sizeClass = islandSize(index, seed).sizeClass;
    return sizeClass === 'large' || sizeClass === 'giant';
  }
  function totalTreeCount(islandCount = allIslands().length, seed = DEFAULT_SEED) {
    const count = Math.max(0, Math.min(allIslands(seed).length, Number.isFinite(islandCount) ? Math.floor(islandCount) : allIslands(seed).length));
    let total = 0;
    for (let index = 0; index < count; index++) total += treeCount(index, seed);
    return total;
  }
  function radii(seed = DEFAULT_SEED) {
    return allIslands(seed).map(island => island.radius);
  }
  // Distance from the route centerline to the near shoreline of the island.
  // The lateral offset matters: a diagonal approach reaches the beach earlier.
  function dockClearance(index, lateralOffset = 0, buffer = 8, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island || !Number.isFinite(lateralOffset)) return null;
    const lateral = lateralOffset;
    const safeBuffer = Number.isFinite(buffer) ? Math.max(0, Math.min(80, buffer)) : 8;
    const sideAngle = Math.atan2(1, lateral || 0);
    let z = Math.max(0, coastRadius(index, sideAngle, seed) * 0.90);
    for (let step = 0; step < 6; step++) {
      const angle = Math.atan2(z, lateral);
      const radius = coastRadius(index, angle, seed) * 0.985;
      if (Math.abs(lateral) >= radius) return null;
      z = Math.sqrt(Math.max(0, radius * radius - lateral * lateral));
    }
    return z + safeBuffer;
  }
  function dockingProgress(index, lateralOffset = 0, buffer = 8, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), clearance = dockClearance(index, lateralOffset, buffer, seed);
    return island && clearance !== null ? Math.max(0, island.distance - clearance) : null;
  }
  // Migrate old route coordinates without moving the player's saved world position.
  // We keep the nearest island anchored and apply the new spacing offset to the route.
  function migrateStory(story, playerX = 0, playerZ = 0, courseX = 0, seed = DEFAULT_SEED) {
    if (!story || typeof story !== 'object' || Array.isArray(story)) {
      return { story: story || null, offset: 0, migrated: false, anchorIndex: -1 };
    }
    if (story.rv === 2) return { story: { ...story, rv: 2 }, offset: 0, migrated: false, anchorIndex: -1 };
    const oldD = Number.isFinite(story.D) ? Math.max(0, story.D) : 0;
    const px = Number.isFinite(playerX) ? playerX : 0;
    const pz = Number.isFinite(playerZ) ? playerZ : 0;
    const cx = Number.isFinite(courseX) ? courseX : 0;
    const islands = allIslands(seed);
    let anchorIndex = 0, bestDistance = Infinity, offset = 0;
    for (let i = 0; i < islands.length; i++) {
      const island = islands[i];
      const oldDistance = island.distance / ROUTE_SPACING_SCALE;
      const oldCenterZ = oldD - oldDistance;
      const lateral = island.x - cx;
      const distance = Math.hypot(px - lateral, pz - oldCenterZ);
      if (distance < bestDistance) {
        bestDistance = distance;
        anchorIndex = i;
        offset = island.distance - oldDistance;
      }
    }
    return { story: { ...story, D: Math.max(0, oldD + offset), rv: 2 }, offset, migrated: true, anchorIndex };
  }
  // The old project had no active player saves when the world-scale reset shipped.
  // New fauna now uses the expanded physical island radius, not the legacy footprint.
  function legacyRadii(seed = DEFAULT_SEED) {
    return allIslands(seed).map(island => island.radius);
  }
  function lakeInfo(index, seed = DEFAULT_SEED) {
    const definition = LAKES[index], island = getIsland(index, seed);
    if (!definition || !island) return null;
    return Object.freeze({ index, radius: island.radius * definition.radiusRatio, maskRadius: island.radius * definition.maskRatio,
      waterRadius: island.radius * definition.waterRadiusRatio, cutRadius: island.radius * definition.cutRatio,
      surfaceY: definition.surfaceY });
  }
  function isLake(index, x, z, seed = DEFAULT_SEED) {
    const lake = lakeInfo(index, seed);
    return !!lake && Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x, z) <= lake.radius;
  }
  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1)));
    return t * t * (3 - 2 * t);
  }
  // Must stay numerically identical to island-model-loader.js deform().
  // These factors map source GLB X/Z coordinates to the visible deformed mesh.
  function modelShapeFactors(index, angle) {
    let fx = 1, fz = 1, heightScale = 1;
    if (index === 0) {
      const radial = 1 + 0.062 * Math.sin(5 * angle + 0.24) + 0.024 * Math.sin(9 * angle - 0.7);
      fx = fz = radial; heightScale = 1.16 + 0.08 * Math.cos(4 * angle);
    } else if (index === 1) {
      const radial = 1 + 0.025 * Math.sin(4 * angle + 0.8) + 0.012 * Math.sin(7 * angle);
      fx = 1.075 * radial; fz = 0.94 * radial; heightScale = 0.83;
    } else if (index === 2) {
      const radial = 1 + 0.018 * Math.sin(6 * angle + 0.3) + 0.009 * Math.sin(11 * angle);
      fx = fz = radial; heightScale = 1.06;
    } else if (index === 3) {
      const radial = 1 + 0.035 * Math.sin(5 * angle - 0.4) + 0.012 * Math.sin(8 * angle + 0.7);
      fx = 1.055 * radial; fz = 0.955 * radial; heightScale = 0.72;
    } else if (index === 4) {
      const radial = 1 + 0.022 * Math.sin(4 * angle - 0.5) + 0.015 * Math.sin(8 * angle + 0.3);
      fx = 0.99 * radial; fz = 1.035 * radial; heightScale = 0.76;
    }
    return { fx, fz, heightScale };
  }
  function deformModelPoint(index, x, y, z, seaLevel = 0.095) {
    const factors = modelShapeFactors(index, Math.atan2(z, x));
    const h = Math.max(0, y - seaLevel);
    return Object.freeze({
      x: x * factors.fx,
      y: seaLevel + h * factors.heightScale,
      z: z * factors.fz
    });
  }
  function landscapeLayout(index, seed = DEFAULT_SEED) {
    const cacheKey = `${Number(seed) >>> 0}:${index}`;
    if (LANDSCAPE_CACHE.has(cacheKey)) return LANDSCAPE_CACHE.get(cacheKey);
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape) return null;
    const random = rng(deriveIslandSeed(seed, index, 0xA17A4D));
    const size = islandSize(index, seed);
    const expandedLarge = island.worldLayer === 'large-procedural';
    const giant = size.sizeClass === 'giant';
    const count = expandedLarge
      ? (giant ? 5 + Math.floor(random() * 4) : 4 + Math.floor(random() * 3))
      : 2 + Math.floor(random() * 3);
    const peaks = [];
    for (let slot = 0, attempt = 0; slot < count && attempt < count * 80; attempt++) {
      const angle = random() * Math.PI * 2;
      const limit = coastRadius(index, angle, seed) * 0.985;
      const radius = limit * (0.20 + Math.sqrt(random()) * 0.34);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed)) continue;
      if (peaks.some(point => Math.hypot(point.x - x, point.z - z) < island.radius * 0.14)) continue;
      peaks.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
        height: Number((island.radius * (0.185 + random() * 0.07) * (shape.form === 'volcanic' ? 1.12 : 1)).toFixed(3)),
        width: Number((island.radius * (0.105 + random() * 0.07)).toFixed(3)),
        kind: slot % 3 === 0 ? 'summit' : slot % 3 === 1 ? 'ridge' : 'crag' }));
      slot++;
    }
    while (peaks.length < count) {
      const slot = peaks.length, angle = (slot / count) * Math.PI * 2 + shape.phase;
      const radius = island.radius * 0.24;
      peaks.push(Object.freeze({ x: Number((Math.cos(angle) * radius).toFixed(3)), z: Number((Math.sin(angle) * radius).toFixed(3)),
        height: Number((island.radius * 0.17).toFixed(3)), width: Number((island.radius * 0.15).toFixed(3)),
        kind: slot % 3 === 0 ? 'summit' : slot % 3 === 1 ? 'ridge' : 'crag' }));
    }
    const waterfallCount = expandedLarge
      ? (giant ? 3 + Math.floor(random() * 3) : 2 + Math.floor(random() * 3))
      : 1 + Math.floor(random() * 3);
    const waterfalls = Array.from({ length: waterfallCount }, (_, slot) => {
      const peak = peaks[slot % peaks.length];
      const angle = Math.atan2(peak.z, peak.x) + (random() - .5) * .48;
      const radius = coastRadius(index, angle, seed) * (0.54 + random() * 0.17);
      return Object.freeze({ angle: Number(angle.toFixed(5)), radius: Number(radius.toFixed(3)),
        width: Number((island.radius * (0.026 + random() * .022)).toFixed(3)),
        fall: Number((island.radius * (0.075 + random() * .045)).toFixed(3)) });
    });
    const villageEligible = size.sizeClass === 'large' || size.sizeClass === 'giant';
    const buildings = villageEligible
      ? (expandedLarge ? (giant ? 14 + Math.floor(random() * 7) : 9 + Math.floor(random() * 6)) : 5 + Math.floor(random() * 5))
      : 0;
    const ruins = size.sizeClass === 'tiny' ? (random() < .56 ? 0 : 1 + Math.floor(random() * 2))
      : size.sizeClass === 'small' ? 2 + Math.floor(random() * 3)
      : size.sizeClass === 'medium' ? 4 + Math.floor(random() * 4) : 7 + Math.floor(random() * 7);
    const villagers = villageEligible
      ? (expandedLarge ? (giant ? 9 + Math.floor(random() * 5) : 6 + Math.floor(random() * 5)) : 4 + Math.floor(random() * 4))
      : 0;
    const lake = lakeInfo(index, seed);
    const settlementRadius = villageEligible
      ? (index === 0 && lake ? island.radius * .15
        : island.radius * (expandedLarge ? (giant ? .22 + random() * .09 : .19 + random() * .08) : .13 + random() * .045)) : 0;
    const pickLandPoint = (baseAngle, minRatio, maxRatio, attempts = 120) => {
      for (let attempt = 0; attempt < attempts; attempt++) {
        const angle = baseAngle + (random() - .5) * 1.25;
        const limit = coastRadius(index, angle, seed) * 0.91;
        const radius = limit * (minRatio + random() * (maxRatio - minRatio));
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (isLand(index, x, z, seed) && (!lake || Math.hypot(x, z) > lake.maskRadius + 4)) return { x, z };
      }
      for (let step = 0; step < 180; step++) {
        const angle = baseAngle + step * Math.PI * 2 / 180;
        const radius = coastRadius(index, angle, seed) * 0.38;
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (isLand(index, x, z, seed) && (!lake || Math.hypot(x, z) > lake.maskRadius + 4)) return { x, z };
      }
      return { x: 0, z: island.radius * .22 };
    };
    const settlement = [];
    for (let slot = 0; slot < buildings; slot++) {
      const angle = (slot / buildings) * Math.PI * 2 + random() * .36;
      const width = Number((7 + random() * 5).toFixed(2)), depth = Number((6 + random() * 4).toFixed(2));
      const footprintRadius = Math.min(width, depth) * .52;
      let point = null;
      const candidateIsClear = candidate => {
        if (!settlement.every(existing => {
          const existingRadius = Math.min(existing.width, existing.depth) * .52;
          return Math.hypot(candidate.x - existing.x, candidate.z - existing.z) >= footprintRadius + existingRadius + (expandedLarge ? 7 : 0);
        })) return false;
        if (expandedLarge) {
          const ringRadius = settlementRadius * .78;
          if (Math.abs(Math.hypot(candidate.x, candidate.z) - ringRadius) < footprintRadius + 6) return false;
        }
        return true;
      };
      for (let attempt = 0; attempt < (expandedLarge ? 120 : 32) && !point; attempt++) {
        const candidate = pickLandPoint(angle + (random() - .5) * .34,
          expandedLarge ? .20 : .16, expandedLarge ? (giant ? .43 : .40) : .33, expandedLarge ? 18 : 12);
        const surface = NOISE && NOISE.sample ? NOISE.sample(candidate.x, candidate.z,
          deriveIslandSeed(seed, index, 0x51A7E11), island.biome) : null;
        if ((!surface || surface.slope <= .78) && (!expandedLarge || candidateIsClear(candidate))) point = candidate;
      }
      if (!point) {
        for (let attempt = 0; attempt < 360 && !point; attempt++) {
          const candidate = pickLandPoint(angle + attempt * .071, expandedLarge ? .18 : .16,
            expandedLarge ? (giant ? .46 : .43) : .33, 4);
          const surface = NOISE && NOISE.sample ? NOISE.sample(candidate.x, candidate.z,
            deriveIslandSeed(seed, index, 0x51A7E11), island.biome) : null;
          if ((!surface || surface.slope <= .78) && (!expandedLarge || candidateIsClear(candidate))) point = candidate;
        }
      }
      // Keep the documented building count even on unusually rugged seeds; fallback points
      // remain deterministic and are validated by the same footprint/terrain property tests.
      if (!point) point = pickLandPoint(angle, expandedLarge ? .20 : .16,
        expandedLarge ? (giant ? .43 : .40) : .33, 180);
      settlement.push(Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), width, height: Number((5.5 + random() * 3.5).toFixed(2)), depth,
        state: slot % 3 === 0 ? 'intact' : slot % 3 === 1 ? 'weathered' : 'ruined' }));
    }
    const ruinSites = Array.from({ length: ruins }, (_, slot) => {
      const point = pickLandPoint(random() * Math.PI * 2, expandedLarge ? .48 : .30, expandedLarge ? .80 : .66, 100);
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        height: Number((3 + random() * 9).toFixed(2)), yaw: Number((random() * Math.PI * 2).toFixed(5)), type: slot % 3 });
    });
    let people = expandedLarge ? [] : Array.from({ length: villagers }, (_, slot) => {
      const angle = (slot / villagers) * Math.PI * 2 + random() * .45;
      const point = pickLandPoint(angle, .15, .34, 100);
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), role: slot % 3 === 0 ? 'scout' : slot % 3 === 1 ? 'gatherer' : 'builder' });
    });
    let plaza = null;
    if (expandedLarge && villageEligible) {
      for (let attempt = 0; attempt < 48 && !plaza; attempt++) {
        const candidate = pickLandPoint(random() * Math.PI * 2, .035, .12, 10);
        const surface = NOISE && NOISE.sample ? NOISE.sample(candidate.x, candidate.z,
          deriveIslandSeed(seed, index, 0x51A7E11), island.biome) : null;
        if (!surface || surface.slope <= .68) plaza = candidate;
      }
      if (!plaza) plaza = pickLandPoint(shape.phase, .05, .14, 120);
      plaza = Object.freeze({ x: Number(plaza.x.toFixed(3)), z: Number(plaza.z.toFixed(3)) });
    }
    if (expandedLarge) {
      people = [];
      for (let slot = 0; slot < villagers; slot++) {
        const angle = (slot / villagers) * Math.PI * 2 + random() * .45;
        let point = null;
        for (let attempt = 0; attempt < 180 && !point; attempt++) {
          const candidate = pickLandPoint(angle + (random() - .5) * .7, .18, giant ? .43 : .40, 10);
          const houseClear = settlement.every(building => {
            const radius = Math.min(building.width, building.depth) * .52 + 2.2;
            return Math.hypot(candidate.x - building.x, candidate.z - building.z) >= radius;
          });
          const plazaClear = !plaza || (Math.abs(candidate.x - plaza.x) > (giant ? 10 : 8)
            || Math.abs(candidate.z - plaza.z) > (giant ? 10 : 8));
          const ringRadius = settlementRadius * .78;
          const pathClear = Math.abs(Math.hypot(candidate.x, candidate.z) - ringRadius) > 7.5;
          if (houseClear && plazaClear && pathClear) point = candidate;
        }
        if (!point) point = pickLandPoint(angle, .20, .44, 160);
        people.push(Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
          yaw: Number((random() * Math.PI * 2).toFixed(5)), role: slot % 3 === 0 ? 'scout' : slot % 3 === 1 ? 'gatherer' : 'builder' }));
      }
    }
    const pathSegments = villageEligible
      ? (expandedLarge ? (giant ? 36 + Math.floor(random() * 9) : 24 + Math.floor(random() * 9)) : 15) : 0;
    const result = Object.freeze({ peaks: Object.freeze(peaks), waterfalls: Object.freeze(waterfalls),
      buildings: Object.freeze(settlement), ruins: Object.freeze(ruinSites), people: Object.freeze(people),
      village: Object.freeze({ eligible: villageEligible, sizeClass: size.sizeClass,
        style: villageStyleForBiome(island.biome),
        buildingCount: settlement.length, populationCount: people.length,
        pathSegments, plaza }),
      settlementRadius: Number(settlementRadius.toFixed(3)), treeClearRadius: Number((island.radius * .22).toFixed(3)),
      form: shape.form });
    return cacheSet(LANDSCAPE_CACHE, cacheKey, result, 96);
  }
  // Village clearances are additive metadata: they never remove or reorder saved tree/flora slots.
  // Only the new large-island namespace uses these rules; legacy islands remain untouched.
  function villageClearance(index, x, z, margin = 0, seed = DEFAULT_SEED) {
    if (![x, z, margin].every(Number.isFinite) || margin < 0) return false;
    const island = getIsland(index, seed);
    if (!island || island.worldLayer !== 'large-procedural') return false;
    const layout = landscapeLayout(index, seed);
    if (!layout || !layout.village?.eligible) return false;
    for (const building of layout.buildings) {
      const radius = Math.max(building.width || 0, building.depth || 0) * .70 + margin;
      if ((x - building.x) ** 2 + (z - building.z) ** 2 <= radius * radius) return true;
    }
    for (const ruin of layout.ruins) {
      const radius = 4.2 + margin;
      if ((x - ruin.x) ** 2 + (z - ruin.z) ** 2 <= radius * radius) return true;
    }
    const plaza = layout.village.plaza;
    if (plaza) {
      const half = (layout.village.sizeClass === 'giant' ? 16 : 12) * .5 + margin;
      if (Math.abs(x - plaza.x) <= half && Math.abs(z - plaza.z) <= half) return true;
    }
    const pathRadius = layout.settlementRadius * .78;
    if (pathRadius > 0 && Math.abs(Math.hypot(x, z) - pathRadius) <= 3.6 + margin) return true;
    for (const person of layout.people) {
      const radius = 2.0 + margin;
      if ((x - person.x) ** 2 + (z - person.z) ** 2 <= radius * radius) return true;
    }
    return false;
  }
  function villageSegmentClearance(index, a, b, margin = 0, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island || island.worldLayer !== 'large-procedural') return 0;
    const layout = landscapeLayout(index, seed);
    if (!layout?.village?.eligible) return 0;
    const dx = b.x - a.x, dz = b.z - a.z, length2 = dx * dx + dz * dz || 1;
    const pointDistance = (x, z) => {
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length2));
      return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    };
    let score = 0;
    for (const building of layout.buildings) {
      const threshold = Math.max(building.width || 0, building.depth || 0) * .70 + margin;
      const distance = pointDistance(building.x, building.z);
      if (distance < threshold) score += 4 + (threshold - distance) / Math.max(1, threshold);
    }
    const plaza = layout.village.plaza;
    if (plaza) {
      const distance = pointDistance(plaza.x, plaza.z), threshold = (layout.village.sizeClass === 'giant' ? 11 : 9) + margin;
      if (distance < threshold) score += 6 + (threshold - distance) / threshold;
    }
    const pathRadius = layout.settlementRadius * .78;
    const mid = { x: (a.x + b.x) * .5, z: (a.z + b.z) * .5 };
    if (pathRadius > 0 && Math.abs(Math.hypot(mid.x, mid.z) - pathRadius) < 5 + margin) score += 2.5;
    return score;
  }
  function sampleModelHeight(index, x, z, seed = DEFAULT_SEED) {
    if (isLake(index, x, z, seed)) return null;
    const map = index < 16 && MODEL_HEIGHTMAPS ? MODEL_HEIGHTMAPS[index] : null;
    const island = getIsland(index, seed);
    if (!map || !island || !Array.isArray(map.height) || !Number.isFinite(map.maxRadius) || map.maxRadius <= 0) return null;
    const size = map.grid | 0;
    if (size < 2 || map.height.length !== size * size) return null;
    // Heightmap is rasterized after the same deformation and accumulated glTF node
    // transforms used by the runtime loader. Gameplay samples this shared island-local space.
    const worldScale = island.radius / map.maxRadius;
    const mx = x / worldScale, mz = z / worldScale;
    const gx = (mx + map.maxRadius) / (2 * map.maxRadius) * (size - 1);
    const gz = (mz + map.maxRadius) / (2 * map.maxRadius) * (size - 1);
    if (gx < 0 || gz < 0 || gx > size - 1 || gz > size - 1) return null;
    const x0 = Math.floor(gx), z0 = Math.floor(gz), x1 = Math.min(size - 1, x0 + 1), z1 = Math.min(size - 1, z0 + 1);
    const fx = gx - x0, fz = gz - z0;
    const samples = [map.height[z0 * size + x0], map.height[z0 * size + x1], map.height[z1 * size + x0], map.height[z1 * size + x1]];
    const datum = Number.isFinite(map.seaLevel) ? map.seaLevel : 0;
    if (samples.every(Number.isFinite)) {
      const top = samples[0] * (1 - fx) + samples[1] * fx;
      const bottom = samples[2] * (1 - fx) + samples[3] * fx;
      return Number(((top * (1 - fz) + bottom * fz - datum) * worldScale).toFixed(3));
    }
    // Keep holes as holes; only bridge a tiny raster crack immediately next to covered terrain.
    let nearest = null, best = Infinity;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const ix = x0 + dx, iz = z0 + dz;
      if (ix < 0 || iz < 0 || ix >= size || iz >= size) continue;
      const value = map.height[iz * size + ix];
      if (!Number.isFinite(value)) continue;
      const d = (ix - gx) * (ix - gx) + (iz - gz) * (iz - gz);
      if (d < best) { best = d; nearest = value; }
    }
    return nearest === null || best > 1.6 ? null : Number(((nearest - datum) * worldScale).toFixed(3));
  }
  function isLand(index, x, z, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const angle = Math.atan2(z, x), shoreline = coastRadius(index, angle, seed) * 0.985;
    if (Math.hypot(x, z) > shoreline) return false;
    const lake = lakeInfo(index, seed);
    if (lake && Math.hypot(x, z) <= lake.maskRadius) return false;
    return true;
  }
  function terrainHeightBase(index, x, z, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape || !Number.isFinite(x) || !Number.isFinite(z)) return SEA_LEVEL;
    const lake = lakeInfo(index, seed);
    if (lake && Math.hypot(x, z) <= lake.radius) return lake.surfaceY;
    if (!isLand(index, x, z, seed)) return SEA_LEVEL;
    const radius = Math.hypot(x, z), angle = Math.atan2(z, x);
    const shoreline = coastRadius(index, angle, seed) * 0.985;
    const r = Math.max(0, radius / Math.max(1, shoreline));
    const layout = landscapeLayout(index, seed);
    const noise = NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0x45d9f3b), island.biome) : { height: 0, broad: .5, ridge: .5, cell: .5 };
    const innerMass = 1 - smoothstep(.12, .94, r);
    let height = SEA_LEVEL + 2.0 + island.radius * (shape.form === 'lowland' ? .035 : .066) * innerMass;
    const along = x * Math.cos(shape.ridgeAngle) + z * Math.sin(shape.ridgeAngle);
    const across = -x * Math.sin(shape.ridgeAngle) + z * Math.cos(shape.ridgeAngle);
    switch (shape.form) {
      case 'volcanic': {
        const cone = Math.exp(-Math.pow(radius / (island.radius * .22), 2));
        const crater = Math.exp(-Math.pow((radius / island.radius - .13) / .055, 2));
        height += island.radius * (.10 * cone - .018 * crater);
        break;
      }
      case 'ridge':
        height += island.radius * .095 * Math.exp(-Math.pow(across / (island.radius * .12), 2)) * (0.72 + .28 * Math.cos(along / island.radius * 2.4));
        break;
      case 'mesa':
        height += island.radius * .075 * (1 - smoothstep(.27, .34, radius / island.radius));
        height -= island.radius * .018 * smoothstep(.48, .72, radius / island.radius);
        break;
      case 'atoll':
        height += island.radius * .047 * Math.exp(-Math.pow((radius / island.radius - .61) / .13, 2));
        height -= island.radius * .018 * (1 - smoothstep(.12, .38, radius / island.radius));
        break;
      case 'crescent':
        height += island.radius * .035 * Math.exp(-Math.pow(across / (island.radius * .19), 2));
        break;
      case 'karst':
        height += island.radius * .028 * noise.ridge;
        break;
      case 'jagged':
        height += island.radius * .026 * (noise.cell - .5) * 2;
        break;
      default:
        height += island.radius * .012 * Math.sin(x * .025 + index) * Math.cos(z * .021 - index * .7);
        break;
    }
    height += noise.height * island.radius * .026 * shape.relief;
    for (const peak of layout.peaks) {
      const d = Math.hypot(x - peak.x, z - peak.z), t = d / Math.max(1, peak.width);
      height += peak.height * Math.exp(-.5 * t * t);
    }
    const coastFade = 1 - smoothstep(.88, 1.015, r);
    height = SEA_LEVEL + Math.max(.06, height - SEA_LEVEL) * coastFade;
    return Number(Math.max(SEA_LEVEL, height).toFixed(3));
  }
  function naturalLakeLayout(index, seed = DEFAULT_SEED) {
    const key = `${Number(seed) >>> 0}:${index}`;
    if (NATURAL_LAKE_CACHE.has(key)) return NATURAL_LAKE_CACHE.get(key);
    const island = getIsland(index, seed);
    if (!island || !['large', 'giant'].includes(islandSize(index, seed).sizeClass) || !['tropical','lush','mangrove','oasis','cold','coral'].includes(island.biome)) {
      return cacheSet(NATURAL_LAKE_CACHE, key, Object.freeze([]), 96);
    }
    const random = rng(deriveIslandSeed(seed, index, 0x1A4E2027));
    if (random() > (island.biome === 'mangrove' || island.biome === 'oasis' ? .82 : .58)) {
      return cacheSet(NATURAL_LAKE_CACHE, key, Object.freeze([]), 96);
    }
    // Avoid shifting the saved tree/forage slots: choose a basin only where legacy placements have clearance.
    const trees = treeLayout(index, seed), flora = floraLayout(index, seed);
    let chosen = null;
    const lakeAttempts = island.worldLayer === 'large-procedural' ? 36 : 14;
    for (let attempt = 0; attempt < lakeAttempts && !chosen; attempt++) {
      const angle = random() * Math.PI * 2;
      const radial = island.radius * (island.worldLayer === 'large-procedural' ? (.48 + random() * .17) : (.20 + random() * .20));
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      const radius = island.radius * (.038 + random() * .020), shore = coastRadius(index, angle, seed) * .985;
      if (radial + radius * 2.35 > shore || (index === 0 && Math.hypot(x, z) < island.radius * .13)
        || villageClearance(index, x, z, radius * 1.35 + 5, seed)) continue;
      const clearTrees = trees.every(row => {
        if (row.villageBlocked) return true;
        const tx = Math.cos(row.angle) * row.radius, tz = Math.sin(row.angle) * row.radius;
        return Math.hypot(tx - x, tz - z) > radius * 1.28 + 2.5;
      });
      const clearFlora = flora.every(row => row.villageBlocked
        || Math.hypot(Math.cos(row.angle) * row.radius - x, Math.sin(row.angle) * row.radius - z) > radius * .92 + 1.2);
      if (!clearTrees || !clearFlora) continue;
      const baseY = terrainHeightBase(index, x, z, seed);
      if (baseY < SEA_LEVEL + 2.5) continue;
      chosen = Object.freeze({ id: `lake-${index}`, x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
        radius: Number(radius.toFixed(3)), bankWidth: Number((radius * .52).toFixed(3)),
        surfaceY: Number((baseY + .10).toFixed(3)),
        waterRadius: Number((radius * 1.08).toFixed(3)), type: island.biome === 'cold' ? 'glacial' : island.biome === 'mangrove' ? 'marsh' : 'freshwater' });
    }
    return cacheSet(NATURAL_LAKE_CACHE, key, Object.freeze(chosen ? [chosen] : []), 96);
  }
  function waterwayLayout(index, seed = DEFAULT_SEED) {
    const key = `${Number(seed) >>> 0}:${index}`;
    if (WATERWAY_CACHE.has(key)) return WATERWAY_CACHE.get(key);
    const island = getIsland(index, seed), landscape = island && landscapeLayout(index, seed);
    if (!island || !landscape || !['large', 'giant'].includes(islandSize(index, seed).sizeClass) || !['tropical','lush','mangrove','oasis','cold','rocky'].includes(island.biome)) {
      return cacheSet(WATERWAY_CACHE, key, Object.freeze([]), 96);
    }
    const random = rng(deriveIslandSeed(seed, index, 0x71A7E2));
    const chance = island.biome === 'mangrove' || island.biome === 'oasis' ? .92 : island.biome === 'lush' || island.biome === 'tropical' ? .78 : island.biome === 'cold' ? .55 : .28;
    if (random() > chance || !landscape.peaks.length) return cacheSet(WATERWAY_CACHE, key, Object.freeze([]), 96);
    const trees = treeLayout(index, seed);
    let best = null, bestScore = Infinity;
    const routeAttempts = island.worldLayer === 'large-procedural' ? 36 : 10;
    for (let routeAttempt = 0; routeAttempt < routeAttempts; routeAttempt++) {
      const source = landscape.peaks[Math.floor(random() * landscape.peaks.length)];
      const startAngle = Math.atan2(source.z, source.x), endAngle = startAngle + (random() - .5) * 1.18;
      const endRadius = coastRadius(index, endAngle, seed) * (.87 + random() * .065);
      const endX = Math.cos(endAngle) * endRadius, endZ = Math.sin(endAngle) * endRadius;
      const dx = endX - source.x, dz = endZ - source.z, length = Math.hypot(dx, dz) || 1;
      const normalX = -dz / length, normalZ = dx / length;
      const bend = island.radius * (.018 + random() * .045) * (random() < .5 ? -1 : 1);
      const amplitude = island.radius * (.006 + random() * .016);
      const count = 12 + Math.floor(random() * 4), width = island.radius * (.010 + random() * .012);
      const depth = Math.max(1.0, island.radius * (.004 + random() * .003));
      const points = [];
      for (let slot = 0; slot < count; slot++) {
        const t = slot / (count - 1), curve = Math.sin(t * Math.PI) * bend + Math.sin(t * Math.PI * 2 + .7) * amplitude;
        let x = source.x + dx * t + normalX * curve, z = source.z + dz * t + normalZ * curve;
        const angle = Math.atan2(z, x), radial = Math.hypot(x, z), maxRadius = coastRadius(index, angle, seed) * .94;
        if (radial > maxRadius) { x *= maxRadius / radial; z *= maxRadius / radial; }
        if (slot === 0) { x = source.x; z = source.z; }
        if (slot === count - 1) { x = endX; z = endZ; }
        points.push({ x, z, width: width * (.62 + .38 * t), t });
      }
      let score = 0, villageScore = 0, lakeCollision = false;
      for (let slot = 0; slot < points.length - 1; slot++) {
        villageScore += villageSegmentClearance(index, points[slot], points[slot + 1], 2.2, seed);
      }
      if (island.worldLayer === 'large-procedural') {
        const lakes = naturalLakeLayout(index, seed);
        for (const lake of lakes) for (let slot = 0; slot < points.length - 1; slot++) {
          const a = points[slot], b = points[slot + 1], sx = b.x - a.x, sz = b.z - a.z, l2 = sx * sx + sz * sz || 1;
          const t = Math.max(0, Math.min(1, ((lake.x-a.x)*sx+(lake.z-a.z)*sz)/l2));
          const distance = Math.hypot(lake.x-(a.x+sx*t), lake.z-(a.z+sz*t));
          if (distance < lake.waterRadius + width * 1.2) lakeCollision = true;
        }
        if (villageScore > 0 || lakeCollision) continue;
      }
      for (const tree of trees) {
        if (tree.villageBlocked) continue;
        const tx = Math.cos(tree.angle) * tree.radius, tz = Math.sin(tree.angle) * tree.radius;
        let nearest = Infinity;
        for (let slot = 0; slot < points.length - 1; slot++) {
          const a = points[slot], b = points[slot + 1], sx = b.x - a.x, sz = b.z - a.z, l2 = sx*sx + sz*sz || 1;
          const t = Math.max(0, Math.min(1, ((tx-a.x)*sx+(tz-a.z)*sz)/l2));
          nearest = Math.min(nearest, Math.hypot(tx-(a.x+sx*t),tz-(a.z+sz*t)));
        }
        if (nearest < width * 1.6 + 2) score += (width * 1.6 + 2 - nearest) / (width * 1.6 + 2);
      }
      if (score < bestScore) { bestScore = score; best = { points, width, depth, villageScore }; }
      if (score < 1.25) break;
    }
    if (!best) return cacheSet(WATERWAY_CACHE, key, Object.freeze([]), 96);
    const points = best.points.map(point => {
      const base = terrainHeightBase(index, point.x, point.z, seed);
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        width: Number(point.width.toFixed(3)), surfaceY: Number((base + .19).toFixed(3)), t: Number(point.t.toFixed(4)) });
    });
    const row = Object.freeze({ id: `river-${index}-0`, width: Number(best.width.toFixed(3)), depth: Number(best.depth.toFixed(3)),
      flowSpeed: Number((.55 + random() * .55).toFixed(3)), points: Object.freeze(points), source: points[0], mouth: points[points.length - 1],
      legacyTreeClearanceScore: Number(bestScore.toFixed(3)),
      villageClearanceScore: Number((best.villageScore || 0).toFixed(3)) });
    return cacheSet(WATERWAY_CACHE, key, Object.freeze([row]), 96);
  }
  function riverSample(index, x, z, seed = DEFAULT_SEED) {
    if (![x, z].every(Number.isFinite)) return null;
    let best = null;
    for (const river of waterwayLayout(index, seed)) {
      const rows = river.points;
      for (let slot = 0; slot < rows.length - 1; slot++) {
        const a = rows[slot], b = rows[slot + 1], dx = b.x - a.x, dz = b.z - a.z;
        const length2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length2));
        const px = a.x + dx * t, pz = a.z + dz * t, distance = Math.hypot(x - px, z - pz);
        const width = a.width + (b.width - a.width) * t;
        if (!best || distance < best.distance) best = { distance, width, depth: river.depth, riverId: river.id };
      }
    }
    return best;
  }
  function isRiver(index, x, z, seed = DEFAULT_SEED) {
    const sample = riverSample(index, x, z, seed);
    return !!sample && sample.distance <= sample.width * 1.18;
  }
  function naturalLakeAt(index, x, z, seed = DEFAULT_SEED) {
    if (![x, z].every(Number.isFinite)) return null;
    for (const lake of naturalLakeLayout(index, seed)) {
      const distance = Math.hypot(x - lake.x, z - lake.z);
      if (distance <= lake.radius + lake.bankWidth) return { lake, distance };
    }
    return null;
  }
  function caveLayout(index, seed = DEFAULT_SEED) {
    const key = `${Number(seed) >>> 0}:${index}`;
    if (CAVE_CACHE.has(key)) return CAVE_CACHE.get(key);
    const island = getIsland(index, seed);
    if (!island || !['large', 'giant'].includes(islandSize(index, seed).sizeClass)) return cacheSet(CAVE_CACHE, key, Object.freeze([]), 96);
    const random = rng(deriveIslandSeed(seed, index, 0xCA7E51));
    const count = random() < .34 ? 0 : 1 + (random() < .22 ? 1 : 0), caves = [];
    for (let slot = 0; slot < count; slot++) {
      let chosen = null, score = -Infinity;
      for (let attempt = 0; attempt < 18; attempt++) {
        const angle = random() * Math.PI * 2, profile = coastProfile(index, angle, seed);
        const candidate = profile.cliffScore + random() * .16;
        if (candidate > score) {
          const radius = coastRadius(index, angle, seed) * (.91 + random() * .035);
          const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
          chosen = { angle, radius, x, z, score: candidate, profile }; score = candidate;
        }
      }
      if (!chosen || chosen.score < .42) continue;
      const entranceRadius = island.radius * (.025 + random() * .014);
      const y = terrainHeightBase(index, chosen.x, chosen.z, seed) + entranceRadius * .64;
      caves.push(Object.freeze({ id: `cave-${index}-${slot}`, x: Number(chosen.x.toFixed(3)), z: Number(chosen.z.toFixed(3)),
        angle: Number(chosen.angle.toFixed(5)), radius: Number(chosen.radius.toFixed(3)),
        entranceRadius: Number(entranceRadius.toFixed(3)), y: Number(y.toFixed(3)), depth: Number((entranceRadius * (2.2 + random() * 1.4)).toFixed(3)),
        type: island.biome === 'cold' ? 'ice-cave' : island.biome === 'rocky' || island.biome === 'wreck' ? 'stone-cave' : 'sea-cave' }));
    }
    return cacheSet(CAVE_CACHE, key, Object.freeze(caves), 96);
  }
  function coastProfile(index, angle, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape || !Number.isFinite(angle)) return Object.freeze({ type: 'beach', cliffScore: 0, roughness: .25 });
    const n = NOISE && NOISE.valueNoise ? NOISE.valueNoise(Math.cos(angle) * 4.7 + index * 3.1, Math.sin(angle) * 4.7 - index * 2.3, deriveIslandSeed(seed, index, 0xC0A57)) : .5;
    const formBias = ['volcanic','karst','jagged','ridge','mesa'].includes(shape.form) ? .28 : shape.form === 'atoll' || shape.form === 'lowland' ? -.12 : 0;
    const cliffScore = Math.max(0, Math.min(1, .22 + formBias + (n - .5) * .72 + shape.relief * .09));
    const cove = Math.sin(angle * 3 + shape.phase) * .5 + .5;
    const type = cliffScore > .62 ? 'cliff' : cove > .77 ? 'cove' : n < .27 ? 'tidal-pool' : 'beach';
    return Object.freeze({ type, cliffScore: Number(cliffScore.toFixed(3)), roughness: Number((.2 + cliffScore * .72).toFixed(3)), cove: Number(cove.toFixed(3)) });
  }
  function biomeTransitionLayout(index, seed = DEFAULT_SEED) {
    const key = `${Number(seed) >>> 0}:${index}`;
    if (BIOME_TRANSITION_CACHE.has(key)) return BIOME_TRANSITION_CACHE.get(key);
    const island = getIsland(index, seed);
    if (!island) return cacheSet(BIOME_TRANSITION_CACHE, key, Object.freeze([]), 96);
    const pairs = { tropical: 'lush', lush: 'tropical', mangrove: 'tropical', oasis: 'rocky', cold: 'rocky', rocky: 'cold', coral: 'tropical', wreck: 'rocky', urban: 'rocky' };
    const secondary = pairs[island.biome] || 'tropical', random = rng(deriveIslandSeed(seed, index, 0xB10B1E));
    const count = 1 + (random() < .48 ? 1 : 0), patches = [];
    for (let slot = 0; slot < count; slot++) {
      const angle = random() * Math.PI * 2, radial = island.radius * (.28 + random() * .34), radius = island.radius * (.18 + random() * .12);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      patches.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), radius: Number(radius.toFixed(3)),
        secondary: slot === 0 ? secondary : (secondary === 'rocky' ? 'tropical' : 'rocky'), strength: Number((.22 + random() * .24).toFixed(3)) }));
    }
    return cacheSet(BIOME_TRANSITION_CACHE, key, Object.freeze(patches), 96);
  }
  function biomeTransition(index, x, z, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    let secondary = island.biome, weight = 0;
    for (const patch of biomeTransitionLayout(index, seed)) {
      const d = Math.hypot(x - patch.x, z - patch.z) / patch.radius;
      const local = (1 - smoothstep(.55, 1.18, d)) * patch.strength;
      if (local > weight) { weight = local; secondary = patch.secondary; }
    }
    return Object.freeze({ primary: island.biome, secondary, weight: Number(weight.toFixed(3)) });
  }
  function terrainHeight(index, x, z, seed = DEFAULT_SEED) {
    return terrainHeightBase(index, x, z, seed);
  }
  function riverSurfaceHeight(index, x, z, seed = DEFAULT_SEED) {
    const river = riverSample(index, x, z, seed);
    if (!river) return terrainHeight(index, x, z, seed) + .1;
    return Number((terrainHeightBase(index, x, z, seed) + .19).toFixed(3));
  }
  function cacheOffsets(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return [];
    const random = rng(deriveIslandSeed(seed, index, 0xCA43E));
    return [0, 1, 2].map((slot) => {
      let point = null;
      const villageSafe = island.worldLayer === 'large-procedural';
      const acceptable = (x, z) => isLand(index, x, z, seed) && !isLake(index, x, z, seed)
        && (!villageSafe || !villageClearance(index, x, z, 12, seed));
      for (let attempt = 0; attempt < 120 && !point; attempt++) {
        const angle = random() * Math.PI * 2, radius = coastRadius(index, angle, seed) * (villageSafe ? (0.56 + random() * .28) : (0.36 + random() * .18));
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (acceptable(x, z)) point = { x, z };
      }
      // Rugged seeds may leave a candidate outside the first random sample; use a stable angular sweep.
      if (!point && villageSafe) {
        const phase = deriveIslandSeed(seed, index, 0xCA43E + slot * 0x9e3779b1) / 0x100000000 * Math.PI * 2;
        for (let attempt = 0; attempt < 720 && !point; attempt++) {
          const angle = phase + attempt * 0.61803398875, radius = coastRadius(index, angle, seed) * (0.58 + (attempt % 17) / 17 * .24);
          const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
          if (acceptable(x, z)) point = { x, z };
        }
      }
      if (!point) point = { x: island.radius * .32, z: 0 };
      return Object.freeze({ x: Number(point.x.toFixed(4)), z: Number(point.z.toFixed(4)) });
    });
  }
  function cacheReward(index, cacheIndex, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island || !Number.isInteger(cacheIndex) || cacheIndex < 0 || cacheIndex > 2) return null;
    const biome = BIOMES[island.biome] || BIOMES.tropical;
    const random = rng(deriveIslandSeed(seed, index, Math.imul(cacheIndex + 1, 0x85ebca6b)));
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
  // Model selections are deterministic and capped to a small per-biome pool so
  // each island shows several real tree species without exploding draw calls.
  const TREE_ASSET_POOLS = Object.freeze({
    tropical: Object.freeze(['kelapa_v1_tegak','kelapa_v2_miring','kelapa_v3_melengkung_pantai','kelapa_v5_tua_tinggi','mangga_v2_menyebar','mangga_v3_tegak','pisang_v1_tunggal','pisang_v2_rumpun','pisang_v3_berbuah','beringin_v3_lebar_rendah','beringin_v4_muda']),
    lush: Object.freeze(['beringin_v1_klasik','beringin_v2_akar_gantung_lebat','beringin_v3_lebar_rendah','beringin_v4_muda','beringin_v5_tua_banyak_batang','mangga_v1_bulat','mangga_v2_menyebar','mangga_v5_tua_berbuah','pisang_v5_rumpun_lebat','bambu_v2_rapat_tinggi','bambu_v5_betung_besar']),
    mangrove: Object.freeze(['beringin_v2_akar_gantung_lebat','beringin_v5_tua_banyak_batang','bambu_v2_rapat_tinggi','bambu_v3_menyebar_melengkung','bambu_v5_betung_besar','kelapa_v3_melengkung_pantai','pisang_v1_tunggal','pisang_v2_rumpun','pisang_v5_rumpun_lebat','mangga_v2_menyebar']),
    oasis: Object.freeze(['kelapa_v1_tegak','kelapa_v2_miring','kelapa_v3_melengkung_pantai','kelapa_v5_tua_tinggi','mangga_v1_bulat','mangga_v3_tegak','mangga_v5_tua_berbuah','pisang_v2_rumpun','bambu_v4_muda']),
    coral: Object.freeze(['kelapa_v2_miring','kelapa_v3_melengkung_pantai','kelapa_v5_tua_tinggi','bambu_v4_muda','mangga_v4_muda','pisang_v4_muda']),
    rocky: Object.freeze(['kelapa_v3_melengkung_pantai','kelapa_v4_muda','bambu_v4_muda','mangga_v4_muda']),
    wreck: Object.freeze(['kelapa_v4_muda','kelapa_v5_tua_tinggi','mangga_v4_muda','pisang_v4_muda']),
    urban: Object.freeze(['bambu_v1_rumpun_sedang','bambu_v2_rapat_tinggi','mangga_v4_muda','kelapa_v4_muda']),
    cold: Object.freeze([])
  });
  const TREE_BASE_DENSITY = Object.freeze({ tropical: 0.00090, rocky: 0.00072, mangrove: 0.00096, coral: 0.00068,
    lush: 0.00108, cold: 0.00074, wreck: 0.00076, urban: 0.00064, oasis: 0.00082 });
  const TREE_TARGET_DENSITY = Object.freeze({ tropical: 0.00415, rocky: 0.00092, mangrove: 0.00465, coral: 0.00092,
    lush: 0.00465, cold: 0.00092, wreck: 0.00094, urban: 0.00080, oasis: 0.00370 });
  function baseTreeCount(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return 0;
    const densityScale = island.worldLayer === 'large-procedural' ? .72 : 1;
    return Math.max(24, Math.round(landAreaEstimate(index, seed) * (TREE_BASE_DENSITY[island.biome] || 0.00062) * densityScale));
  }
  function treeCount(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return 0;
    const densityScale = island.worldLayer === 'large-procedural' ? .72 : 1;
    return Math.max(24, Math.round(landAreaEstimate(index, seed) * (TREE_TARGET_DENSITY[island.biome] || 0.00062) * densityScale));
  }
  function treeLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return [];
    const cacheKey = `${Number(seed) >>> 0}:${index}`;
    if (TREE_LAYOUT_CACHE.has(cacheKey)) return TREE_LAYOUT_CACHE.get(cacheKey);
    const random = rng(deriveIslandSeed(seed, index, 0x27d4eb2d));
    const baseCount = baseTreeCount(index, seed), targetCount = treeCount(index, seed), extraCount = Math.max(0, targetCount - baseCount),
      pool = TREES_BY_BIOME[island.biome] || TREES_BY_BIOME.tropical,
      assetPool = TREE_ASSET_POOLS[island.biome] || [], rows = [];
    const assetForSlot = slot => {
      if (!assetPool.length) return null;
      const selection = deriveIslandSeed(seed, index, (0xA5537 + Math.imul(slot + 1, 0x9e3779b1)) >>> 0) >>> 0;
      return assetPool[selection % assetPool.length];
    };
    // Keep every F11.50 tree slot at the exact same position and species.
    // New dense-forest slots are appended separately, so existing harvested IDs do not shift.
    for (let attempt = 0; rows.length < baseCount && attempt < baseCount * 96; attempt++) {
      const angle = random() * Math.PI * 2;
      const radius = coastRadius(index, angle, seed) * (0.18 + Math.sqrt(random()) * 0.66);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed)) continue;
      const habitat = NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0x27d4eb2d), island.biome) : null;
      if (habitat && random() > (0.67 + habitat.density * 0.25)) continue;
      const groundY = terrainHeightBase(index, x, z, seed);
      if (groundY < 2.4 || (habitat && habitat.slope > .86)) continue;
      const treeHeight = 6.4 + random() * 7.4, treeScale = 0.78 + random() * 0.92;
      const slot = rows.length;
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(4)), groundY: Number(groundY.toFixed(4)),
        normalX: 0, normalY: 1, normalZ: 0,
        height: Number(treeHeight.toFixed(4)), scale: Number(treeScale.toFixed(4)),
        species: pool[Math.floor(random() * pool.length)], assetName: assetForSlot(slot),
        ...(island.worldLayer === 'large-procedural' ? { villageBlocked: villageClearance(index, x, z, 5 + treeScale * 1.6, seed) } : {}) }));
    }
    if (extraCount > 0) {
      const extraRandom = rng(deriveIslandSeed(seed, index, 0xF07E57A1));
      const forestBiome = island.biome === 'lush' || island.biome === 'tropical' || island.biome === 'mangrove' || island.biome === 'oasis';
      const centers = [];
      if (forestBiome) {
        const desiredCenters = Math.max(8, Math.min(22, Math.round(island.radius / 36)));
        for (let attempt = 0; centers.length < desiredCenters && attempt < desiredCenters * 36; attempt++) {
          const a = extraRandom() * Math.PI * 2;
          const r = coastRadius(index, a, seed) * (0.22 + Math.sqrt(extraRandom()) * 0.57);
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (!isLand(index, x, z, seed)) continue;
          const y = terrainHeightBase(index, x, z, seed);
          const h = NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0xF07E57A1), island.biome) : null;
          if (y < 1.85 || (h && h.slope > .9)) continue;
          centers.push({ x, z, radius: Math.max(54, Math.min(156, island.radius * (0.17 + extraRandom() * 0.11))) });
        }
      }
      for (let attempt = 0; rows.length < targetCount && attempt < extraCount * 140; attempt++) {
        let x, z, angle, radius;
        if (forestBiome && centers.length && extraRandom() < .88) {
          const center = centers[Math.floor(extraRandom() * centers.length)];
          const theta = extraRandom() * Math.PI * 2, spread = Math.sqrt(extraRandom()) * center.radius;
          x = center.x + Math.cos(theta) * spread;
          z = center.z + Math.sin(theta) * spread;
          radius = Math.hypot(x, z); angle = Math.atan2(z, x);
        } else {
          angle = extraRandom() * Math.PI * 2;
          radius = coastRadius(index, angle, seed) * (0.18 + Math.sqrt(extraRandom()) * 0.66);
          x = Math.cos(angle) * radius; z = Math.sin(angle) * radius;
        }
        if (!isLand(index, x, z, seed)) continue;
        const habitat = NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0xF07E57A1), island.biome) : null;
        if (habitat && extraRandom() > (forestBiome ? 0.78 + habitat.density * 0.18 : 0.67 + habitat.density * 0.25)) continue;
        const groundY = terrainHeightBase(index, x, z, seed);
        if (groundY < (forestBiome ? 1.85 : 2.4) || (habitat && habitat.slope > (forestBiome ? .9 : .86))) continue;
        const treeHeight = 6.4 + extraRandom() * 7.4, treeScale = 0.78 + extraRandom() * 0.92;
        const slot = rows.length;
        rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(4)), groundY: Number(groundY.toFixed(4)),
          normalX: 0, normalY: 1, normalZ: 0,
          height: Number(treeHeight.toFixed(4)), scale: Number(treeScale.toFixed(4)),
          species: pool[Math.floor(extraRandom() * pool.length)], assetName: assetForSlot(slot),
          ...(island.worldLayer === 'large-procedural' ? { villageBlocked: villageClearance(index, x, z, 5 + treeScale * 1.6, seed) } : {}) }));
      }
    }
    const result = Object.freeze(rows);
    return cacheSet(TREE_LAYOUT_CACHE, cacheKey, result, 96);
  }
  function rockLayout(index, radius, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return [];
    const r = Number.isFinite(radius) ? Math.max(8, radius) : island.radius;
    const random = rng(deriveIslandSeed(seed, index, 0x52C0A11));
    const count = Math.max(24, Math.round(landAreaEstimate(index, seed) * 0.00029)), rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 12; attempt++) {
      const angle = random() * Math.PI * 2, radial = Math.min(r, coastRadius(index, angle, seed) * .985) * (0.40 + Math.sqrt(random()) * .48);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || villageClearance(index, x, z, 5.5, seed)) continue;
      const groundY = terrainHeight(index, x, z, seed);
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radial.toFixed(3)),
        x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((groundY + 0.1).toFixed(3)),
        scaleX: Number((0.52 + random() * 1.18).toFixed(3)), scaleY: Number((0.38 + random() * 0.92).toFixed(3)),
        scaleZ: Number((0.48 + random() * 1.08).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        variant: random() < 0.34 ? 0 : random() < 0.5 ? 1 : 2 }));
    }
    return rows;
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
  const SHRUB_DENSITY_BY_BIOME = Object.freeze({ tropical: .00016, rocky: .00008, mangrove: .00022,
    coral: .00007, lush: .00024, cold: .00006, wreck: .00009, urban: .00004, oasis: .00014 });
  const HABITAT_ECOSYSTEM = Object.freeze({
    tropical: Object.freeze({ canopy: 'mixed-coastal', groundCover: 'grass-fern', shrub: 'broadleaf', freshwater: .58, river: .72, cave: .16 }),
    rocky: Object.freeze({ canopy: 'sparse-hardwood', groundCover: 'grass-stone', shrub: 'low-scrub', freshwater: .20, river: .28, cave: .58 }),
    mangrove: Object.freeze({ canopy: 'mangrove-dense', groundCover: 'wetland-fern', shrub: 'mangrove-thicket', freshwater: .82, river: .92, cave: .12 }),
    coral: Object.freeze({ canopy: 'coastal-palm', groundCover: 'flower-coral', shrub: 'salt-tolerant', freshwater: .34, river: .22, cave: .10 }),
    lush: Object.freeze({ canopy: 'multi-layer-rainforest', groundCover: 'fern-flower', shrub: 'rainforest-understory', freshwater: .70, river: .80, cave: .32 }),
    cold: Object.freeze({ canopy: 'conifer-sparse', groundCover: 'cold-fern', shrub: 'alpine-low-scrub', freshwater: .62, river: .54, cave: .66 }),
    wreck: Object.freeze({ canopy: 'scattered-coastal', groundCover: 'coastal-grass', shrub: 'wind-pruned', freshwater: .18, river: .18, cave: .42 }),
    urban: Object.freeze({ canopy: 'urban-regrowth', groundCover: 'urban-grass', shrub: 'crack-growth', freshwater: .14, river: .08, cave: .14 }),
    oasis: Object.freeze({ canopy: 'oasis-grove', groundCover: 'dry-grass-aloe', shrub: 'xeric-shrub', freshwater: .90, river: .46, cave: .12 })
  });
  function villageStyleForBiome(biome) {
    return biome === 'mangrove' ? 'stilt' : biome === 'cold' ? 'cold-coastal'
      : biome === 'urban' ? 'urban-remnant' : biome === 'oasis' ? 'oasis' : 'coastal';
  }
  function ecosystemProfile(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return null;
    const size = islandSize(index, seed), habitat = HABITAT_ECOSYSTEM[island.biome] || HABITAT_ECOSYSTEM.tropical;
    const villageEligible = size.sizeClass === 'large' || size.sizeClass === 'giant';
    return Object.freeze({ islandId: island.id, biome: island.biome, sizeClass: size.sizeClass, radius: size.radius,
      landArea: size.landArea, canopy: habitat.canopy, groundCover: habitat.groundCover, shrub: habitat.shrub,
      treeDensity: (TREE_TARGET_DENSITY[island.biome] || .00062) * (island.worldLayer === 'large-procedural' ? .72 : 1),
      flowerDensity: .00056, shrubDensity: SHRUB_DENSITY_BY_BIOME[island.biome] || .00008,
      freshwaterChance: habitat.freshwater, riverChance: habitat.river, caveChance: habitat.cave,
      villageEligible, villageStyle: villageStyleForBiome(island.biome) });
  }
  function shrubLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return Object.freeze([]);
    const key = `${Number(seed) >>> 0}:${index}`;
    if (SHRUB_CACHE.has(key)) return SHRUB_CACHE.get(key);
    const random = rng(deriveIslandSeed(seed, index, 0x5A8B6C21));
    const density = SHRUB_DENSITY_BY_BIOME[island.biome] || .00008;
    const count = Math.max(6, Math.min(72, Math.round(landAreaEstimate(index, seed) * density)));
    const rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 36; attempt++) {
      const angle = random() * Math.PI * 2;
      const radius = coastRadius(index, angle, seed) * (.18 + Math.sqrt(random()) * .68);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const terrain = NOISE && NOISE.sample
        ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0x5A8B6C21), island.biome) : null;
      if (terrain && terrain.slope > .88) continue;
      const groundY = terrainHeightBase(index, x, z, seed);
      if (groundY < 1.0) continue;
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(3)),
        type: 'shrub', scale: Number((.62 + random() * .78).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), y: groundY,
        ...(island.worldLayer === 'large-procedural' ? { villageBlocked: villageClearance(index, x, z, 2.5 + .9, seed) } : {}) }));
    }
    return cacheSet(SHRUB_CACHE, key, Object.freeze(rows), 128);
  }
  function floraLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return [];
    const random = rng(deriveIslandSeed(seed, index, 0x165667b1));
    const pool = FLORA_BY_BIOME[island.biome] || FLORA_BY_BIOME.tropical;
    const count = Math.max(36, Math.round(landAreaEstimate(index, seed) * 0.00056)), rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 12; attempt++) {
      const angle = random() * Math.PI * 2, radius = coastRadius(index, angle, seed) * (0.16 + Math.sqrt(random()) * 0.70);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed)) continue;
      const habitat = NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0x165667b1), island.biome) : null;
      if (habitat && random() > (0.62 + habitat.density * 0.38)) continue;
      let type = pool[Math.floor(random() * pool.length)];
      if (rows.length === 0 && pool.includes('poison')) type = 'poison';
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(3)),
        type, scale: Number((0.58 + random() * 0.95).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        y: terrainHeightBase(index, x, z, seed),
        ...(island.worldLayer === 'large-procedural' ? { villageBlocked: villageClearance(index, x, z, 2.2, seed) } : {}) }));
    }
    // Append new undergrowth after every legacy plant slot so saved gather IDs stay stable.
    rows.push(...shrubLayout(index, seed));
    return rows;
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
    const island = getIsland(index, seed);
    return !!island && Number.isFinite(distance) && Number.isFinite(margin) && margin >= 0
      && Math.abs(distance - island.distance) <= island.radius + margin;
  }
  const api = Object.freeze({ DEFAULT_SEED, LAND_FORMS, MAX_STORED_TREE_CUTS, WORLD_DISTANCE_SCALE, ROUTE_SPACING_SCALE, ISLAND_RADIUS_SCALE, ACTIVE_ISLAND_COUNT, BASE_STORY, STORY, BIOMES, LAKES, EXTRA_DISTANCE, EXTRA_NAMES, EXTRA_BIOMES, TREES_BY_BIOME, TREE_ASSET_POOLS, baseTreeCount,
    INFINITE_CELL_SIZE, INFINITE_ID_BASE, INFINITE_START_CELL, INFINITE_OCCUPANCY, INFINITE_MAX_CELL, INFINITE_WORLD_LIMIT,
    WORLD_CELL_ID_BASE, WORLD_LARGE_CELL_ID_BASE, WORLD_CELL_COORD_LIMIT, WORLD_MIN_RADIUS,
    LARGE_ISLAND_OCCUPANCY, LARGE_ISLAND_MIN_RADIUS, LARGE_ISLAND_MAX_RADIUS,
    pairWorldCell, unpairWorldCell, pairLargeWorldCell, unpairLargeWorldCell,
    infiniteIslandForWorldCell, largeIslandForWorldCell, nearbyWorldIslands,
    generateExtras, allIslands, getIsland, pairCell, unpairCell, infiniteIslandForCell, nearbyInfiniteIslands, radii, islandShape, coastRadius, landAreaEstimate, totalTreeCount, dockClearance, dockingProgress, migrateStory, legacyRadii, landscapeLayout, lakeInfo, isLake, naturalLakeLayout, waterwayLayout, riverSample, isRiver, caveLayout, coastProfile, biomeTransitionLayout, biomeTransition, riverSurfaceHeight, terrainHeight, terrainHeightBase, sampleModelHeight, isLand, villageClearance, villageSegmentClearance, cacheOffsets, cacheReward, treeCount, treeLayout, rockLayout, floraLayout, shrubLayout, FLORA_BY_BIOME, SHRUB_DENSITY_BY_BIOME, HABITAT_ECOSYSTEM, ecosystemProfile, ISLAND_SIZE_THRESHOLDS, islandSize, isVillageEligible, routeOrder, adjacentIslands, withinTravelWindow, hashSeed, deriveIslandSeed, modelShapeFactors, deformModelPoint });
  root.RAFT_OPEN_WORLD_GENERATOR = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
