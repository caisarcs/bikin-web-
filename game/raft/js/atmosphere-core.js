/* RAFT atmosphere-core: deterministic, renderer-independent tropical atmosphere state. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.RAFT = root.RAFT || {}; root.RAFT.atmosphereCore = api; root.RAFT_ATMOSPHERE_CORE = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const mix = (a, b, t) => a.map((value, index) => value + (b[index] - value) * t);
  const tint = (rgb, factor) => rgb.map((value, index) => clamp(value * (Array.isArray(factor) ? factor[index] : factor)));
  const rgb = value => Array.isArray(value) && value.length >= 3 ? value.slice(0, 3).map(v => clamp(number(v, 0))) : [0, 0, 0];

  const SCHEMES = Object.freeze({
    realistic: Object.freeze({ name: 'realistic', skyTint: [1, 1, 1], horizonTint: [1, 1, 1], fogTint: [1, 1, 1], shadowTint: [1, 1, 1], saturation: 1, contrast: 1.015, exposure: 1 }),
    tropical: Object.freeze({ name: 'tropical', skyTint: [0.93, 1.035, 1.08], horizonTint: [1.035, 1.075, 1.04], fogTint: [0.96, 1.035, 1.07], shadowTint: [0.92, 1.02, 1.08], saturation: 1.12, contrast: 1.035, exposure: 1.025 }),
    sunset: Object.freeze({ name: 'sunset', skyTint: [1.12, 0.91, 0.82], horizonTint: [1.17, 0.82, 0.70], fogTint: [1.10, 0.91, 0.84], shadowTint: [1.04, 0.91, 0.88], saturation: 1.16, contrast: 1.055, exposure: 1.015 }),
    storm: Object.freeze({ name: 'storm', skyTint: [0.78, 0.88, 1.02], horizonTint: [0.79, 0.87, 0.98], fogTint: [0.83, 0.91, 1.04], shadowTint: [0.76, 0.86, 1.02], saturation: 0.84, contrast: 1.06, exposure: 0.96 })
  });

  const BIOME_ALIASES = Object.freeze({ lush: 'tropical', coral: 'reef', rocky: 'volcanic', urban: 'volcanic', wreck: 'open-ocean', cold: 'open-ocean', oasis: 'tropical' });
  const BIOMES = Object.freeze({
    tropical: { horizon: [0.62, 0.79, 0.86], sky: [0.20, 0.48, 0.79], fog: [0.62, 0.78, 0.84] },
    reef: { horizon: [0.48, 0.78, 0.81], sky: [0.17, 0.48, 0.78], fog: [0.51, 0.76, 0.79] },
    'open-ocean': { horizon: [0.55, 0.72, 0.82], sky: [0.19, 0.42, 0.73], fog: [0.58, 0.73, 0.81] },
    volcanic: { horizon: [0.61, 0.68, 0.72], sky: [0.24, 0.39, 0.59], fog: [0.64, 0.69, 0.72] },
    mangrove: { horizon: [0.57, 0.73, 0.69], sky: [0.22, 0.45, 0.68], fog: [0.59, 0.73, 0.68] }
  });

  function resolveColorScheme(name) {
    const key = typeof name === 'string' ? name.toLowerCase() : 'realistic';
    const scheme = SCHEMES[key] || SCHEMES.realistic;
    return {
      name: scheme.name,
      skyTint: scheme.skyTint.slice(),
      horizonTint: scheme.horizonTint.slice(),
      fogTint: scheme.fogTint.slice(),
      shadowTint: scheme.shadowTint.slice(),
      saturation: scheme.saturation,
      contrast: scheme.contrast,
      exposure: scheme.exposure
    };
  }

  function weatherState(input) {
    if (typeof input === 'string') {
      const name = input.toLowerCase();
      if (/badai|storm/.test(name)) return { coverage: 1, rain: 1, fog: 0.008, wind: 1.9, storm: 1 };
      if (/hujan|rain/.test(name)) return { coverage: 0.85, rain: 0.7, fog: 0.005, wind: 1.5, storm: 0.55 };
      if (/kabut|fog/.test(name)) return { coverage: 0.4, rain: 0, fog: 0.018, wind: 0.8, storm: 0 };
      if (/awan|cloud/.test(name)) return { coverage: 0.6, rain: 0, fog: 0.002, wind: 1.15, storm: 0.1 };
      return { coverage: 0.15, rain: 0, fog: 0, wind: 1, storm: 0 };
    }
    const source = input && typeof input === 'object' ? input : {};
    const coverage = clamp(number(source.coverage, number(source.cv, 0.15)));
    const rain = clamp(number(source.rain, number(source.rn, 0)));
    const fog = clamp(number(source.fog, number(source.fg, 0)), 0, 0.03);
    const wind = clamp(number(source.wind, number(source.ws, 1)), 0.5, 2.2);
    const storm = clamp(number(source.storm, Math.max(rain * 0.65, (wind - 1) / 0.9, coverage > 0.9 ? 0.25 : 0)));
    return { coverage, rain, fog, wind, storm };
  }

  function biomeState(input) {
    const raw = typeof input === 'string' ? input : input && typeof input === 'object' ? (input.name || input.id || input.type) : '';
    const rawKey = String(raw || 'tropical').toLowerCase().replace(/\s+/g, '-');
    const key = BIOME_ALIASES[rawKey] || rawKey;
    return { name: BIOMES[key] ? key : 'tropical', palette: BIOMES[key] || BIOMES.tropical };
  }

  function resolveEnvironment(input = {}) {
    const source = input && typeof input === 'object' ? input : {};
    const time = clamp(number(source.timeOfDay, 0.5));
    const weather = weatherState(source.weather);
    const biome = biomeState(source.biome);
    const scheme = resolveColorScheme(source.colorScheme);
    const solar = Math.sin((time - 0.25) * Math.PI * 2);
    const daylight = clamp((solar + 0.08) / 0.58);
    const night = clamp((-solar + 0.12) / 0.78);
    const twilight = clamp(1 - Math.abs(solar) / 0.36) * (1 - night * 0.18);
    const direction = source.sunDirection && typeof source.sunDirection === 'object' ? source.sunDirection : {};
    const sy = number(direction.y, solar);
    const directionFactor = 0.82 + 0.18 * clamp((sy + 0.2) / 1.2);
    const cloud = weather.coverage;
    const rain = weather.rain;
    const storm = weather.storm;

    const dayHorizon = biome.palette.horizon.slice();
    const daySky = biome.palette.sky.slice();
    const nightHorizon = [0.025, 0.055, 0.115];
    const nightSky = [0.004, 0.012, 0.042];
    const sunsetHorizon = [0.96, 0.43, 0.25];
    const sunsetSky = [0.30, 0.28, 0.48];

    let horizon = mix(dayHorizon, nightHorizon, night);
    let skyTop = mix(daySky, nightSky, night * 0.96);
    horizon = mix(horizon, sunsetHorizon, twilight * 0.76);
    skyTop = mix(skyTop, sunsetSky, twilight * 0.35);

    const overcast = clamp(cloud * 0.42 + rain * 0.24 + storm * 0.18);
    horizon = mix(horizon, [0.38, 0.46, 0.55], overcast * 0.58);
    skyTop = mix(skyTop, [0.24, 0.31, 0.42], overcast * 0.55);

    horizon = tint(horizon, scheme.horizonTint);
    skyTop = tint(skyTop, scheme.skyTint);
    const fogBase = mix(biome.palette.fog, [0.31, 0.40, 0.50], clamp(overcast * 0.65 + night * 0.14));
    const fogColor = tint(mix(fogBase, horizon, 0.56), scheme.fogTint);
    const ambientShadow = mix(mix([0.52, 0.62, 0.72], [0.46, 0.59, 0.76], storm), [0.92, 0.76, 0.62], daylight * 0.62 * (1 - storm));
    const shadowTint = tint(ambientShadow, scheme.shadowTint);

    const fogDensity = clamp(0.0048 + weather.fog * 0.72 + cloud * 0.0023 + rain * 0.0012 + night * 0.0007, 0.003, 0.022);
    const sunIntensity = clamp(daylight * 1.72 * (1 - cloud * 0.53) * (1 - rain * 0.18) * directionFactor, 0, 1.8);
    const hemiIntensity = clamp(0.14 + daylight * 0.62 + night * 0.09 + cloud * 0.035, 0.1, 0.92);

    return {
      timeOfDay: time,
      weather: { coverage: cloud, rain, fog: weather.fog, wind: weather.wind, storm },
      biome: biome.name,
      colorScheme: scheme.name,
      skyTop: rgb(skyTop),
      horizon: rgb(horizon),
      fogColor: rgb(fogColor),
      fogDensity,
      sunIntensity,
      hemiIntensity,
      cloudCoverage: cloud,
      shadowTint: rgb(shadowTint),
      daylight,
      night,
      twilight
    };
  }

  return Object.freeze({ resolveEnvironment, resolveColorScheme, weatherState, biomeState, SCHEMES, BIOMES, BIOME_ALIASES });
});
