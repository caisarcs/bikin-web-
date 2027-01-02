/* F8: deterministic archipelago layout and server-authoritative supply caches.
 * Pure JavaScript: safe to load in a browser and require() on the server.
 */
(function (root) {
  'use strict';

  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const BIOME_CORE = root.RAFT_BIOME_ARCHITECTURE || (typeof module === 'object' && module.exports ? require('./biome-architecture-core.js') : null);
  // Legacy GLB heightmaps remain bundled, but runtime island generation no longer loads them.
  const MODEL_HEIGHTMAPS = root.RAFT_ISLAND_MODEL_HEIGHTMAPS || null;
  const NOISE = root.RAFT_PROCEDURAL_NOISE || (typeof module === 'object' && module.exports ? require('./procedural-noise-core.js') : null);
  const configuredIdentity = root.RAFT_WORLD_IDENTITY && typeof root.RAFT_WORLD_IDENTITY === 'object' ? root.RAFT_WORLD_IDENTITY : null;
  const configuredSeed = configuredIdentity && Number.isInteger(configuredIdentity.seed) && configuredIdentity.seed >= 0 && configuredIdentity.seed <= 0xffffffff
    ? configuredIdentity.seed >>> 0 : null;
  const DEFAULT_SEED = configuredSeed === null ? 0x5a17f8 : configuredSeed;
  // F11.80 shape generation is opt-in per newly created world identity. F11.79
  // and legacy saves default to v1 so their coastlines and placement slots remain stable.
  const SHAPE_VERSION = configuredIdentity && configuredIdentity.version >= 2
    && configuredIdentity.shapeVersion === 2 ? 2 : 1;
  // F11.81 is opt-in for newly-created v3 saves only. F11.80 v2 worlds keep the
  // original point-sampled terrain so existing trees, rocks, paths and saves do not shift.
  const TERRAIN_VERSION = configuredIdentity && configuredIdentity.version >= 3
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2 ? 2 : 1;
  // F11.82 coastal shelf/beach shaping is opt-in for new v4 identities only.
  const COAST_VERSION = configuredIdentity && configuredIdentity.version >= 4
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 ? 2 : 1;
  // F11.83 stratigraphic columns and mineral prospect zones are enabled only for v5 saves.
  const GEOLOGY_VERSION = configuredIdentity && configuredIdentity.version >= 5
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2 ? 2 : 1;
  // F11.84 biome architecture is enabled only for the new v6 schema; v1-v5 biome behavior stays frozen.
  const BIOME_VERSION = configuredIdentity && configuredIdentity.version >= 6
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && BIOME_CORE ? BIOME_CORE.BIOME_ARCHITECTURE_VERSION : 1;
  // F11.85 tropical ecosystem content is opt-in for newly-created v7 worlds only.
  const TROPICAL_VERSION = configuredIdentity && configuredIdentity.version >= 7
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2 && BIOME_VERSION >= 2 ? 2 : 1;
  // F11.86 dense-jungle rendering is an additive v8 feature; v1-v7 layouts stay frozen.
  const DENSE_JUNGLE_VERSION = configuredIdentity && configuredIdentity.version >= 8
    && configuredIdentity.tropicalVersion === 2 && configuredIdentity.jungleVersion === 2 && BIOME_VERSION >= 2 ? 2 : 1;
  // F11.87 mountain and rocky-biome terrain is a new-world-only layer. Saved v1-v8 geometry stays frozen.
  const MOUNTAIN_VERSION = configuredIdentity && configuredIdentity.version >= 9
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.geologyVersion === 2 && configuredIdentity.biomeVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2 ? 2 : 1;
  // F11.88+ mangrove wetlands remain enabled on all cumulative identities v10+.
  const MANGROVE_SWAMP_VERSION = configuredIdentity && configuredIdentity.version >= 10
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 ? 2 : 1;
  // F11.89+ volcanic terrain/landscape remains enabled on all cumulative identities v11+.
  const VOLCANIC_VERSION = configuredIdentity && configuredIdentity.version >= 11
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.geologyVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 && configuredIdentity.volcanoVersion === 2 ? 2 : 1;
  // F11.90+ mysterious/rare islands remain enabled on all cumulative identities v12+.
  const RARE_ISLAND_VERSION = configuredIdentity && configuredIdentity.version >= 12
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 && configuredIdentity.volcanoVersion === 2
    && configuredIdentity.rareVersion === 2 ? 2 : 1;
  // F11.91+ organic ecotones remain enabled on all cumulative identities v13+.
  const BIOME_BLEND_VERSION = configuredIdentity && configuredIdentity.version >= 13
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 && configuredIdentity.volcanoVersion === 2
    && configuredIdentity.rareVersion === 2 && configuredIdentity.biomeBlendVersion === 2 ? 2 : 1;
  // F11.92 tree generation is additive and only active for fresh v14 identities.
  // Existing v1-v13 tree layouts/asset choices remain frozen for harvest-slot compatibility.
  const TREE_GENERATION_VERSION = configuredIdentity && configuredIdentity.version >= 14
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 && configuredIdentity.volcanoVersion === 2
    && configuredIdentity.rareVersion === 2 && configuredIdentity.biomeBlendVersion === 2
    && configuredIdentity.treeVersion === 2 ? 2 : 1;
  // F11.93 adds a render-only plant/ground-cover layer for fresh v15 worlds.
  // The harvestable floraLayout() and its server slot mapping stay byte-for-byte stable.
  const PLANT_GROUND_COVER_VERSION = configuredIdentity && configuredIdentity.version >= 15
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 && configuredIdentity.volcanoVersion === 2
    && configuredIdentity.rareVersion === 2 && configuredIdentity.biomeBlendVersion === 2
    && configuredIdentity.treeVersion === 2 && configuredIdentity.plantVersion === 2 ? 2 : 1;
  // F11.96 changes only surface node distribution/reward tiers on fresh v17 worlds.
  // Existing v1-v16 worlds keep their original resource layout and rewards.
  const RESOURCE_DISTRIBUTION_VERSION = configuredIdentity && configuredIdentity.version >= 17
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 && configuredIdentity.volcanoVersion === 2
    && configuredIdentity.rareVersion === 2 && configuredIdentity.biomeBlendVersion === 2
    && configuredIdentity.treeVersion === 2 && configuredIdentity.plantVersion === 2
    && configuredIdentity.treeInteractionVersion === 2 && configuredIdentity.resourceDistributionVersion === 2 ? 2 : 1;
  // F11.97 decorates F11.96 v17 worlds without migrating their saved identity; v18 records the marker explicitly.
  const ENVIRONMENTAL_PROPS_VERSION = configuredIdentity && configuredIdentity.version >= 17
    && configuredIdentity.shapeVersion === 2 && configuredIdentity.terrainVersion === 2
    && configuredIdentity.coastVersion === 2 && configuredIdentity.geologyVersion === 2
    && configuredIdentity.biomeVersion === 2 && configuredIdentity.tropicalVersion === 2
    && configuredIdentity.jungleVersion === 2 && configuredIdentity.mountainVersion === 2
    && configuredIdentity.swampVersion === 2 && configuredIdentity.volcanoVersion === 2
    && configuredIdentity.rareVersion === 2 && configuredIdentity.biomeBlendVersion === 2
    && configuredIdentity.treeVersion === 2 && configuredIdentity.plantVersion === 2
    && configuredIdentity.treeInteractionVersion === 2 && configuredIdentity.resourceDistributionVersion === 2
    && (configuredIdentity.version < 18 || configuredIdentity.environmentalPropsVersion === 2) ? 2 : 1;
  const BEACH_VERSION = COAST_VERSION; 
  const WORLD_ID = configuredIdentity && typeof configuredIdentity.id === 'string' && /^[a-z0-9][a-z0-9-]{7,63}$/.test(configuredIdentity.id)
    ? configuredIdentity.id : 'legacy-default-5a17f8';
  const ALL_ISLANDS_CACHE = new Map();
  const LANDSCAPE_CACHE = new Map();
  const SHAPE_CACHE = new Map();
  const COASTLINE_CACHE = new Map();
  const LAND_AREA_CACHE = new Map();
  const TERRAIN_HEIGHTFIELD_CACHE = new Map();
  const GEOLOGY_CACHE = new Map();
  const GEOLOGY_DEPOSIT_CACHE = new Map();
  const BEACH_PROFILE_CACHE = new Map();
  const BEACH_LAYOUT_CACHE = new Map();
  const TREE_LAYOUT_CACHE = new Map();
  const TREE_GENERATION_CACHE = new Map();
  const TREE_STRUCTURE_CACHE = new Map();
  const TREE_PLACEMENT_HEIGHTFIELD_CACHE = new Map();
  const PLANT_GROUND_COVER_PROFILE_CACHE = new Map();
  const PLANT_GROUND_COVER_LAYOUT_CACHE = new Map();
  const PLANT_GROUND_COVER_SAMPLE_CACHE = new Map();
  const ENVIRONMENTAL_PROPS_CACHE = new Map();
  const SHRUB_CACHE = new Map();
  const WATERWAY_CACHE = new Map();
  const NATURAL_LAKE_CACHE = new Map();
  const CAVE_CACHE = new Map();
  const BIOME_TRANSITION_CACHE = new Map();
  const BIOME_FIELD_CACHE = new Map();
  const BIOME_BLEND_LAYOUT_CACHE = new Map();
  const BIOME_BLEND_SAMPLE_CACHE = new Map();
  const TROPICAL_HABITAT_CACHE = new Map();
  const TROPICAL_UNDERSTORY_CACHE = new Map();
  const DENSE_JUNGLE_CACHE = new Map();
  const MOUNTAIN_PROFILE_CACHE = new Map();
  const MOUNTAIN_LAYOUT_CACHE = new Map();
  const MANGROVE_WETLAND_PROFILE_CACHE = new Map();
  const MANGROVE_WETLAND_LAYOUT_CACHE = new Map();
  const VOLCANIC_PROFILE_CACHE = new Map();
  const VOLCANIC_LAYOUT_CACHE = new Map();
  const RARE_ISLAND_PROFILE_CACHE = new Map();
  const RARE_ISLAND_LAYOUT_CACHE = new Map();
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
  function islandIdentity(index, seed = DEFAULT_SEED) {
    if (!Number.isSafeInteger(index) || index < 0) return null;
    const island = getIsland(index, seed);
    if (!island) return null;
    return Object.freeze({
      id: `${WORLD_ID}:island:${String(island.id)}`,
      worldId: WORLD_ID,
      islandId: island.id,
      seed: deriveIslandSeed(seed, index, 0x1D3A71F1),
      biome: island.biome,
      generationVersion: Math.max(Number.isSafeInteger(island.generationVersion) ? island.generationVersion : 1, SHAPE_VERSION),
      shapeVersion: SHAPE_VERSION,
      terrainVersion: TERRAIN_VERSION,
      coastVersion: COAST_VERSION,
      ...(GEOLOGY_VERSION >= 2 ? { geologyVersion: GEOLOGY_VERSION } : {}),
      ...(BIOME_VERSION >= 2 ? { biomeVersion: BIOME_VERSION } : {}),
      ...(TROPICAL_VERSION >= 2 ? { tropicalVersion: TROPICAL_VERSION } : {}),
      ...(DENSE_JUNGLE_VERSION >= 2 ? { jungleVersion: DENSE_JUNGLE_VERSION } : {}),
      ...(MOUNTAIN_VERSION >= 2 ? { mountainVersion: MOUNTAIN_VERSION } : {}),
      ...(MANGROVE_SWAMP_VERSION >= 2 ? { swampVersion: MANGROVE_SWAMP_VERSION } : {}),
      ...(VOLCANIC_VERSION >= 2 ? { volcanoVersion: VOLCANIC_VERSION } : {}),
      ...(RARE_ISLAND_VERSION >= 2 ? { rareVersion: RARE_ISLAND_VERSION } : {}),
      ...(BIOME_BLEND_VERSION >= 2 ? { biomeBlendVersion: BIOME_BLEND_VERSION } : {}),
      ...(TREE_GENERATION_VERSION >= 2 ? { treeVersion: TREE_GENERATION_VERSION } : {}),
      ...(PLANT_GROUND_COVER_VERSION >= 2 ? { plantVersion: PLANT_GROUND_COVER_VERSION } : {}),
      ...(root.RAFT_WORLD_IDENTITY?.treeInteractionVersion === 2 ? { treeInteractionVersion: 2 } : {}),
      ...(RESOURCE_DISTRIBUTION_VERSION >= 2 ? { resourceDistributionVersion: RESOURCE_DISTRIBUTION_VERSION } : {}),
      ...(ENVIRONMENTAL_PROPS_VERSION >= 2 ? { environmentalPropsVersion: ENVIRONMENTAL_PROPS_VERSION } : {}),
      ...(VOLCANIC_VERSION >= 2 && volcanicProfile(index, seed)?.eligible ? { environmentBiome: 'volcanic' }
        : RARE_ISLAND_VERSION >= 2 && rareIslandProfile(index, seed)?.eligible ? { environmentBiome: 'mysterious', rarity: rareIslandProfile(index, seed).rarity, rareTheme: rareIslandProfile(index, seed).theme } : {}),
      worldLayer: island.worldLayer || (island.infinite ? 'procedural' : 'catalogue')
    });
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
    const coastFeatures = [];
    if (SHAPE_VERSION >= 2) {
      // Additive contour vocabulary: broad coves and headlands create readable
      // bays/peninsulas without changing island IDs, world coordinates or v1 saves.
      const contourRandom = rng(deriveIslandSeed(seed, index, 0xF1180C05));
      const coveCount = (form === 'crescent' ? 3 : 2) + Math.floor(contourRandom() * 2);
      const headlandCount = 2 + Math.floor(contourRandom() * 3);
      const occupiedAngles = [];
      const chooseAngle = () => {
        for (let attempt = 0; attempt < 24; attempt++) {
          const angle = contourRandom() * Math.PI * 2;
          if (occupiedAngles.every(other => Math.abs(Math.atan2(Math.sin(angle - other), Math.cos(angle - other))) > 0.36)) {
            occupiedAngles.push(angle); return angle;
          }
        }
        const angle = contourRandom() * Math.PI * 2;
        occupiedAngles.push(angle); return angle;
      };
      for (let slot = 0; slot < coveCount; slot++) {
        coastFeatures.push(Object.freeze({ type: 'cove', angle: chooseAngle(),
          depth: 0.045 + contourRandom() * (form === 'crescent' ? 0.085 : 0.065),
          halfWidth: 0.24 + contourRandom() * 0.20 }));
      }
      for (let slot = 0; slot < headlandCount; slot++) {
        coastFeatures.push(Object.freeze({ type: 'headland', angle: chooseAngle(),
          depth: 0.025 + contourRandom() * 0.045, halfWidth: 0.16 + contourRandom() * 0.17 }));
      }
    }
    const shape = Object.freeze({
      form, aspectX, aspectZ, rotation: random() * Math.PI * 2,
      lobes: 5 + Math.floor(random() * 5), phase: random() * Math.PI * 2,
      notchAngle: random() * Math.PI * 2, edgeAmplitude: 0.055 + random() * 0.065,
      relief: 0.78 + random() * 0.62, ridgeAngle: random() * Math.PI * 2,
      shapeVersion: SHAPE_VERSION, coastFeatures: Object.freeze(coastFeatures),
      areaFactor: Math.max(0.48, Math.min(0.82, aspectX * aspectZ * 0.72))
    });
    return cacheSet(SHAPE_CACHE, key, shape, 512);
  }
  // Medan pulau baru: aktif bila server/klien memanggil useSceneryTerrain.
  let sceneryModule = null;
  const sceneryCache = new Map();
  function useSceneryTerrain(module) { sceneryModule = module || null; sceneryCache.clear(); }
  function sceneryFor(index, seed = DEFAULT_SEED) {
    const island = sceneryModule && getIsland(index, seed);
    if (!island) return null;
    const key = seed + ':' + index;
    let entry = sceneryCache.get(key);
    if (!entry) {
      const terrain = sceneryModule.create((Math.imul(Number(seed) | 0, 31) + Math.imul(index + 1, 2654435761)) >>> 0);
      const k = island.radius / (terrain.radius * 1.12);
      entry = { terrain, k, ky: Math.max(k, .45), coast: new Map() };
      sceneryCache.set(key, entry);
    }
    return entry;
  }
  function coastRadius(index, angle, seed = DEFAULT_SEED) {
    const s = sceneryFor(index, seed);
    if (s && Number.isFinite(angle)) {
      const bucket = Math.round(angle * 60);
      let r = s.coast.get(bucket);
      if (r === undefined) {
        for (r = s.terrain.radius * 1.3; r > 8 && s.terrain.height(Math.cos(bucket / 60) * r, Math.sin(bucket / 60) * r) < .4; r -= 2);
        s.coast.set(bucket, r);
      }
      return r * s.k;
    }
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
    let factor = 0.91 * ellipse + lobes + rough - notch;
    if (shape.shapeVersion >= 2 && shape.coastFeatures.length) {
      const ux = Math.cos(angle), uz = Math.sin(angle);
      let contourDelta = 0;
      for (const feature of shape.coastFeatures) {
        const alignment = ux * Math.cos(feature.angle) + uz * Math.sin(feature.angle);
        const threshold = Math.cos(feature.halfWidth);
        if (alignment <= threshold) continue;
        const t = (alignment - threshold) / Math.max(0.001, 1 - threshold);
        const influence = t * t * (3 - 2 * t);
        contourDelta += (feature.type === 'cove' ? -feature.depth : feature.depth) * influence;
      }
      // Fine shoreline variation is deliberately lower amplitude than the broad bays.
      const detail = Math.sin(angle * 11 + shape.phase) * 0.008
        + Math.sin(angle * 19 - shape.phase * 0.73) * 0.004;
      factor += contourDelta + detail;
    }
    factor = Math.max(shape.shapeVersion >= 2 ? 0.60 : 0.66, Math.min(1.035, factor));
    return island.radius * factor;
  }
  function landAreaEstimate(index, seed = DEFAULT_SEED) {
    const key = `${Number(seed) >>> 0}:${index}`;
    if (LAND_AREA_CACHE.has(key)) return LAND_AREA_CACHE.get(key);
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape) return 0;
    if (shape.shapeVersion < 2) return cacheSet(LAND_AREA_CACHE, key, Math.PI * island.radius * island.radius * shape.areaFactor, 512);
    let squareRadiusMean = 0;
    const samples = 96;
    for (let slot = 0; slot < samples; slot++) {
      const radius = (coastRadius(index, slot / samples * Math.PI * 2, seed) * 0.985) / Math.max(1, island.radius);
      squareRadiusMean += radius * radius;
    }
    return cacheSet(LAND_AREA_CACHE, key, Math.PI * island.radius * island.radius * squareRadiusMean / samples, 512);
  }
  function coastlineLayout(index, seed = DEFAULT_SEED, requestedSegments = 96) {
    const segments = Math.max(32, Math.min(256, Math.floor(Number(requestedSegments) || 96)));
    const cacheKey = `${Number(seed) >>> 0}:${index}:${segments}`;
    if (COASTLINE_CACHE.has(cacheKey)) return COASTLINE_CACHE.get(cacheKey);
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape) return null;
    const points = [], radii = [];
    let perimeter = 0, minRadius = Infinity, maxRadius = 0;
    for (let slot = 0; slot < segments; slot++) {
      const angle = slot / segments * Math.PI * 2;
      const radius = coastRadius(index, angle, seed) * 0.985;
      const point = Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(3)),
        x: Number((Math.cos(angle) * radius).toFixed(3)), z: Number((Math.sin(angle) * radius).toFixed(3)) });
      if (points.length) perimeter += Math.hypot(point.x - points[points.length - 1].x, point.z - points[points.length - 1].z);
      points.push(point); radii.push(radius); minRadius = Math.min(minRadius, radius); maxRadius = Math.max(maxRadius, radius);
    }
    if (points.length > 1) perimeter += Math.hypot(points[0].x - points[points.length - 1].x, points[0].z - points[points.length - 1].z);
    const result = Object.freeze({ index, seed: Number(seed) >>> 0, shapeVersion: shape.shapeVersion,
      form: shape.form, segments, points: Object.freeze(points), features: shape.coastFeatures,
      minRadius: Number(minRadius.toFixed(3)), maxRadius: Number(maxRadius.toFixed(3)),
      perimeter: Number(perimeter.toFixed(3)), landAreaEstimate: Number(landAreaEstimate(index, seed).toFixed(2)) });
    return cacheSet(COASTLINE_CACHE, cacheKey, result, 96);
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
  function terrainHeightV1Base(index, x, z, seed = DEFAULT_SEED, noiseOverride = null) {
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape || !Number.isFinite(x) || !Number.isFinite(z)) return SEA_LEVEL;
    const lake = lakeInfo(index, seed);
    if (lake && Math.hypot(x, z) <= lake.radius) return lake.surfaceY;
    if (!isLand(index, x, z, seed)) return SEA_LEVEL;
    const radius = Math.hypot(x, z), angle = Math.atan2(z, x);
    const shoreline = coastRadius(index, angle, seed) * 0.985;
    const r = Math.max(0, radius / Math.max(1, shoreline));
    const layout = landscapeLayout(index, seed);
    const noise = noiseOverride || (NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0x45d9f3b), island.biome) : { height: 0, broad: .5, ridge: .5, cell: .5 });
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

  // Geological profiles are metadata for terrain shading and later mining/resource
  // systems. They do not change existing item pools or harvest transactions.
  const GEOLOGY_BY_FORM = Object.freeze({
    volcanic: Object.freeze({ bedrock: 'basalt', weathered: 'volcanic-breccia', sediment: 'volcanic-ash', uplift: 1.18, ruggedness: 1.24, erosion: .78 }),
    crescent: Object.freeze({ bedrock: 'coral-limestone', weathered: 'reef-limestone', sediment: 'carbonate-sand', uplift: .72, ruggedness: .72, erosion: .62 }),
    ridge: Object.freeze({ bedrock: 'granite', weathered: 'gneiss', sediment: 'colluvium', uplift: 1.18, ruggedness: 1.22, erosion: .90 }),
    mesa: Object.freeze({ bedrock: 'sandstone', weathered: 'shale', sediment: 'alluvial-sand', uplift: .82, ruggedness: .82, erosion: .54 }),
    karst: Object.freeze({ bedrock: 'limestone', weathered: 'dolomite', sediment: 'clay-residue', uplift: .92, ruggedness: 1.10, erosion: .82 }),
    atoll: Object.freeze({ bedrock: 'reef-limestone', weathered: 'coral-rock', sediment: 'carbonate-sand', uplift: .46, ruggedness: .48, erosion: .44 }),
    jagged: Object.freeze({ bedrock: 'quartzite', weathered: 'granite', sediment: 'talus', uplift: 1.26, ruggedness: 1.34, erosion: .96 }),
    lowland: Object.freeze({ bedrock: 'sandstone', weathered: 'siltstone', sediment: 'alluvial-clay', uplift: .52, ruggedness: .48, erosion: .38 })
  });
  const GEOLOGY_COLORS = Object.freeze({
    topsoil: 0x80664a, laterite: 0x9a684b, peat: 0x51483a, glacial_till: 0x929a9b,
    sand: 0xc7b28a, clay: 0x9b8066, basalt: 0x4e5052, 'volcanic-breccia': 0x625a55,
    'volcanic-ash': 0x8d8177, pumice: 0xaaa49a, granite: 0x888783, gneiss: 0x777d80,
    sandstone: 0xb08b66, shale: 0x6e7471, limestone: 0xb5b19e, dolomite: 0xaaa896,
    'reef-limestone': 0xc7bfa5, 'coral-rock': 0xd0bfa3, 'carbonate-sand': 0xd6c69c,
    'alluvial-clay': 0x88735e, 'alluvial-sand': 0xc2a77d, siltstone: 0x9b927e,
    quartzite: 0xaaa39a, talus: 0x77736d, colluvium: 0x9a8b78, 'clay-residue': 0x94816e,
    humus: 0x594737, 'lateritic-clay': 0x9b5b3f, saprolite: 0x9d8d76,
    'clayey-saprolite': 0x947d68, 'fractured-basalt': 0x56504b,
    'fractured-granite': 0x7b7c7a, 'fractured-limestone': 0xa49f8a,
    'fractured-sandstone': 0x997a5b, 'alluvial-gravel': 0x958b7e
  });
  const GEOLOGY_LAYERS = Object.freeze([
    Object.freeze({ name: 'topsoil', minDepth: 0, maxDepth: .8, hardness: .16 }),
    Object.freeze({ name: 'subsoil', minDepth: .8, maxDepth: 2.8, hardness: .28 }),
    Object.freeze({ name: 'weathered', minDepth: 2.8, maxDepth: 8.5, hardness: .56 }),
    Object.freeze({ name: 'bedrock', minDepth: 8.5, maxDepth: Infinity, hardness: .88 })
  ]);

  const GEOLOGY_MINERAL_SETS = Object.freeze({
    volcanic: Object.freeze(['iron-ore', 'copper-ore', 'sulfur', 'obsidian']),
    karst: Object.freeze(['calcite', 'clay', 'limestone', 'iron-ore']),
    ridge: Object.freeze(['iron-ore', 'quartz', 'copper-ore', 'granite']),
    jagged: Object.freeze(['quartz', 'iron-ore', 'copper-ore', 'granite']),
    crescent: Object.freeze(['coral-limestone', 'shell', 'phosphate', 'calcite']),
    atoll: Object.freeze(['coral-limestone', 'shell', 'phosphate', 'calcite']),
    mesa: Object.freeze(['sandstone', 'clay', 'iron-ore', 'quartz']),
    lowland: Object.freeze(['clay', 'iron-ore', 'quartz', 'sandstone'])
  });
  const GEOLOGY_FORMATIONS = Object.freeze({
    volcanic: Object.freeze(['basaltic-flow', 'dyke-intrusion', 'ash-deposit']),
    karst: Object.freeze(['carbonate-platform', 'solution-channel', 'calcite-vein']),
    ridge: Object.freeze(['folded-metamorphic', 'quartz-vein', 'faulted-granite']),
    jagged: Object.freeze(['fractured-uplift', 'quartz-vein', 'talus-scree']),
    crescent: Object.freeze(['reef-platform', 'carbonate-shelf', 'coral-breccia']),
    atoll: Object.freeze(['reef-platform', 'carbonate-shelf', 'coral-breccia']),
    mesa: Object.freeze(['layered-sedimentary', 'sandstone-bed', 'shale-band']),
    lowland: Object.freeze(['alluvial-basin', 'siltstone-bed', 'buried-gravel'])
  });
  const GEOLOGY_LAYERS_V2 = Object.freeze([
    Object.freeze({ name: 'humus', minDepth: 0, maxDepth: .35, hardness: .10, porosity: .46, exposure: .035 }),
    Object.freeze({ name: 'subsoil', minDepth: .35, maxDepth: 1.4, hardness: .22, porosity: .34, exposure: .055 }),
    Object.freeze({ name: 'saprolite', minDepth: 1.4, maxDepth: 4.5, hardness: .39, porosity: .25, exposure: .095 }),
    Object.freeze({ name: 'weathered-rock', minDepth: 4.5, maxDepth: 11.5, hardness: .61, porosity: .14, exposure: .16 }),
    Object.freeze({ name: 'parent-rock', minDepth: 11.5, maxDepth: 26, hardness: .79, porosity: .075, exposure: .205 }),
    Object.freeze({ name: 'bedrock', minDepth: 26, maxDepth: Infinity, hardness: .94, porosity: .035, exposure: .245 })
  ]);

  function geologyDepositLayout(index, seed = DEFAULT_SEED) {
    if (GEOLOGY_VERSION < 2) return Object.freeze([]);
    const key = `${Number(seed) >>> 0}:${index}:g${GEOLOGY_VERSION}`;
    if (GEOLOGY_DEPOSIT_CACHE.has(key)) return GEOLOGY_DEPOSIT_CACHE.get(key);
    const island = getIsland(index, seed), shape = island && islandShape(index, seed);
    if (!island || !shape) return cacheSet(GEOLOGY_DEPOSIT_CACHE, key, Object.freeze([]), 128);
    const minerals = GEOLOGY_MINERAL_SETS[shape.form] || GEOLOGY_MINERAL_SETS.lowland;
    const random = rng(deriveIslandSeed(seed, index, 0x6E0106D3));
    const count = 2 + (hashSeed(deriveIslandSeed(seed, index, 0xD3E0517)) % 4);
    const rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 40; attempt++) {
      const angle = random() * Math.PI * 2;
      const radial = island.radius * (.16 + Math.sqrt(random()) * .62);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed)) continue;
      if (rows.some(row => Math.hypot(row.x - x, row.z - z) < row.radius * 1.7)) continue;
      const slot = rows.length, minDepth = Number((1.8 + random() * 7.2).toFixed(2));
      const maxDepth = Number((minDepth + 6 + random() * 13).toFixed(2));
      const radius = Number(Math.max(5, island.radius * (.018 + random() * .025)).toFixed(2));
      const mineral = minerals[Math.floor(random() * minerals.length)];
      const richness = Number((.34 + random() * .58).toFixed(3));
      const grade = richness >= .76 ? 'rich' : richness >= .52 ? 'moderate' : 'trace';
      const hostRock = minDepth >= 8.5 ? (GEOLOGY_BY_FORM[shape.form] || GEOLOGY_BY_FORM.lowland).bedrock
        : (GEOLOGY_BY_FORM[shape.form] || GEOLOGY_BY_FORM.lowland).weathered;
      rows.push(Object.freeze({
        id: `geozone-${String(island.id)}-${slot}`,
        islandId: island.id,
        mineral,
        hostRock,
        x: Number(x.toFixed(3)),
        z: Number(z.toFixed(3)),
        radius,
        minDepth,
        maxDepth,
        richness,
        grade
      }));
    }
    return cacheSet(GEOLOGY_DEPOSIT_CACHE, key, Object.freeze(rows), 128);
  }

  function geologyPotential(index, x, z, depth = 0, seed = DEFAULT_SEED) {
    if (GEOLOGY_VERSION < 2 || ![x, z, depth].every(Number.isFinite) || depth < 0 || !isLand(index, x, z, seed)) return null;
    let nearest = null, nearestDistance = Infinity;
    for (const zone of geologyDepositLayout(index, seed)) {
      if (depth < zone.minDepth || depth > zone.maxDepth) continue;
      const distance = Math.hypot(x - zone.x, z - zone.z);
      if (distance <= zone.radius && distance < nearestDistance) {
        nearest = zone; nearestDistance = distance;
      }
    }
    if (!nearest) return null;
    const concentration = Number((nearest.richness * Math.max(0, 1 - nearestDistance / nearest.radius)).toFixed(3));
    return Object.freeze({
      id: nearest.id,
      mineral: nearest.mineral,
      hostRock: nearest.hostRock,
      grade: nearest.grade,
      concentration,
      distance: Number(nearestDistance.toFixed(3)),
      minDepth: nearest.minDepth,
      maxDepth: nearest.maxDepth
    });
  }

  function geologyProfile(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = island && islandShape(index, seed);
    if (!island || !shape) return null;
    const key = `${Number(seed) >>> 0}:${index}:g${GEOLOGY_VERSION}`;
    if (GEOLOGY_CACHE.has(key)) return GEOLOGY_CACHE.get(key);
    const base = GEOLOGY_BY_FORM[shape.form] || GEOLOGY_BY_FORM.lowland;
    const topsoil = island.biome === 'mangrove' ? 'peat' : island.biome === 'cold' ? 'glacial_till'
      : island.biome === 'oasis' || island.biome === 'coral' ? 'sand' : island.biome === 'lush' ? 'laterite' : 'topsoil';
    const subsoil = island.biome === 'mangrove' ? 'clay' : island.biome === 'cold' ? 'glacial_till'
      : island.biome === 'coral' || island.biome === 'tropical' ? 'sand' : 'clay';
    const mineralHints = Object.freeze(shape.form === 'volcanic' ? ['basalt', 'pumice', 'obsidian']
      : shape.form === 'karst' ? ['limestone', 'calcite', 'clay']
      : shape.form === 'ridge' || shape.form === 'jagged' ? ['quartz', 'ironstone', 'granite']
      : shape.form === 'atoll' || shape.form === 'crescent' ? ['coral-limestone', 'shell', 'carbonate']
      : ['sandstone', 'clay', 'ironstone']);
    if (GEOLOGY_VERSION < 2) {
      const layers = Object.freeze([
        Object.freeze({ ...GEOLOGY_LAYERS[0], material: topsoil, color: GEOLOGY_COLORS[topsoil] }),
        Object.freeze({ ...GEOLOGY_LAYERS[1], material: subsoil, color: GEOLOGY_COLORS[subsoil] }),
        Object.freeze({ ...GEOLOGY_LAYERS[2], material: base.weathered, color: GEOLOGY_COLORS[base.weathered] || GEOLOGY_COLORS.shale }),
        Object.freeze({ ...GEOLOGY_LAYERS[3], material: base.bedrock, color: GEOLOGY_COLORS[base.bedrock] || GEOLOGY_COLORS.granite })
      ]);
      const profile = Object.freeze({ islandId: island.id, form: shape.form, biome: island.biome,
        bedrock: base.bedrock, weatheredRock: base.weathered, surfaceSoil: topsoil,
        uplift: base.uplift, ruggedness: base.ruggedness, erosion: base.erosion,
        layers, mineralHints });
      return cacheSet(GEOLOGY_CACHE, key, profile, 128);
    }
    const fractured = shape.form === 'volcanic' ? 'fractured-basalt'
      : shape.form === 'karst' || shape.form === 'atoll' || shape.form === 'crescent' ? 'fractured-limestone'
      : shape.form === 'ridge' || shape.form === 'jagged' ? 'fractured-granite' : 'fractured-sandstone';
    const saprolite = island.biome === 'mangrove' ? 'clayey-saprolite' : base.weathered;
    const layers = Object.freeze([
      Object.freeze({ ...GEOLOGY_LAYERS_V2[0], material: topsoil === 'topsoil' ? 'humus' : topsoil, color: GEOLOGY_COLORS[topsoil === 'topsoil' ? 'humus' : topsoil] }),
      Object.freeze({ ...GEOLOGY_LAYERS_V2[1], material: subsoil, color: GEOLOGY_COLORS[subsoil] || GEOLOGY_COLORS.clay }),
      Object.freeze({ ...GEOLOGY_LAYERS_V2[2], material: saprolite, color: GEOLOGY_COLORS[saprolite] || GEOLOGY_COLORS.saprolite }),
      Object.freeze({ ...GEOLOGY_LAYERS_V2[3], material: fractured, color: GEOLOGY_COLORS[fractured] }),
      Object.freeze({ ...GEOLOGY_LAYERS_V2[4], material: base.bedrock, color: GEOLOGY_COLORS[base.bedrock] || GEOLOGY_COLORS.granite }),
      Object.freeze({ ...GEOLOGY_LAYERS_V2[5], material: base.bedrock, color: GEOLOGY_COLORS[base.bedrock] || GEOLOGY_COLORS.granite })
    ]);
    const formations = GEOLOGY_FORMATIONS[shape.form] || GEOLOGY_FORMATIONS.lowland;
    const deposits = geologyDepositLayout(index, seed);
    const orientation = Number((rng(deriveIslandSeed(seed, index, 0xF017A710))() * Math.PI).toFixed(5));
    const profile = Object.freeze({
      islandId: island.id, form: shape.form, biome: island.biome, geologyVersion: GEOLOGY_VERSION,
      bedrock: base.bedrock, weatheredRock: base.weathered, surfaceSoil: topsoil,
      uplift: base.uplift, ruggedness: base.ruggedness, erosion: base.erosion,
      formations, structuralOrientation: orientation,
      layers, mineralHints, mineralZones: deposits
    });
    return cacheSet(GEOLOGY_CACHE, key, profile, 128);
  }

  function geologySample(index, x, z, depth = 0, seed = DEFAULT_SEED, options = null) {
    if (![x, z, depth].every(Number.isFinite) || depth < 0 || !isLand(index, x, z, seed)) return null;
    const profile = geologyProfile(index, seed);
    if (!profile) return null;
    const layer = profile.layers.find(row => depth >= row.minDepth && depth < row.maxDepth) || profile.layers[profile.layers.length - 1];
    if (GEOLOGY_VERSION < 2) {
      return Object.freeze({ islandId: profile.islandId, depth: Number(depth.toFixed(3)), layer: layer.material,
        hardness: layer.hardness, color: layer.color, bedrock: profile.bedrock, mineralHints: profile.mineralHints });
    }
    const deposit = !options || options.includeMineral !== false ? geologyPotential(index, x, z, depth, seed) : null;
    return Object.freeze({
      islandId: profile.islandId,
      geologyVersion: GEOLOGY_VERSION,
      depth: Number(depth.toFixed(3)),
      layer: layer.material,
      stratum: layer.name,
      stratumIndex: profile.layers.indexOf(layer),
      hardness: layer.hardness,
      porosity: layer.porosity,
      color: layer.color,
      exposure: layer.exposure,
      bedrock: profile.bedrock,
      formation: profile.formations[0],
      mineralHints: profile.mineralHints,
      deposit
    });
  }

  // F11.87: deterministic mountain ranges and rocky landforms. This layer is
  // enabled only for new identity v9 worlds; previous terrain samplers remain frozen.
  function mountainProfile(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = island && islandShape(index, seed);
    if (!island || !shape) return null;
    const key = `${Number(seed) >>> 0}:${index}:m${MOUNTAIN_VERSION}`;
    if (MOUNTAIN_PROFILE_CACHE.has(key)) return MOUNTAIN_PROFILE_CACHE.get(key);
    const landform = shape.form;
    const eligible = MOUNTAIN_VERSION >= 2 && (island.biome === 'rocky' || island.biome === 'cold'
      || ['ridge', 'jagged', 'mesa', 'volcanic'].includes(landform));
    const rockType = landform === 'volcanic' ? 'basalt' : landform === 'karst' ? 'limestone'
      : island.biome === 'cold' ? 'granite' : (landform === 'ridge' || landform === 'jagged' || island.biome === 'rocky') ? 'granite' : 'sandstone';
    const climateBand = island.biome === 'cold' ? 'alpine-cold' : island.biome === 'rocky' ? 'montane-dry' : 'coastal-highland';
    const profile = Object.freeze({ version: MOUNTAIN_VERSION, islandId: island.id, biome: island.biome,
      landform, eligible, style: island.biome === 'cold' ? 'alpine' : landform === 'volcanic' ? 'volcanic-ridge' : 'rocky-highland',
      rockType, elevationScale: island.radius * (island.biome === 'rocky' ? .115 : island.biome === 'cold' ? .098 : .082),
      ruggedness: island.biome === 'rocky' ? .92 : island.biome === 'cold' ? .86 : .72,
      erosion: island.biome === 'cold' ? .64 : .48, climateBand,
      vegetationLine: island.biome === 'cold' ? .43 : .57,
      surfacePalette: Object.freeze(rockType === 'basalt'
        ? { shadow: 0x3f4647, mid: 0x68716f, highlight: 0xa0a49d, scree: 0x555b5a }
        : rockType === 'limestone'
          ? { shadow: 0x65665d, mid: 0x9d9c8c, highlight: 0xc5c2b1, scree: 0x858578 }
          : { shadow: 0x4e5658, mid: 0x858b89, highlight: 0xbabbb3, scree: 0x737b7b }) });
    return cacheSet(MOUNTAIN_PROFILE_CACHE, key, profile, 128);
  }

  function mountainStrengthAtRidges(ridges, x, z, radius) {
    let strongest = 0;
    for (const ridge of ridges) {
      const dx = x - ridge.x, dz = z - ridge.z, c = Math.cos(ridge.angle), s = Math.sin(ridge.angle);
      const along = (dx * c + dz * s) / ridge.halfLength;
      if (Math.abs(along) > 1.18) continue;
      const across = (-dx * s + dz * c) / ridge.halfWidth;
      const envelope = Math.pow(Math.max(0, 1 - along * along), .62) * Math.exp(-across * across * 1.18);
      let crest = ridge.height * envelope * .46;
      for (const peak of ridge.peaks) {
        const distance = Math.hypot(x - peak.x, z - peak.z) / peak.radius;
        if (distance < 2.8) crest = Math.max(crest, peak.height * Math.exp(-distance * distance * 1.06));
      }
      if (crest > strongest) strongest = crest;
    }
    return Math.min(radius * .17, strongest);
  }

  function mountainLayout(index, seed = DEFAULT_SEED, options = {}) {
    const island = getIsland(index, seed), profile = mountainProfile(index, seed);
    const coarse = !!options.coarse;
    const empty = Object.freeze({ version: MOUNTAIN_VERSION, island: index, biome: island?.biome || null,
      eligible: false, ridges: Object.freeze([]), peaks: Object.freeze([]), passes: Object.freeze([]),
      screeFields: Object.freeze([]), boulders: Object.freeze([]), outcrops: Object.freeze([]), groundCover: Object.freeze([]),
      counts: Object.freeze({ ridges: 0, peaks: 0, passes: 0, screeFields: 0, boulders: 0, outcrops: 0, groundCover: 0 }) });
    if (MOUNTAIN_VERSION < 2 || !island || !profile?.eligible) return empty;
    const cacheKey = `${Number(seed) >>> 0}:${index}:${coarse ? 1 : 0}:m${MOUNTAIN_VERSION}`;
    if (MOUNTAIN_LAYOUT_CACHE.has(cacheKey)) return MOUNTAIN_LAYOUT_CACHE.get(cacheKey);
    const random = rng(deriveIslandSeed(seed, index, 0xF1187A87));
    const targetRidges = Math.max(1, Math.min(coarse ? 2 : 3, island.biome === 'rocky' ? 2 + (random() < .62 ? 1 : 0) : 1 + Math.floor(random() * 2)));
    const ridges = [], peaks = [], passes = [], screeFields = [], boulders = [], outcrops = [], groundCover = [];
    for (let slot = 0; slot < targetRidges; slot++) {
      let candidate = null;
      for (let attempt = 0; attempt < 24 && !candidate; attempt++) {
        const centerAngle = random() * Math.PI * 2, centerRadius = island.radius * (.07 + random() * .18);
        const x = Math.cos(centerAngle) * centerRadius, z = Math.sin(centerAngle) * centerRadius;
        const angle = random() * Math.PI * 2;
        const halfLength = island.radius * (.22 + random() * .13);
        const halfWidth = island.radius * (.052 + random() * .038);
        const endA = { x: x - Math.cos(angle) * halfLength * .82, z: z - Math.sin(angle) * halfLength * .82 };
        const endB = { x: x + Math.cos(angle) * halfLength * .82, z: z + Math.sin(angle) * halfLength * .82 };
        if (!isLand(index, x, z, seed) || !isLand(index, endA.x, endA.z, seed) || !isLand(index, endB.x, endB.z, seed)) continue;
        if (ridges.some(row => Math.hypot(row.x - x, row.z - z) < island.radius * .16)) continue;
        candidate = { id: `mountain-range-${island.id}-${slot}`, x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
          angle: Number(angle.toFixed(5)), halfLength: Number(halfLength.toFixed(3)), halfWidth: Number(halfWidth.toFixed(3)),
          height: Number((profile.elevationScale * (.78 + random() * .42)).toFixed(3)), peaks: [] };
      }
      if (!candidate) continue;
      const peakCount = coarse ? 2 : 2 + Math.floor(random() * 3);
      for (let p = 0; p < peakCount; p++) {
        const along = -.67 + p * (1.34 / Math.max(1, peakCount - 1)) + (random() - .5) * .10;
        const peakX = candidate.x + Math.cos(candidate.angle) * candidate.halfLength * along;
        const peakZ = candidate.z + Math.sin(candidate.angle) * candidate.halfLength * along;
        if (!isLand(index, peakX, peakZ, seed)) continue;
        const peak = Object.freeze({ id: `${candidate.id}-peak-${p}`, x: Number(peakX.toFixed(3)), z: Number(peakZ.toFixed(3)),
          height: Number((candidate.height * (.72 + random() * .42)).toFixed(3)),
          radius: Number((island.radius * (.038 + random() * .027)).toFixed(3)), prominence: Number((.56 + random() * .39).toFixed(3)) });
        candidate.peaks.push(peak); peaks.push(peak);
      }
      candidate.peaks = Object.freeze(candidate.peaks);
      ridges.push(Object.freeze(candidate));
      for (let p = 0; p < candidate.peaks.length - 1; p++) {
        const a = candidate.peaks[p], b = candidate.peaks[p + 1];
        const x = (a.x + b.x) * .5, z = (a.z + b.z) * .5;
        if (isLand(index, x, z, seed)) passes.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
          width: Number((candidate.halfWidth * (.55 + random() * .30)).toFixed(3)), elevationFactor: Number((.32 + random() * .18).toFixed(3)) }));
      }
      const screeCount = coarse ? 1 : 2 + Math.floor(random() * 3);
      for (let n = 0; n < screeCount; n++) {
        const along = (random() - .5) * 1.28, side = random() < .5 ? -1 : 1;
        const lateral = candidate.halfWidth * side * (1.02 + random() * .72);
        const x = candidate.x + Math.cos(candidate.angle) * candidate.halfLength * along - Math.sin(candidate.angle) * lateral;
        const z = candidate.z + Math.sin(candidate.angle) * candidate.halfLength * along + Math.cos(candidate.angle) * lateral;
        if (isLand(index, x, z, seed)) screeFields.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
          radius: Number((candidate.halfWidth * (.45 + random() * .55)).toFixed(3)), type: profile.rockType, grade: 'scree' }));
      }
    }
    const boulderTarget = coarse ? 8 + Math.floor(random() * 7) : 18 + Math.floor(random() * 19);
    for (let attempt = 0; boulders.length < boulderTarget && attempt < boulderTarget * 18 && ridges.length; attempt++) {
      const ridge = ridges[Math.floor(random() * ridges.length)], along = (random() - .5) * 1.5;
      const lateral = (random() < .5 ? -1 : 1) * ridge.halfWidth * (.72 + random() * 2.1);
      const x = ridge.x + Math.cos(ridge.angle) * ridge.halfLength * along - Math.sin(ridge.angle) * lateral;
      const z = ridge.z + Math.sin(ridge.angle) * ridge.halfLength * along + Math.cos(ridge.angle) * lateral;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      boulders.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
        scaleX: Number((.78 + random() * 1.42).toFixed(3)), scaleY: Number((.58 + random() * .92).toFixed(3)),
        scaleZ: Number((.72 + random() * 1.28).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        variant: random() < .36 ? 0 : random() < .52 ? 1 : 2, kind: 'mountain-boulder' }));
    }
    const outcropTarget = coarse ? 3 + Math.floor(random() * 3) : 6 + Math.floor(random() * 7);
    for (let attempt = 0; outcrops.length < outcropTarget && attempt < outcropTarget * 14 && ridges.length; attempt++) {
      const ridge = ridges[Math.floor(random() * ridges.length)], along = (random() - .5) * 1.15;
      const x = ridge.x + Math.cos(ridge.angle) * ridge.halfLength * along;
      const z = ridge.z + Math.sin(ridge.angle) * ridge.halfLength * along;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      outcrops.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
        scaleX: Number((1.4 + random() * 1.7).toFixed(3)), scaleY: Number((1.6 + random() * 2.7).toFixed(3)),
        scaleZ: Number((1.35 + random() * 1.5).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        variant: random() < .5 ? 1 : 2, kind: 'rock-outcrop' }));
    }
    const coverTarget = coarse ? 10 + Math.floor(random() * 7) : 22 + Math.floor(random() * 25);
    for (let attempt = 0; groundCover.length < coverTarget && attempt < coverTarget * 20 && ridges.length; attempt++) {
      const ridge = ridges[Math.floor(random() * ridges.length)], along = (random() - .5) * 1.45;
      const lateral = (random() - .5) * ridge.halfWidth * 3.8;
      const x = ridge.x + Math.cos(ridge.angle) * ridge.halfLength * along - Math.sin(ridge.angle) * lateral;
      const z = ridge.z + Math.sin(ridge.angle) * ridge.halfLength * along + Math.cos(ridge.angle) * lateral;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const strength = mountainStrengthAtRidges(ridges, x, z, island.radius) / Math.max(1, island.radius);
      groundCover.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
        scale: Number((.55 + random() * .95).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        type: strength > .045 ? 'alpine-scrub' : 'cliff-grass', shade: Number((.66 + random() * .28).toFixed(3)) }));
    }
    const frozenRidges = Object.freeze(ridges);
    const result = Object.freeze({ version: MOUNTAIN_VERSION, island: index, biome: island.biome, eligible: frozenRidges.length > 0,
      profile, ridges: frozenRidges, peaks: Object.freeze(peaks), passes: Object.freeze(passes), screeFields: Object.freeze(screeFields),
      boulders: Object.freeze(boulders), outcrops: Object.freeze(outcrops), groundCover: Object.freeze(groundCover),
      counts: Object.freeze({ ridges: ridges.length, peaks: peaks.length, passes: passes.length, screeFields: screeFields.length,
        boulders: boulders.length, outcrops: outcrops.length, groundCover: groundCover.length }) });
    return cacheSet(MOUNTAIN_LAYOUT_CACHE, cacheKey, result, 96);
  }

  function mountainReliefAt(index, x, z, seed = DEFAULT_SEED) {
    if (MOUNTAIN_VERSION < 2 || ![x, z].every(Number.isFinite)) return 0;
    const island = getIsland(index, seed);
    if (!island) return 0;
    const layout = mountainLayout(index, seed);
    if (!layout?.eligible) return 0;
    return mountainStrengthAtRidges(layout.ridges, x, z, island.radius);
  }

  function mountainSample(index, x, z, seed = DEFAULT_SEED, localSlope = 0) {
    if (MOUNTAIN_VERSION < 2 || ![x, z].every(Number.isFinite) || !isLand(index, x, z, seed)) return null;
    const island = getIsland(index, seed), profile = mountainProfile(index, seed);
    if (!island || !profile?.eligible) return null;
    const elevation = mountainReliefAt(index, x, z, seed), normalized = elevation / Math.max(1, island.radius);
    if (normalized < .012) return Object.freeze({ active: false, version: MOUNTAIN_VERSION, elevation: Number(elevation.toFixed(3)),
      vegetationBand: 'lowland', surface: profile.rockType });
    const surface = normalized > .075 ? (localSlope > .72 ? 'exposed-rock' : 'high-rock')
      : normalized > .04 ? 'scree-slope' : 'montane-soil';
    const vegetationBand = normalized > profile.vegetationLine * .14 ? 'alpine-scrub'
      : normalized > .035 ? 'montane-grass' : 'foothill-scrub';
    return Object.freeze({ active: true, version: MOUNTAIN_VERSION, elevation: Number(elevation.toFixed(3)),
      normalized: Number(normalized.toFixed(4)), grade: localSlope > .86 ? 'cliff' : localSlope > .48 ? 'steep' : 'ridge',
      aspect: Number((Math.atan2(z, x)).toFixed(4)), vegetationBand, surface, rockType: profile.rockType,
      palette: profile.surfacePalette });
  }

  // F11.88: seed-stable mangrove wetlands, with all additions decorative.
  // Existing tree/flora slots and their server-authoritative harvest mapping are untouched.
  function mangroveWetlandProfile(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return null;
    const key = `${Number(seed) >>> 0}:${index}:sw${MANGROVE_SWAMP_VERSION}`;
    if (MANGROVE_WETLAND_PROFILE_CACHE.has(key)) return MANGROVE_WETLAND_PROFILE_CACHE.get(key);
    const eligible = MANGROVE_SWAMP_VERSION >= 2 && island.biome === 'mangrove';
    const architecture = BIOME_VERSION >= 2 && BIOME_CORE ? BIOME_CORE.getProfile(island.biome) : null;
    const profile = Object.freeze({ version: MANGROVE_SWAMP_VERSION, islandId: island.id, biome: island.biome, eligible,
      style: 'tidal-mangrove', substrate: 'organic-mud-clay-silt', salinity: .68, waterTable: .94,
      tidalRange: .34, channelDensity: eligible ? (island.radius > 90 ? .74 : .58) : 0,
      rootDensity: architecture?.vegetation?.canopyDensity || .86,
      plantDensity: architecture?.vegetation?.understoryDensity || .78,
      palette: Object.freeze({ mud: 0x625448, wetMud: 0x514f43, brackishWater: 0x58736d,
        root: 0x665441, leaf: 0x557647, reed: 0x78834c, shallowWater: 0x718c7e }) });
    return cacheSet(MANGROVE_WETLAND_PROFILE_CACHE, key, profile, 128);
  }

  function mangroveWetlandLayout(index, seed = DEFAULT_SEED, options = {}) {
    const island = getIsland(index, seed), profile = mangroveWetlandProfile(index, seed), coarse = !!options.coarse;
    const empty = Object.freeze({ version: MANGROVE_SWAMP_VERSION, island: index, biome: island?.biome || null, eligible: false,
      channels: Object.freeze([]), pools: Object.freeze([]), mudflats: Object.freeze([]), rootFans: Object.freeze([]),
      pneumatophores: Object.freeze([]), reeds: Object.freeze([]), marshPlants: Object.freeze([]), fallenLogs: Object.freeze([]),
      counts: Object.freeze({ channels: 0, pools: 0, mudflats: 0, rootFans: 0, pneumatophores: 0, reeds: 0, marshPlants: 0, fallenLogs: 0 }) });
    if (MANGROVE_SWAMP_VERSION < 2 || !island || !profile?.eligible) return empty;
    const key = `${Number(seed) >>> 0}:${index}:${coarse ? 1 : 0}:sw${MANGROVE_SWAMP_VERSION}`;
    if (MANGROVE_WETLAND_LAYOUT_CACHE.has(key)) return MANGROVE_WETLAND_LAYOUT_CACHE.get(key);
    const random = rng(deriveIslandSeed(seed, index, 0xF1188A88));
    const channels = [], pools = [], mudflats = [], rootFans = [], pneumatophores = [], reeds = [], marshPlants = [], fallenLogs = [];
    const channelTarget = coarse ? 2 : Math.max(3, Math.min(5, Math.round(island.radius / 27)));
    for (let slot = 0; slot < channelTarget; slot++) {
      let angle = random() * Math.PI * 2;
      const startRadius = coastRadius(index, angle, seed) * (.72 + random() * .14);
      const endRadius = island.radius * (.10 + random() * .12);
      const bend = (random() - .5) * .58;
      const points = [];
      for (let step = 0; step <= 10; step++) {
        const t = step / 10;
        const a = angle + bend * Math.sin(Math.PI * t) + (random() - .5) * .025;
        const r = startRadius + (endRadius - startRadius) * t + Math.sin(t * Math.PI * 2) * island.radius * .018;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
        const y = terrainHeightBase(index, x, z, seed);
        if (!Number.isFinite(y)) continue;
        points.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number(y.toFixed(3)),
          width: Number((coarse ? 1.15 : 1.45 + random() * .82).toFixed(3)) }));
      }
      if (points.length >= 5) channels.push(Object.freeze({ id: `tidal-channel-${slot}`, width: Number((coarse ? 1.25 : 1.7 + random() * 1.0).toFixed(3)), points: Object.freeze(points) }));
      angle += Math.PI * 2 / channelTarget;
    }
    const poolTarget = coarse ? 3 : 5 + Math.floor(random() * 5);
    for (let attempt = 0; pools.length < poolTarget && attempt < poolTarget * 28; attempt++) {
      const angle = random() * Math.PI * 2, radius = coastRadius(index, angle, seed) * (.20 + Math.sqrt(random()) * .61);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const y = terrainHeightBase(index, x, z, seed);
      if (!Number.isFinite(y)) continue;
      pools.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((y + .045).toFixed(3)),
        radius: Number((coarse ? 2.4 : 2.8 + random() * 3.8).toFixed(3)), depth: Number((.12 + random() * .34).toFixed(3)),
        type: random() < .68 ? 'brackish' : 'fresh-edge' }));
    }
    const mudTarget = coarse ? 4 : 7 + Math.floor(random() * 4);
    for (let attempt = 0; mudflats.length < mudTarget && attempt < mudTarget * 24; attempt++) {
      const angle = random() * Math.PI * 2, radius = coastRadius(index, angle, seed) * (.58 + random() * .30);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const y = terrainHeightBase(index, x, z, seed);
      if (!Number.isFinite(y)) continue;
      mudflats.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((y + .012).toFixed(3)),
        radius: Number((coarse ? 4.5 : 5.5 + random() * 5.5).toFixed(3)), moisture: Number((.78 + random() * .20).toFixed(3)) }));
    }
    const hostTrees = treeLayout(index, seed).filter(row => Number.isFinite(row.groundY) && Number.isFinite(row.radius)
      && (row.species === 'mangrove' || row.species === 'hardwood' || row.habitatZone === 'mangrove-root'));
    const rootHostTarget = Math.min(coarse ? 8 : 18, Math.max(coarse ? 3 : 6, Math.round(hostTrees.length * (coarse ? .10 : .18))));
    for (let n = 0; n < rootHostTarget && hostTrees.length; n++) {
      const host = hostTrees[Math.floor(random() * hostTrees.length)];
      const hostX = Math.cos(host.angle) * host.radius, hostZ = Math.sin(host.angle) * host.radius;
      const arms = coarse ? 3 : 4 + Math.floor(random() * 3);
      for (let arm = 0; arm < arms; arm++) {
        const yaw = random() * Math.PI * 2, reach = .38 + random() * .92;
        rootFans.push(Object.freeze({ x: Number((hostX + Math.cos(yaw) * reach).toFixed(3)), z: Number((hostZ + Math.sin(yaw) * reach).toFixed(3)),
          y: Number(host.groundY.toFixed(3)), yaw: Number(yaw.toFixed(5)), scale: Number((.64 + random() * .72).toFixed(3)), hostSlot: host.slot }));
      }
    }
    const spikeTarget = coarse ? 36 : Math.min(104, Math.max(54, Math.round(island.radius * .58)));
    const pointAnchors = channels.flatMap(channel => channel.points.filter((_, i) => i % 2 === 0)).concat(pools);
    for (let attempt = 0; pneumatophores.length < spikeTarget && attempt < spikeTarget * 18 && pointAnchors.length; attempt++) {
      const anchor = pointAnchors[Math.floor(random() * pointAnchors.length)], a = random() * Math.PI * 2, r = .35 + random() * 2.8;
      const x = anchor.x + Math.cos(a) * r, z = anchor.z + Math.sin(a) * r;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const y = terrainHeightBase(index, x, z, seed);
      if (!Number.isFinite(y)) continue;
      pneumatophores.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((y + .04).toFixed(3)),
        height: Number((.34 + random() * .56).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        scale: Number((.72 + random() * .62).toFixed(3)) }));
    }
    const reedTarget = coarse ? 18 : Math.min(58, Math.max(24, Math.round(island.radius * .32)));
    const anchors = pools.concat(mudflats);
    for (let attempt = 0; reeds.length < reedTarget && attempt < reedTarget * 20 && anchors.length; attempt++) {
      const anchor = anchors[Math.floor(random() * anchors.length)], a = random() * Math.PI * 2, r = anchor.radius * (.38 + random() * .82);
      const x = anchor.x + Math.cos(a) * r, z = anchor.z + Math.sin(a) * r;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const y = terrainHeightBase(index, x, z, seed);
      if (!Number.isFinite(y)) continue;
      reeds.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((y + .03).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), scale: Number((.72 + random() * .86).toFixed(3)),
        variant: random() < .42 ? 'salt-reed' : random() < .70 ? 'rush' : 'marsh-grass' }));
    }
    const plantTarget = coarse ? 16 : Math.min(54, Math.max(26, Math.round(island.radius * .28)));
    for (let attempt = 0; marshPlants.length < plantTarget && attempt < plantTarget * 22 && anchors.length; attempt++) {
      const anchor = anchors[Math.floor(random() * anchors.length)], a = random() * Math.PI * 2, r = anchor.radius * (.2 + random() * .9);
      const x = anchor.x + Math.cos(a) * r, z = anchor.z + Math.sin(a) * r;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const y = terrainHeightBase(index, x, z, seed);
      if (!Number.isFinite(y)) continue;
      marshPlants.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((y + .04).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), scale: Number((.55 + random() * .95).toFixed(3)),
        variant: random() < .52 ? 'water-fern' : random() < .78 ? 'mangrove-seedling' : 'salt-marsh-flower' }));
    }
    const logTarget = coarse ? 2 : 3 + Math.floor(random() * 4);
    for (let attempt = 0; fallenLogs.length < logTarget && attempt < logTarget * 20 && mudflats.length; attempt++) {
      const patch = mudflats[Math.floor(random() * mudflats.length)], a = random() * Math.PI * 2;
      const x = patch.x + Math.cos(a) * patch.radius * .32, z = patch.z + Math.sin(a) * patch.radius * .32;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      fallenLogs.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((terrainHeightBase(index, x, z, seed) + .11).toFixed(3)),
        yaw: Number(a.toFixed(5)), length: Number((1.8 + random() * 3.1).toFixed(3)), scale: Number((.68 + random() * .62).toFixed(3)) }));
    }
    const freeze = rows => Object.freeze(rows);
    const result = Object.freeze({ version: MANGROVE_SWAMP_VERSION, island: index, biome: island.biome, eligible: true, profile,
      channels: freeze(channels), pools: freeze(pools), mudflats: freeze(mudflats), rootFans: freeze(rootFans),
      pneumatophores: freeze(pneumatophores), reeds: freeze(reeds), marshPlants: freeze(marshPlants), fallenLogs: freeze(fallenLogs),
      counts: Object.freeze({ channels: channels.length, pools: pools.length, mudflats: mudflats.length, rootFans: rootFans.length,
        pneumatophores: pneumatophores.length, reeds: reeds.length, marshPlants: marshPlants.length, fallenLogs: fallenLogs.length }) });
    return cacheSet(MANGROVE_WETLAND_LAYOUT_CACHE, key, result, 96);
  }

  function wetlandSample(index, x, z, seed = DEFAULT_SEED) {
    if (MANGROVE_SWAMP_VERSION < 2 || ![x, z].every(Number.isFinite) || !isLand(index, x, z, seed)) return null;
    const island = getIsland(index, seed);
    if (!island || island.biome !== 'mangrove') return null;
    const coast = coastRadius(index, Math.atan2(z, x), seed), radial = Math.hypot(x, z) / Math.max(1, coast);
    const cellX = Math.floor(x / 8), cellZ = Math.floor(z / 8);
    const local = hashSeed(deriveIslandSeed(seed, index, Math.imul(cellX + 8192, 0x45d9f3b) ^ Math.imul(cellZ + 8192, 0x27d4eb2d))) / 4294967295;
    const tidePhase = ((Number(seed) >>> 0) % 6283) / 1000;
    const tide = .5 + .5 * Math.sin((x + z * .72) * .021 + tidePhase + local * .7);
    const moisture = Math.max(0, Math.min(1, .76 + local * .17 + (1 - Math.min(1, radial)) * .07));
    const zone = radial > .78 ? (tide < .38 ? 'tidal-mudflat' : 'upper-mudflat')
      : local > .78 && tide < .58 ? 'brackish-pool' : tide < .34 ? 'tidal-channel'
        : radial < .34 ? 'mangrove-grove' : 'mudflat-fringe';
    const waterDepth = zone === 'tidal-channel' ? .16 + tide * .22 : zone === 'brackish-pool' ? .08 + tide * .14 : 0;
    return Object.freeze({ version: MANGROVE_SWAMP_VERSION, zone, substrate: zone.includes('mudflat') ? 'soft-organic-mud' : 'clay-silt',
      moisture: Number(moisture.toFixed(3)), salinity: Number((.48 + local * .36).toFixed(3)), tide: Number(tide.toFixed(3)),
      waterDepth: Number(waterDepth.toFixed(3)), vegetationDensity: Number((.62 + moisture * .32).toFixed(3)) });
  }

  // F11.89: seed-locked volcanic landforms. Kept separate from geology rewards
  // so thermal/mineral zones are descriptive world metadata, not harvest authority.
  function volcanicProfile(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = island && islandShape(index, seed);
    if (!island || !shape) return null;
    const key = `${Number(seed) >>> 0}:${index}:v${VOLCANIC_VERSION}`;
    if (VOLCANIC_PROFILE_CACHE.has(key)) return VOLCANIC_PROFILE_CACHE.get(key);
    const eligible = VOLCANIC_VERSION >= 2 && shape.form === 'volcanic';
    if (!eligible) return cacheSet(VOLCANIC_PROFILE_CACHE, key, Object.freeze({ version: VOLCANIC_VERSION,
      islandId: island.id, biome: island.biome, baseBiome: island.biome, landform: shape.form, eligible: false }), 128);
    const random = rng(deriveIslandSeed(seed, index, 0xF1189A89));
    const centerAngle = random() * Math.PI * 2;
    const centerRadius = island.radius * (.045 + random() * .055);
    let centerX = Math.cos(centerAngle) * centerRadius, centerZ = Math.sin(centerAngle) * centerRadius;
    if (!isLand(index, centerX, centerZ, seed) || isLake(index, centerX, centerZ, seed)) { centerX = 0; centerZ = 0; }
    const calderaRadius = island.radius * (.145 + random() * .055);
    const profile = Object.freeze({ version: VOLCANIC_VERSION, islandId: island.id, biome: 'volcanic', baseBiome: island.biome,
      biomeProfile: BIOME_CORE?.getProfile?.('volcanic') || null, landform: shape.form, eligible: true,
      style: random() < .58 ? 'stratovolcano' : 'shield-caldera',
      rock: Object.freeze({ bedrock: 'basalt', flow: 'cooled-basalt', glass: 'obsidian', ash: 'volcanic-ash', lightRock: 'pumice' }),
      center: Object.freeze({ x: Number(centerX.toFixed(3)), z: Number(centerZ.toFixed(3)) }),
      caldera: Object.freeze({ radius: Number(calderaRadius.toFixed(3)), rimWidth: Number((island.radius * (.022 + random() * .012)).toFixed(3)),
        floorDepth: Number((island.radius * (.018 + random() * .014)).toFixed(3)), rimHeight: Number((island.radius * (.012 + random() * .009)).toFixed(3)) }),
      flankHeight: Number((island.radius * (.018 + random() * .012)).toFixed(3)),
      thermalRadius: Number((island.radius * (.46 + random() * .12)).toFixed(3)),
      activity: random() < .62 ? 'dormant' : 'fumarolic',
      palette: Object.freeze({ basalt: 0x292d2e, cooledFlow: 0x343637, shadow: 0x171b1c,
        obsidian: 0x171c22, ash: 0x514b47, pumice: 0xaaa39a, vent: 0x51413a,
        lavaCore: 0xff5a1f, lavaEdge: 0xb92d13, rim: 0x5d605e }) });
    return cacheSet(VOLCANIC_PROFILE_CACHE, key, profile, 128);
  }

  function volcanicReliefAt(index, x, z, seed = DEFAULT_SEED) {
    if (VOLCANIC_VERSION < 2 || ![x, z].every(Number.isFinite) || !isLand(index, x, z, seed)) return 0;
    const profile = volcanicProfile(index, seed);
    if (!profile?.eligible) return 0;
    const island = getIsland(index, seed), dx = x - profile.center.x, dz = z - profile.center.z;
    const distance = Math.hypot(dx, dz), radius = profile.caldera.radius;
    const normalized = distance / Math.max(1, radius);
    const bowl = -profile.caldera.floorDepth * Math.pow(Math.max(0, 1 - normalized * normalized), 1.35);
    const rimDistance = (normalized - 1) / .17;
    const rim = profile.caldera.rimHeight * Math.exp(-rimDistance * rimDistance * 1.15);
    const flank = profile.flankHeight * Math.exp(-Math.pow(distance / Math.max(1, island.radius * .72), 2) * 1.35);
    const coastFade = 1 - smoothstep(.78, .99, Math.hypot(x, z) / Math.max(1, coastRadius(index, Math.atan2(z, x), seed)));
    return Number(((bowl + rim + flank * .24) * coastFade).toFixed(3));
  }

  function volcanicLayout(index, seed = DEFAULT_SEED, options = {}) {
    const island = getIsland(index, seed), profile = volcanicProfile(index, seed), coarse = !!options.coarse;
    const empty = Object.freeze({ version: VOLCANIC_VERSION, island: index, biome: island?.biome || null, environmentBiome: null, eligible: false,
      profile: profile || null, caldera: null, lavaFlows: Object.freeze([]), fumaroles: Object.freeze([]), ashFields: Object.freeze([]),
      obsidianOutcrops: Object.freeze([]), basaltColumns: Object.freeze([]), mineralProspects: Object.freeze([]),
      thermalZones: Object.freeze([]), counts: Object.freeze({ lavaFlows: 0, flowPoints: 0, fumaroles: 0, ashFields: 0, obsidianOutcrops: 0, basaltColumns: 0, mineralProspects: 0, thermalZones: 0 }) });
    if (VOLCANIC_VERSION < 2 || !island || !profile?.eligible) return empty;
    const cacheKey = `${Number(seed) >>> 0}:${index}:${coarse ? 1 : 0}:v${VOLCANIC_VERSION}`;
    if (VOLCANIC_LAYOUT_CACHE.has(cacheKey)) return VOLCANIC_LAYOUT_CACHE.get(cacheKey);
    const random = rng(deriveIslandSeed(seed, index, 0xF1189A90));
    const calderaX = profile.center.x, calderaZ = profile.center.z;
    const baseHeight = (x, z) => Number((terrainHeightV3Raw(index, x, z, seed) + volcanicReliefAt(index, x, z, seed)).toFixed(3));
    const lavaFlows = [], fumaroles = [], ashFields = [], obsidianOutcrops = [], basaltColumns = [], mineralProspects = [], thermalZones = [];
    const flowTarget = coarse ? 1 : 2 + Math.floor(random() * 2);
    for (let slot = 0; slot < flowTarget; slot++) {
      const angle = random() * Math.PI * 2, bend = (random() - .5) * .52;
      const points = [], count = coarse ? 5 : 8 + Math.floor(random() * 3);
      for (let step = 0; step < count; step++) {
        const t = step / (count - 1), a = angle + bend * Math.sin(Math.PI * t);
        const shore = coastRadius(index, a, seed) * (.80 + random() * .04);
        const radial = profile.caldera.radius * (.72 + t * .10) + (shore - profile.caldera.radius * .82) * t;
        const x = calderaX + Math.cos(a) * radial, z = calderaZ + Math.sin(a) * radial;
        if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) break;
        const y = baseHeight(x, z) + .095;
        if (!Number.isFinite(y)) break;
        points.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number(y.toFixed(3)),
          width: Number((coarse ? 1.0 : 1.35 + (1 - t) * 1.05 + random() * .5).toFixed(3)) }));
      }
      if (points.length >= (coarse ? 4 : 6)) lavaFlows.push(Object.freeze({ id: `basalt-flow-${slot}`, type: random() < .34 ? 'obsidian-crust' : 'glowing-crust',
        points: Object.freeze(points), heat: Number((.48 + random() * .42).toFixed(3)) }));
    }
    const ventTarget = coarse ? 3 : 5 + Math.floor(random() * 4);
    for (let attempt = 0; fumaroles.length < ventTarget && attempt < ventTarget * 28; attempt++) {
      const angle = random() * Math.PI * 2, radial = profile.caldera.radius * (1.04 + random() * 1.65);
      const x = calderaX + Math.cos(angle) * radial, z = calderaZ + Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      fumaroles.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((baseHeight(x, z) + .05).toFixed(3)),
        height: Number((coarse ? .8 : .72 + random() * 1.55).toFixed(3)), radius: Number((.24 + random() * .52).toFixed(3)),
        heat: Number((.42 + random() * .5).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)) }));
    }
    const ashTarget = coarse ? 3 : 5 + Math.floor(random() * 5);
    for (let attempt = 0; ashFields.length < ashTarget && attempt < ashTarget * 26; attempt++) {
      const angle = random() * Math.PI * 2, radial = coastRadius(index, angle, seed) * (.34 + random() * .48);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      ashFields.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((baseHeight(x, z) + .018).toFixed(3)),
        radius: Number((coarse ? 3.8 : 4.2 + random() * 7.2).toFixed(3)), density: Number((.32 + random() * .5).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)) }));
    }
    const obsidianTarget = coarse ? 3 : 5 + Math.floor(random() * 4);
    for (let attempt = 0; obsidianOutcrops.length < obsidianTarget && attempt < obsidianTarget * 30; attempt++) {
      const flow = lavaFlows.length ? lavaFlows[Math.floor(random() * lavaFlows.length)] : null;
      const anchor = flow?.points?.[Math.floor(random() * flow.points.length)];
      const angle = random() * Math.PI * 2, radial = profile.caldera.radius * (1.1 + random() * 2.2);
      const x = anchor ? anchor.x + Math.cos(angle) * (1.2 + random() * 3.2) : calderaX + Math.cos(angle) * radial;
      const z = anchor ? anchor.z + Math.sin(angle) * (1.2 + random() * 3.2) : calderaZ + Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      obsidianOutcrops.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((baseHeight(x, z) + .08).toFixed(3)),
        scale: Number((coarse ? .82 : .55 + random() * 1.0).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)), variant: obsidianOutcrops.length % 3 }));
    }
    const columnTarget = coarse ? 4 : 7 + Math.floor(random() * 7);
    for (let attempt = 0; basaltColumns.length < columnTarget && attempt < columnTarget * 24; attempt++) {
      const angle = random() * Math.PI * 2, radial = coastRadius(index, angle, seed) * (.42 + random() * .40);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      basaltColumns.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((baseHeight(x, z) + .16).toFixed(3)),
        height: Number((coarse ? .85 : .72 + random() * 1.35).toFixed(3)), radius: Number((.22 + random() * .46).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)) }));
    }
    const minerals = ['sulfur', 'obsidian', 'pumice', 'copper-ore', 'iron-ore'];
    const prospectTarget = coarse ? 2 : 3 + Math.floor(random() * 2);
    for (let slot = 0; slot < prospectTarget; slot++) {
      const angle = random() * Math.PI * 2, radial = profile.caldera.radius * (.58 + random() * 1.9);
      const x = calderaX + Math.cos(angle) * radial, z = calderaZ + Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      mineralProspects.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), mineral: minerals[slot % minerals.length],
        depth: Number((.6 + random() * 8.5).toFixed(2)), radius: Number((2.2 + random() * 4.8).toFixed(2)), quality: Number((.4 + random() * .58).toFixed(3)) }));
    }
    for (const vent of fumaroles.slice(0, coarse ? 2 : 4)) thermalZones.push(Object.freeze({ x: vent.x, z: vent.z, radius: Number((vent.radius * 3.1).toFixed(3)),
      intensity: vent.heat, kind: 'fumarolic-field' }));
    const caldera = Object.freeze({ x: calderaX, z: calderaZ, radius: profile.caldera.radius,
      rimWidth: profile.caldera.rimWidth, floorDepth: profile.caldera.floorDepth, rimHeight: profile.caldera.rimHeight,
      y: Number((baseHeight(calderaX, calderaZ) + profile.caldera.rimHeight * .3).toFixed(3)) });
    const frozen = Object.freeze({ version: VOLCANIC_VERSION, island: index, biome: 'volcanic', baseBiome: island.biome,
      environmentBiome: 'volcanic', eligible: true, profile, caldera,
      lavaFlows: Object.freeze(lavaFlows), fumaroles: Object.freeze(fumaroles), ashFields: Object.freeze(ashFields),
      obsidianOutcrops: Object.freeze(obsidianOutcrops), basaltColumns: Object.freeze(basaltColumns),
      mineralProspects: Object.freeze(mineralProspects), thermalZones: Object.freeze(thermalZones),
      counts: Object.freeze({ lavaFlows: lavaFlows.length, flowPoints: lavaFlows.reduce((n, row) => n + row.points.length, 0),
        fumaroles: fumaroles.length, ashFields: ashFields.length, obsidianOutcrops: obsidianOutcrops.length,
        basaltColumns: basaltColumns.length, mineralProspects: mineralProspects.length, thermalZones: thermalZones.length }) });
    return cacheSet(VOLCANIC_LAYOUT_CACHE, cacheKey, frozen, 96);
  }

  function volcanicSample(index, x, z, seed = DEFAULT_SEED) {
    if (VOLCANIC_VERSION < 2 || ![x, z].every(Number.isFinite) || !isLand(index, x, z, seed)) return null;
    const profile = volcanicProfile(index, seed);
    if (!profile?.eligible) return null;
    const distance = Math.hypot(x - profile.center.x, z - profile.center.z), normalized = distance / Math.max(1, profile.caldera.radius);
    const surface = normalized < .74 ? 'caldera-floor' : normalized < 1.22 ? 'crater-rim'
      : distance > profile.thermalRadius * .92 ? 'volcanic-coast' : normalized < 2.5 ? 'basalt-flank' : 'ash-slope';
    const thermalIndex = Math.max(0, Math.min(1, (1 - distance / profile.thermalRadius) * .68 + (surface === 'caldera-floor' ? .32 : 0)));
    return Object.freeze({ version: VOLCANIC_VERSION, biome: 'volcanic', baseBiome: getIsland(index, seed)?.biome || null,
      surface, rock: surface === 'ash-slope' ? 'volcanic-ash' : surface === 'volcanic-coast' ? 'basalt' : 'basaltic-breccia',
      thermalIndex: Number(thermalIndex.toFixed(3)), calderaDistance: Number(distance.toFixed(3)), activity: profile.activity,
      mineralHints: Object.freeze(['sulfur', 'obsidian', 'pumice', 'basalt']) });
  }

  // F11.90: rare island selection is limited to optional exploration islands.
  // It is decorative-only and deliberately does not alter heightfields or harvest slots.
  function rareIslandProfile(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = island && islandShape(index, seed);
    if (!island || !shape) return null;
    const key = `${Number(seed) >>> 0}:${index}:r${RARE_ISLAND_VERSION}`;
    if (RARE_ISLAND_PROFILE_CACHE.has(key)) return RARE_ISLAND_PROFILE_CACHE.get(key);
    const volcanic = VOLCANIC_VERSION >= 2 ? volcanicProfile(index, seed) : null;
    const eligibleBase = RARE_ISLAND_VERSION >= 2 && index >= STORY.length && !volcanic?.eligible
      && island.worldLayer !== 'catalogue-story' && island.biome !== 'urban';
    if (!eligibleBase) return cacheSet(RARE_ISLAND_PROFILE_CACHE, key, Object.freeze({ version: RARE_ISLAND_VERSION,
      islandId: island.id, baseBiome: island.biome, eligible: false, rarity: null, theme: null, center: null }), 160);
    const random = rng(deriveIslandSeed(seed, index, 0xF1190A90));
    const roll = random();
    // Roughly one exploration island in nine receives the rare-world treatment.
    if (roll >= .115) return cacheSet(RARE_ISLAND_PROFILE_CACHE, key, Object.freeze({ version: RARE_ISLAND_VERSION,
      islandId: island.id, baseBiome: island.biome, eligible: false, rarity: null, theme: null, center: null }), 160);
    const rarity = roll < .012 ? 'mythic' : 'rare';
    const themes = ['ancient-sanctuary', 'crystal-garden', 'mist-hollow', 'luminous-grotto'];
    const theme = themes[Math.floor(random() * themes.length)];
    const centerCandidates = [];
    for (let attempt = 0; attempt < 18; attempt++) {
      const angle = random() * Math.PI * 2;
      const radial = island.radius * (.08 + random() * .22);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (isLand(index, x, z, seed) && !isLake(index, x, z, seed)) { centerCandidates.push({ x, z }); break; }
    }
    if (!centerCandidates.length) {
      if (!isLand(index, 0, 0, seed) || isLake(index, 0, 0, seed)) return cacheSet(RARE_ISLAND_PROFILE_CACHE, key, Object.freeze({ version: RARE_ISLAND_VERSION,
        islandId: island.id, baseBiome: island.biome, eligible: false, rarity: null, theme: null, center: null }), 160);
      centerCandidates.push({ x: 0, z: 0 });
    }
    const center = Object.freeze({ x: Number(centerCandidates[0].x.toFixed(3)), z: Number(centerCandidates[0].z.toFixed(3)) });
    const profile = Object.freeze({ version: RARE_ISLAND_VERSION, islandId: island.id, biome: 'mysterious', baseBiome: island.biome,
      eligible: true, rarity, rarityRoll: Number(roll.toFixed(6)), theme, landform: shape.form, center,
      radius: Number((island.radius * (rarity === 'mythic' ? .62 : .52)).toFixed(3)),
      atmosphere: Object.freeze({ fog: rarity === 'mythic' ? .88 : .74, glow: rarity === 'mythic' ? .82 : .58, ambience: theme }) });
    return cacheSet(RARE_ISLAND_PROFILE_CACHE, key, profile, 160);
  }

  function rareIslandLayout(index, seed = DEFAULT_SEED, options = {}) {
    const island = getIsland(index, seed), profile = rareIslandProfile(index, seed), coarse = !!options.coarse;
    const empty = Object.freeze({ version: RARE_ISLAND_VERSION, island: index, biome: island?.biome || null,
      environmentBiome: null, eligible: false, profile: profile || null,
      monoliths: Object.freeze([]), crystalClusters: Object.freeze([]), mistPools: Object.freeze([]),
      stoneArches: Object.freeze([]), luminousPlants: Object.freeze([]), relicSites: Object.freeze([]),
      counts: Object.freeze({ monoliths: 0, crystalClusters: 0, crystals: 0, mistPools: 0, stoneArches: 0, luminousPlants: 0, relicSites: 0 }) });
    if (RARE_ISLAND_VERSION < 2 || !island || !profile?.eligible) return empty;
    const cacheKey = `${Number(seed) >>> 0}:${index}:${coarse ? 1 : 0}:r${RARE_ISLAND_VERSION}`;
    if (RARE_ISLAND_LAYOUT_CACHE.has(cacheKey)) return RARE_ISLAND_LAYOUT_CACHE.get(cacheKey);
    const random = rng(deriveIslandSeed(seed, index, 0xF1190A91));
    const cx = profile.center.x, cz = profile.center.z, radius = profile.radius;
    const heightAt = (x, z) => Number((terrainHeightBase(index, x, z, seed) + .035).toFixed(3));
    const monoliths = [], crystalClusters = [], mistPools = [], stoneArches = [], luminousPlants = [], relicSites = [];
    const place = (target, attemptLimit, minR, maxR, create) => {
      for (let attempt = 0; target.length < target.limit && attempt < attemptLimit; attempt++) {
        const angle = random() * Math.PI * 2, radial = radius * (minR + random() * (maxR - minR));
        const x = cx + Math.cos(angle) * radial, z = cz + Math.sin(angle) * radial;
        if (!isLand(index, x, z, seed) || isLake(index, x, z, seed) || !Number.isFinite(heightAt(x, z))) continue;
        target.push(create(x, z, angle));
      }
    };
    monoliths.limit = coarse ? 3 : profile.rarity === 'mythic' ? 8 : 6;
    place(monoliths, monoliths.limit * 28, .10, .88, (x, z, angle) => Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
      y: heightAt(x, z), height: Number((coarse ? 2.3 : 2.2 + random() * (profile.rarity === 'mythic' ? 2.8 : 1.8)).toFixed(3)),
      width: Number((.36 + random() * .42).toFixed(3)), yaw: Number(angle.toFixed(5)), tilt: Number(((random() - .5) * .12).toFixed(4)),
      glyph: Math.floor(random() * 4), variant: monoliths.length % 3 }));
    crystalClusters.limit = coarse ? 3 : profile.rarity === 'mythic' ? 9 : 7;
    place(crystalClusters, crystalClusters.limit * 30, .18, .92, (x, z, angle) => Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
      y: heightAt(x, z), radius: Number((.5 + random() * 1.0).toFixed(3)), count: coarse ? 2 : 3 + Math.floor(random() * 4),
      yaw: Number(angle.toFixed(5)), hue: ['azure', 'violet', 'jade', 'amber'][Math.floor(random() * 4)],
      glow: Number((.38 + random() * (profile.rarity === 'mythic' ? .56 : .42)).toFixed(3)) }));
    mistPools.limit = coarse ? 1 : 2 + Math.floor(random() * 2);
    place(mistPools, mistPools.limit * 28, .12, .72, (x, z, angle) => Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
      y: Number((heightAt(x, z) + .025).toFixed(3)), radius: Number((coarse ? 3.2 : 3.5 + random() * 4.2).toFixed(3)),
      yaw: Number(angle.toFixed(5)), density: Number((.20 + random() * .24).toFixed(3)) }));
    stoneArches.limit = coarse ? 1 : 1 + Math.floor(random() * 2);
    place(stoneArches, stoneArches.limit * 34, .28, .82, (x, z, angle) => Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
      y: heightAt(x, z), width: Number((1.55 + random() * 1.2).toFixed(3)), height: Number((2.5 + random() * 1.5).toFixed(3)),
      yaw: Number(angle.toFixed(5)), weathering: Number((.35 + random() * .52).toFixed(3)) }));
    luminousPlants.limit = coarse ? 8 : profile.rarity === 'mythic' ? 26 : 20;
    place(luminousPlants, luminousPlants.limit * 12, .12, .96, (x, z, angle) => Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
      y: Number((heightAt(x, z) + .04).toFixed(3)), scale: Number((.48 + random() * .82).toFixed(3)), yaw: Number(angle.toFixed(5)),
      glow: Number((.24 + random() * .48).toFixed(3)), variant: Math.floor(random() * 3) }));
    relicSites.limit = 1;
    place(relicSites, 24, .05, .30, (x, z, angle) => Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
      y: heightAt(x, z), yaw: Number(angle.toFixed(5)), radius: Number((1.15 + random() * .7).toFixed(3)),
      kind: profile.theme === 'ancient-sanctuary' ? 'sealed-altar' : profile.theme === 'crystal-garden' ? 'crystal-shrine' : 'weathered-relic' }));
    const frozen = Object.freeze({ version: RARE_ISLAND_VERSION, island: index, biome: 'mysterious', baseBiome: island.biome,
      environmentBiome: 'mysterious', eligible: true, profile,
      monoliths: Object.freeze(monoliths), crystalClusters: Object.freeze(crystalClusters), mistPools: Object.freeze(mistPools),
      stoneArches: Object.freeze(stoneArches), luminousPlants: Object.freeze(luminousPlants), relicSites: Object.freeze(relicSites),
      counts: Object.freeze({ monoliths: monoliths.length, crystalClusters: crystalClusters.length,
        crystals: crystalClusters.reduce((sum, row) => sum + row.count, 0), mistPools: mistPools.length,
        stoneArches: stoneArches.length, luminousPlants: luminousPlants.length, relicSites: relicSites.length }) });
    return cacheSet(RARE_ISLAND_LAYOUT_CACHE, cacheKey, frozen, 96);
  }

  function rareIslandSample(index, x, z, seed = DEFAULT_SEED) {
    if (RARE_ISLAND_VERSION < 2 || ![x, z].every(Number.isFinite) || !isLand(index, x, z, seed)) return null;
    const profile = rareIslandProfile(index, seed);
    if (!profile?.eligible) return null;
    const dx = x - profile.center.x, dz = z - profile.center.z, distance = Math.hypot(dx, dz);
    const layout = rareIslandLayout(index, seed, { coarse: true });
    let nearestCrystal = Infinity, nearestMist = Infinity, nearestRelic = Infinity;
    for (const row of layout.crystalClusters) nearestCrystal = Math.min(nearestCrystal, Math.hypot(x - row.x, z - row.z));
    for (const row of layout.mistPools) nearestMist = Math.min(nearestMist, Math.hypot(x - row.x, z - row.z));
    for (const row of layout.relicSites) nearestRelic = Math.min(nearestRelic, Math.hypot(x - row.x, z - row.z));
    const zone = nearestRelic < 8 ? 'relic-court' : nearestCrystal < 11 ? 'crystal-basin'
      : nearestMist < 12 ? 'mist-hollow' : distance < profile.radius * .38 ? 'ancient-grove' : 'shrouded-fringe';
    return Object.freeze({ version: RARE_ISLAND_VERSION, biome: 'mysterious', baseBiome: profile.baseBiome,
      rarity: profile.rarity, theme: profile.theme, zone, distance: Number(distance.toFixed(3)),
      fogDensity: Number((profile.atmosphere.fog * (zone === 'mist-hollow' ? 1 : .74)).toFixed(3)),
      luminousStrength: Number((profile.atmosphere.glow * (nearestCrystal < 11 ? 1 : .62)).toFixed(3)),
      resourceHints: Object.freeze(['luminous-crystal', 'ancient-stone', 'rare-herb']) });
  }

  function terrainHeightV4Raw(index, x, z, seed = DEFAULT_SEED) {
    const base = terrainHeightV3Raw(index, x, z, seed);
    if (VOLCANIC_VERSION < 2 || !Number.isFinite(base) || !isLand(index, x, z, seed)) return base;
    return Number(Math.max(SEA_LEVEL, base + volcanicReliefAt(index, x, z, seed)).toFixed(3));
  }

  function terrainHeightV2Raw(index, x, z, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island || !Number.isFinite(x) || !Number.isFinite(z)) return SEA_LEVEL;
    const lake = lakeInfo(index, seed);
    if (lake && Math.hypot(x, z) <= lake.radius) return lake.surfaceY;
    if (!isLand(index, x, z, seed)) return SEA_LEVEL;
    const shape = islandShape(index, seed), profile = geologyProfile(index, seed);
    const noiseSeed = deriveIslandSeed(seed, index, 0x45d9f3b);
    const terrainNoise = NOISE && NOISE.sample ? NOISE.sample(x, z, noiseSeed, island.biome)
      : { height: 0, broad: .5, ridge: .5, cell: .5 };
    const base = terrainHeightV1Base(index, x, z, seed, terrainNoise);
    if (!profile || !NOISE) return base;
    // Reuse the shared biome-aware sample from the base elevation calculation;
    // do not run separate FBM/ridged/Worley stacks for every grid point.
    const broad = terrainNoise.broad, ridge = terrainNoise.ridge, cells = terrainNoise.cell;
    const radius = Math.hypot(x, z), angle = Math.atan2(z, x);
    const shoreline = coastRadius(index, angle, seed) * .985;
    const radial = radius / Math.max(1, shoreline);
    const interior = 1 - smoothstep(.78, 1.02, radial);
    const broadRelief = (broad - .5) * island.radius * .030 * profile.uplift;
    const ridgeRelief = (ridge - .5) * island.radius * .018 * profile.ruggedness;
    const erodedChannels = Math.pow(Math.max(0, .205 - cells), 2) * island.radius * .17 * profile.erosion;
    const coastalSediment = island.radius * .0045 * (1 - smoothstep(.60, .98, radial))
      * (profile.surfaceSoil === 'sand' || profile.surfaceSoil === 'peat' ? 1.18 : .72);
    const mesaTerrace = shape.form === 'mesa'
      ? island.radius * .008 * Math.sin(radial * 26) * (1 - smoothstep(.48, .94, radial)) : 0;
    const relief = (broadRelief + ridgeRelief - erodedChannels + coastalSediment + mesaTerrace) * interior;
    const mountainRelief = MOUNTAIN_VERSION >= 2 ? mountainReliefAt(index, x, z, seed) * interior : 0;
    return Number(Math.max(SEA_LEVEL, base + relief + mountainRelief).toFixed(3));
  }

  // F11.82: create a wider, biome-aware beach ramp without changing the v1/v2/v3 terrain samplers.
  function terrainHeightV3Raw(index, x, z, seed = DEFAULT_SEED) {
    const base = terrainHeightV2Raw(index, x, z, seed);
    if (BEACH_VERSION < 2 || !Number.isFinite(base) || !isLand(index, x, z, seed)) return base;
    const island = getIsland(index, seed);
    if (!island) return base;
    const angle = Math.atan2(z, x), radial = Math.hypot(x, z);
    const shore = coastRadius(index, angle, seed) * .985;
    const profile = beachProfile(index, angle, seed);
    if (!profile || profile.shoreType === 'cliff' || profile.sandWidth <= .1) return base;
    const inlandDistance = Math.max(0, shore - radial);
    const bandWidth = Math.max(1, profile.sandWidth + profile.duneWidth * .72);
    if (inlandDistance >= bandWidth) return base;
    const ramp = smoothstep(.02, bandWidth, inlandDistance);
    const beachDatum = SEA_LEVEL + .055;
    const target = beachDatum + Math.max(0, base - beachDatum) * ramp;
    const blend = 1 - smoothstep(0, bandWidth * 1.18, inlandDistance);
    return Number(Math.max(SEA_LEVEL, base + (target - base) * blend).toFixed(3));
  }

  function terrainHeightfield(index, seed = DEFAULT_SEED, requestedResolution = 41) {
    const island = getIsland(index, seed);
    if (!island || !Number.isFinite(requestedResolution)) return null;
    const boundedResolution = Math.max(17, Math.min(97, Math.round(requestedResolution)));
    const resolution = boundedResolution % 2 === 0 ? Math.min(97, boundedResolution + 1) : boundedResolution;
    const key = `${Number(seed) >>> 0}:${index}:${resolution}:t${TERRAIN_VERSION}:c${COAST_VERSION}:g${GEOLOGY_VERSION}:m${MOUNTAIN_VERSION}:v${VOLCANIC_VERSION}`;
    if (TERRAIN_HEIGHTFIELD_CACHE.has(key)) return TERRAIN_HEIGHTFIELD_CACHE.get(key);
    const extent = island.radius * 1.06, spacing = extent * 2 / (resolution - 1);
    const heights = new Array(resolution * resolution), landMask = new Array(resolution * resolution);
    let minHeight = Infinity, maxHeight = -Infinity, landSamples = 0;
    for (let row = 0; row < resolution; row++) {
      const z = -extent + row * spacing;
      for (let column = 0; column < resolution; column++) {
        const x = -extent + column * spacing, slot = row * resolution + column;
        const lake = lakeInfo(index, seed);
        const inLake = !!lake && Math.hypot(x, z) <= lake.radius;
        const land = isLand(index, x, z, seed);
        const height = inLake ? lake.surfaceY : land ? (VOLCANIC_VERSION >= 2 ? terrainHeightV4Raw(index, x, z, seed) : BEACH_VERSION >= 2 ? terrainHeightV3Raw(index, x, z, seed) : terrainHeightV2Raw(index, x, z, seed)) : SEA_LEVEL;
        heights[slot] = height;
        landMask[slot] = land ? 1 : 0;
        if (land) { minHeight = Math.min(minHeight, height); maxHeight = Math.max(maxHeight, height); landSamples++; }
      }
    }
    const field = Object.freeze({ index, seed: Number(seed) >>> 0, resolution, extent: Number(extent.toFixed(3)),
      spacing: Number(spacing.toFixed(4)), heights: Object.freeze(heights), landMask: Object.freeze(landMask),
      minHeight: landSamples ? Number(minHeight.toFixed(3)) : SEA_LEVEL,
      maxHeight: landSamples ? Number(maxHeight.toFixed(3)) : SEA_LEVEL, landSamples, terrainVersion: TERRAIN_VERSION, coastVersion: COAST_VERSION, mountainVersion: MOUNTAIN_VERSION, volcanicVersion: VOLCANIC_VERSION });
    return cacheSet(TERRAIN_HEIGHTFIELD_CACHE, key, field, 10);
  }

  function sampleTerrainHeightfield(index, x, z, seed = DEFAULT_SEED) {
    if (![x, z].every(Number.isFinite)) return SEA_LEVEL;
    const field = terrainHeightfield(index, seed);
    if (!field || Math.abs(x) > field.extent || Math.abs(z) > field.extent) return SEA_LEVEL;
    const gx = (x + field.extent) / field.spacing, gz = (z + field.extent) / field.spacing;
    const x0 = Math.max(0, Math.min(field.resolution - 1, Math.floor(gx)));
    const z0 = Math.max(0, Math.min(field.resolution - 1, Math.floor(gz)));
    const x1 = Math.min(field.resolution - 1, x0 + 1), z1 = Math.min(field.resolution - 1, z0 + 1);
    const fx = Math.max(0, Math.min(1, gx - x0)), fz = Math.max(0, Math.min(1, gz - z0));
    const h00 = field.heights[z0 * field.resolution + x0], h10 = field.heights[z0 * field.resolution + x1];
    const h01 = field.heights[z1 * field.resolution + x0], h11 = field.heights[z1 * field.resolution + x1];
    const top = h00 + (h10 - h00) * fx, bottom = h01 + (h11 - h01) * fx;
    return Number((top + (bottom - top) * fz).toFixed(3));
  }

  // F11.89 keeps the pre-volcanic tree-placement sampler while allowing the
  // final rendered groundY to follow the new caldera relief. This preserves
  // every saved tree slot and its random-stream position for existing biomes.
  function samplePreVolcanicTerrain(index, x, z, seed = DEFAULT_SEED) {
    if (VOLCANIC_VERSION < 2) return terrainHeightBase(index, x, z, seed);
    if (![x, z].every(Number.isFinite)) return SEA_LEVEL;
    const island = getIsland(index, seed);
    if (!island) return SEA_LEVEL;
    const key = `${Number(seed) >>> 0}:${index}:pre-volcano-v3`;
    let field = TREE_PLACEMENT_HEIGHTFIELD_CACHE.get(key);
    if (!field) {
      const resolution = 41, extent = island.radius * 1.06, spacing = extent * 2 / (resolution - 1);
      const heights = new Array(resolution * resolution), lake = lakeInfo(index, seed);
      for (let row = 0; row < resolution; row++) {
        const worldZ = -extent + row * spacing;
        for (let column = 0; column < resolution; column++) {
          const worldX = -extent + column * spacing, slot = row * resolution + column;
          const inLake = !!lake && Math.hypot(worldX, worldZ) <= lake.radius;
          heights[slot] = inLake ? lake.surfaceY : isLand(index, worldX, worldZ, seed)
            ? terrainHeightV3Raw(index, worldX, worldZ, seed) : SEA_LEVEL;
        }
      }
      field = Object.freeze({ resolution, extent, spacing, heights: Object.freeze(heights) });
      cacheSet(TREE_PLACEMENT_HEIGHTFIELD_CACHE, key, field, 24);
    }
    if (Math.abs(x) > field.extent || Math.abs(z) > field.extent) return SEA_LEVEL;
    const gx = (x + field.extent) / field.spacing, gz = (z + field.extent) / field.spacing;
    const x0 = Math.max(0, Math.min(field.resolution - 1, Math.floor(gx)));
    const z0 = Math.max(0, Math.min(field.resolution - 1, Math.floor(gz)));
    const x1 = Math.min(field.resolution - 1, x0 + 1), z1 = Math.min(field.resolution - 1, z0 + 1);
    const fx = Math.max(0, Math.min(1, gx - x0)), fz = Math.max(0, Math.min(1, gz - z0));
    const h00 = field.heights[z0 * field.resolution + x0], h10 = field.heights[z0 * field.resolution + x1];
    const h01 = field.heights[z1 * field.resolution + x0], h11 = field.heights[z1 * field.resolution + x1];
    const top = h00 + (h10 - h00) * fx, bottom = h01 + (h11 - h01) * fx;
    return Number((top + (bottom - top) * fz).toFixed(3));
  }

  function terrainHeightBase(index, x, z, seed = DEFAULT_SEED) {
    return TERRAIN_VERSION >= 2 ? sampleTerrainHeightfield(index, x, z, seed) : terrainHeightV1Base(index, x, z, seed);
  }

  function terrainSample(index, x, z, seed = DEFAULT_SEED) {
    if (![x, z].every(Number.isFinite) || !isLand(index, x, z, seed)) return null;
    const island = getIsland(index, seed), step = Math.max(.65, island.radius * .0025);
    const height = terrainHeightBase(index, x, z, seed);
    const dx = (terrainHeightBase(index, x + step, z, seed) - terrainHeightBase(index, x - step, z, seed)) / (2 * step);
    const dz = (terrainHeightBase(index, x, z + step, seed) - terrainHeightBase(index, x, z - step, seed)) / (2 * step);
    const length = Math.hypot(dx, 1, dz) || 1, slope = Math.hypot(dx, dz);
    const normal = Object.freeze({ x: Number((-dx / length).toFixed(5)), y: Number((1 / length).toFixed(5)), z: Number((-dz / length).toFixed(5)) });
    const surfaceDepth = slope > .92 ? 4.2 : slope > .58 ? 1.35 : 0.12;
    const geology = geologySample(index, x, z, surfaceDepth, seed, { includeMineral: false });
    const mountain = MOUNTAIN_VERSION >= 2 ? mountainSample(index, x, z, seed, slope) : null;
    return Object.freeze({ index, x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), height,
      slope: Number(slope.toFixed(4)), grade: slope > .95 ? 'cliff' : slope > .48 ? 'steep' : slope > .18 ? 'rolling' : 'flat',
      normal, geology, beach: BEACH_VERSION >= 2 ? beachSample(index, x, z, seed) : null, mountain, wetland: MANGROVE_SWAMP_VERSION >= 2 ? wetlandSample(index, x, z, seed) : null, volcanic: VOLCANIC_VERSION >= 2 ? volcanicSample(index, x, z, seed) : null, rare: RARE_ISLAND_VERSION >= 2 ? rareIslandSample(index, x, z, seed) : null, terrainVersion: TERRAIN_VERSION, coastVersion: COAST_VERSION, mountainVersion: MOUNTAIN_VERSION, swampVersion: MANGROVE_SWAMP_VERSION, volcanicVersion: VOLCANIC_VERSION });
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
    let cove = Math.sin(angle * 3 + shape.phase) * .5 + .5, headland = 0;
    if (shape.shapeVersion >= 2) {
      const ux = Math.cos(angle), uz = Math.sin(angle);
      for (const feature of shape.coastFeatures) {
        const alignment = ux * Math.cos(feature.angle) + uz * Math.sin(feature.angle);
        const threshold = Math.cos(feature.halfWidth);
        const t = alignment <= threshold ? 0 : (alignment - threshold) / Math.max(.001, 1 - threshold);
        const influence = t * t * (3 - 2 * t);
        if (feature.type === 'cove') cove = Math.max(cove, influence);
        else headland = Math.max(headland, influence);
      }
    }
    const type = (cliffScore > .62 || (headland > .62 && cliffScore > .4)) ? 'cliff' : cove > .77 ? 'cove' : n < .27 ? 'tidal-pool' : 'beach';
    return Object.freeze({ type, cliffScore: Number(cliffScore.toFixed(3)), roughness: Number((.2 + cliffScore * .72).toFixed(3)), cove: Number(cove.toFixed(3)), headland: Number(headland.toFixed(3)) });
  }
  // Shore material and width are deterministic per world seed/island/angle.
  // A bounded angle cache avoids repeating coast classification for every terrain vertex.
  function beachProfile(index, angle, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed), shape = islandShape(index, seed);
    if (!island || !shape || !Number.isFinite(angle)) return Object.freeze({ shoreType: 'cliff', sandWidth: 0, duneWidth: 0, wetSandWidth: 0, shelfWidth: 0, sandColor: 0x777b7b, wetColor: 0x555e60, coastType: 'cliff' });
    if (BEACH_VERSION < 2) return Object.freeze({ shoreType: 'legacy', sandWidth: 0, duneWidth: 0, wetSandWidth: 0, shelfWidth: 0, sandColor: BIOMES[island.biome]?.land || 0xc7b28a, wetColor: 0x80776b, coastType: coastProfile(index, angle, seed).type });
    const bucket = Math.round((((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * 256 / (Math.PI * 2)) & 255;
    const cacheKey = `${Number(seed) >>> 0}:${index}:${bucket}`;
    if (BEACH_PROFILE_CACHE.has(cacheKey)) return BEACH_PROFILE_CACHE.get(cacheKey);
    const coast = coastProfile(index, angle, seed), radiusScale = Math.max(.72, Math.min(1.55, island.radius / 310));
    const volcanic = shape.form === 'volcanic';
    let shoreType = 'golden-sand', sandColor = 0xd9c18c, wetColor = 0x9c896c;
    if (coast.type === 'cliff') {
      shoreType = 'cliff'; sandColor = 0x777b7b; wetColor = 0x50595b;
    } else if (island.biome === 'mangrove') {
      shoreType = 'mudflat'; sandColor = 0x897d5e; wetColor = 0x5d6650;
    } else if (volcanic) {
      shoreType = 'black-sand'; sandColor = 0x4f5050; wetColor = 0x30393a;
    } else if (island.biome === 'cold' || island.biome === 'rocky' || island.biome === 'wreck') {
      shoreType = 'pebble'; sandColor = 0xaaa79e; wetColor = 0x737b7b;
    } else if (island.biome === 'coral' || shape.form === 'atoll' || shape.form === 'crescent') {
      shoreType = 'coral-sand'; sandColor = 0xe4d5ad; wetColor = 0xa99e83;
    } else if (coast.type === 'tidal-pool') {
      shoreType = 'tidal-pool'; sandColor = 0xc2b99b; wetColor = 0x718d89;
    } else if (coast.type === 'cove') {
      shoreType = 'cove-sand'; sandColor = 0xe2c994; wetColor = 0xa18b69;
    }
    const hasSand = shoreType !== 'cliff';
    const sandWidth = hasSand ? Number(((shoreType === 'mudflat' ? 7.2 : shoreType === 'pebble' ? 6.4 : shoreType === 'black-sand' ? 8.2 : 10.8) * radiusScale).toFixed(3)) : 0;
    const duneWidth = hasSand ? Number(((shoreType === 'mudflat' ? 1.2 : shoreType === 'pebble' ? 1.8 : 3.8) * radiusScale).toFixed(3)) : 0;
    const wetSandWidth = hasSand ? Number(((shoreType === 'mudflat' ? 3.1 : 2.65) * radiusScale).toFixed(3)) : 0;
    const shelfWidth = coast.type === 'tidal-pool' ? 26 * radiusScale : coast.type === 'cove' ? 22 * radiusScale : hasSand ? 16 * radiusScale : 5.5 * radiusScale;
    const result = Object.freeze({ shoreType, coastType: coast.type, cliffScore: coast.cliffScore,
      sandWidth, duneWidth, wetSandWidth, shelfWidth: Number(shelfWidth.toFixed(3)),
      sandColor, wetColor, tidePool: coast.type === 'tidal-pool', cove: coast.type === 'cove',
      roughness: shoreType === 'mudflat' ? .98 : shoreType === 'pebble' ? .94 : .99 });
    return cacheSet(BEACH_PROFILE_CACHE, cacheKey, result, 4096);
  }

  // Signed shoreline distance supports both land-side sand bands and the submerged shelf.
  function beachSample(index, x, z, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    const angle = Math.atan2(z, x), radius = Math.hypot(x, z), edge = coastRadius(index, angle, seed) * .985;
    const profile = beachProfile(index, angle, seed), signedDistance = edge - radius;
    let zone = 'offshore';
    if (profile.shoreType === 'cliff') zone = signedDistance >= 0 ? 'cliff-edge' : 'deep-water';
    else if (signedDistance >= 0) {
      zone = signedDistance <= profile.wetSandWidth ? 'wet-sand'
        : signedDistance <= profile.sandWidth ? 'dry-sand'
          : signedDistance <= profile.sandWidth + profile.duneWidth ? 'dune' : 'inland';
    } else {
      const waterDistance = -signedDistance;
      zone = waterDistance <= profile.shelfWidth ? (profile.tidePool ? 'tidal-shelf' : 'shallow-shelf')
        : waterDistance <= profile.shelfWidth * 2.35 ? 'nearshore' : 'offshore';
    }
    return Object.freeze({ index, x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), angle: Number(angle.toFixed(5)),
      shorelineRadius: Number(edge.toFixed(3)), signedDistance: Number(signedDistance.toFixed(3)), zone,
      shoreType: profile.shoreType, coastType: profile.coastType, wetness: zone === 'wet-sand' ? 1 : zone === 'dry-sand' ? .22 : 0,
      tidePool: profile.tidePool && (zone === 'tidal-shelf' || zone === 'nearshore'), sandColor: profile.sandColor,
      wetColor: profile.wetColor, sandWidth: profile.sandWidth, duneWidth: profile.duneWidth,
      shelfWidth: profile.shelfWidth, cliffScore: profile.cliffScore, coastVersion: COAST_VERSION });
  }

  function beachLayout(index, seed = DEFAULT_SEED, requestedSegments = 96) {
    const segments = Math.max(32, Math.min(192, Math.floor(Number(requestedSegments) || 96)));
    const key = `${Number(seed) >>> 0}:${index}:${segments}:c${COAST_VERSION}`;
    if (BEACH_LAYOUT_CACHE.has(key)) return BEACH_LAYOUT_CACHE.get(key);
    const island = getIsland(index, seed);
    if (!island) return null;
    const rows = [], counts = { sand: 0, pebble: 0, mudflat: 0, blackSand: 0, tidalPool: 0, cliff: 0 };
    for (let slot = 0; slot < segments; slot++) {
      const angle = slot / segments * Math.PI * 2, profile = beachProfile(index, angle, seed);
      const row = Object.freeze({ angle: Number(angle.toFixed(6)), ...profile }); rows.push(row);
      if (profile.shoreType === 'pebble') counts.pebble++;
      else if (profile.shoreType === 'mudflat') counts.mudflat++;
      else if (profile.shoreType === 'black-sand') counts.blackSand++;
      else if (profile.shoreType === 'tidal-pool') counts.tidalPool++;
      else if (profile.shoreType === 'cliff') counts.cliff++;
      else counts.sand++;
    }
    return cacheSet(BEACH_LAYOUT_CACHE, key, Object.freeze({ index, seed: Number(seed) >>> 0,
      coastVersion: COAST_VERSION, segments, rows: Object.freeze(rows), counts: Object.freeze(counts) }), 96);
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
  const BIOME_BLEND_NEIGHBORS = Object.freeze({
    tropical: Object.freeze(['lush', 'mangrove', 'coral']), lush: Object.freeze(['tropical', 'mangrove', 'rocky']),
    mangrove: Object.freeze(['tropical', 'lush', 'coral']), coral: Object.freeze(['tropical', 'wreck', 'mangrove']),
    rocky: Object.freeze(['cold', 'lush', 'oasis']), cold: Object.freeze(['rocky', 'lush', 'wreck']),
    wreck: Object.freeze(['rocky', 'coral', 'tropical']), urban: Object.freeze(['rocky', 'lush', 'wreck']),
    oasis: Object.freeze(['rocky', 'tropical', 'cold']), volcanic: Object.freeze(['rocky', 'lush', 'tropical']),
    mysterious: Object.freeze(['lush', 'tropical', 'rocky'])
  });
  function blendEnvironmentBiome(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return null;
    const volcanic = VOLCANIC_VERSION >= 2 ? volcanicProfile(index, seed) : null;
    const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandProfile(index, seed) : null;
    const primaryBiome = volcanic?.eligible ? 'volcanic' : rare?.eligible ? 'mysterious' : island.biome;
    const secondaryPool = (volcanic?.eligible || rare?.eligible)
      ? [island.biome] : (BIOME_BLEND_NEIGHBORS[primaryBiome] || ['tropical']);
    return { island, primaryBiome, secondaryPool, environmentOverlay: volcanic?.eligible ? 'volcanic' : rare?.eligible ? 'mysterious' : null };
  }
  function biomeBlendLayout(index, seed = DEFAULT_SEED, options = {}) {
    if (BIOME_BLEND_VERSION < 2 || !BIOME_CORE?.blendProfiles) return null;
    const island = getIsland(index, seed);
    if (!island) return null;
    const coarse = !!options.coarse, key = `${Number(seed) >>> 0}:${index}:v${BIOME_BLEND_VERSION}:${coarse ? 1 : 0}`;
    if (BIOME_BLEND_LAYOUT_CACHE.has(key)) return BIOME_BLEND_LAYOUT_CACHE.get(key);
    const environment = blendEnvironmentBiome(index, seed);
    if (!environment) return null;
    const random = rng(deriveIslandSeed(seed, index, 0xF1191B1E));
    const count = environment.environmentOverlay ? 2 : 2 + Math.floor(random() * 3);
    const patches = [], secondaryCounts = Object.create(null);
    const budget = coarse ? Math.min(count, 2) : count;
    for (let slot = 0, attempts = 0; slot < budget && attempts < budget * 48; attempts++) {
      const angle = random() * Math.PI * 2;
      const radial = .16 + random() * .62;
      const radius = coastRadius(index, angle, seed) * radial;
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const candidates = environment.secondaryPool;
      const secondary = candidates[Math.floor(random() * candidates.length)] || 'tropical';
      if (secondary === environment.primaryBiome) continue;
      const radiusX = Math.max(14, Math.min(island.radius * .28, island.radius * (.095 + random() * .17)));
      const radiusZ = Math.max(12, Math.min(island.radius * .22, island.radius * (.065 + random() * .135)));
      const strength = environment.environmentOverlay ? (.24 + random() * .19) : (.42 + random() * .27);
      const row = Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), radiusX: Number(radiusX.toFixed(3)),
        radiusZ: Number(radiusZ.toFixed(3)), rotation: Number((random() * Math.PI).toFixed(5)),
        secondary, strength: Number(strength.toFixed(3)), noiseSeed: Number((random() * 0xffffffff) >>> 0),
        kind: strength > .58 ? 'ecotone-meadow' : 'ecotone-fringe' });
      patches.push(row); secondaryCounts[secondary] = (secondaryCounts[secondary] || 0) + 1; slot++;
    }
    const result = Object.freeze({ version: BIOME_BLEND_VERSION, island: index, primary: environment.primaryBiome,
      baseBiome: island.biome, environmentOverlay: environment.environmentOverlay, coarse, targetPatches: budget,
      patches: Object.freeze(patches), counts: Object.freeze({ patches: patches.length, secondary: Object.freeze({ ...secondaryCounts }) }) });
    return cacheSet(BIOME_BLEND_LAYOUT_CACHE, key, result, 96);
  }
  function biomeBlendSample(index, x, z, seed = DEFAULT_SEED) {
    if (BIOME_BLEND_VERSION < 2 || !BIOME_CORE?.blendProfiles || ![x, z].every(Number.isFinite)) return null;
    const environment = blendEnvironmentBiome(index, seed);
    if (!environment || !isLand(index, x, z, seed)) return null;
    const cellX = Math.floor(x / 6), cellZ = Math.floor(z / 6);
    const key = `${Number(seed) >>> 0}:${index}:${cellX}:${cellZ}:b${BIOME_BLEND_VERSION}:${environment.primaryBiome}`;
    if (BIOME_BLEND_SAMPLE_CACHE.has(key)) return BIOME_BLEND_SAMPLE_CACHE.get(key);
    const sampleX = (cellX + .5) * 6, sampleZ = (cellZ + .5) * 6;
    let secondaryBiome = environment.primaryBiome, weight = 0, selected = null;
    for (const patch of biomeBlendLayout(index, seed)?.patches || []) {
      const dx = sampleX - patch.x, dz = sampleZ - patch.z, c = Math.cos(patch.rotation), s = Math.sin(patch.rotation);
      const lx = c * dx - s * dz, lz = s * dx + c * dz;
      const distance = Math.sqrt((lx / patch.radiusX) ** 2 + (lz / patch.radiusZ) ** 2);
      const warp = Math.sin((sampleX + patch.noiseSeed * .00017) * .017) * .055
        + Math.cos((sampleZ - patch.noiseSeed * .00013) * .019) * .045;
      const edge = 1 - smoothstep(.50, 1.28, distance + warp);
      const localWeight = edge * patch.strength;
      if (localWeight > weight) { weight = localWeight; secondaryBiome = patch.secondary; selected = patch; }
    }
    weight = Math.max(0, Math.min(.72, weight));
    const blendedProfile = BIOME_CORE.blendProfiles(environment.primaryBiome, secondaryBiome, weight);
    const result = Object.freeze({ version: BIOME_BLEND_VERSION, index, primaryBiome: environment.primaryBiome,
      baseBiome: environment.island.biome, secondaryBiome: weight > .012 ? secondaryBiome : null,
      weight: Number(weight.toFixed(4)), blend: Number(weight.toFixed(4)), transitionType: selected?.kind || 'core-biome',
      profile: blendedProfile, surface: blendedProfile.surface, weather: blendedProfile.weather,
      soil: blendedProfile.soil, vegetation: blendedProfile.vegetation,
      climate: blendedProfile.climate, terrain: blendedProfile.terrain,
      x: Number(sampleX.toFixed(3)), z: Number(sampleZ.toFixed(3)) });
    return cacheSet(BIOME_BLEND_SAMPLE_CACHE, key, result, 768);
  }
  function biomeArchitectureProfile(index, seed = DEFAULT_SEED) {
    if (BIOME_VERSION < 2 || !BIOME_CORE) return null;
    const island = getIsland(index, seed);
    if (!island) return null;
    const volcanic = VOLCANIC_VERSION >= 2 ? volcanicProfile(index, seed) : null;
    const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandProfile(index, seed) : null;
    const biome = volcanic?.eligible ? 'volcanic' : rare?.eligible ? 'mysterious' : island.biome;
    const profile = BIOME_CORE.getProfile(biome);
    return Object.freeze({ version: BIOME_VERSION, islandId: island.id, biome, baseBiome: island.biome, family: profile.family,
      profile, climate: profile.climate, terrain: profile.terrain, soil: profile.soil, water: profile.water,
      surface: profile.surface, vegetation: profile.vegetation, fauna: profile.fauna,
      resources: profile.resources, weather: profile.weather, settlement: profile.settlement });
  }
  function biomeFieldSample(index, x, z, seed = DEFAULT_SEED) {
    if (BIOME_VERSION < 2 || !BIOME_CORE || ![x, z].every(Number.isFinite)) return null;
    const island = getIsland(index, seed);
    if (!island || !isLand(index, x, z, seed)) return null;
    if (BIOME_BLEND_VERSION >= 2) {
      const blend = biomeBlendSample(index, x, z, seed);
      if (!blend) return null;
      const sampleX = blend.x, sampleZ = blend.z, fieldSeed = deriveIslandSeed(seed, index, 0xB10A84);
      const primarySample = BIOME_CORE.sampleBiome(blend.primaryBiome, sampleX, sampleZ, fieldSeed);
      const secondarySample = blend.secondaryBiome ? BIOME_CORE.sampleBiome(blend.secondaryBiome, sampleX, sampleZ, fieldSeed ^ 0x51ed270b) : null;
      const combined = BIOME_CORE.blendSamples(primarySample, secondarySample, blend.weight) || primarySample;
      const frozenBlend = Object.freeze({ ...combined, index, x: sampleX, z: sampleZ, primaryBiome: blend.primaryBiome,
        secondaryBiome: blend.secondaryBiome, blend: blend.weight, weight: blend.weight, biomeVersion: BIOME_VERSION,
        biomeBlendVersion: BIOME_BLEND_VERSION, profile: blend.profile, surface: blend.surface, soil: blend.soil,
        vegetation: blend.vegetation, terrain: blend.terrain, weather: blend.weather,
        ...(blend.primaryBiome === 'mysterious' ? { rareVersion: RARE_ISLAND_VERSION, rarity: rareIslandProfile(index, seed)?.rarity,
          rareTheme: rareIslandProfile(index, seed)?.theme } : {}) });
      return cacheSet(BIOME_FIELD_CACHE, `${Number(seed) >>> 0}:${index}:${Math.floor(x / 6)}:${Math.floor(z / 6)}:blend${BIOME_BLEND_VERSION}`, frozenBlend, 512);
    }
    const volcanic = VOLCANIC_VERSION >= 2 ? volcanicProfile(index, seed) : null;
    const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandProfile(index, seed) : null;
    const primaryBiome = volcanic?.eligible ? 'volcanic' : rare?.eligible ? 'mysterious' : island.biome;
    // Snap to a six-unit sampling lattice to bound cache growth and keep renderer work predictable.
    const cellX = Math.floor(x / 6), cellZ = Math.floor(z / 6), key = `${Number(seed) >>> 0}:${index}:${cellX}:${cellZ}:vb${volcanic?.eligible ? 1 : 0}:rb${rare?.eligible ? 1 : 0}`;
    if (BIOME_FIELD_CACHE.has(key)) return BIOME_FIELD_CACHE.get(key);
    const sampleX = (cellX + .5) * 6, sampleZ = (cellZ + .5) * 6;
    const fieldSeed = deriveIslandSeed(seed, index, 0xB10A84);
    const primary = BIOME_CORE.sampleBiome(primaryBiome, sampleX, sampleZ, fieldSeed);
    const transition = volcanic?.eligible || rare?.eligible ? null : biomeTransition(index, sampleX, sampleZ, seed);
    let result = primary;
    if (transition && transition.secondary !== primaryBiome && transition.weight > .025) {
      const secondary = BIOME_CORE.sampleBiome(transition.secondary, sampleX, sampleZ, fieldSeed ^ 0x51ed270b);
      result = BIOME_CORE.blendSamples(primary, secondary, Math.min(.48, transition.weight * .82));
    }
    if (!result) return null;
    const frozen = Object.freeze({ ...result, index, x: Number(sampleX.toFixed(3)), z: Number(sampleZ.toFixed(3)),
      primaryBiome, baseBiome: island.biome, biomeVersion: BIOME_VERSION,
      ...(rare?.eligible ? { rareVersion: RARE_ISLAND_VERSION, rarity: rare.rarity, rareTheme: rare.theme } : {}) });
    return cacheSet(BIOME_FIELD_CACHE, key, frozen, 512);
  }
  function terrainHeight(index, x, z, seed = DEFAULT_SEED) {
    const s = sceneryFor(index, seed);
    if (s) return s.terrain.height(x / s.k, z / s.k) * s.ky;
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
    const architecture = BIOME_VERSION >= 2 ? BIOME_CORE.getProfile(island.biome) : null;
    const densityScale = (island.worldLayer === 'large-procedural' ? .72 : 1) * (architecture?.vegetation.treeDensityScale || 1);
    return Math.max(24, Math.round(landAreaEstimate(index, seed) * (TREE_BASE_DENSITY[island.biome] || 0.00062) * densityScale));
  }
  function treeCount(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return 0;
    const architecture = BIOME_VERSION >= 2 ? BIOME_CORE.getProfile(island.biome) : null;
    const jungleCanopyScale = DENSE_JUNGLE_VERSION >= 2 ? (island.biome === 'lush' ? 1.08 : island.biome === 'tropical' ? 1.04 : 1) : 1;
    const densityScale = (island.worldLayer === 'large-procedural' ? .72 : 1) * (architecture?.vegetation.treeDensityScale || 1) * jungleCanopyScale;
    return Math.max(24, Math.round(landAreaEstimate(index, seed) * (TREE_TARGET_DENSITY[island.biome] || 0.00062) * densityScale));
  }
  function tropicalHabitatLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (TROPICAL_VERSION < 2 || !island || island.biome !== 'tropical') return null;
    const cacheKey = `${Number(seed) >>> 0}:${index}`;
    if (TROPICAL_HABITAT_CACHE.has(cacheKey)) return TROPICAL_HABITAT_CACHE.get(cacheKey);
    const random = rng(deriveIslandSeed(seed, index, 0xF1185A71));
    const zones = [];
    const zoneSpecs = [
      { kind: 'coastal-palm', count: 4, min: .70, max: .89, size: .13 },
      { kind: 'fruit-grove', count: 3, min: .30, max: .58, size: .15 },
      { kind: 'rainforest-core', count: 3, min: .20, max: .53, size: .18 },
      { kind: 'sunlit-clearing', count: 2, min: .34, max: .68, size: .105 }
    ];
    for (const spec of zoneSpecs) {
      for (let n = 0, attempts = 0; n < spec.count && attempts < spec.count * 28; attempts++) {
        const angle = random() * Math.PI * 2;
        const radial = spec.min + random() * (spec.max - spec.min);
        const coast = coastRadius(index, angle, seed);
        const radius = coast * radial;
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
        const groundY = terrainHeightBase(index, x, z, seed);
        const habitat = NOISE?.sample?.(x, z, deriveIslandSeed(seed, index, 0xF1185A71), island.biome);
        if (groundY < (spec.kind === 'coastal-palm' ? 1.18 : 1.75) || (habitat && habitat.slope > .91)) continue;
        const zoneRadius = Math.max(22, Math.min(116, island.radius * spec.size * (.82 + random() * .38)));
        zones.push(Object.freeze({ kind: spec.kind, x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
          radius: Number(zoneRadius.toFixed(3)), angle: Number(angle.toFixed(5)), radial: Number(radial.toFixed(4)) }));
        n++;
      }
    }
    const result = Object.freeze({ version: TROPICAL_VERSION, island: index, biome: island.biome,
      zones: Object.freeze(zones), counts: Object.freeze(zoneSpecs.reduce((counts, spec) => {
        counts[spec.kind] = zones.filter(zone => zone.kind === spec.kind).length; return counts;
      }, {})) });
    return cacheSet(TROPICAL_HABITAT_CACHE, cacheKey, result, 96);
  }

  const TROPICAL_TREE_ASSETS = Object.freeze({
    'coastal-palm': Object.freeze(['kelapa_v1_tegak', 'kelapa_v2_miring', 'kelapa_v3_melengkung_pantai', 'kelapa_v5_tua_tinggi']),
    'fruit-grove': Object.freeze(['mangga_v2_menyebar', 'mangga_v5_tua_berbuah', 'pisang_v2_rumpun', 'pisang_v3_berbuah', 'pisang_v5_rumpun_lebat']),
    'rainforest-core': Object.freeze(['beringin_v1_klasik', 'beringin_v2_akar_gantung_lebat', 'beringin_v3_lebar_rendah', 'beringin_v5_tua_banyak_batang', 'mangga_v2_menyebar']),
    'sunlit-clearing': Object.freeze(['kelapa_v4_muda', 'pisang_v1_tunggal', 'pisang_v4_muda'])
  });
  function generateTropicalTreeLayout(index, seed, island, targetCount, habitat) {
    const random = rng(deriveIslandSeed(seed, index, 0xF1185A72));
    const accepted = [];
    const zoneMap = Object.create(null);
    for (const zone of habitat.zones) (zoneMap[zone.kind] ||= []).push(zone);
    const zoneKinds = ['coastal-palm', 'fruit-grove', 'rainforest-core', 'sunlit-clearing'];
    const weights = [.34, .25, .33, .08];
    const pools = TROPICAL_TREE_ASSETS;
    function chooseZoneKind() {
      const value = random(); let total = 0;
      for (let i = 0; i < weights.length; i++) { total += weights[i]; if (value <= total) return zoneKinds[i]; }
      return zoneKinds[0];
    }
    function samplePoint(kind) {
      const zones = zoneMap[kind] || [];
      let x, z;
      if (zones.length && random() < .86) {
        const zone = zones[Math.floor(random() * zones.length)];
        const angle = random() * Math.PI * 2, distance = Math.sqrt(random()) * zone.radius;
        x = zone.x + Math.cos(angle) * distance; z = zone.z + Math.sin(angle) * distance;
      } else {
        const angle = random() * Math.PI * 2;
        const radial = kind === 'coastal-palm' ? .68 + random() * .23 : .20 + random() * .56;
        const distance = coastRadius(index, angle, seed) * radial;
        x = Math.cos(angle) * distance; z = Math.sin(angle) * distance;
      }
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) return null;
      const groundY = terrainHeightBase(index, x, z, seed);
      if (!Number.isFinite(groundY) || groundY < (kind === 'coastal-palm' ? 1.12 : 1.55)) return null;
      const villageBlocked = island.worldLayer === 'large-procedural' && villageClearance(index, x, z, 6.2, seed);
      if (villageBlocked) return null;
      return { x, z, groundY, villageBlocked };
    }
    const maxAttempts = Math.max(targetCount * 14, 320);
    for (let attempt = 0; accepted.length < targetCount && attempt < maxAttempts; attempt++) {
      const kind = chooseZoneKind(), point = samplePoint(kind);
      if (!point) continue;
      const species = kind === 'coastal-palm' || (kind === 'sunlit-clearing' && random() < .58) ? 'palm' : 'broadleaf';
      const height = kind === 'rainforest-core' ? 8.2 + random() * 5.8 : kind === 'coastal-palm' ? 7.4 + random() * 4.6 : 5.2 + random() * 4.4;
      const scale = kind === 'coastal-palm' ? .86 + random() * .38 : .76 + random() * .44;
      const assetPool = pools[kind] || pools['coastal-palm'];
      const assetName = assetPool[Math.floor(random() * assetPool.length)];
      const row = Object.freeze({ angle: Number(Math.atan2(point.z, point.x).toFixed(6)),
        radius: Number(Math.hypot(point.x, point.z).toFixed(4)), groundY: Number(point.groundY.toFixed(4)),
        normalX: 0, normalY: 1, normalZ: 0, height: Number(height.toFixed(4)), scale: Number(scale.toFixed(4)),
        species, assetName, habitatZone: kind, tropicalVersion: TROPICAL_VERSION,
        ...(island.worldLayer === 'large-procedural' ? { villageBlocked: !!point.villageBlocked } : {}) });
      accepted.push(row);
    }
    return Object.freeze(accepted);
  }

  function tropicalUnderstoryLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (TROPICAL_VERSION < 2 || !island || island.biome !== 'tropical') return Object.freeze([]);
    const key = `${Number(seed) >>> 0}:${index}`;
    if (TROPICAL_UNDERSTORY_CACHE.has(key)) return TROPICAL_UNDERSTORY_CACHE.get(key);
    const habitat = tropicalHabitatLayout(index, seed);
    const random = rng(deriveIslandSeed(seed, index, 0xF1185A73));
    const count = Math.max(10, Math.min(38, Math.round(landAreaEstimate(index, seed) * .00007)));
    const rows = [];
    const variants = [
      { kind: 'coastal-palm', variant: 'pandanus', type: 'fern' },
      { kind: 'coastal-palm', variant: 'beach-vine', type: 'grass' },
      { kind: 'fruit-grove', variant: 'seagrape', type: 'shrub' },
      { kind: 'rainforest-core', variant: 'bromeliad', type: 'flower' }
    ];
    for (let attempt = 0; rows.length < count && attempt < count * 42; attempt++) {
      const selection = variants[Math.floor(random() * variants.length)];
      const zones = habitat.zones.filter(zone => zone.kind === selection.kind);
      let point = null;
      for (let tries = 0; tries < 8 && !point; tries++) {
        let x, z;
        if (zones.length) {
          const zone = zones[Math.floor(random() * zones.length)], angle = random() * Math.PI * 2;
          const distance = Math.sqrt(random()) * zone.radius * (selection.variant === 'pandanus' ? .82 : 1.12);
          x = zone.x + Math.cos(angle) * distance; z = zone.z + Math.sin(angle) * distance;
        } else {
          const angle = random() * Math.PI * 2, distance = coastRadius(index, angle, seed) * (.22 + random() * .62);
          x = Math.cos(angle) * distance; z = Math.sin(angle) * distance;
        }
        if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
        const y = terrainHeightBase(index, x, z, seed);
        const sample = NOISE?.sample?.(x, z, deriveIslandSeed(seed, index, 0xF1185A73), island.biome);
        if (y < 1.05 || (sample && sample.slope > .92)) continue;
        if (island.worldLayer === 'large-procedural' && villageClearance(index, x, z, 1.8, seed)) continue;
        point = { x, z, y };
      }
      if (!point) continue;
      const angle = Math.atan2(point.z, point.x), radius = Math.hypot(point.x, point.z);
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(3)), y: Number(point.y.toFixed(3)),
        type: selection.type, variant: selection.variant, habitatZone: selection.kind,
        scale: Number((selection.variant === 'pandanus' ? .70 : .48 + random() * .58).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)),
        ...(island.worldLayer === 'large-procedural' ? { villageBlocked: false } : {}) }));
    }
    return cacheSet(TROPICAL_UNDERSTORY_CACHE, key, Object.freeze(rows), 96);
  }

  function denseJungleLayout(index, seed = DEFAULT_SEED, options = {}) {
    const island = getIsland(index, seed);
    const empty = Object.freeze({ version: DENSE_JUNGLE_VERSION, island: index, biome: island?.biome || null,
      eligible: false, patches: Object.freeze([]), vines: Object.freeze([]), buttressRoots: Object.freeze([]),
      groundCover: Object.freeze([]), sunGaps: Object.freeze([]), canopyBands: Object.freeze({ emergent: 0, upper: 0, lower: 0 }),
      counts: Object.freeze({ patches: 0, vines: 0, buttressRoots: 0, groundCover: 0, sunGaps: 0 }) });
    if (DENSE_JUNGLE_VERSION < 2 || !island || !['lush', 'tropical'].includes(island.biome)) return empty;
    const coarse = !!options.coarse;
    const key = `${Number(seed) >>> 0}:${index}:${coarse ? 1 : 0}`;
    if (DENSE_JUNGLE_CACHE.has(key)) return DENSE_JUNGLE_CACHE.get(key);
    const random = rng(deriveIslandSeed(seed, index, 0xF1186A86));
    const tropicalHabitat = island.biome === 'tropical' ? tropicalHabitatLayout(index, seed) : null;
    const patches = [];
    if (tropicalHabitat) {
      for (const zone of tropicalHabitat.zones.filter(row => row.kind === 'rainforest-core')) {
        patches.push(Object.freeze({ x: zone.x, z: zone.z, radius: Number((zone.radius * .88).toFixed(3)),
          density: Number((.78 + random() * .18).toFixed(3)), layers: 3, kind: 'rainforest-core' }));
      }
    } else {
      const target = Math.max(4, Math.min(coarse ? 7 : 12, Math.round(island.radius / 34)));
      for (let n = 0, attempts = 0; n < target && attempts < target * 32; attempts++) {
        const angle = random() * Math.PI * 2;
        const radius = coastRadius(index, angle, seed) * (.18 + Math.sqrt(random()) * .62);
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
        const y = terrainHeightBase(index, x, z, seed);
        const field = biomeFieldSample(index, x, z, seed);
        // A volcanic landform may overlay a lush base biome in v11. Keep the
        // pre-existing jungle habitat suitability from that base biome so the
        // additive volcanic layer does not erase F11.86 forest dressing.
        const volcanicForestBase = VOLCANIC_VERSION >= 2 && island.biome === 'lush'
          && volcanicProfile(index, seed)?.eligible
          ? BIOME_CORE?.sampleBiome?.(island.biome, x, z, deriveIslandSeed(seed, index, 0xB10A84)) : null;
        const canopyDensity = volcanicForestBase?.canopyDensity ?? field?.canopyDensity;
        const relief = NOISE?.sample?.(x, z, deriveIslandSeed(seed, index, 0xF1186A86), island.biome);
        if (!Number.isFinite(y) || y < 1.65 || (relief && relief.slope > .90) || (Number.isFinite(canopyDensity) && canopyDensity < .42)) continue;
        if (island.worldLayer === 'large-procedural' && villageClearance(index, x, z, 10, seed)) continue;
        const radiusPatch = Math.max(30, Math.min(94, island.radius * (.16 + random() * .09)));
        patches.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), radius: Number(radiusPatch.toFixed(3)),
          density: Number((.76 + random() * .21).toFixed(3)), layers: 3, kind: 'deep-jungle' }));
        n++;
      }
    }
    if (!patches.length) return cacheSet(DENSE_JUNGLE_CACHE, key, empty, 96);
    const adultTrees = treeLayout(index, seed);
    const canopyBands = { emergent: 0, upper: 0, lower: 0 };
    const eligibleTrees = [];
    for (let slot = 0; slot < adultTrees.length; slot++) {
      const tree = adultTrees[slot], totalHeight = (Number(tree.height) || 0) * (Number(tree.scale) || 1);
      if (totalHeight >= 13.2) canopyBands.emergent++;
      else if (totalHeight >= 9) canopyBands.upper++;
      else canopyBands.lower++;
      if (totalHeight >= 8.4 && (!tree.habitatZone || tree.habitatZone === 'rainforest-core' || island.biome === 'lush')) eligibleTrees.push({ ...tree, slot, totalHeight });
    }
    const vines = [], buttressRoots = [];
    const vineTarget = Math.min(coarse ? 10 : 26, Math.max(coarse ? 4 : 8, Math.round(patches.length * (coarse ? 2.1 : 3.1))));
    const rootTarget = Math.min(coarse ? 16 : 38, Math.max(coarse ? 6 : 12, Math.round(patches.length * (coarse ? 2.7 : 4.2))));
    for (let n = 0; n < vineTarget && eligibleTrees.length; n++) {
      const host = eligibleTrees[Math.floor(random() * eligibleTrees.length)];
      const angle = host.angle, radius = host.radius, groundY = host.groundY;
      const hostHeight = host.totalHeight;
      vines.push(Object.freeze({ x: Number((Math.cos(angle) * radius).toFixed(3)), z: Number((Math.sin(angle) * radius).toFixed(3)),
        topY: Number((groundY + hostHeight * (.72 + random() * .12)).toFixed(3)),
        length: Number((1.8 + random() * 3.8).toFixed(3)), leanX: Number(((random() - .5) * .30).toFixed(4)),
        leanZ: Number(((random() - .5) * .30).toFixed(4)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        phase: Number((random() * Math.PI * 2).toFixed(5)), hostSlot: host.slot }));
    }
    for (let n = 0; n < rootTarget && eligibleTrees.length; n++) {
      const host = eligibleTrees[Math.floor(random() * eligibleTrees.length)];
      const angle = host.angle + random() * Math.PI * 2;
      const radius = host.radius + .22 + random() * .42;
      buttressRoots.push(Object.freeze({ x: Number((Math.cos(host.angle) * host.radius + Math.cos(angle) * (radius - host.radius)).toFixed(3)),
        z: Number((Math.sin(host.angle) * host.radius + Math.sin(angle) * (radius - host.radius)).toFixed(3)),
        y: Number(host.groundY.toFixed(3)), yaw: Number(angle.toFixed(5)), scale: Number((.62 + random() * .78).toFixed(3)), hostSlot: host.slot }));
    }
    const groundTarget = Math.max(coarse ? 18 : 30, Math.min(coarse ? 42 : 88, Math.round(landAreaEstimate(index, seed) * (coarse ? .000065 : .00012))));
    const groundCover = [];
    for (let attempt = 0; groundCover.length < groundTarget && attempt < groundTarget * 34; attempt++) {
      const patch = patches[Math.floor(random() * patches.length)], angle = random() * Math.PI * 2;
      const spread = Math.sqrt(random()) * patch.radius;
      const x = patch.x + Math.cos(angle) * spread, z = patch.z + Math.sin(angle) * spread;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      const y = terrainHeightBase(index, x, z, seed), relief = NOISE?.sample?.(x, z, deriveIslandSeed(seed, index, 0xF1186A87), island.biome);
      if (!Number.isFinite(y) || y < 1.25 || (relief && relief.slope > .94)) continue;
      if (island.worldLayer === 'large-procedural' && villageClearance(index, x, z, 1.6, seed)) continue;
      const value = random();
      groundCover.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((y + .025).toFixed(3)),
        variant: value < .48 ? 'giant-fern' : value < .78 ? 'heliconia' : value < .92 ? 'leaf-litter' : 'mushroom',
        scale: Number((.62 + random() * .72).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        shade: Number((.68 + random() * .28).toFixed(3)) }));
    }
    const gapTarget = Math.max(2, Math.min(coarse ? 4 : 8, Math.round(patches.length * .55))), sunGaps = [];
    for (let n = 0; n < gapTarget; n++) {
      const patch = patches[n % patches.length], angle = random() * Math.PI * 2, spread = patch.radius * (.25 + random() * .54);
      const x = patch.x + Math.cos(angle) * spread, z = patch.z + Math.sin(angle) * spread;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      sunGaps.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((terrainHeightBase(index, x, z, seed) + .045).toFixed(3)),
        radius: Number((2.1 + random() * 3.4).toFixed(3)), strength: Number((.08 + random() * .09).toFixed(3)) }));
    }
    const result = Object.freeze({ version: DENSE_JUNGLE_VERSION, island: index, biome: island.biome, eligible: true,
      patches: Object.freeze(patches), vines: Object.freeze(vines), buttressRoots: Object.freeze(buttressRoots),
      groundCover: Object.freeze(groundCover), sunGaps: Object.freeze(sunGaps), canopyBands: Object.freeze(canopyBands),
      counts: Object.freeze({ patches: patches.length, vines: vines.length, buttressRoots: buttressRoots.length, groundCover: groundCover.length, sunGaps: sunGaps.length }) });
    return cacheSet(DENSE_JUNGLE_CACHE, key, result, 96);
  }

  const TREE_FAMILY_PROFILES = Object.freeze({
    coconut: Object.freeze({ species: 'coconut-palm', crownStyle: 'open-frond', rootStyle: 'fibrous-fan', barkStyle: 'ringed-palm', leafDensity: .48, windResistance: .91, fruitType: 'coconut', epiphyteAffinity: .08 }),
    banyan: Object.freeze({ species: 'banyan', crownStyle: 'wide-layered', rootStyle: 'aerial-buttress', barkStyle: 'deep-fissured', leafDensity: .93, windResistance: .68, fruitType: 'fig', epiphyteAffinity: .88 }),
    mango: Object.freeze({ species: 'mango', crownStyle: 'rounded-spreading', rootStyle: 'surface-flare', barkStyle: 'rough-plated', leafDensity: .81, windResistance: .76, fruitType: 'mango', epiphyteAffinity: .18 }),
    banana: Object.freeze({ species: 'banana', crownStyle: 'fan-cluster', rootStyle: 'rhizome-clump', barkStyle: 'smooth-pseudostem', leafDensity: .86, windResistance: .52, fruitType: 'banana', epiphyteAffinity: .06 }),
    bamboo: Object.freeze({ species: 'bamboo', crownStyle: 'columnar-cluster', rootStyle: 'rhizome-mat', barkStyle: 'segmented-culm', leafDensity: .96, windResistance: .84, fruitType: null, epiphyteAffinity: .12 }),
    mangrove: Object.freeze({ species: 'mangrove', crownStyle: 'irregular-aerial', rootStyle: 'stilt-root', barkStyle: 'salt-weathered', leafDensity: .77, windResistance: .95, fruitType: 'propagule', epiphyteAffinity: .28 }),
    hardwood: Object.freeze({ species: 'hardwood', crownStyle: 'broad-dome', rootStyle: 'deep-taproot', barkStyle: 'fissured-hardwood', leafDensity: .72, windResistance: .88, fruitType: null, epiphyteAffinity: .24 }),
    conifer: Object.freeze({ species: 'conifer', crownStyle: 'tiered-conical', rootStyle: 'deep-taproot', barkStyle: 'scaly-conifer', leafDensity: .61, windResistance: .93, fruitType: 'cone', epiphyteAffinity: .10 }),
    generic: Object.freeze({ species: 'broadleaf', crownStyle: 'natural-rounded', rootStyle: 'surface-flare', barkStyle: 'weathered-bark', leafDensity: .70, windResistance: .78, fruitType: null, epiphyteAffinity: .16 })
  });
  function treeAssetFamily(assetName, species, biome) {
    const name = String(assetName || '').toLowerCase();
    if (name.startsWith('kelapa_')) return 'coconut';
    if (name.startsWith('beringin_')) return biome === 'mangrove' ? 'mangrove' : 'banyan';
    if (name.startsWith('mangga_')) return 'mango';
    if (name.startsWith('pisang_')) return 'banana';
    if (name.startsWith('bambu_')) return 'bamboo';
    if (species === 'pine') return 'conifer';
    if (species === 'hardwood') return 'hardwood';
    if (species === 'mangrove' || biome === 'mangrove') return 'mangrove';
    if (species === 'palm') return 'coconut';
    return 'generic';
  }
  function treeAssetGrowthStage(assetName, seed, index, slot) {
    const name = String(assetName || '').toLowerCase();
    if (/_v4_muda/.test(name)) return 'juvenile';
    if (/_v5_tua/.test(name) || /beringin_v5|kelapa_v5/.test(name)) return 'old-growth';
    if (/_v5_/.test(name)) return 'mature';
    if (/_v1_/.test(name)) return 'young';
    if (/_v2_|_v3_/.test(name)) return 'mature';
    const stageHash = hashSeed(deriveIslandSeed(seed, index, (0xF1192A91 ^ Math.imul(slot + 1, 0x9e3779b1)) >>> 0)) / 0xffffffff;
    return stageHash < .14 ? 'juvenile' : stageHash < .34 ? 'young' : stageHash < .88 ? 'mature' : 'old-growth';
  }
  function chooseTreeAssetVariant(index, seed, slot, row, island) {
    const current = row.assetName || null;
    if (!current) return null;
    let pool = [];
    if (island.biome === 'tropical' && TROPICAL_VERSION >= 2 && row.habitatZone && TROPICAL_TREE_ASSETS[row.habitatZone]) pool = TROPICAL_TREE_ASSETS[row.habitatZone];
    else pool = TREE_ASSET_POOLS[island.biome] || [];
    const familyPrefix = current.split('_v')[0] + '_';
    const familyPool = pool.filter(name => name.startsWith(familyPrefix));
    if (!familyPool.length) return current;
    const pickHash = hashSeed(deriveIslandSeed(seed, index, (0xF1192B07 ^ Math.imul(slot + 1, 0x85ebca6b)) >>> 0));
    const target = pickHash / 0xffffffff;
    const desiredStage = target < .14 ? 'juvenile' : target < .32 ? 'young' : target < .86 ? 'mature' : 'old-growth';
    const candidates = familyPool.filter(name => treeAssetGrowthStage(name, seed, index, slot) === desiredStage);
    const available = candidates.length ? candidates : familyPool;
    return available[pickHash % available.length] || current;
  }
  function treeSpeciesProfile(tree, biome = 'tropical') {
    if (TREE_GENERATION_VERSION < 2 || !tree || typeof tree !== 'object') return null;
    const family = tree.family || treeAssetFamily(tree.assetName, tree.species, biome);
    const base = TREE_FAMILY_PROFILES[family] || TREE_FAMILY_PROFILES.generic;
    const swampAdapted = biome === 'mangrove' || tree.habitatZone === 'mangrove-thicket';
    const volcanicAdapted = biome === 'volcanic';
    return Object.freeze({ ...base, family, species: swampAdapted ? 'mangrove' : base.species,
      rootStyle: swampAdapted ? 'stilt-root' : base.rootStyle,
      leafDensity: Number(Math.max(.25, Math.min(1, base.leafDensity * (volcanicAdapted ? .88 : 1))).toFixed(3)),
      habitatZone: tree.habitatZone || null, biome });
  }
  function treeGenerationLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (TREE_GENERATION_VERSION < 2 || !island) return Object.freeze([]);
    const key = `${Number(seed) >>> 0}:${index}`;
    if (TREE_GENERATION_CACHE.has(key)) return TREE_GENERATION_CACHE.get(key);
    const baseRows = treeLayout(index, seed);
    return cacheSet(TREE_GENERATION_CACHE, key, applyTreeGeneration(index, seed, island, baseRows), 96);
  }
  function treeGrowthProfile(index, slot, seed = DEFAULT_SEED) {
    if (TREE_GENERATION_VERSION < 2 || !Number.isSafeInteger(slot) || slot < 0) return null;
    const rows = treeGenerationLayout(index, seed), row = rows[slot], island = getIsland(index, seed);
    if (!row || !island) return null;
    return Object.freeze({ family: row.treeFamily, species: row.treeSpecies, stage: row.growthStage,
      canopyLayer: row.canopyLayer, crownStyle: row.crownStyle, rootStyle: row.rootStyle,
      barkStyle: row.barkStyle, leafDensity: row.leafDensity, windResistance: row.windResistance,
      fruitType: row.fruitType, fruiting: row.fruiting, height: row.height, scale: row.scale, assetName: row.assetName });
  }
  function applyTreeGeneration(index, seed, island, rows) {
    if (TREE_GENERATION_VERSION < 2) return rows;
    return Object.freeze(rows.map((row, slot) => {
      const assetName = chooseTreeAssetVariant(index, seed, slot, row, island);
      const family = treeAssetFamily(assetName, row.species, island.biome);
      const stage = treeAssetGrowthStage(assetName, seed, index, slot);
      const base = TREE_FAMILY_PROFILES[family] || TREE_FAMILY_PROFILES.generic;
      const profile = treeSpeciesProfile({ ...row, family, assetName }, island.biome);
      const hash = hashSeed(deriveIslandSeed(seed, index, (0xF1192C15 ^ Math.imul(slot + 1, 0xc2b2ae35)) >>> 0));
      const ageFruit = stage === 'old-growth' || stage === 'mature';
      const fruiting = !!base.fruitType && ageFruit && (hash % 1000) < (family === 'mango' || family === 'banana' ? 360 : 230);
      const totalHeight = (Number(row.height) || 0) * (Number(row.scale) || 1);
      const canopyLayer = totalHeight >= 13.2 ? 'emergent' : totalHeight >= 9 ? 'upper' : 'lower';
      return Object.freeze({ ...row, assetName, treeVersion: TREE_GENERATION_VERSION, treeFamily: family,
        treeSpecies: profile.species, growthStage: stage, canopyLayer, crownStyle: profile.crownStyle,
        rootStyle: profile.rootStyle, barkStyle: profile.barkStyle, leafDensity: profile.leafDensity,
        windResistance: profile.windResistance, fruitType: profile.fruitType, fruiting,
        structureSeed: hash >>> 0 });
    }));
  }
  function treeStructureLayout(index, seed = DEFAULT_SEED, options = {}) {
    const empty = Object.freeze({ version: TREE_GENERATION_VERSION, island: index, eligible: false,
      roots: Object.freeze([]), epiphytes: Object.freeze([]), counts: Object.freeze({ roots: 0, epiphytes: 0, hosts: 0 }) });
    const island = getIsland(index, seed);
    if (TREE_GENERATION_VERSION < 2 || !island) return empty;
    const coarse = !!options.coarse, key = `${Number(seed) >>> 0}:${index}:${coarse ? 1 : 0}`;
    if (TREE_STRUCTURE_CACHE.has(key)) return TREE_STRUCTURE_CACHE.get(key);
    const trees = treeGenerationLayout(index, seed), roots = [], epiphytes = [];
    const rootCap = coarse ? 12 : 42, epiphyteCap = coarse ? 3 : 12;
    let hosts = 0;
    for (let slot = 0; slot < trees.length && (roots.length < rootCap || epiphytes.length < epiphyteCap); slot++) {
      const tree = trees[slot], x = Math.cos(tree.angle) * tree.radius, z = Math.sin(tree.angle) * tree.radius;
      const family = tree.treeFamily || treeAssetFamily(tree.assetName, tree.species, island.biome);
      const profile = TREE_FAMILY_PROFILES[family] || TREE_FAMILY_PROFILES.generic;
      const rootStyle = tree.rootStyle || profile.rootStyle;
      const hostHash = hashSeed(deriveIslandSeed(seed, index, (0xF1192D29 ^ Math.imul(slot + 1, 0x27d4eb2d)) >>> 0));
      const rootChance = rootStyle === 'aerial-buttress' ? .34 : rootStyle === 'stilt-root' ? .29 : rootStyle === 'surface-flare' ? .16 : rootStyle === 'fibrous-fan' ? .08 : 0;
      if (rootChance && roots.length < rootCap && (hostHash / 0xffffffff) < rootChance) {
        hosts++;
        const count = rootStyle === 'aerial-buttress' ? 3 + (hostHash % 3) : rootStyle === 'stilt-root' ? 3 + (hostHash % 2) : 2 + (hostHash % 2);
        for (let n = 0; n < count && roots.length < rootCap; n++) {
          const h = hashSeed(hostHash ^ Math.imul(n + 1, 0x9e3779b1)), angle = (h / 0xffffffff) * Math.PI * 2;
          const dirX = Math.cos(angle) * .78, dirZ = Math.sin(angle) * .78;
          const length = rootStyle === 'aerial-buttress' ? 1.55 + (h % 1000) / 1000 * 1.25
            : rootStyle === 'stilt-root' ? .95 + (h % 1000) / 1000 * .72 : .72 + (h % 1000) / 1000 * .52;
          const offset = .12 + (h % 100) / 100 * .16, rx = x + dirX * offset, rz = z + dirZ * offset;
          if (!isLand(index, rx, rz, seed) || isLake(index, rx, rz, seed)) continue;
          const y = terrainHeight(index, rx, rz, seed);
          if (!Number.isFinite(y)) continue;
          roots.push(Object.freeze({ x: Number(rx.toFixed(3)), z: Number(rz.toFixed(3)), y: Number((y + .018).toFixed(3)),
            dirX: Number(dirX.toFixed(4)), dirY: .24, dirZ: Number(dirZ.toFixed(4)), length: Number(length.toFixed(3)),
            width: Number((rootStyle === 'aerial-buttress' ? .92 : rootStyle === 'stilt-root' ? .48 : .36).toFixed(3)),
            style: rootStyle, hostSlot: slot }));
        }
      }
      if (family === 'banyan' && epiphytes.length < epiphyteCap && (hostHash % 5 === 0)) {
        const angle = ((hostHash >>> 8) / 0x1000000) * Math.PI * 2, height = tree.height * tree.scale;
        const offset = .24 + ((hostHash >>> 16) % 100) / 100 * .18;
        const ex = x + Math.cos(angle) * offset, ez = z + Math.sin(angle) * offset;
        epiphytes.push(Object.freeze({ x: Number(ex.toFixed(3)), z: Number(ez.toFixed(3)),
          y: Number((tree.groundY + height * (.54 + ((hostHash >>> 24) % 100) / 100 * .18)).toFixed(3)),
          yaw: Number(angle.toFixed(5)), scale: Number((.16 + (hostHash % 100) / 100 * .14).toFixed(3)), hostSlot: slot }));
      }
    }
    const result = Object.freeze({ version: TREE_GENERATION_VERSION, island: index, eligible: true,
      roots: Object.freeze(roots), epiphytes: Object.freeze(epiphytes), counts: Object.freeze({ roots: roots.length, epiphytes: epiphytes.length, hosts }) });
    return cacheSet(TREE_STRUCTURE_CACHE, key, result, 96);
  }

  function treeLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return [];
    const cacheKey = `${Number(seed) >>> 0}:${index}`;
    if (TREE_LAYOUT_CACHE.has(cacheKey)) return TREE_LAYOUT_CACHE.get(cacheKey);
    if (TROPICAL_VERSION >= 2 && island.biome === 'tropical') {
      const habitat = tropicalHabitatLayout(index, seed);
      const rows = generateTropicalTreeLayout(index, seed, island, treeCount(index, seed), habitat || { zones: [] });
      return cacheSet(TREE_LAYOUT_CACHE, cacheKey, rows, 96);
    }
    const random = rng(deriveIslandSeed(seed, index, 0x27d4eb2d));
    const baseCount = baseTreeCount(index, seed), targetCount = treeCount(index, seed), extraCount = Math.max(0, targetCount - baseCount),
      pool = TREES_BY_BIOME[island.biome] || TREES_BY_BIOME.tropical,
      assetPool = TREE_ASSET_POOLS[island.biome] || [], rows = [];
    const assetForSlot = slot => {
      if (!assetPool.length) return null;
      const selection = deriveIslandSeed(seed, index, (0xA5537 + Math.imul(slot + 1, 0x9e3779b1)) >>> 0) >>> 0;
      return assetPool[selection % assetPool.length];
    };
    // Keep every pre-volcanic tree slot at the exact same position/species. F11.89
    // changes only the rendered ground height on volcanic islands; candidate acceptance
    // remains anchored to the v3 terrain sample so relief cannot shift harvest slots.
    const placementTerrainHeight = (x, z) => samplePreVolcanicTerrain(index, x, z, seed);
    for (let attempt = 0; rows.length < baseCount && attempt < baseCount * 96; attempt++) {
      const angle = random() * Math.PI * 2;
      const radius = coastRadius(index, angle, seed) * (0.18 + Math.sqrt(random()) * 0.66);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed)) continue;
      const habitat = NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0x27d4eb2d), island.biome) : null;
      if (habitat && random() > (0.67 + habitat.density * 0.25)) continue;
      const placementY = placementTerrainHeight(x, z);
      if (placementY < 2.4 || (habitat && habitat.slope > .86)) continue;
      const groundY = terrainHeightBase(index, x, z, seed);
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
          const y = placementTerrainHeight(x, z);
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
        const placementY = placementTerrainHeight(x, z);
        if (placementY < (forestBiome ? 1.85 : 2.4) || (habitat && habitat.slope > (forestBiome ? .9 : .86))) continue;
        const groundY = terrainHeightBase(index, x, z, seed);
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
    oasis: Object.freeze({ canopy: 'oasis-grove', groundCover: 'dry-grass-aloe', shrub: 'xeric-shrub', freshwater: .90, river: .46, cave: .12 }),
    volcanic: Object.freeze({ canopy: 'sparse-volcanic-scrub', groundCover: 'ash-grass-pumice', shrub: 'basalt-crevice-scrub', freshwater: .18, river: .22, cave: .74 })
  });
  function villageStyleForBiome(biome) {
    return biome === 'mangrove' ? 'stilt' : biome === 'cold' ? 'cold-coastal'
      : biome === 'urban' ? 'urban-remnant' : biome === 'oasis' ? 'oasis'
        : biome === 'volcanic' ? 'volcanic-outpost' : 'coastal';
  }
  function ecosystemProfile(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return null;
    const size = islandSize(index, seed);
    const volcanic = VOLCANIC_VERSION >= 2 ? volcanicProfile(index, seed) : null;
    const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandProfile(index, seed) : null;
    const environmentBiome = volcanic?.eligible ? 'volcanic' : rare?.eligible ? 'mysterious' : island.biome;
    const habitat = HABITAT_ECOSYSTEM[environmentBiome] || HABITAT_ECOSYSTEM.tropical;
    const villageEligible = size.sizeClass === 'large' || size.sizeClass === 'giant';
    const base = { islandId: island.id, biome: environmentBiome, baseBiome: island.biome, sizeClass: size.sizeClass, radius: size.radius,
      landArea: size.landArea, canopy: habitat.canopy, groundCover: habitat.groundCover, shrub: habitat.shrub,
      treeDensity: (TREE_TARGET_DENSITY[island.biome] || .00062) * (island.worldLayer === 'large-procedural' ? .72 : 1),
      flowerDensity: .00056, shrubDensity: environmentBiome === 'volcanic' ? .00005 : (SHRUB_DENSITY_BY_BIOME[island.biome] || .00008),
      freshwaterChance: habitat.freshwater, riverChance: habitat.river, caveChance: habitat.cave,
      villageEligible, villageStyle: villageStyleForBiome(environmentBiome) };
    if (BIOME_VERSION < 2 || !BIOME_CORE) return Object.freeze(base);
    const architecture = biomeArchitectureProfile(index, seed);
    return Object.freeze({ ...base, treeDensity: treeCount(index, seed) / Math.max(1, landAreaEstimate(index, seed)),
      biomeVersion: BIOME_VERSION, biomeFamily: architecture.family, climate: architecture.climate, terrainProfile: architecture.terrain, soilProfile: architecture.soil,
      waterProfile: architecture.water, surfaceProfile: architecture.surface,
      vegetationProfile: architecture.vegetation, faunaProfile: architecture.fauna,
      resourceAffinities: architecture.resources, weatherProfile: architecture.weather,
      settlementProfile: architecture.settlement });
  }
  function shrubLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return Object.freeze([]);
    const key = `${Number(seed) >>> 0}:${index}`;
    if (SHRUB_CACHE.has(key)) return SHRUB_CACHE.get(key);
    const random = rng(deriveIslandSeed(seed, index, 0x5A8B6C21));
    const architecture = BIOME_VERSION >= 2 ? BIOME_CORE.getProfile(island.biome) : null;
    const density = architecture ? .00006 + architecture.vegetation.shrubDensity * .00019 : (SHRUB_DENSITY_BY_BIOME[island.biome] || .00008);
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

  // F11.97: deterministic environment props are render-only and never enter harvesting/save state.
  const ENVIRONMENTAL_PROP_POOLS = Object.freeze({
    tropical: Object.freeze(['wood', 'shell', 'rubble']),
    lush: Object.freeze(['wood', 'rubble']),
    mangrove: Object.freeze(['wood', 'shell', 'rubble']),
    coral: Object.freeze(['shell', 'wood', 'rubble']),
    rocky: Object.freeze(['stone', 'rubble', 'wood']),
    cold: Object.freeze(['ice', 'stone', 'wood']),
    wreck: Object.freeze(['debris', 'wood', 'stone']),
    urban: Object.freeze(['debris', 'stone']),
    oasis: Object.freeze(['wood', 'stone', 'rubble']),
    volcanic: Object.freeze(['stone', 'debris']),
    mysterious: Object.freeze(['stone', 'debris'])
  });
  const ENVIRONMENTAL_PROP_TINTS = Object.freeze({
    wood: Object.freeze({ tropical: 0x79563a, lush: 0x624833, mangrove: 0x594332, coral: 0x98734d, cold: 0x76624f, wreck: 0x74553d, oasis: 0x8a6b43, volcanic: 0x4f4038 }),
    shell: Object.freeze({ tropical: 0xd4c5a5, mangrove: 0xb8ad8a, coral: 0xe5d5b0 }),
    rubble: Object.freeze({ tropical: 0x766d5e, lush: 0x696554, mangrove: 0x5f5b4e, coral: 0xaaa18d, rocky: 0x777d79, wreck: 0x686b68, urban: 0x777673, oasis: 0x8b8067, volcanic: 0x514b47, mysterious: 0x646f68 }),
    ice: Object.freeze({ cold: 0xb7d4df }),
    stone: Object.freeze({ rocky: 0x777d7a, cold: 0x858e91, wreck: 0x70716d, urban: 0x777673, oasis: 0x93856b, volcanic: 0x484b4b, mysterious: 0x737e77 })
  });
  const environmentalTint = (family, biome) => ENVIRONMENTAL_PROP_TINTS[family]?.[biome]
    || (family === 'wood' ? 0x73543a : family === 'shell' ? 0xd6c7aa : family === 'ice' ? 0xb7d4df : family === 'stone' ? 0x777d7a : 0x77736b);

  function environmentalPropsProfile(index, seed = DEFAULT_SEED) {
    if (ENVIRONMENTAL_PROPS_VERSION < 2) return null;
    const island = getIsland(index, seed);
    if (!island) return null;
    const volcanic = VOLCANIC_VERSION >= 2 ? volcanicProfile(index, seed) : null;
    const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandProfile(index, seed) : null;
    const biome = volcanic?.eligible ? 'volcanic' : rare?.eligible ? 'mysterious' : island.biome;
    const pool = ENVIRONMENTAL_PROP_POOLS[biome] || ENVIRONMENTAL_PROP_POOLS.tropical;
    const area = landAreaEstimate(index, seed);
    return Object.freeze({ version: ENVIRONMENTAL_PROPS_VERSION, island: index, biome, baseBiome: island.biome,
      rareTheme: rare?.eligible ? rare.theme : null, volcanicStyle: volcanic?.eligible ? volcanic.style : null,
      pool, landArea: area, normalCap: 44, coarseCap: 18,
      normalDensity: biome === 'urban' || biome === 'wreck' ? .00012 : .000095,
      coastalBias: ['tropical', 'coral', 'mangrove', 'wreck', 'cold'].includes(biome) ? .58 : .34 });
  }

  function environmentalPropsLayout(index, seed = DEFAULT_SEED, options = {}) {
    const island = getIsland(index, seed), profile = environmentalPropsProfile(index, seed), coarse = !!options?.coarse;
    const empty = () => Object.freeze({ version: ENVIRONMENTAL_PROPS_VERSION, island: index, eligible: false,
      biome: island?.biome || null, profile: profile || null, instances: Object.freeze([]),
      counts: Object.freeze({ total: 0, wood: 0, shell: 0, rubble: 0, debris: 0, ice: 0, stone: 0 }),
      budget: Object.freeze({ coarse, target: 0, cap: coarse ? 18 : 44, generated: 0 }) });
    if (ENVIRONMENTAL_PROPS_VERSION < 2 || !island || !profile) return empty();
    const cacheKey = `${Number(seed) >>> 0}:${index}:ep${ENVIRONMENTAL_PROPS_VERSION}:c${coarse ? 1 : 0}`;
    if (ENVIRONMENTAL_PROPS_CACHE.has(cacheKey)) return ENVIRONMENTAL_PROPS_CACHE.get(cacheKey);

    const cap = coarse ? profile.coarseCap : profile.normalCap;
    const minimum = coarse ? 6 : 9;
    const target = Math.max(minimum, Math.min(cap, Math.round(profile.landArea * profile.normalDensity * (coarse ? .48 : 1))));
    const random = rng(deriveIslandSeed(seed, index, 0xF1197E97));
    const treeKeepout = treeLayout(index, seed).map(row => ({ x: Math.cos(row.angle) * row.radius, z: Math.sin(row.angle) * row.radius,
      radius: 2.65 + (row.scale || 1) * 1.2 }));
    const rockKeepout = rockLayout(index, island.radius, seed).map(row => ({ x: row.x, z: row.z,
      radius: 1.9 + Math.max(row.scaleX || 1, row.scaleZ || 1) * .72 }));
    const depositKeepout = GEOLOGY_VERSION >= 2 ? geologyDepositLayout(index, seed).map(row => ({ x: row.x, z: row.z, radius: Math.max(5.2, row.radius * .52) })) : [];
    const rows = [], counts = { total: 0, wood: 0, shell: 0, rubble: 0, debris: 0, ice: 0, stone: 0 };
    const maxAttempts = target * 72;
    const keepout = (x, z, list) => list.some(row => Math.hypot(x - row.x, z - row.z) < row.radius);

    for (let attempt = 0; rows.length < target && attempt < maxAttempts; attempt++) {
      const angle = random() * Math.PI * 2, coast = coastRadius(index, angle, seed) * .972;
      const coastalPick = random() < profile.coastalBias;
      const radial = coast * (coastalPick ? .73 + random() * .20 : .20 + Math.sqrt(random()) * .66);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      if (island.worldLayer === 'large-procedural' && villageClearance(index, x, z, 3.1, seed)) continue;
      const y = terrainHeightBase(index, x, z, seed);
      if (!Number.isFinite(y) || y < .82) continue;
      const localBiome = BIOME_VERSION >= 2 ? (biomeFieldSample(index, x, z, seed)?.primaryBiome || profile.biome) : profile.biome;
      const terrain = NOISE?.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0xF1197E97), localBiome) : null;
      const slope = terrain?.slope || 0;
      if (slope > .72) continue;
      const beach = BEACH_VERSION >= 2 ? beachSample(index, x, z, seed) : null;
      const wetland = MANGROVE_SWAMP_VERSION >= 2 ? wetlandSample(index, x, z, seed) : null;
      const mountain = MOUNTAIN_VERSION >= 2 ? mountainSample(index, x, z, seed, slope) : null;
      const volcanic = VOLCANIC_VERSION >= 2 ? volcanicSample(index, x, z, seed) : null;
      const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandSample(index, x, z, seed) : null;
      if (keepout(x, z, treeKeepout) || keepout(x, z, rockKeepout) || keepout(x, z, depositKeepout)) continue;
      if (rows.some(row => Math.hypot(x - row.x, z - row.z) < (row.family === 'wood' ? 5.2 : 4.0))) continue;

      let family = 'rubble', kind = 'weathered-fragment';
      if (volcanic?.biome === 'volcanic') {
        if (random() < .62) { family = 'stone'; kind = 'basalt-fragment'; }
        else { family = 'debris'; kind = 'pumice-clast'; }
      } else if (rare?.biome === 'mysterious') {
        if (random() < .68) { family = 'stone'; kind = 'ancient-stone-fragment'; }
        else { family = 'debris'; kind = 'weathered-relic-shard'; }
      } else if (beach && ['wet-sand', 'dry-sand', 'dune'].includes(beach.zone)) {
        if (beach.shoreType === 'pebble' || beach.shoreType === 'black-sand') { family = random() < .62 ? 'stone' : 'wood'; kind = family === 'stone' ? 'tide-worn-stone' : 'washed-driftwood'; }
        else if (beach.shoreType === 'coral-sand' || beach.shoreType === 'tidal-pool') { family = random() < .58 ? 'shell' : 'wood'; kind = family === 'shell' ? 'shell-cluster' : 'washed-driftwood'; }
        else { const pick = random(); family = pick < .46 ? 'wood' : pick < .82 ? 'shell' : 'rubble'; kind = family === 'wood' ? 'washed-driftwood' : family === 'shell' ? 'shell-cluster' : 'shoreline-fragment'; }
      } else if (wetland) {
        const pick = random(); family = pick < .54 ? 'wood' : pick < .83 ? 'shell' : 'rubble';
        kind = family === 'wood' ? 'mangrove-drift-log' : family === 'shell' ? 'mudflat-shell-bed' : 'mudstone-fragment';
      } else if (profile.biome === 'cold') {
        const pick = random(); family = pick < .56 ? 'ice' : pick < .82 ? 'stone' : 'wood';
        kind = family === 'ice' ? 'frosted-ice-chunk' : family === 'stone' ? 'frost-weathered-stone' : 'frozen-driftwood';
      } else if (profile.biome === 'wreck' || profile.biome === 'urban') {
        const pick = random(); family = pick < .62 ? 'debris' : pick < .86 ? 'wood' : 'stone';
        kind = profile.biome === 'urban' ? (family === 'stone' ? 'concrete-rubble' : 'collapsed-structure-fragment')
          : (family === 'wood' ? 'shipwreck-plank' : family === 'stone' ? 'barnacle-stone' : 'rusted-scrap');
      } else if (profile.biome === 'coral') {
        const pick = random(); family = pick < .58 ? 'shell' : pick < .82 ? 'wood' : 'rubble';
        kind = family === 'shell' ? 'coral-shell-cluster' : family === 'wood' ? 'reef-driftwood' : 'coral-limestone-fragment';
      } else if (profile.biome === 'rocky') {
        family = random() < .68 ? 'stone' : 'rubble'; kind = family === 'stone' ? 'weathered-scree' : 'shale-fragment';
      } else if (profile.biome === 'mangrove') {
        family = random() < .56 ? 'wood' : 'shell'; kind = family === 'wood' ? 'mangrove-drift-log' : 'mudflat-shell-bed';
      } else if (profile.biome === 'oasis') {
        family = random() < .58 ? 'wood' : 'stone'; kind = family === 'wood' ? 'dry-palm-frond' : 'sun-weathered-stone';
      } else {
        family = random() < .62 ? 'wood' : 'rubble'; kind = family === 'wood' ? 'fallen-forest-log' : 'forest-floor-fragment';
      }
      if (!profile.pool.includes(family) && !(profile.biome === 'mysterious' && ['stone', 'debris'].includes(family))) continue;
      if (family === 'ice' && slope > .42) continue;
      if (family === 'wood' && slope > .55) continue;

      const yaw = random() * Math.PI * 2;
      const tint = environmentalTint(family, profile.biome);
      const row = Object.freeze({ id: `env-${rows.length}`, slot: rows.length, family, kind,
        x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number(y.toFixed(3)),
        yaw: Number(yaw.toFixed(5)), tiltX: Number(((random() - .5) * Math.min(.22, slope * .16)).toFixed(4)),
        tiltZ: Number(((random() - .5) * Math.min(.22, slope * .16)).toFixed(4)),
        length: Number((1.15 + random() * 2.15).toFixed(3)), thickness: Number((.12 + random() * .11).toFixed(3)),
        width: Number((.42 + random() * .58).toFixed(3)), height: Number((.16 + random() * .42).toFixed(3)),
        scale: Number((.42 + random() * .72).toFixed(3)),
        scaleX: Number((.62 + random() * .58).toFixed(3)), scaleY: Number((.48 + random() * .62).toFixed(3)),
        scaleZ: Number((.58 + random() * .52).toFixed(3)), tint, slope: Number(slope.toFixed(3)),
        habitat: wetland?.zone || mountain?.vegetationBand || beach?.zone || volcanic?.surface || rare?.zone || 'inland',
        decorativeOnly: true, harvestable: false, collidable: false });
      rows.push(row); counts.total++; counts[family]++;
    }
    const result = Object.freeze({ version: ENVIRONMENTAL_PROPS_VERSION, island: index, eligible: true,
      biome: profile.biome, baseBiome: profile.baseBiome, profile, instances: Object.freeze(rows), counts: Object.freeze(counts),
      budget: Object.freeze({ coarse, target, cap, generated: rows.length, attempts: maxAttempts }) });
    return cacheSet(ENVIRONMENTAL_PROPS_CACHE, cacheKey, result, 96);
  }

  // F11.93 species profiles are decorative only; they never add harvestable flora slots.
  const PLANT_GROUND_COVER_SPECIES = Object.freeze({
    tropical: Object.freeze(['grass-tuft', 'fern-clump', 'wildflower', 'coastal-vine', 'leaf-litter']),
    lush: Object.freeze(['fern-clump', 'broadleaf-clump', 'wildflower', 'moss-carpet', 'leaf-litter']),
    mangrove: Object.freeze(['reed-clump', 'wetland-fern', 'moss-carpet', 'marsh-broadleaf', 'leaf-litter']),
    coral: Object.freeze(['coastal-vine', 'salt-grass', 'wildflower', 'moss-carpet']),
    rocky: Object.freeze(['rock-lichen', 'dry-scrub', 'grass-tuft', 'succulent']),
    cold: Object.freeze(['alpine-tuft', 'rock-lichen', 'moss-carpet', 'low-shrub']),
    wreck: Object.freeze(['salt-grass', 'grass-tuft', 'wildflower', 'dry-litter']),
    urban: Object.freeze(['crack-grass', 'low-shrub', 'moss-carpet', 'wildflower']),
    oasis: Object.freeze(['dry-scrub', 'grass-tuft', 'wildflower', 'succulent']),
    volcanic: Object.freeze(['ash-grass', 'basalt-lichen', 'dry-scrub', 'succulent']),
    mysterious: Object.freeze(['luminous-moss', 'ancient-fern', 'wildflower', 'leaf-litter'])
  });
  const PLANT_GROUND_COVER_TINTS = Object.freeze({
    'grass-tuft': 0x5c9149, 'fern-clump': 0x347b48, 'wildflower': 0xbcae68,
    'coastal-vine': 0x639c56, 'leaf-litter': 0x766044, 'broadleaf-clump': 0x4a8a4c,
    'moss-carpet': 0x59764c, 'reed-clump': 0x809050, 'wetland-fern': 0x477d50,
    'marsh-broadleaf': 0x5a8954, 'salt-grass': 0x9b9a62, 'rock-lichen': 0x8b9480,
    'dry-scrub': 0x8a9656, 'succulent': 0x67935d, 'alpine-tuft': 0x8b9b80,
    'low-shrub': 0x6d8955, 'dry-litter': 0x90734f, 'crack-grass': 0x67804e,
    'ash-grass': 0x777b63, 'basalt-lichen': 0x858b7b, 'luminous-moss': 0x77a58e,
    'ancient-fern': 0x598b72
  });
  const PLANT_GROUND_COVER_PALETTE = Object.freeze(Object.fromEntries(Object.keys(PLANT_GROUND_COVER_TINTS)
    .map(key => [key, PLANT_GROUND_COVER_TINTS[key]])));
  const plantClamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  function plantGroundCoverProfile(index, seed = DEFAULT_SEED) {
    if (PLANT_GROUND_COVER_VERSION < 2) return null;
    const island = getIsland(index, seed);
    if (!island) return null;
    const key = `${Number(seed) >>> 0}:${index}:plant${PLANT_GROUND_COVER_VERSION}`;
    if (PLANT_GROUND_COVER_PROFILE_CACHE.has(key)) return PLANT_GROUND_COVER_PROFILE_CACHE.get(key);
    const volcanic = VOLCANIC_VERSION >= 2 ? volcanicProfile(index, seed) : null;
    const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandProfile(index, seed) : null;
    const environmentBiome = volcanic?.eligible ? 'volcanic' : rare?.eligible ? 'mysterious' : island.biome;
    const base = BIOME_CORE?.getProfile ? BIOME_CORE.getProfile(environmentBiome) : null;
    if (!base) return null;
    const vegetation = base.vegetation || {}, climate = base.climate || {}, soil = base.soil || {};
    const density = plantClamp(.18 + (vegetation.understoryDensity || .35) * .42 + (vegetation.grassDensity || .35) * .40, .20, .92);
    const slopeTolerance = plantClamp(base.terrain?.slopeTolerance ?? .68, .32, .96);
    const result = Object.freeze({ version: PLANT_GROUND_COVER_VERSION, island: index, biome: environmentBiome,
      baseBiome: island.biome, theme: rare?.eligible ? rare.theme : null,
      moisture: plantClamp(climate.moisture ?? .5), rainfall: plantClamp(climate.rainfall ?? .45),
      fertility: plantClamp(soil.fertility ?? .45), waterRetention: plantClamp(soil.waterRetention ?? .45),
      salinity: plantClamp(soil.salinity ?? .2), wind: plantClamp(base.weather?.wind ?? .4),
      grassDensity: plantClamp(vegetation.grassDensity ?? .4), understoryDensity: plantClamp(vegetation.understoryDensity ?? .4),
      density, slopeTolerance, soilType: soil.topsoil || 'mixed-loam',
      species: PLANT_GROUND_COVER_SPECIES[environmentBiome] || PLANT_GROUND_COVER_SPECIES.tropical,
      coarseCap: 58, normalCap: 172 });
    return cacheSet(PLANT_GROUND_COVER_PROFILE_CACHE, key, result, 256);
  }
  function plantGroundCoverSample(index, x, z, seed = DEFAULT_SEED) {
    if (PLANT_GROUND_COVER_VERSION < 2 || ![x, z].every(Number.isFinite) || !isLand(index, x, z, seed) || isLake(index, x, z, seed)) return null;
    const cellX = Math.floor(x / 4), cellZ = Math.floor(z / 4);
    const key = `${Number(seed) >>> 0}:${index}:${cellX}:${cellZ}:p${PLANT_GROUND_COVER_VERSION}`;
    if (PLANT_GROUND_COVER_SAMPLE_CACHE.has(key)) return PLANT_GROUND_COVER_SAMPLE_CACHE.get(key);
    const sampleX = (cellX + .5) * 4, sampleZ = (cellZ + .5) * 4;
    if (!isLand(index, sampleX, sampleZ, seed) || isLake(index, sampleX, sampleZ, seed)) return null;
    const profile = plantGroundCoverProfile(index, seed), island = getIsland(index, seed);
    if (!profile || !island) return null;
    const field = BIOME_VERSION >= 2 ? biomeFieldSample(index, sampleX, sampleZ, seed) : null;
    const localBiome = field?.primaryBiome || profile.biome;
    const noise = NOISE?.sample ? NOISE.sample(sampleX, sampleZ, deriveIslandSeed(seed, index, 0xF1193A93), localBiome) : null;
    const moisture = plantClamp((field?.moisture ?? profile.moisture) * .64 + (noise?.moisture ?? profile.moisture) * .36);
    const fertility = plantClamp(field?.fertility ?? profile.fertility);
    const slope = plantClamp(noise?.slope ?? 0);
    const windExposure = plantClamp(field?.windExposure ?? profile.wind);
    const radial = Math.hypot(sampleX, sampleZ) / Math.max(1, coastRadius(index, Math.atan2(sampleZ, sampleX), seed));
    const beach = BEACH_VERSION >= 2 ? beachSample(index, sampleX, sampleZ, seed) : null;
    const wetland = MANGROVE_SWAMP_VERSION >= 2 && island.biome === 'mangrove' ? wetlandSample(index, sampleX, sampleZ, seed) : null;
    const mountain = MOUNTAIN_VERSION >= 2 && (island.biome === 'rocky' || island.biome === 'cold') ? mountainSample(index, sampleX, sampleZ, seed, slope) : null;
    const volcano = VOLCANIC_VERSION >= 2 ? volcanicSample(index, sampleX, sampleZ, seed) : null;
    const rare = RARE_ISLAND_VERSION >= 2 ? rareIslandSample(index, sampleX, sampleZ, seed) : null;
    let habitat = 'inland', substrate = profile.soilType, speciesPool = profile.species;
    if (rare?.biome === 'mysterious') {
      habitat = rare.zone;
      speciesPool = rare.theme === 'crystal-garden' ? ['luminous-moss', 'ancient-fern', 'moss-carpet'] : ['ancient-fern', 'luminous-moss', 'wildflower', 'leaf-litter'];
      substrate = rare.zone === 'crystal-basin' ? 'silica-rich-loam' : 'ancient-humus';
    } else if (volcano?.active) {
      habitat = volcano.zone || 'volcanic-slope';
      speciesPool = volcano.zone === 'ash-field' ? ['ash-grass', 'basalt-lichen', 'dry-scrub'] : ['basalt-lichen', 'succulent', 'dry-scrub'];
      substrate = volcano.zone === 'ash-field' ? 'volcanic-ash' : 'basaltic-regolith';
    } else if (wetland) {
      habitat = wetland.zone;
      speciesPool = wetland.zone.includes('channel') || wetland.zone.includes('mudflat') ? ['reed-clump', 'wetland-fern', 'moss-carpet'] : ['wetland-fern', 'marsh-broadleaf', 'moss-carpet'];
      substrate = wetland.substrate;
    } else if (beach && ['wet-sand', 'dry-sand', 'dune', 'cliff-edge'].includes(beach.zone)) {
      habitat = beach.zone;
      speciesPool = beach.zone === 'dune' ? ['coastal-vine', 'salt-grass', 'grass-tuft'] : ['coastal-vine', 'salt-grass', 'wildflower'];
      substrate = beach.zone === 'wet-sand' ? 'wet-coastal-sand' : 'coastal-sand';
    } else if (mountain?.active) {
      habitat = mountain.vegetationBand;
      speciesPool = mountain.surface === 'exposed-rock' ? ['rock-lichen', 'alpine-tuft'] : ['alpine-tuft', 'low-shrub', 'moss-carpet'];
      substrate = mountain.surface;
    } else if (moisture > .78) {
      habitat = 'moist-understory';
      speciesPool = ['fern-clump', 'moss-carpet', 'broadleaf-clump', 'leaf-litter'];
    } else if (fertility < .30 || moisture < .26) {
      habitat = 'dry-open-ground';
      speciesPool = ['succulent', 'dry-scrub', 'grass-tuft', 'rock-lichen'];
    } else if (slope > .66) {
      habitat = 'rocky-ground';
      speciesPool = ['rock-lichen', 'low-shrub', 'alpine-tuft'];
    } else if (fertility > .72) {
      habitat = 'fertile-meadow';
      speciesPool = ['wildflower', 'fern-clump', 'grass-tuft', 'broadleaf-clump'];
    }
    const result = Object.freeze({ version: PLANT_GROUND_COVER_VERSION, index, x: Number(sampleX.toFixed(3)), z: Number(sampleZ.toFixed(3)),
      biome: profile.biome, baseBiome: profile.baseBiome, habitat, substrate, speciesPool: Object.freeze(speciesPool.slice()),
      moisture: Number(moisture.toFixed(3)), fertility: Number(fertility.toFixed(3)), slope: Number(slope.toFixed(3)),
      windExposure: Number(windExposure.toFixed(3)), soilType: profile.soilType,
      coastalDistance: Number(radial.toFixed(3)), tint: PLANT_GROUND_COVER_PALETTE[speciesPool[0]] || 0x5c9149,
      decorativeOnly: true, harvestable: false });
    return cacheSet(PLANT_GROUND_COVER_SAMPLE_CACHE, key, result, 1536);
  }
  function plantGroundCoverLayout(index, seed = DEFAULT_SEED, options = {}) {
    const island = getIsland(index, seed), profile = plantGroundCoverProfile(index, seed);
    const coarse = !!options.coarse;
    const empty = () => Object.freeze({ version: PLANT_GROUND_COVER_VERSION, island: index, eligible: false,
      biome: island?.biome || null, profile: profile || null, instances: Object.freeze([]),
      counts: Object.freeze({ total: 0, grass: 0, fern: 0, flowers: 0, reeds: 0, moss: 0, scrub: 0 }) });
    if (PLANT_GROUND_COVER_VERSION < 2 || !island || !profile) return empty();
    const cacheKey = `${Number(seed) >>> 0}:${index}:pv${PLANT_GROUND_COVER_VERSION}:c${coarse ? 1 : 0}`;
    if (PLANT_GROUND_COVER_LAYOUT_CACHE.has(cacheKey)) return PLANT_GROUND_COVER_LAYOUT_CACHE.get(cacheKey);
    const area = landAreaEstimate(index, seed);
    const cap = coarse ? profile.coarseCap : profile.normalCap;
    const minimum = coarse ? 20 : 44;
    const density = coarse ? .00047 : .00118;
    const target = Math.max(Math.min(cap, minimum), Math.min(cap, Math.round(area * density * profile.density)));
    const random = rng(deriveIslandSeed(seed, index, 0xF1193A93));
    const instances = [], counts = { total: 0, grass: 0, fern: 0, flowers: 0, reeds: 0, moss: 0, scrub: 0 };
    const speciesClass = species => /grass|salt-grass|alpine-tuft|ash-grass|reed/.test(species) ? 'grass'
      : /fern|broadleaf/.test(species) ? 'fern'
        : /wildflower/.test(species) ? 'flowers'
          : /moss|lichen|leaf-litter|dry-litter/.test(species) ? 'moss'
            : /succulent|scrub|shrub/.test(species) ? 'scrub' : 'grass';
    const maxAttempts = target * 42;
    for (let attempt = 0; instances.length < target && attempt < maxAttempts; attempt++) {
      const angle = random() * Math.PI * 2;
      const coast = coastRadius(index, angle, seed) * .972;
      const radial = coast * (.12 + Math.sqrt(random()) * .80);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (!isLand(index, x, z, seed) || isLake(index, x, z, seed)) continue;
      if (island.worldLayer === 'large-procedural' && villageClearance(index, x, z, 1.25, seed)) continue;
      const sample = plantGroundCoverSample(index, x, z, seed);
      if (!sample) continue;
      const slopeLimit = .30 + profile.slopeTolerance * .78;
      if (sample.slope > slopeLimit && !['rocky-ground', 'alpine-scrub', 'exposed-rock'].includes(sample.habitat)) continue;
      const suitability = plantClamp(.52 + sample.moisture * .18 + sample.fertility * .18 - sample.slope * .18, .22, .94);
      if (random() > suitability) continue;
      const pool = sample.speciesPool.length ? sample.speciesPool : profile.species;
      const speciesIndex = Math.floor(random() * pool.length) % pool.length;
      const species = pool[speciesIndex];
      const scaleBase = /moss|lichen|leaf-litter/.test(species) ? .68 : /fern|broadleaf/.test(species) ? .72 : .46;
      const scale = scaleBase + random() * (coarse ? .62 : .92);
      const tintBase = PLANT_GROUND_COVER_PALETTE[species] || sample.tint || 0x5c9149;
      const shade = .86 + random() * .28;
      const tint = [((tintBase >> 16) & 255), ((tintBase >> 8) & 255), (tintBase & 255)]
        .map(channel => Math.max(0, Math.min(255, Math.round(channel * shade))));
      const row = Object.freeze({ slot: instances.length, x: Number(x.toFixed(3)), z: Number(z.toFixed(3)),
        y: Number((terrainHeightBase(index, x, z, seed) + .035).toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), tiltX: Number(((random() - .5) * Math.min(.36, sample.slope * .26)).toFixed(4)),
        tiltZ: Number(((random() - .5) * Math.min(.36, sample.slope * .26)).toFixed(4)),
        scale: Number(scale.toFixed(3)), species, family: speciesClass(species), habitat: sample.habitat,
        substrate: sample.substrate, moisture: sample.moisture, fertility: sample.fertility,
        wind: Number((sample.windExposure * (.65 + random() * .35)).toFixed(3)), tint: (tint[0] << 16) | (tint[1] << 8) | tint[2],
        decorativeOnly: true, harvestable: false });
      instances.push(row); counts.total++; counts[row.family]++;
    }
    const result = Object.freeze({ version: PLANT_GROUND_COVER_VERSION, island: index, eligible: true,
      biome: profile.biome, baseBiome: profile.baseBiome, profile, instances: Object.freeze(instances), counts: Object.freeze(counts),
      budget: Object.freeze({ coarse, target, cap, generated: instances.length, attempts: maxAttempts }) });
    return cacheSet(PLANT_GROUND_COVER_LAYOUT_CACHE, cacheKey, result, 96);
  }

  function floraLayout(index, seed = DEFAULT_SEED) {
    const island = getIsland(index, seed);
    if (!island) return [];
    const random = rng(deriveIslandSeed(seed, index, 0x165667b1));
    const pool = FLORA_BY_BIOME[island.biome] || FLORA_BY_BIOME.tropical;
    const architecture = BIOME_VERSION >= 2 ? BIOME_CORE.getProfile(island.biome) : null;
    const floraDensityScale = architecture ? (.00044 + architecture.vegetation.grassDensity * .00022) / .00056 : 1;
    const count = Math.max(36, Math.round(landAreaEstimate(index, seed) * 0.00056 * floraDensityScale)), rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 12; attempt++) {
      const angle = random() * Math.PI * 2, radius = coastRadius(index, angle, seed) * (0.16 + Math.sqrt(random()) * 0.70);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed)) continue;
      const habitat = NOISE && NOISE.sample ? NOISE.sample(x, z, deriveIslandSeed(seed, index, 0x165667b1), island.biome) : null;
      if (habitat && random() > (0.62 + habitat.density * 0.38)) continue;
      let type = pool[Math.floor(random() * pool.length)];
      if (BIOME_BLEND_VERSION >= 2) {
        const blend = biomeBlendSample(index, x, z, seed);
        const secondaryPool = blend?.secondaryBiome ? FLORA_BY_BIOME[blend.secondaryBiome] : null;
        const blendPick = hashSeed(deriveIslandSeed(seed, index, (0xF1191F10 ^ Math.imul(rows.length + 1, 0x9e3779b1)) >>> 0));
        if (secondaryPool?.length && blend.weight > .16 && blendPick / 0xffffffff < blend.weight * .42) type = secondaryPool[hashSeed(blendPick ^ 0x51ed270b) % secondaryPool.length];
      }
      if (rows.length === 0 && pool.includes('poison')) type = 'poison';
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(3)),
        type, scale: Number((0.58 + random() * 0.95).toFixed(3)), yaw: Number((random() * Math.PI * 2).toFixed(5)),
        y: terrainHeightBase(index, x, z, seed),
        ...(island.worldLayer === 'large-procedural' ? { villageBlocked: villageClearance(index, x, z, 2.2, seed) } : {}) }));
    }
    // Append new undergrowth after every legacy plant slot so saved gather IDs stay stable.
    rows.push(...shrubLayout(index, seed));
    if (TROPICAL_VERSION >= 2 && island.biome === 'tropical') rows.push(...tropicalUnderstoryLayout(index, seed));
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
  const api = Object.freeze({ DEFAULT_SEED, WORLD_ID, SHAPE_VERSION, TERRAIN_VERSION, COAST_VERSION, BEACH_VERSION, GEOLOGY_VERSION, ENVIRONMENTAL_PROPS_VERSION, BIOME_VERSION, TROPICAL_VERSION, DENSE_JUNGLE_VERSION, MOUNTAIN_VERSION, MANGROVE_SWAMP_VERSION, VOLCANIC_VERSION, RARE_ISLAND_VERSION, BIOME_BLEND_VERSION, TREE_GENERATION_VERSION, PLANT_GROUND_COVER_VERSION, RESOURCE_DISTRIBUTION_VERSION, islandIdentity, LAND_FORMS, MAX_STORED_TREE_CUTS, WORLD_DISTANCE_SCALE, ROUTE_SPACING_SCALE, ISLAND_RADIUS_SCALE, ACTIVE_ISLAND_COUNT, BASE_STORY, STORY, BIOMES, LAKES, EXTRA_DISTANCE, EXTRA_NAMES, EXTRA_BIOMES, TREES_BY_BIOME, TREE_ASSET_POOLS, baseTreeCount,
    INFINITE_CELL_SIZE, INFINITE_ID_BASE, INFINITE_START_CELL, INFINITE_OCCUPANCY, INFINITE_MAX_CELL, INFINITE_WORLD_LIMIT,
    WORLD_CELL_ID_BASE, WORLD_LARGE_CELL_ID_BASE, WORLD_CELL_COORD_LIMIT, WORLD_MIN_RADIUS,
    LARGE_ISLAND_OCCUPANCY, LARGE_ISLAND_MIN_RADIUS, LARGE_ISLAND_MAX_RADIUS,
    pairWorldCell, unpairWorldCell, pairLargeWorldCell, unpairLargeWorldCell,
    infiniteIslandForWorldCell, largeIslandForWorldCell, nearbyWorldIslands,
    generateExtras, allIslands, getIsland, pairCell, unpairCell, infiniteIslandForCell, nearbyInfiniteIslands, radii, islandShape, coastRadius, useSceneryTerrain, sceneryFor, coastlineLayout, landAreaEstimate, totalTreeCount, dockClearance, dockingProgress, migrateStory, legacyRadii, landscapeLayout, lakeInfo, isLake, naturalLakeLayout, waterwayLayout, riverSample, isRiver, caveLayout, coastProfile, beachProfile, beachSample, beachLayout, biomeTransitionLayout, biomeTransition, biomeBlendLayout, biomeBlendSample, biomeArchitectureProfile, biomeFieldSample, tropicalHabitatLayout, tropicalUnderstoryLayout, denseJungleLayout, mountainProfile, mountainLayout, mountainSample, mountainReliefAt, mangroveWetlandProfile, mangroveWetlandLayout, wetlandSample, volcanicProfile, volcanicLayout, volcanicSample, volcanicReliefAt, rareIslandProfile, rareIslandLayout, rareIslandSample, riverSurfaceHeight, terrainHeight, terrainHeightBase, terrainHeightfield, sampleTerrainHeightfield, terrainSample, geologyProfile, geologySample, geologyDepositLayout, geologyPotential, sampleModelHeight, isLand, villageClearance, villageSegmentClearance, cacheOffsets, cacheReward, treeCount, treeLayout, treeGenerationLayout, treeSpeciesProfile, treeGrowthProfile, treeStructureLayout, rockLayout, floraLayout, shrubLayout, environmentalPropsProfile, environmentalPropsLayout, plantGroundCoverProfile, plantGroundCoverLayout, plantGroundCoverSample, PLANT_GROUND_COVER_SPECIES, FLORA_BY_BIOME, SHRUB_DENSITY_BY_BIOME, HABITAT_ECOSYSTEM, ecosystemProfile, ISLAND_SIZE_THRESHOLDS, islandSize, isVillageEligible, routeOrder, adjacentIslands, withinTravelWindow, hashSeed, deriveIslandSeed, modelShapeFactors, deformModelPoint });
  root.RAFT_OPEN_WORLD_GENERATOR = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
