/* RAFT PBR texture helpers: deterministic procedural texture data, independent of DOM/THREE. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.RAFT = root.RAFT || {}; root.RAFT.pbrCore = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PROFILES = Object.freeze({
    wood: Object.freeze({ roughness: .82, metalness: 0, normal: .34, repeat: 2.4, grain: 1 }),
    stone: Object.freeze({ roughness: .9, metalness: 0, normal: .48, repeat: 2.1, grain: 2 }),
    metal: Object.freeze({ roughness: .34, metalness: .92, normal: .2, repeat: 2.8, grain: 3 }),
    foliage: Object.freeze({ roughness: .78, metalness: 0, normal: .24, repeat: 2, grain: 4 }),
    fabric: Object.freeze({ roughness: .88, metalness: 0, normal: .18, repeat: 2.2, grain: 5 }),
    sand: Object.freeze({ roughness: .96, metalness: 0, normal: .22, repeat: 3.6, grain: 6 }),
    grass: Object.freeze({ roughness: .94, metalness: 0, normal: .32, repeat: 3.0, grain: 7 }),
    rock: Object.freeze({ roughness: .93, metalness: 0, normal: .5, repeat: 2.5, grain: 8 }),
    water: Object.freeze({ roughness: .14, metalness: .025, normal: .16, repeat: 4.2, grain: 9 })
  });

  function classifyProfile(input) {
    const v = input || {};
    const name = String(v.name || '').toLowerCase();
    const metalness = Number.isFinite(v.metalness) ? v.metalness : 0;
    const roughness = Number.isFinite(v.roughness) ? v.roughness : .8;
    const hue = Number.isFinite(v.hue) ? v.hue : 0;
    const saturation = Number.isFinite(v.saturation) ? v.saturation : 0;
    if (/water|ocean|sea|laut/.test(name)) return 'water';
    if (/sand|beach|shore|pasir|pantai/.test(name)) return 'sand';
    if (/grass|meadow|lawn|rumput/.test(name)) return 'grass';
    if (/rock|cliff|stone|karang|batu/.test(name)) return 'rock';
    if (v.hasWoodMap || /wood|kayu|plank|bark|timber/.test(name)) return 'wood';
    if (metalness >= .55 || /metal|iron|steel|besi|tembaga|copper/.test(name)) return 'metal';
    if ((hue >= .18 && hue <= .47 && saturation > .2) || /leaf|foliage|daun|fern/.test(name)) return 'foliage';
    if ((hue < .14 && saturation > .18) || /wood|kayu|plank|bark|timber/.test(name)) return 'wood';
    if (saturation < .2 && roughness >= .72) return 'stone';
    return 'fabric';
  }

  function fract(x) { return x - Math.floor(x); }
  function hash(x, y, seed) { return fract(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123); }
  function heightAt(profile, u, v, seed) {
    const p = PROFILES[profile] || PROFILES.fabric;
    const n = hash(Math.floor(u * 128), Math.floor(v * 128), seed);
    if (p.grain === 1) return .5 + .19 * Math.sin(u * 83 + Math.sin(v * 16) * 2.2) + .1 * Math.sin(u * 191 + v * 4) + .05 * (n - .5);
    if (p.grain === 2) return .5 + .16 * Math.sin(u * 34 + Math.sin(v * 27) * 3) + .13 * Math.sin(v * 47 + u * 21) + .1 * (n - .5);
    if (p.grain === 3) return .5 + .09 * Math.sin(u * 140 + Math.sin(v * 9)) + .035 * (n - .5);
    if (p.grain === 4) return .5 + .12 * Math.sin(u * 29 + Math.sin(v * 19) * 2) + .08 * Math.sin(v * 41) + .08 * (n - .5);
    if (p.grain === 6) return .5 + .11 * Math.sin(u * 72 + Math.sin(v * 13) * 1.8) + .06 * Math.sin(v * 103) + .11 * (n - .5);
    if (p.grain === 7) return .5 + .13 * Math.sin(u * 31 + Math.sin(v * 17) * 2.4) + .09 * Math.sin(v * 53 + u * 9) + .1 * (n - .5);
    if (p.grain === 8) return .5 + .17 * Math.sin(u * 47 + Math.sin(v * 33) * 2.8) + .13 * Math.sin(v * 61 + u * 26) + .12 * (n - .5);
    if (p.grain === 9) return .5 + .08 * Math.sin(u * 92 + Math.sin(v * 28) * 2.2) + .06 * Math.sin(v * 77 + u * 11) + .08 * (n - .5);
    return .5 + .1 * Math.sin(u * 48) * Math.sin(v * 51) + .05 * (n - .5);
  }

  const heightFields = new Map();
  function textureData(profile, channel, size, seed) {
    const kind = PROFILES[profile] ? profile : 'fabric';
    const side = Number.isInteger(size) && size >= 16 && size <= 512 ? size : 128;
    const salt = Number.isFinite(seed) ? seed : 17;
    const data = new Uint8Array(side * side * 4);
    const p = PROFILES[kind], cacheKey = kind + ':' + side + ':' + salt;
    let heights = heightFields.get(cacheKey);
    if (!heights) {
      heights = new Float32Array(side * side);
      for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
        heights[y * side + x] = heightAt(kind, x / side, y / side, salt);
      }
      heightFields.set(cacheKey, heights);
    }
    const at = (x, y) => heights[((y + side) % side) * side + ((x + side) % side)];
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4, h = heights[y * side + x], noise = hash(x, y, salt + 31);
      let r = 255, g = 255, b = 255;
      if (channel === 'normal') {
        let nx = (at(x - 1, y) - at(x + 1, y)) * p.normal * 2.8;
        let ny = (at(x, y - 1) - at(x, y + 1)) * p.normal * 2.8;
        const inv = 1 / Math.hypot(nx, ny, 1); nx *= inv; ny *= inv;
        r = (nx * .5 + .5) * 255; g = (ny * .5 + .5) * 255; b = (inv * 1) * .5 * 255 + 127.5;
      } else if (channel === 'roughness') {
        r = g = b = Math.max(0, Math.min(255, (p.roughness + (h - .5) * .16 + (noise - .5) * .06) * 255));
      } else if (channel === 'metalness') {
        r = g = b = Math.max(0, Math.min(255, (p.metalness * (.94 + noise * .06)) * 255));
      } else if (channel === 'height') {
        const height = Math.max(0, Math.min(1, .5 + (h - .5) * 1.65 + (noise - .5) * .18));
        r = g = b = Math.round(height * 255);
      } else if (channel === 'ao') {
        const cavity = Math.max(0, Math.min(1, .91 - Math.max(0, .5 - h) * .32 - noise * .045));
        r = g = b = Math.round(cavity * 255);
      } else {
        const value = Math.max(218, Math.min(255, 245 + (h - .5) * 25 + (noise - .5) * 12));
        r = value; g = Math.min(255, value + (kind === 'wood' ? 1 : 0)); b = Math.max(210, value - (kind === 'wood' ? 2 : 0));
      }
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
    return data;
  }

  const TERRAIN_PALETTES = Object.freeze({
    tropical: { grass: [67, 132, 61], sand: [216, 193, 143], rock: [117, 113, 96] },
    rocky: { grass: [116, 139, 102], sand: [185, 164, 135], rock: [110, 112, 108] },
    mangrove: { grass: [91, 125, 68], sand: [183, 169, 119], rock: [104, 112, 91] },
    coral: { grass: [94, 157, 103], sand: [228, 208, 158], rock: [135, 130, 112] },
    lush: { grass: [59, 127, 55], sand: [213, 191, 139], rock: [113, 111, 94] },
    cold: { grass: [139, 158, 145], sand: [195, 200, 193], rock: [127, 139, 143] },
    wreck: { grass: [107, 140, 98], sand: [199, 181, 145], rock: [116, 113, 102] },
    urban: { grass: [111, 136, 105], sand: [184, 184, 165], rock: [126, 129, 125] },
    oasis: { grass: [100, 157, 89], sand: [226, 207, 151], rock: [129, 123, 99] }
  });
  function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1))); return t * t * (3 - 2 * t); }
  function terrainField(biome, x, y, seed, peaks) {
    const nx = (x / 255) * 2 - 1, ny = (y / 255) * 2 - 1;
    const radius = Math.hypot(nx, ny);
    const n0 = hash(Math.floor(x / 12), Math.floor(y / 12), seed);
    const n1 = hash(Math.floor(x / 3), Math.floor(y / 3), seed + 31);
    const n2 = hash(x, y, seed + 67);
    const ripple = Math.sin(radius * 410 + Math.atan2(ny, nx) * 5 + n0 * 1.8);
    const coastNoise = (n0 - .5) * .055 + (n1 - .5) * .018;
    const sand = smoothstep(.735, .89, radius + coastNoise);
    let peak = 0;
    for (const p of peaks || []) {
      const dx = nx - p.x, dy = ny - p.z, width = Math.max(.025, p.width || .1);
      peak = Math.max(peak, Math.exp(-.5 * (dx * dx + dy * dy) / (width * width)));
    }
    const rock = smoothstep(.42, .86, peak) * (1 - sand * .96);
    const patch = .5 + .5 * Math.sin(nx * 34 + Math.sin(ny * 21) * 2.1) * Math.sin(ny * 29 - nx * 7);
    const h = (sand * (.045 * ripple + .04 * (n1 - .5)) + (1 - sand) * (.04 * (patch - .5) + .035 * (n2 - .5)) + rock * .05 * (n0 - .5));
    return { sand, rock, n0, n1, n2, ripple, patch, h };
  }
  function terrainTextureData(biome, channel, size = 256, seed = 41, peaks = []) {
    const side = Number.isInteger(size) && size >= 16 && size <= 512 ? size : 256;
    const palette = TERRAIN_PALETTES[biome] || TERRAIN_PALETTES.tropical;
    const data = new Uint8Array(side * side * 4);
    const sample = (x, y) => terrainField(biome, ((x + side) % side) * 255 / (side - 1), ((y + side) % side) * 255 / (side - 1), seed, peaks).h;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const i = y * side + x, t = terrainField(biome, x * 255 / (side - 1), y * 255 / (side - 1), seed, peaks);
      const detail = (t.n2 - .5) * 17 + (t.n1 - .5) * 8;
      let r, g, b;
      if (channel === 'normal') {
        let nx = (sample(x - 1, y) - sample(x + 1, y)) * 3.5;
        let ny = (sample(x, y - 1) - sample(x, y + 1)) * 3.5;
        const inv = 1 / Math.hypot(nx, ny, 1); nx *= inv; ny *= inv;
        r = (nx * .5 + .5) * 255; g = (ny * .5 + .5) * 255; b = (inv * .5 + .5) * 255;
      } else if (channel === 'roughness') {
        const value = .88 + t.sand * .075 + t.rock * .035 + (t.n2 - .5) * .045;
        r = g = b = Math.max(0, Math.min(255, value * 255));
      } else if (channel === 'metalness') {
        r = g = b = 0;
      } else {
        const grass = palette.grass, sand = palette.sand, rock = palette.rock;
        const beachGrain = t.sand * (Math.sin((x * .42 + y * .19) + t.ripple * 2) * 3.5 + (t.n2 - .5) * 9);
        const foliagePatch = (t.patch - .5) * 12 + (t.n1 - .5) * 7;
        const amount = t.sand;
        let rr = grass[0] * (1 - amount) + sand[0] * amount + foliagePatch * (1 - amount) + beachGrain;
        let gg = grass[1] * (1 - amount) + sand[1] * amount + foliagePatch * (1 - amount) + beachGrain * .82;
        let bb = grass[2] * (1 - amount) + sand[2] * amount + foliagePatch * .6 * (1 - amount) + beachGrain * .55;
        rr = rr * (1 - t.rock) + rock[0] * t.rock + detail * .55;
        gg = gg * (1 - t.rock) + rock[1] * t.rock + detail * .5;
        bb = bb * (1 - t.rock) + rock[2] * t.rock + detail * .45;
        r = rr; g = gg; b = bb;
      }
      const o = i * 4; data[o] = Math.max(0, Math.min(255, r)); data[o + 1] = Math.max(0, Math.min(255, g)); data[o + 2] = Math.max(0, Math.min(255, b)); data[o + 3] = 255;
    }
    return data;
  }

  return { PROFILES, classifyProfile, textureData, terrainTextureData, TERRAIN_PALETTES };
});
