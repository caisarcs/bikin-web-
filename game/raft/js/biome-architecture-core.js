/* F11.84 Biome Architecture — shared deterministic profiles for terrain, ecology and environment. */
(function (root) {
  'use strict';

  const BIOME_ARCHITECTURE_VERSION = 2;
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const smooth = value => value * value * (3 - 2 * value);
  const mix = (a, b, weight) => a + (b - a) * clamp(weight);
  const hash2 = (x, z, seed) => {
    let h = (Math.imul(x | 0, 0x1f1f1f1f) ^ Math.imul(z | 0, 0x5f356495) ^ (seed >>> 0)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  function valueNoise(x, z, seed) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(x - ix), fz = smooth(z - iz);
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return mix(mix(a, b, fx), mix(c, d, fx), fz);
  }
  function fbm(x, z, seed, octaves = 3) {
    let total = 0, amplitude = .5, norm = 0;
    for (let octave = 0; octave < octaves; octave++) {
      total += valueNoise(x, z, (seed + octave * 1013) >>> 0) * amplitude;
      norm += amplitude; amplitude *= .5; x *= 2.03; z *= 2.03;
    }
    return norm ? total / norm : .5;
  }
  function deepFreeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    for (const child of Object.values(value)) deepFreeze(child);
    return Object.freeze(value);
  }

  // The nine original biome IDs remain stable. F11.89 adds volcanic as an opt-in
  // profile and F11.90 appends mysterious without reordering the original ten IDs.
  const BIOME_PROFILES = deepFreeze({
    tropical: {
      id: 'tropical', name: 'Tropis', family: 'humid-coastal',
      climate: { temperature: .84, moisture: .66, rainfall: .64, seasonality: .28, variability: .20, scale: .010 },
      terrain: { relief: .62, roughness: .44, erosion: .58, drainage: .62, slopeTolerance: .72 },
      soil: { topsoil: 'humus', subsoil: 'laterite', fertility: .78, porosity: .60, salinity: .18, waterRetention: .63 },
      water: { freshwater: .58, river: .72, wetland: .18, lagoon: .48, runoff: .52 },
      surface: { groundTint: 0x8f9d62, soilTint: 0x8b7050, rockTint: 0x8d8879, leafTint: 0x30954a, shoreTint: 0xd9c18c },
      vegetation: { canopyLayers: 2, canopyDensity: .72, understoryDensity: .62, grassDensity: .62, shrubDensity: .52, treeDensityScale: 1.00, treeForms: ['palm', 'broadleaf'] },
      fauna: { land: .76, shore: .72, air: .78, underwater: .66, diversity: .78, habitats: ['coastal-forest', 'beach', 'shallow-reef'] },
      resources: { wood: .84, fiber: .72, fruit: .88, clay: .32, stone: .40, iron: .22, copper: .25, salt: .28 },
      weather: { rain: .66, storm: .38, wind: .42, fog: .18 }, settlement: { style: 'coastal', suitability: .72 }
    },
    rocky: {
      id: 'rocky', name: 'Karang Batu', family: 'arid-rocky',
      climate: { temperature: .66, moisture: .28, rainfall: .22, seasonality: .54, variability: .26, scale: .016 },
      terrain: { relief: .92, roughness: .82, erosion: .42, drainage: .82, slopeTolerance: .56 },
      soil: { topsoil: 'thin-gravel', subsoil: 'sandy-loam', fertility: .30, porosity: .40, salinity: .26, waterRetention: .26 },
      water: { freshwater: .20, river: .28, wetland: .04, lagoon: .12, runoff: .76 },
      surface: { groundTint: 0x929078, soilTint: 0x9b8064, rockTint: 0x8b8983, leafTint: 0x5c865b, shoreTint: 0xb9a58a },
      vegetation: { canopyLayers: 1, canopyDensity: .24, understoryDensity: .30, grassDensity: .38, shrubDensity: .34, treeDensityScale: .88, treeForms: ['hardwood', 'pine', 'scrub'] },
      fauna: { land: .48, shore: .60, air: .54, underwater: .42, diversity: .48, habitats: ['rock-crevice', 'scrubland', 'rocky-shore'] },
      resources: { wood: .32, fiber: .28, fruit: .20, clay: .44, stone: .94, iron: .72, copper: .76, salt: .32 },
      weather: { rain: .20, storm: .28, wind: .76, fog: .14 }, settlement: { style: 'coastal-rock', suitability: .42 }
    },
    mangrove: {
      id: 'mangrove', name: 'Bakau', family: 'tidal-wetland',
      climate: { temperature: .82, moisture: .94, rainfall: .78, seasonality: .18, variability: .14, scale: .008 },
      terrain: { relief: .22, roughness: .26, erosion: .82, drainage: .18, slopeTolerance: .88 },
      soil: { topsoil: 'organic-mud', subsoil: 'clay-silt', fertility: .86, porosity: .76, salinity: .72, waterRetention: .94 },
      water: { freshwater: .82, river: .92, wetland: .96, lagoon: .74, runoff: .14 },
      surface: { groundTint: 0x667a50, soilTint: 0x625548, rockTint: 0x77746a, leafTint: 0x427a44, shoreTint: 0xb7aa76 },
      vegetation: { canopyLayers: 3, canopyDensity: .86, understoryDensity: .78, grassDensity: .32, shrubDensity: .84, treeDensityScale: 1.04, treeForms: ['mangrove', 'rooted-broadleaf', 'palm'] },
      fauna: { land: .60, shore: .94, air: .74, underwater: .82, diversity: .88, habitats: ['mangrove-root', 'mudflat', 'tidal-channel'] },
      resources: { wood: .76, fiber: .68, fruit: .44, clay: .92, stone: .24, iron: .28, copper: .22, salt: .56 },
      weather: { rain: .80, storm: .52, wind: .28, fog: .48 }, settlement: { style: 'stilt', suitability: .66 }
    },
    coral: {
      id: 'coral', name: 'Laguna Karang', family: 'tropical-reef',
      climate: { temperature: .88, moisture: .58, rainfall: .48, seasonality: .22, variability: .18, scale: .012 },
      terrain: { relief: .18, roughness: .32, erosion: .54, drainage: .70, slopeTolerance: .86 },
      soil: { topsoil: 'coral-sand', subsoil: 'reef-limestone', fertility: .36, porosity: .86, salinity: .88, waterRetention: .20 },
      water: { freshwater: .34, river: .22, wetland: .08, lagoon: .96, runoff: .72 },
      surface: { groundTint: 0xb6ad82, soilTint: 0xd2c49a, rockTint: 0x9f9d8b, leafTint: 0x449b60, shoreTint: 0xe5d0a0 },
      vegetation: { canopyLayers: 1, canopyDensity: .34, understoryDensity: .28, grassDensity: .38, shrubDensity: .30, treeDensityScale: .82, treeForms: ['coastal-palm', 'salt-scrub'] },
      fauna: { land: .34, shore: .88, air: .66, underwater: .96, diversity: .84, habitats: ['reef-flat', 'lagoon', 'coral-garden'] },
      resources: { wood: .30, fiber: .50, fruit: .38, clay: .12, stone: .52, iron: .16, copper: .18, salt: .92 },
      weather: { rain: .46, storm: .48, wind: .58, fog: .10 }, settlement: { style: 'lagoon-dock', suitability: .54 }
    },
    lush: {
      id: 'lush', name: 'Hutan Subur', family: 'humid-rainforest',
      climate: { temperature: .78, moisture: .90, rainfall: .92, seasonality: .16, variability: .14, scale: .009 },
      terrain: { relief: .76, roughness: .64, erosion: .88, drainage: .46, slopeTolerance: .60 },
      soil: { topsoil: 'deep-humus', subsoil: 'weathered-loam', fertility: .94, porosity: .72, salinity: .08, waterRetention: .90 },
      water: { freshwater: .70, river: .80, wetland: .38, lagoon: .24, runoff: .42 },
      surface: { groundTint: 0x526f42, soilTint: 0x6d573f, rockTint: 0x777d6a, leafTint: 0x267e37, shoreTint: 0xd9c18c },
      vegetation: { canopyLayers: 4, canopyDensity: .96, understoryDensity: .94, grassDensity: .42, shrubDensity: .92, treeDensityScale: 1.10, treeForms: ['broadleaf', 'emergent', 'banyan', 'palm'] },
      fauna: { land: .92, shore: .56, air: .92, underwater: .58, diversity: .96, habitats: ['rainforest-canopy', 'understory', 'freshwater-edge'] },
      resources: { wood: .96, fiber: .88, fruit: .82, clay: .66, stone: .56, iron: .30, copper: .28, salt: .08 },
      weather: { rain: .94, storm: .54, wind: .18, fog: .62 }, settlement: { style: 'forest-clearing', suitability: .50 }
    },
    cold: {
      id: 'cold', name: 'Batu Dingin', family: 'cool-subalpine',
      climate: { temperature: .16, moisture: .56, rainfall: .44, seasonality: .82, variability: .24, scale: .018 },
      terrain: { relief: .94, roughness: .78, erosion: .62, drainage: .72, slopeTolerance: .48 },
      soil: { topsoil: 'peat-moss', subsoil: 'glacial-till', fertility: .38, porosity: .54, salinity: .16, waterRetention: .58 },
      water: { freshwater: .62, river: .54, wetland: .28, lagoon: .16, runoff: .60 },
      surface: { groundTint: 0x87958d, soilTint: 0x766f63, rockTint: 0x9ba5a4, leafTint: 0x637e70, shoreTint: 0xc3c9c8 },
      vegetation: { canopyLayers: 2, canopyDensity: .28, understoryDensity: .38, grassDensity: .32, shrubDensity: .30, treeDensityScale: .84, treeForms: ['pine', 'conifer', 'alpine-scrub'] },
      fauna: { land: .52, shore: .48, air: .52, underwater: .46, diversity: .58, habitats: ['conifer-edge', 'rocky-slope', 'cold-shore'] },
      resources: { wood: .38, fiber: .32, fruit: .10, clay: .26, stone: .88, iron: .82, copper: .48, salt: .22 },
      weather: { rain: .42, storm: .56, wind: .86, fog: .44 }, settlement: { style: 'cold-coastal', suitability: .38 }
    },
    wreck: {
      id: 'wreck', name: 'Pantai Bangkai Kapal', family: 'wind-scoured-coastal',
      climate: { temperature: .60, moisture: .36, rainfall: .30, seasonality: .46, variability: .32, scale: .014 },
      terrain: { relief: .48, roughness: .62, erosion: .72, drainage: .76, slopeTolerance: .78 },
      soil: { topsoil: 'sandy-gravel', subsoil: 'coastal-loam', fertility: .34, porosity: .66, salinity: .60, waterRetention: .28 },
      water: { freshwater: .18, river: .18, wetland: .06, lagoon: .18, runoff: .78 },
      surface: { groundTint: 0x958c6f, soilTint: 0x8c765c, rockTint: 0x777a76, leafTint: 0x4c8457, shoreTint: 0xc7b58f },
      vegetation: { canopyLayers: 1, canopyDensity: .22, understoryDensity: .26, grassDensity: .52, shrubDensity: .26, treeDensityScale: .84, treeForms: ['wind-pruned-palm', 'coastal-scrub'] },
      fauna: { land: .34, shore: .74, air: .70, underwater: .38, diversity: .50, habitats: ['wreck-debris', 'wind-swept-grass', 'rock-pool'] },
      resources: { wood: .46, fiber: .38, fruit: .12, clay: .24, stone: .62, iron: .58, copper: .28, salt: .74 },
      weather: { rain: .28, storm: .62, wind: .94, fog: .16 }, settlement: { style: 'salvage-outpost', suitability: .44 }
    },
    urban: {
      id: 'urban', name: 'Pulau Beton', family: 'urban-regrowth',
      climate: { temperature: .62, moisture: .42, rainfall: .34, seasonality: .42, variability: .28, scale: .011 },
      terrain: { relief: .14, roughness: .22, erosion: .18, drainage: .32, slopeTolerance: .94 },
      soil: { topsoil: 'construction-fill', subsoil: 'compacted-silt', fertility: .22, porosity: .26, salinity: .42, waterRetention: .24 },
      water: { freshwater: .14, river: .08, wetland: .04, lagoon: .12, runoff: .88 },
      surface: { groundTint: 0x858b78, soilTint: 0x777669, rockTint: 0x92948d, leafTint: 0x5d8e55, shoreTint: 0xb8b9a8 },
      vegetation: { canopyLayers: 2, canopyDensity: .18, understoryDensity: .48, grassDensity: .44, shrubDensity: .34, treeDensityScale: .76, treeForms: ['urban-regrowth', 'crack-shrub', 'hardwood'] },
      fauna: { land: .38, shore: .36, air: .60, underwater: .24, diversity: .42, habitats: ['building-ruin', 'drain-channel', 'roof-garden'] },
      resources: { wood: .22, fiber: .22, fruit: .08, clay: .18, stone: .64, iron: .90, copper: .72, salt: .18 },
      weather: { rain: .32, storm: .42, wind: .36, fog: .20 }, settlement: { style: 'urban-remnant', suitability: .94 }
    },
    oasis: {
      id: 'oasis', name: 'Oasis', family: 'arid-freshwater',
      climate: { temperature: .96, moisture: .24, rainfall: .12, seasonality: .72, variability: .36, scale: .013 },
      terrain: { relief: .32, roughness: .40, erosion: .34, drainage: .34, slopeTolerance: .82 },
      soil: { topsoil: 'sandy-loam', subsoil: 'calcareous-silt', fertility: .52, porosity: .70, salinity: .46, waterRetention: .22 },
      water: { freshwater: .90, river: .46, wetland: .22, lagoon: .34, runoff: .28 },
      surface: { groundTint: 0x9a9963, soilTint: 0xb99b70, rockTint: 0x9f9079, leafTint: 0x3a9b4c, shoreTint: 0xe4cf98 },
      vegetation: { canopyLayers: 2, canopyDensity: .48, understoryDensity: .44, grassDensity: .30, shrubDensity: .48, treeDensityScale: .96, treeForms: ['date-palm', 'palm', 'xeric-shrub'] },
      fauna: { land: .54, shore: .42, air: .64, underwater: .50, diversity: .62, habitats: ['oasis-pool', 'dry-scrub', 'palm-grove'] },
      resources: { wood: .50, fiber: .54, fruit: .78, clay: .36, stone: .42, iron: .26, copper: .24, salt: .62 },
      weather: { rain: .10, storm: .16, wind: .54, fog: .08 }, settlement: { style: 'oasis', suitability: .70 }
    },
    volcanic: {
      id: 'volcanic', name: 'Vulkanik', family: 'volcanic-igneous',
      climate: { temperature: .92, moisture: .28, rainfall: .34, seasonality: .38, variability: .28, scale: .014 },
      terrain: { relief: .98, roughness: .94, erosion: .48, drainage: .82, slopeTolerance: .36 },
      soil: { topsoil: 'volcanic-ash', subsoil: 'basaltic-regolith', fertility: .42, porosity: .58, salinity: .28, waterRetention: .30 },
      water: { freshwater: .18, river: .22, wetland: .02, lagoon: .08, runoff: .90 },
      surface: { groundTint: 0x55514c, soilTint: 0x514b47, rockTint: 0x292d2e, leafTint: 0x61744e, shoreTint: 0x343637 },
      vegetation: { canopyLayers: 1, canopyDensity: .16, understoryDensity: .22, grassDensity: .18, shrubDensity: .20, treeDensityScale: .56, treeForms: ['lava-scrub', 'fire-resistant-palm', 'basalt-broadleaf'] },
      fauna: { land: .34, shore: .52, air: .42, underwater: .46, diversity: .46, habitats: ['basalt-crevice', 'ash-slope', 'thermal-shore'] },
      resources: { wood: .26, fiber: .22, fruit: .14, clay: .36, stone: .98, iron: .82, copper: .78, salt: .48, sulfur: .96, obsidian: .94, pumice: .86 },
      weather: { rain: .30, storm: .42, wind: .76, fog: .12 }, settlement: { style: 'volcanic-outpost', suitability: .24 }
    },
    mysterious: {
      id: 'mysterious', name: 'Misterius', family: 'rare-ancient-island',
      climate: { temperature: .64, moisture: .72, rainfall: .58, seasonality: .34, variability: .46, scale: .010 },
      terrain: { relief: .66, roughness: .58, erosion: .42, drainage: .54, slopeTolerance: .68 },
      soil: { topsoil: 'ancient-humus', subsoil: 'silica-rich-regolith', fertility: .58, porosity: .68, salinity: .22, waterRetention: .62 },
      water: { freshwater: .62, river: .34, wetland: .22, lagoon: .18, runoff: .48 },
      surface: { groundTint: 0x65745e, soilTint: 0x665f53, rockTint: 0x777a78, leafTint: 0x577d70, shoreTint: 0x9eaa9c },
      vegetation: { canopyLayers: 3, canopyDensity: .58, understoryDensity: .62, grassDensity: .34, shrubDensity: .52, treeDensityScale: .92, treeForms: ['ancient-broadleaf', 'silverwood', 'moss-banyan'] },
      fauna: { land: .46, shore: .52, air: .78, underwater: .48, diversity: .72, habitats: ['ancient-grove', 'crystal-basin', 'mist-hollow', 'ruin-court'] },
      resources: { wood: .42, fiber: .48, fruit: .22, clay: .28, stone: .76, iron: .30, copper: .26, salt: .12, 'luminous-crystal': .94, 'ancient-stone': .88, 'rare-herb': .72 },
      weather: { rain: .48, storm: .24, wind: .22, fog: .86 }, settlement: { style: 'abandoned-sanctuary', suitability: .08 }
    }
  });

  const BIOME_IDS = Object.freeze(Object.keys(BIOME_PROFILES));
  function getProfile(biome) { return BIOME_PROFILES[BIOME_PROFILES[biome] ? biome : 'tropical']; }
  function sampleBiome(biome, x, z, seed = 0x5a17f8) {
    if (![x, z].every(Number.isFinite)) return null;
    const profile = getProfile(biome), climate = profile.climate;
    const baseSeed = (Number(seed) >>> 0) ^ hash2(profile.id.length, profile.id.charCodeAt(0), 0xB10A2E);
    const nx = x * climate.scale, nz = z * climate.scale;
    const moistureNoise = fbm(nx + 17.2, nz - 9.4, baseSeed ^ 0x27d4eb2d, 3);
    const temperatureNoise = fbm(nx - 31.7, nz + 4.8, baseSeed ^ 0x51ed270b, 3);
    const rainfallNoise = fbm(nx + 6.3, nz + 21.9, baseSeed ^ 0x165667b1, 2);
    const micro = valueNoise(nx * 3.1, nz * 3.1, baseSeed ^ 0x68bc21eb);
    const moisture = clamp(climate.moisture + (moistureNoise - .5) * climate.variability);
    const temperature = clamp(climate.temperature + (temperatureNoise - .5) * climate.variability * .7);
    const rainfall = clamp(climate.rainfall + (rainfallNoise - .5) * climate.variability * .8);
    const wetness = clamp(moisture * .62 + rainfall * .25 + profile.water.wetland * .13);
    const fertility = clamp(profile.soil.fertility * (.82 + wetness * .26) * (.9 + micro * .18));
    const windExposure = clamp(profile.weather.wind * (.82 + (1 - moistureNoise) * .36));
    return Object.freeze({ biome: profile.id, family: profile.family, temperature, moisture, rainfall, wetness,
      fertility, salinity: clamp(profile.soil.salinity + (micro - .5) * .08), porosity: profile.soil.porosity,
      waterRetention: profile.soil.waterRetention, canopyDensity: clamp(profile.vegetation.canopyDensity * (.86 + moisture * .22)),
      understoryDensity: clamp(profile.vegetation.understoryDensity * (.84 + fertility * .24)),
      grassDensity: clamp(profile.vegetation.grassDensity * (.82 + wetness * .28)),
      windExposure, freshwaterPotential: clamp(profile.water.freshwater * (.72 + wetness * .35)),
      riverPotential: clamp(profile.water.river * (.78 + rainfall * .24)), microVariation: micro });
  }
  function mixRecord(a, b, weight) {
    const w = clamp(weight), result = {};
    for (const key of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
      const av = a?.[key], bv = b?.[key];
      if (Number.isFinite(av) && Number.isFinite(bv)) result[key] = mix(av, bv, w);
      else if (av && bv && typeof av === 'object' && typeof bv === 'object' && !Array.isArray(av) && !Array.isArray(bv)) result[key] = mixRecord(av, bv, w);
      else result[key] = w >= .5 ? (bv ?? av) : (av ?? bv);
    }
    return Object.freeze(result);
  }
  function mixColor(a, b, weight) {
    const w = clamp(weight), ai = Number(a) >>> 0, bi = Number(b) >>> 0;
    const channel = shift => Math.round(mix((ai >>> shift) & 255, (bi >>> shift) & 255, w));
    return (channel(16) << 16) | (channel(8) << 8) | channel(0);
  }
  function blendProfiles(primaryBiome, secondaryBiome, weight) {
    const primary = getProfile(primaryBiome), secondary = getProfile(secondaryBiome || primaryBiome), w = clamp(weight);
    if (w <= .001 || primary.id === secondary.id) return primary;
    const dominant = w >= .5 ? secondary : primary;
    const surface = {};
    for (const key of ['groundTint', 'soilTint', 'rockTint', 'leafTint', 'shoreTint']) surface[key] = mixColor(primary.surface[key], secondary.surface[key], w);
    const vegetation = { ...mixRecord(primary.vegetation, secondary.vegetation, w) };
    vegetation.treeForms = Object.freeze([...new Set([...(primary.vegetation.treeForms || []), ...(secondary.vegetation.treeForms || [])])].slice(0, 8));
    const fauna = { ...mixRecord(primary.fauna, secondary.fauna, w) };
    fauna.habitats = Object.freeze([...new Set([...(primary.fauna.habitats || []), ...(secondary.fauna.habitats || [])])].slice(0, 10));
    return deepFreeze({ id: dominant.id, name: dominant.name, family: dominant.family,
      primaryBiome: primary.id, secondaryBiome: secondary.id, blend: w,
      climate: mixRecord(primary.climate, secondary.climate, w), terrain: mixRecord(primary.terrain, secondary.terrain, w),
      soil: { ...mixRecord(primary.soil, secondary.soil, w), primaryType: primary.soil.topsoil, secondaryType: secondary.soil.topsoil },
      water: mixRecord(primary.water, secondary.water, w), surface, vegetation,
      fauna, resources: mixRecord(primary.resources, secondary.resources, w), weather: mixRecord(primary.weather, secondary.weather, w),
      settlement: { ...mixRecord(primary.settlement, secondary.settlement, w), primaryStyle: primary.settlement.style, secondaryStyle: secondary.settlement.style } });
  }
  function blendSamples(primarySample, secondarySample, weight) {
    if (!primarySample) return secondarySample || null;
    if (!secondarySample || weight <= .001) return primarySample;
    const w = clamp(weight), result = { biome: w >= .5 ? secondarySample.biome : primarySample.biome,
      secondaryBiome: w >= .5 ? primarySample.biome : secondarySample.biome, blend: w,
      family: w >= .5 ? secondarySample.family : primarySample.family };
    for (const key of ['temperature', 'moisture', 'rainfall', 'wetness', 'fertility', 'salinity', 'porosity', 'waterRetention',
      'canopyDensity', 'understoryDensity', 'grassDensity', 'windExposure', 'freshwaterPotential', 'riverPotential', 'microVariation']) {
      result[key] = mix(primarySample[key], secondarySample[key], w);
    }
    return Object.freeze(result);
  }

  const api = Object.freeze({ BIOME_ARCHITECTURE_VERSION, BIOME_IDS, BIOME_PROFILES, getProfile, sampleBiome, blendSamples, blendProfiles });
  root.RAFT_BIOME_ARCHITECTURE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
