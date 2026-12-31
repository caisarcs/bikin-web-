/* F11.54: deterministic, render-only forest strata and biome habitat layers.
 * Existing tree/flora harvest slots are deliberately never modified here.
 */
(function (root, factory) {
  const world = typeof module === 'object' && module.exports ? require('./island-world-core.js') : root.RAFT_ISLAND_WORLD;
  const noise = typeof module === 'object' && module.exports ? require('./procedural-noise-core.js') : root.RAFT_PROCEDURAL_NOISE;
  const api = factory(world, noise);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RAFT_FOREST_ECOSYSTEM = api;
})(typeof window !== 'undefined' ? window : globalThis, function (World, Noise) {
  'use strict';

  const PROFILES = Object.freeze({
    lush: Object.freeze({ fern: .00082, sapling: .00023, root: 0, fernTypes: ['broadleaf', 'fern', 'fern', 'fern'], canopy: 'layered', moisture: .82, slope: .82 }),
    tropical: Object.freeze({ fern: .00066, sapling: .00022, root: 0, fernTypes: ['fern', 'broadleaf', 'fern'], canopy: 'layered', moisture: .68, slope: .84 }),
    mangrove: Object.freeze({ fern: .00078, sapling: .00015, root: .00024, fernTypes: ['fern', 'mangrove', 'fern'], canopy: 'dense', moisture: .96, slope: .72 }),
    oasis: Object.freeze({ fern: .00032, sapling: .00012, root: 0, fernTypes: ['succulent', 'broadleaf'], canopy: 'open', moisture: .42, slope: .88 }),
    coral: Object.freeze({ fern: .00030, sapling: .00008, root: 0, fernTypes: ['broadleaf', 'succulent'], canopy: 'open', moisture: .5, slope: .9 }),
    rocky: Object.freeze({ fern: .00022, sapling: .00006, root: 0, fernTypes: ['succulent'], canopy: 'sparse', moisture: .24, slope: .9 }),
    cold: Object.freeze({ fern: .00034, sapling: .00010, root: 0, fernTypes: ['fern', 'broadleaf'], canopy: 'sparse', moisture: .58, slope: .86 }),
    wreck: Object.freeze({ fern: .00028, sapling: .00008, root: 0, fernTypes: ['fern', 'broadleaf'], canopy: 'open', moisture: .38, slope: .9 }),
    urban: Object.freeze({ fern: .00024, sapling: .00007, root: 0, fernTypes: ['broadleaf'], canopy: 'open', moisture: .36, slope: .9 })
  });

  function rng(seed) {
    let state = (Number(seed) >>> 0) || 0x6d2b79f5;
    return function random() {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function layout(index, options = {}) {
    if (!World || typeof World.getIsland !== 'function' || !Number.isSafeInteger(index) || index < 0) return empty(index);
    const seed = Number.isFinite(options.seed) ? Number(options.seed) >>> 0 : World.DEFAULT_SEED;
    const coarse = !!options.coarse;
    const island = World.getIsland(index, seed);
    if (!island) return empty(index);
    const profile = PROFILES[island.biome] || PROFILES.tropical;
    const area = World.landAreaEstimate(index, seed);
    const random = rng(World.deriveIslandSeed(seed, index, 0xF1154EC0));
    const scale = coarse ? .46 : 1;
    const cap = coarse ? 160 : 360;
    const fernTarget = Math.max(coarse ? 8 : 16, Math.min(cap, Math.round(area * profile.fern * scale)));
    const saplingTarget = Math.max(coarse ? 3 : 5, Math.min(coarse ? 48 : 120, Math.round(area * profile.sapling * scale)));
    const rootTarget = profile.root > 0 ? Math.max(coarse ? 4 : 8, Math.min(coarse ? 38 : 100, Math.round(area * profile.root * scale))) : 0;
    const forestLike = profile.canopy === 'layered' || profile.canopy === 'dense';
    const zoneCount = forestLike ? Math.max(5, Math.min(18, Math.round(island.radius / 48))) : Math.max(2, Math.min(8, Math.round(island.radius / 90)));
    const zones = [];
    for (let n = 0, attempts = 0; n < zoneCount && attempts < zoneCount * 24; attempts++) {
      const angle = random() * Math.PI * 2;
      const radius = World.coastRadius(index, angle, seed) * (.18 + Math.sqrt(random()) * .56);
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!World.isLand(index, x, z, seed)) continue;
      const groundY = World.terrainHeight(index, x, z, seed);
      const habitat = Noise && Noise.sample ? Noise.sample(x, z, World.deriveIslandSeed(seed, index, 0xF1154EC0), island.biome) : null;
      if (groundY < 1.8 || (habitat && habitat.slope > .9)) continue;
      const zoneRadius = Math.max(32, Math.min(122, island.radius * (.13 + random() * .10)));
      zones.push(Object.freeze({ x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), radius: Number(zoneRadius.toFixed(3)),
        kind: n % 5 === 0 ? 'open' : (n % 3 === 0 ? 'medium' : 'dense') }));
      n++;
    }

    function zoneAt(x, z) {
      if (!zones.length) return 'open';
      let nearest = null, distance = Infinity;
      for (const zone of zones) {
        const d = Math.hypot(x - zone.x, z - zone.z);
        if (d < distance) { distance = d; nearest = zone; }
      }
      if (distance < nearest.radius * .42) return 'dense';
      if (distance < nearest.radius * 1.05) return 'medium';
      return 'open';
    }

    function samplePoint(minRadius = .12, maxRadius = .86) {
      const angle = random() * Math.PI * 2;
      const coast = World.coastRadius(index, angle, seed);
      const radius = coast * (minRadius + Math.sqrt(random()) * (maxRadius - minRadius));
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      if (!World.isLand(index, x, z, seed) || World.villageClearance?.(index, x, z, 1.6, seed)) return null;
      const y = World.terrainHeight(index, x, z, seed);
      const habitat = Noise && Noise.sample ? Noise.sample(x, z, World.deriveIslandSeed(seed, index, 0xF1154EC0), island.biome) : null;
      if (y < 1.72 || (habitat && habitat.slope > profile.slope)) return null;
      const zone = zoneAt(x, z);
      const density = habitat && Number.isFinite(habitat.density) ? habitat.density : profile.moisture;
      const zoneFactor = zone === 'dense' ? 1.22 : zone === 'medium' ? .88 : .48;
      if (random() > Math.max(.18, Math.min(.98, (.38 + density * .48) * zoneFactor))) return null;
      return { x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), y: Number((y + .035).toFixed(3)), zone };
    }

    const ferns = [], saplings = [], roots = [];
    for (let attempt = 0; ferns.length < fernTarget && attempt < fernTarget * 34; attempt++) {
      const point = samplePoint(.14, .84);
      if (!point) continue;
      const type = profile.fernTypes[Math.floor(random() * profile.fernTypes.length)];
      ferns.push(Object.freeze({ ...point, type, yaw: Number((random() * Math.PI * 2).toFixed(5)),
        scale: Number((.58 + random() * .66).toFixed(3)), shade: Number((.82 + random() * .32).toFixed(3)) }));
    }
    for (let attempt = 0; saplings.length < saplingTarget && attempt < saplingTarget * 42; attempt++) {
      const point = samplePoint(.20, .76);
      if (!point || (point.zone === 'open' && random() > .28)) continue;
      saplings.push(Object.freeze({ ...point, yaw: Number((random() * Math.PI * 2).toFixed(5)),
        scale: Number((.48 + random() * .48).toFixed(3)), shade: Number((.84 + random() * .24).toFixed(3)),
        form: island.biome === 'mangrove' ? 'mangrove' : island.biome === 'tropical' || island.biome === 'oasis' ? 'palm' : 'broadleaf' }));
    }
    for (let attempt = 0; roots.length < rootTarget && attempt < rootTarget * 40; attempt++) {
      const point = samplePoint(.20, .82);
      if (!point || point.zone === 'open' && random() > .2) continue;
      roots.push(Object.freeze({ ...point, yaw: Number((random() * Math.PI * 2).toFixed(5)),
        scale: Number((.62 + random() * .66).toFixed(3)) }));
    }

    // Vertical canopy bands are diagnostic metadata only; no existing tree slot is edited.
    const adultTrees = World.treeLayout(index, seed);
    const canopyBands = { emergent: 0, canopy: 0, subcanopy: 0 };
    for (const tree of adultTrees) {
      const height = (Number(tree.height) || 0) * (Number(tree.scale) || 1);
      if (height >= 12.5) canopyBands.emergent++;
      else if (height >= 8) canopyBands.canopy++;
      else canopyBands.subcanopy++;
    }
    return Object.freeze({ island: index, biome: island.biome, canopyType: profile.canopy, canopyBands: Object.freeze(canopyBands),
      zones: Object.freeze(zones), ferns: Object.freeze(ferns), saplings: Object.freeze(saplings), roots: Object.freeze(roots),
      counts: Object.freeze({ zones: zones.length, ferns: ferns.length, saplings: saplings.length, roots: roots.length }) });
  }

  function empty(index) {
    return Object.freeze({ island: index, biome: null, canopyType: 'none', canopyBands: Object.freeze({ emergent: 0, canopy: 0, subcanopy: 0 }),
      zones: Object.freeze([]), ferns: Object.freeze([]), saplings: Object.freeze([]), roots: Object.freeze([]),
      counts: Object.freeze({ zones: 0, ferns: 0, saplings: 0, roots: 0 }) });
  }

  return Object.freeze({ PROFILES, layout });
});
