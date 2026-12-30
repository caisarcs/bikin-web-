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
  const INFINITE_CELL_SIZE = 1450;
  // Persistent harvested-tree keys are bounded so multiplayer saves remain finite even in an unlimited world.
  const MAX_STORED_TREE_CUTS = 65536;
  const INFINITE_ID_BASE = 16;
  const INFINITE_START_CELL = 18;
  const INFINITE_OCCUPANCY = 0.76;
  const INFINITE_MAX_CELL = 1000000;
  const INFINITE_WORLD_LIMIT = INFINITE_MAX_CELL * INFINITE_CELL_SIZE + 260;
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
  function infiniteIslandForCell(cellX, cellD, seed = DEFAULT_SEED) {
    const id = pairCell(cellX, cellD);
    if (id === null) return null;
    const baseSeed = (Number(seed) >>> 0) ^ Math.imul(cellX + 0x4000, 0x45d9f3b) ^ Math.imul(cellD + 1, 0x27d4eb2d);
    const random = rng(baseSeed);
    if (random() > INFINITE_OCCUPANCY) return null;
    const x = cellX * INFINITE_CELL_SIZE + (random() - .5) * 520;
    const distance = cellD * INFINITE_CELL_SIZE + (random() - .5) * 520;
    const radius = 112 + random() * 88;
    // Keep the infinite archipelago from overlapping named campaign locations.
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
  function getIsland(index, seed = DEFAULT_SEED) {
    if (!Number.isSafeInteger(index) || index < 0) return null;
    const catalog = allIslands(seed);
    if (index < catalog.length) return catalog[index] || null;
    const cell = unpairCell(index);
    return cell ? infiniteIslandForCell(cell.cellX, cell.cellD, seed) : null;
  }
  function nearbyInfiniteIslands(centerX, centerDistance, rangeX = 5200, rangeD = 5800, seed = DEFAULT_SEED) {
    const x = Number(centerX), d = Number(centerDistance), rx = Number(rangeX), rd = Number(rangeD);
    if (![x, d, rx, rd].every(Number.isFinite) || rx < 0 || rd < 0) return [];
    const minX = Math.max(-1000000, Math.floor((x - rx) / INFINITE_CELL_SIZE));
    const maxX = Math.min(1000000, Math.floor((x + rx) / INFINITE_CELL_SIZE));
    const minD = Math.max(INFINITE_START_CELL, Math.floor((d - rd) / INFINITE_CELL_SIZE));
    const maxD = Math.min(INFINITE_MAX_CELL, Math.floor((d + rd) / INFINITE_CELL_SIZE));
    const rows = [];
    for (let cellD = minD; cellD <= maxD; cellD++) {
      for (let cellX = minX; cellX <= maxX; cellX++) {
        const id = pairCell(cellX, cellD), island = id === null ? null : infiniteIslandForCell(cellX, cellD, seed);
        if (!island) continue;
        const dx = island.x - x, dd = island.distance - d;
        if (Math.hypot(dx, dd) <= Math.max(rx, rd) + island.radius) rows.push(island.index);
      }
    }
    return rows.sort((a, b) => {
      const aa = getIsland(a, seed), bb = getIsland(b, seed);
      return Math.hypot(aa.x - x, aa.distance - d) - Math.hypot(bb.x - x, bb.distance - d);
    });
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
    const count = 2 + Math.floor(random() * 3);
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
    const waterfalls = Array.from({ length: 1 + Math.floor(random() * 3) }, (_, slot) => {
      const peak = peaks[slot % peaks.length];
      const angle = Math.atan2(peak.z, peak.x) + (random() - .5) * .48;
      const radius = coastRadius(index, angle, seed) * (0.54 + random() * 0.17);
      return Object.freeze({ angle: Number(angle.toFixed(5)), radius: Number(radius.toFixed(3)),
        width: Number((island.radius * (0.026 + random() * .022)).toFixed(3)),
        fall: Number((island.radius * (0.075 + random() * .045)).toFixed(3)) });
    });
    const buildings = 5 + Math.floor(random() * 5);
    const ruins = 7 + Math.floor(random() * 7);
    const villagers = 4 + Math.floor(random() * 4);
    const lake = lakeInfo(index, seed);
    const settlementRadius = index === 0 && lake ? island.radius * .15 : island.radius * (0.13 + random() * .045);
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
    const settlement = Array.from({ length: buildings }, (_, slot) => {
      const angle = (slot / buildings) * Math.PI * 2 + random() * .36;
      const point = pickLandPoint(angle, 0.16, 0.33, 100);
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), width: Number((7 + random() * 5).toFixed(2)),
        height: Number((5.5 + random() * 3.5).toFixed(2)), depth: Number((6 + random() * 4).toFixed(2)),
        state: slot % 3 === 0 ? 'intact' : slot % 3 === 1 ? 'weathered' : 'ruined' });
    });
    const ruinSites = Array.from({ length: ruins }, (_, slot) => {
      const point = pickLandPoint(random() * Math.PI * 2, 0.30, 0.66, 100);
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        height: Number((3 + random() * 9).toFixed(2)), yaw: Number((random() * Math.PI * 2).toFixed(5)), type: slot % 3 });
    });
    const people = Array.from({ length: villagers }, (_, slot) => {
      const angle = (slot / villagers) * Math.PI * 2 + random() * .45;
      const point = pickLandPoint(angle, 0.15, 0.34, 100);
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), role: slot % 3 === 0 ? 'scout' : slot % 3 === 1 ? 'gatherer' : 'builder' });
    });
    const result = Object.freeze({ peaks: Object.freeze(peaks), waterfalls: Object.freeze(waterfalls),
      buildings: Object.freeze(settlement), ruins: Object.freeze(ruinSites), people: Object.freeze(people),
      settlementRadius: Number(settlementRadius.toFixed(3)), treeClearRadius: Number((island.radius * .22).toFixed(3)),
      form: shape.form });
    return cacheSet(LANDSCAPE_CACHE, cacheKey, result, 96);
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
  function terrainHeight(index, x, z, seed = DEFAULT_SEED) {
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
  function cacheOffsets(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return [];
    const random = rng(deriveIslandSeed(seed, index, 0xCA43E));
    return [0, 1, 2].map(() => {
      let point = null;
      for (let attempt = 0; attempt < 80 && !point; attempt++) {
        const angle = random() * Math.PI * 2, radius = coastRadius(index, angle, seed) * (0.36 + random() * .18);
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (isLand(index, x, z, seed) && !isLake(index, x, z, seed)) point = { x, z };
      }
      point ||= { x: island.radius * .32, z: 0 };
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
    return Math.max(24, Math.round(landAreaEstimate(index, seed) * (TREE_BASE_DENSITY[island.biome] || 0.00062)));
  }
  function treeCount(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return 0;
    return Math.max(24, Math.round(landAreaEstimate(index, seed) * (TREE_TARGET_DENSITY[island.biome] || 0.00062)));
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
      const groundY = terrainHeight(index, x, z, seed);
      if (groundY < 2.4 || (habitat && habitat.slope > .86)) continue;
      const treeHeight = 6.4 + random() * 7.4, treeScale = 0.78 + random() * 0.92;
      const slot = rows.length;
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(4)), groundY: Number(groundY.toFixed(4)),
        normalX: 0, normalY: 1, normalZ: 0,
        height: Number(treeHeight.toFixed(4)), scale: Number(treeScale.toFixed(4)),
        species: pool[Math.floor(random() * pool.length)], assetName: assetForSlot(slot) }));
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
          const y = terrainHeight(index, x, z, seed);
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
        const groundY = terrainHeight(index, x, z, seed);
        if (groundY < (forestBiome ? 1.85 : 2.4) || (habitat && habitat.slope > (forestBiome ? .9 : .86))) continue;
        const treeHeight = 6.4 + extraRandom() * 7.4, treeScale = 0.78 + extraRandom() * 0.92;
        const slot = rows.length;
        rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(4)), groundY: Number(groundY.toFixed(4)),
          normalX: 0, normalY: 1, normalZ: 0,
          height: Number(treeHeight.toFixed(4)), scale: Number(treeScale.toFixed(4)),
          species: pool[Math.floor(extraRandom() * pool.length)], assetName: assetForSlot(slot) }));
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
      if (!isLand(index, x, z, seed)) continue;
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
        y: terrainHeight(index, x, z, seed) }));
    }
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
    INFINITE_CELL_SIZE, INFINITE_ID_BASE, INFINITE_START_CELL, INFINITE_OCCUPANCY, INFINITE_MAX_CELL, INFINITE_WORLD_LIMIT, generateExtras, allIslands, getIsland, pairCell, unpairCell, infiniteIslandForCell, nearbyInfiniteIslands, radii, islandShape, coastRadius, landAreaEstimate, totalTreeCount, dockClearance, dockingProgress, migrateStory, legacyRadii, landscapeLayout, lakeInfo, isLake, terrainHeight, sampleModelHeight, isLand, cacheOffsets, cacheReward, treeCount, treeLayout, rockLayout, floraLayout, FLORA_BY_BIOME, routeOrder, adjacentIslands, withinTravelWindow, hashSeed, deriveIslandSeed, modelShapeFactors, deformModelPoint });
  root.RAFT_OPEN_WORLD_GENERATOR = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
