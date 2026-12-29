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
    fabric: Object.freeze({ roughness: .88, metalness: 0, normal: .18, repeat: 2.2, grain: 5 })
  });

  function classifyProfile(input) {
    const v = input || {};
    const name = String(v.name || '').toLowerCase();
    const metalness = Number.isFinite(v.metalness) ? v.metalness : 0;
    const roughness = Number.isFinite(v.roughness) ? v.roughness : .8;
    const hue = Number.isFinite(v.hue) ? v.hue : 0;
    const saturation = Number.isFinite(v.saturation) ? v.saturation : 0;
    if (v.hasWoodMap || /wood|kayu|plank|bark|timber/.test(name)) return 'wood';
    if (metalness >= .55 || /metal|iron|steel|besi|tembaga|copper/.test(name)) return 'metal';
    if ((hue >= .18 && hue <= .47 && saturation > .2) || /leaf|foliage|daun|grass|fern/.test(name)) return 'foliage';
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
      } else {
        const value = Math.max(218, Math.min(255, 245 + (h - .5) * 25 + (noise - .5) * 12));
        r = value; g = Math.min(255, value + (kind === 'wood' ? 1 : 0)); b = Math.max(210, value - (kind === 'wood' ? 2 : 0));
      }
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
    return data;
  }

  return { PROFILES, classifyProfile, textureData };
});
