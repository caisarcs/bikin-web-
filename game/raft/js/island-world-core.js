/* F8: deterministic archipelago layout and server-authoritative supply caches.
 * Pure JavaScript: safe to load in a browser and require() on the server.
 */
(function (root) {
  'use strict';

  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const MODEL_HEIGHTMAPS = root.RAFT_ISLAND_MODEL_HEIGHTMAPS || (typeof module === 'object' && module.exports ? require('./island-model-heightmaps.js') : null);
  const DEFAULT_SEED = 0x5a17f8;
  const ALL_ISLANDS_CACHE = new Map();
  const LANDSCAPE_CACHE = new Map();
  const WORLD_DISTANCE_SCALE = 5;
  const ROUTE_SPACING_SCALE = 1.6;
  // First gameplay phase exposes five islands; the complete 16-island catalogue remains available for later expansion.
  const ACTIVE_ISLAND_COUNT = 5;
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
  // Distance from the route centerline to the near shoreline of the island.
  // The lateral offset matters: a diagonal approach reaches the beach earlier.
  function dockClearance(index, lateralOffset = 0, buffer = 8, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island || !Number.isFinite(lateralOffset)) return null;
    const radius = island.radius * 0.985;
    const lateral = Math.abs(lateralOffset);
    if (lateral >= radius) return null;
    const safeBuffer = Number.isFinite(buffer) ? Math.max(0, Math.min(80, buffer)) : 8;
    return Math.sqrt(Math.max(0, radius * radius - lateral * lateral)) + safeBuffer;
  }
  function dockingProgress(index, lateralOffset = 0, buffer = 8, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index], clearance = dockClearance(index, lateralOffset, buffer, seed);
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
    const definition = LAKES[index], island = allIslands(seed)[index];
    if (!definition || !island) return null;
    const map = MODEL_HEIGHTMAPS && MODEL_HEIGHTMAPS[index];
    return Object.freeze({ index, radius: island.radius * definition.radiusRatio, maskRadius: island.radius * definition.maskRatio,
      waterRadius: island.radius * definition.waterRadiusRatio, cutRadius: map ? map.maxRadius * definition.cutRatio : definition.cutRatio,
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
    const island = allIslands(seed)[index];
    if (!island) return null;
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x6d2b79f5) ^ 0xA17A4D);
    const count = 2 + (index % 3);
    let peaks;
    if (MODEL_HEIGHTMAPS && MODEL_HEIGHTMAPS[index]) {
      // Pick high points from the imported terrain rather than inventing mountain positions.
      const map = MODEL_HEIGHTMAPS[index], grid = map.grid | 0, scale = island.radius / map.maxRadius;
      const candidates = [];
      for (let gz = 2; gz < grid - 2; gz += 2) for (let gx = 2; gx < grid - 2; gx += 2) {
        const raw = map.height[gz * grid + gx];
        if (!Number.isFinite(raw)) continue;
        const sourceX = ((gx / (grid - 1)) * 2 - 1) * map.maxRadius;
        const sourceZ = ((gz / (grid - 1)) * 2 - 1) * map.maxRadius;
        const transformed = deformModelPoint(index, sourceX, raw, sourceZ, map.seaLevel);
        const x = transformed.x * scale, z = transformed.z * scale;
        // Use the same inverse-mapped sample used by collision and vegetation.
        // This prevents texture mountain centres from drifting away from the mesh.
        const height = sampleModelHeight(index, x, z, seed);
        if (height === null || height < island.radius * .025 || Math.hypot(x, z) > island.radius * .78) continue;
        candidates.push({ x, z, height });
      }
      candidates.sort((a, b) => b.height - a.height);
      const selected = [];
      for (const spacing of [.22, .15, .1]) {
        for (const candidate of candidates) {
          if (selected.length >= count) break;
          if (selected.every(point => Math.hypot(point.x - candidate.x, point.z - candidate.z) >= island.radius * spacing)) selected.push(candidate);
        }
        if (selected.length >= count) break;
      }
      if (selected.length) {
        while (selected.length < count) selected.push(selected[selected.length % selected.length]);
        peaks = selected.slice(0, count).map((point, slot) => Object.freeze({
          x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
          height: Number(point.height.toFixed(3)), width: Number((island.radius * (0.1 + random() * .045)).toFixed(3)),
          kind: slot % 3 === 0 ? 'summit' : slot % 3 === 1 ? 'ridge' : 'crag'
        }));
      }
    }
    if (!peaks) peaks = Array.from({ length: count }, (_, slot) => {
      const angle = random() * Math.PI * 2;
      const radial = island.radius * (0.25 + random() * 0.22);
      return Object.freeze({ x: Number((Math.cos(angle) * radial).toFixed(3)), z: Number((Math.sin(angle) * radial).toFixed(3)),
        height: Number((island.radius * (0.17 + random() * 0.13)).toFixed(3)),
        width: Number((island.radius * (0.13 + random() * 0.075)).toFixed(3)),
        kind: slot % 3 === 0 ? 'summit' : slot % 3 === 1 ? 'ridge' : 'crag' });
    });
    const waterfalls = Array.from({ length: 1 + index % 3 }, (_, slot) => {
      const peak = peaks[slot % peaks.length];
      const angle = Math.atan2(peak.z, peak.x) + (random() - .5) * .4;
      let topRadius = island.radius * (0.64 + random() * 0.09);
      if (MODEL_HEIGHTMAPS && MODEL_HEIGHTMAPS[index]) {
        const peakHeight = terrainHeight(index, peak.x, peak.z, seed);
        for (const ratio of [.72, .67, .62, .57, .52, .47, .42]) {
          const testRadius = island.radius * ratio;
          const tx = Math.cos(angle) * testRadius, tz = Math.sin(angle) * testRadius;
          const testHeight = sampleModelHeight(index, tx, tz, seed);
          if (testHeight !== null && testHeight < peakHeight - island.radius * .035) { topRadius = testRadius; break; }
          if (testHeight !== null) topRadius = testRadius;
        }
      }
      return Object.freeze({ angle: Number(angle.toFixed(5)), radius: Number(topRadius.toFixed(3)),
        width: Number((island.radius * (0.026 + random() * .022)).toFixed(3)),
        fall: Number((island.radius * (0.075 + random() * .045)).toFixed(3)) });
    });
    const buildings = 5 + index % 5;
    const ruins = 7 + index % 7;
    const villagers = 4 + index % 4;
    const lake = lakeInfo(index, seed);
    const settlementRadius = index === 0 && lake ? island.radius * .15 : island.radius * (0.11 + (index % 3) * 0.018);
    const pickSettlementPoint = (baseAngle, minRadius, maxRadius, minHeight) => {
      for (let attempt = 0; attempt < 80; attempt++) {
        const angle = baseAngle + (random() - .5) * .72;
        const radius = minRadius + random() * (maxRadius - minRadius);
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (!lake || (isLand(index, x, z, seed) && terrainHeight(index, x, z, seed) >= minHeight)) return { x, z };
      }
      // Deterministic fallback for model changes: sample the outer settlement ring.
      for (let step = 0; step < 144; step++) {
        const angle = baseAngle + step * Math.PI * 2 / 144;
        const radius = minRadius + (maxRadius - minRadius) * ((step % 12) / 11);
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        if (isLand(index, x, z, seed) && terrainHeight(index, x, z, seed) >= minHeight) return { x, z };
      }
      return { x: Math.cos(baseAngle) * maxRadius, z: Math.sin(baseAngle) * maxRadius };
    };
    const settlement = Array.from({ length: buildings }, (_, slot) => {
      const angle = (slot / buildings) * Math.PI * 2 + random() * .36;
      const point = lake ? pickSettlementPoint(angle, lake.maskRadius + 8, lake.maskRadius + 28, 3.2)
        : (() => { const radius = settlementRadius * (0.52 + random() * .48); return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }; })();
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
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
      const point = lake ? pickSettlementPoint(angle, lake.maskRadius + 4, lake.maskRadius + 30, 2.8)
        : (() => { const radius = settlementRadius * (0.28 + random() * .92); return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }; })();
      return Object.freeze({ x: Number(point.x.toFixed(3)), z: Number(point.z.toFixed(3)),
        yaw: Number((random() * Math.PI * 2).toFixed(5)), role: slot % 3 === 0 ? 'scout' : slot % 3 === 1 ? 'gatherer' : 'builder' });
    });
    const result = Object.freeze({ peaks: Object.freeze(peaks), waterfalls: Object.freeze(waterfalls),
      buildings: Object.freeze(settlement), ruins: Object.freeze(ruinSites), people: Object.freeze(people),
      settlementRadius: Number(settlementRadius.toFixed(3)), treeClearRadius: Number((island.radius * .22).toFixed(3)) });
    LANDSCAPE_CACHE.set(cacheKey, result);
    return result;
  }
  function sampleModelHeight(index, x, z, seed = DEFAULT_SEED) {
    if (isLake(index, x, z, seed)) return null;
    const map = MODEL_HEIGHTMAPS && MODEL_HEIGHTMAPS[index];
    const island = allIslands(seed)[index];
    if (!map || !island || !Array.isArray(map.height) || !Number.isFinite(map.maxRadius) || map.maxRadius <= 0) return null;
    const size = map.grid | 0;
    if (size < 2 || map.height.length !== size * size) return null;
    const worldScale = island.radius / map.maxRadius;
    // Heightmaps describe the source GLB before its biome deformation. Invert the
    // same X/Z transform used by island-model-loader so gameplay placement samples
    // the exact visible terrain instead of the pre-deformed source coordinates.
    let mx = x / worldScale, mz = z / worldScale, heightScale = 1;
    // Solve the small angular warp iteratively; a few more iterations keep the
    // sampled surface aligned with the actual GLB on asymmetric mountain slopes.
    for (let iteration = 0; iteration < 12; iteration++) {
      const factors = modelShapeFactors(index, Math.atan2(mz, mx));
      heightScale = factors.heightScale;
      mx = (x / worldScale) / factors.fx;
      mz = (z / worldScale) / factors.fz;
    }
    heightScale = modelShapeFactors(index, Math.atan2(mz, mx)).heightScale;
    const gx = (mx + map.maxRadius) / (2 * map.maxRadius) * (size - 1);
    const gz = (mz + map.maxRadius) / (2 * map.maxRadius) * (size - 1);
    if (gx < 0 || gz < 0 || gx > size - 1 || gz > size - 1) return null;
    const x0 = Math.floor(gx), z0 = Math.floor(gz), x1 = Math.min(size - 1, x0 + 1), z1 = Math.min(size - 1, z0 + 1);
    const fx = gx - x0, fz = gz - z0;
    const samples = [map.height[z0 * size + x0], map.height[z0 * size + x1], map.height[z1 * size + x0], map.height[z1 * size + x1]];
    if (samples.every(Number.isFinite)) {
      const top = samples[0] * (1 - fx) + samples[1] * fx;
      const bottom = samples[2] * (1 - fx) + samples[3] * fx;
      return Number(((top * (1 - fz) + bottom * fz - map.seaLevel) * worldScale * heightScale).toFixed(3));
    }
    // At the shoreline, use a nearby covered sample rather than inventing land over open water.
    let nearest = null, best = Infinity;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const ix = x0 + dx, iz = z0 + dz;
      if (ix < 0 || iz < 0 || ix >= size || iz >= size) continue;
      const value = map.height[iz * size + ix];
      if (!Number.isFinite(value)) continue;
      const d = (ix - gx) * (ix - gx) + (iz - gz) * (iz - gz);
      if (d < best) { best = d; nearest = value; }
    }
    return nearest === null || best > 1.6 ? null : Number(((nearest - map.seaLevel) * worldScale * heightScale).toFixed(3));
  }
  function isLand(index, x, z, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island || !Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) > island.radius * 1.01) return false;
    const lake = lakeInfo(index, seed);
    if (lake && Math.hypot(x, z) <= lake.maskRadius) return false;
    if (!MODEL_HEIGHTMAPS || !MODEL_HEIGHTMAPS[index]) return true;
    return sampleModelHeight(index, x, z, seed) !== null;
  }
  function terrainHeight(index, x, z, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island || !Number.isFinite(x) || !Number.isFinite(z)) return 1.62;
    const lake = lakeInfo(index, seed);
    if (lake && Math.hypot(x, z) <= lake.radius) return lake.surfaceY;
    const modelHeight = sampleModelHeight(index, x, z, seed);
    if (modelHeight !== null) return modelHeight;
    const radius = Math.hypot(x, z), r = radius / island.radius;
    const layout = landscapeLayout(index, seed);
    let height = 1.62 + island.radius * .115 * (1 - smoothstep(.24, .94, r)) + island.radius * .012 * Math.exp(-Math.pow(radius / (island.radius * .42), 2));
    for (const peak of layout.peaks) {
      const d = Math.hypot(x - peak.x, z - peak.z);
      const t = d / peak.width;
      height += peak.height * Math.exp(-.5 * t * t);
    }
    height += island.radius * .008 * (Math.sin(x * .017 + index) + Math.cos(z * .014 - index * .7));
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
  function treeCount(index) { return Number.isInteger(index) && index >= 0 && index < 16 ? (72 + index % 15) * 2 : 0; }
  function treeLayout(index, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x27d4eb2d));
    const count = treeCount(index), pool = TREES_BY_BIOME[island.biome] || TREES_BY_BIOME.tropical, rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 48; attempt++) {
      // Hindari tepi pantai yang sangat rendah. Titik akar juga diperiksa terhadap
      // perubahan elevasi lokal agar batang tidak tertanam pada lereng curam.
      const angle = random() * Math.PI * 2, radius = island.radius * (0.24 + Math.sqrt(random()) * 0.52);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed)) continue;
      const groundY = terrainHeight(index, x, z, seed);
      let normalX = 0, normalY = 1, normalZ = 0;
      if (MODEL_HEIGHTMAPS && MODEL_HEIGHTMAPS[index]) {
        if (groundY < 3.5) continue;
        const map = MODEL_HEIGHTMAPS[index];
        const worldCell = 2 * island.radius / Math.max(1, (map.grid | 0) - 1);
        const step = Math.max(1.25, worldCell * 1.15);
        const left = sampleModelHeight(index, x - step, z, seed), right = sampleModelHeight(index, x + step, z, seed);
        const back = sampleModelHeight(index, x, z - step, seed), front = sampleModelHeight(index, x, z + step, seed);
        if ([left, right, back, front].some(value => value === null)) continue;
        const slopeX = (right - left) / (2 * step), slopeZ = (front - back) / (2 * step);
        if (Math.hypot(slopeX, slopeZ) > 0.72) continue;
        const invNormal = 1 / Math.hypot(slopeX, 1, slopeZ);
        normalX = -slopeX * invNormal; normalY = invNormal; normalZ = -slopeZ * invNormal;
      }
      const treeHeight = 6.4 + random() * 7.4, treeScale = 0.78 + random() * 0.92;
      rows.push(Object.freeze({ angle: Number(angle.toFixed(6)), radius: Number(radius.toFixed(4)), groundY: Number(groundY.toFixed(4)),
        normalX: Number(normalX.toFixed(5)), normalY: Number(normalY.toFixed(5)), normalZ: Number(normalZ.toFixed(5)),
        height: Number(treeHeight.toFixed(4)), scale: Number(treeScale.toFixed(4)),
        species: pool[Math.floor(random() * pool.length)] }));
    }
    return rows;
  }
  function rockLayout(index, radius, seed = DEFAULT_SEED) {
    const island = allIslands(seed)[index];
    if (!island) return [];
    const r = Number.isFinite(radius) ? Math.max(8, radius) : island.radius;
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x165667b1) ^ 0x52C0A11);
    const count = 52 + index % 17, rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 12; attempt++) {
      const angle = random() * Math.PI * 2, radial = r * (0.48 + Math.sqrt(random()) * 0.46);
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
    const island = allIslands(seed)[index];
    if (!island) return [];
    const random = rng((Number(seed) >>> 0) ^ Math.imul(index + 1, 0x165667b1));
    const pool = FLORA_BY_BIOME[island.biome] || FLORA_BY_BIOME.tropical;
    const count = 98 + (index % 21), rows = [];
    for (let attempt = 0; rows.length < count && attempt < count * 12; attempt++) {
      const angle = random() * Math.PI * 2, radius = island.radius * (0.2 + Math.sqrt(random()) * 0.66);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!isLand(index, x, z, seed)) continue;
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
    const island = allIslands(seed)[index];
    return !!island && Number.isFinite(distance) && Number.isFinite(margin) && margin >= 0
      && Math.abs(distance - island.distance) <= island.radius + margin;
  }
  const api = Object.freeze({ DEFAULT_SEED, WORLD_DISTANCE_SCALE, ROUTE_SPACING_SCALE, ISLAND_RADIUS_SCALE, ACTIVE_ISLAND_COUNT, BASE_STORY, STORY, BIOMES, LAKES, EXTRA_DISTANCE, EXTRA_NAMES, EXTRA_BIOMES, TREES_BY_BIOME,
    generateExtras, allIslands, radii, dockClearance, dockingProgress, migrateStory, legacyRadii, landscapeLayout, lakeInfo, isLake, terrainHeight, sampleModelHeight, isLand, cacheOffsets, cacheReward, treeCount, treeLayout, rockLayout, floraLayout, FLORA_BY_BIOME, routeOrder, adjacentIslands, withinTravelWindow, hashSeed, modelShapeFactors, deformModelPoint });
  root.RAFT_ISLAND_WORLD = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
