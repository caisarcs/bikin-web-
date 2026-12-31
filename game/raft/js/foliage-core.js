/* Deterministic low-poly island foliage geometry and placement helpers. */
(function (root, factory) {
  const world = typeof module === 'object' && module.exports ? require('./island-world-core.js') : root.RAFT_ISLAND_WORLD;
  const api = factory(world);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.RAFT = root.RAFT || {}; root.RAFT_FOLIAGE_CORE = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (IslandWorld) {
  'use strict';

  function makeRng(seed) {
    let state = (Number(seed) >>> 0) || 1;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, n) => [a[0] * n, a[1] * n, a[2] * n];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return mul(a, 1 / n); };

  function addTubeSegment(out, a, b, radiusA, radiusB, sides = 5) {
    const direction = norm(sub(b, a));
    const reference = Math.abs(direction[1]) > .88 ? [1, 0, 0] : [0, 1, 0];
    const u = norm(cross(direction, reference));
    const v = norm(cross(direction, u));
    const base = out.positions.length / 3;
    for (let end = 0; end < 2; end++) {
      const center = end ? b : a, radius = end ? radiusB : radiusA;
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * Math.PI * 2;
        const p = add(center, add(mul(u, Math.cos(angle) * radius), mul(v, Math.sin(angle) * radius)));
        out.positions.push(p[0], p[1], p[2]);
        if (out.uvs) out.uvs.push(side / sides, end);
      }
    }
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides, a0 = base + side, a1 = base + next, b0 = base + sides + side, b1 = base + sides + next;
      out.indices.push(a0, b0, a1, a1, b0, b1);
    }
  }

  function addLeaf(out, start, end, width, shade) {
    const direction = sub(end, start);
    const side = norm(cross(direction, [0, 1, 0]));
    const normal = norm(cross(side, direction));
    const base = out.positions.length / 3;
    for (let row = 0; row <= 4; row++) {
      const t = row / 4;
      const center = add(add(start, mul(direction, t)), mul(normal, Math.sin(t * Math.PI) * width * .14));
      const half = Math.sin(t * Math.PI) * width * (1 - .12 * t);
      const left = add(center, mul(side, half));
      const right = sub(center, mul(side, half));
      const bend = Math.sin(t * Math.PI) * .022;
      out.positions.push(left[0], left[1] - bend, left[2], center[0], center[1] + bend, center[2], right[0], right[1] - bend, right[2]);
      if (out.uvs) out.uvs.push(0, t, .5, t, 1, t);
      for (let j = 0; j < 3; j++) out.colors.push(shade * .82, shade, shade * .86);
    }
    for (let row = 0; row < 4; row++) {
      const a = base + row * 3, b = a + 3;
      out.indices.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
  }

  function createPalmCanopy(height, seed = 1) {
    const h = Number.isFinite(Number(height)) ? Math.max(2.4, Math.min(8, Number(height))) : 4.5;
    const random = makeRng(seed);
    const leaves = { positions: [], colors: [], indices: [], uvs: [] };
    const branches = { positions: [], indices: [], uvs: [] };
    const frondCount = 8;
    const offset = random() * Math.PI * 2;
    for (let frond = 0; frond < frondCount; frond++) {
      const angle = offset + frond / frondCount * Math.PI * 2;
      const radial = [Math.cos(angle), 0, Math.sin(angle)];
      const side = [-Math.sin(angle), 0, Math.cos(angle)];
      const length = 1.48 + random() * .62;
      const nodes = [];
      for (let step = 0; step <= 7; step++) {
        const t = step / 7;
        nodes.push([radial[0] * length * t, h + .08 - .9 * t * t, radial[2] * length * t]);
        if (step > 0) addTubeSegment(branches, nodes[step - 1], nodes[step], .026 * (1 - t * .46), .018 * (1 - t * .38), 5);
      }
      for (let leafStep = 1; leafStep <= 6; leafStep++) {
        const t = leafStep / 7;
        const anchor = [radial[0] * length * t, h + .08 - .9 * t * t, radial[2] * length * t];
        for (const sign of [-1, 1]) {
          const leafLength = .34 + random() * .22;
          const direction = add(add(mul(side, sign * leafLength), mul(radial, leafLength * (.34 + random() * .14))), [0, -leafLength * (.22 + random() * .24), 0]);
          const tip = add(anchor, direction);
          const shade = .82 + random() * .28;
          addLeaf(leaves, anchor, tip, .075 + random() * .035, shade);
        }
      }
      const tip = nodes[7];
      addLeaf(leaves, tip, add(tip, add(mul(radial, .42), [0, -.48, 0])), .13, .88 + random() * .16);
    }
    return {
      leafPositions: leaves.positions, leafColors: leaves.colors, leafIndices: leaves.indices,
      branchPositions: branches.positions, branchIndices: branches.indices, branchUvs: branches.uvs,
      leafUvs: leaves.uvs, frondCount, leafCount: leaves.positions.length / 45
    };
  }

  function createBranchingCanopy(height, seed = 1, species = 'broadleaf') {
    const h = Number.isFinite(Number(height)) ? Math.max(3, Math.min(9, Number(height))) : 5;
    const random = makeRng(seed);
    const leaves = { positions: [], colors: [], indices: [], uvs: [] };
    const branches = { positions: [], indices: [], uvs: [] };
    const pine = species === 'pine';
    const mangrove = species === 'mangrove';
    const hardwood = species === 'hardwood';
    const layerCount = pine ? 5 : (mangrove || hardwood ? 4 : 3);
    const branchCount = pine ? 7 : (mangrove ? 6 : (hardwood ? 7 + (random() * 2 | 0) : 5 + (random() * 3 | 0)));
    const offset = random() * Math.PI * 2;

    if (mangrove || hardwood) {
      // Mangrove gets long stilt roots; hardwood gets shorter, thicker buttress roots.
      const roots = mangrove ? 5 + (random() * 3 | 0) : 4 + (random() * 3 | 0);
      for (let i = 0; i < roots; i++) {
        const a = offset + i / roots * Math.PI * 2;
        const reach = mangrove ? .55 + random() * .48 : .42 + random() * .34;
        const end = [Math.cos(a) * reach, .025 + random() * .07, Math.sin(a) * reach];
        const shoulder = [end[0] * (mangrove ? .58 : .46), mangrove ? .28 : .38, end[2] * (mangrove ? .58 : .46)];
        addTubeSegment(branches, [0, mangrove ? .55 : .82, 0], shoulder, mangrove ? .09 : .15, mangrove ? .055 : .09, 5);
        addTubeSegment(branches, shoulder, end, mangrove ? .055 : .09, .018, 5);
      }
    }

    for (let layer = 0; layer < layerCount; layer++) {
      const level = pine ? .34 + layer * .125 : (mangrove ? .38 + layer * .115 : (hardwood ? .40 + layer * .12 : .54 + layer * .105));
      const startY = h * level;
      const count = pine ? branchCount : branchCount + (layer === 0 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const angle = offset + i / count * Math.PI * 2 + (random() - .5) * .16;
        const radial = [Math.cos(angle), 0, Math.sin(angle)];
        const length = h * (pine ? .18 - layer * .012 + random() * .055 : (hardwood ? .20 + random() * .13 : .18 + random() * .12));
        const rise = h * (pine ? .04 + random() * .035 : (hardwood ? .08 + random() * .07 : .10 + random() * .08));
        const start = [radial[0] * .06, startY, radial[2] * .06];
        const end = [radial[0] * length, startY + rise, radial[2] * length];
        const nodes = [];
        for (let step = 0; step <= 3; step++) {
          const t = step / 3;
          const curve = Math.sin(t * Math.PI) * (pine ? .025 : .055);
          nodes.push([start[0] + (end[0] - start[0]) * t + radial[0] * curve,
            start[1] + (end[1] - start[1]) * t + curve * .35,
            start[2] + (end[2] - start[2]) * t + radial[2] * curve]);
          if (step > 0) addTubeSegment(branches, nodes[step - 1], nodes[step], (hardwood ? .064 : .052) * (1 - t * .52), .022, 5);
        }
        const twigCount = pine ? 2 : 2 + (random() * 2 | 0);
        for (let twig = 0; twig < twigCount; twig++) {
          const t = .42 + random() * .42;
          const anchor = [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t, start[2] + (end[2] - start[2]) * t];
          const side = (twig % 2 ? 1 : -1) * (pine ? .20 : .28 + random() * .13);
          const tip = [anchor[0] + radial[0] * .16 - Math.sin(angle) * side,
            anchor[1] + (pine ? .06 : .12 + random() * .05),
            anchor[2] + radial[2] * .16 + Math.cos(angle) * side];
          addTubeSegment(branches, anchor, tip, .028, .012, 4);
          const leafLength = pine ? .24 + random() * .1 : .32 + random() * .2;
          const shade = .76 + random() * .3;
          addLeaf(leaves, tip, [tip[0] + radial[0] * leafLength, tip[1] + .08, tip[2] + radial[2] * leafLength], pine ? .045 : .09 + random() * .04, shade);
          if (!pine) {
            const opposite = [anchor[0] + radial[0] * .12 + Math.sin(angle) * side,
              anchor[1] + .08 + random() * .07,
              anchor[2] + radial[2] * .12 - Math.cos(angle) * side];
            addLeaf(leaves, anchor, opposite, .075 + random() * .04, .8 + random() * .25);
          }
        }
        const tip = nodes[3];
        addLeaf(leaves, tip, [tip[0] + radial[0] * (pine ? .22 : .34), tip[1] + (pine ? .13 : .18), tip[2] + radial[2] * (pine ? .22 : .34)], pine ? .055 : .12, .82 + random() * .22);
      }
    }
    return { leafPositions: leaves.positions, leafColors: leaves.colors, leafIndices: leaves.indices,
      branchPositions: branches.positions, branchIndices: branches.indices, branchUvs: branches.uvs,
      leafUvs: leaves.uvs, branchCount, leafCount: leaves.positions.length / 15, species };
  }

  function createRockGeometry(seed = 1, segments = 8) {
    const random = makeRng(seed);
    const sides = Math.max(6, Math.min(12, segments | 0));
    const levels = [
      { y: -.48, r: .42 }, { y: -.24, r: .78 }, { y: .08, r: .72 },
      { y: .34, r: .48 }, { y: .48, r: .17 }
    ];
    const positions = [0, -.5, 0], indices = [];
    const rings = [];
    const phase = random() * Math.PI * 2;
    for (let level = 0; level < levels.length; level++) {
      const row = [];
      const spec = levels[level];
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * Math.PI * 2 + phase;
        const noise = .78 + random() * .42;
        const radius = spec.r * noise;
        const y = spec.y + (random() - .5) * .16;
        row.push(positions.length / 3);
        positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      }
      rings.push(row);
    }
    const top = positions.length / 3;
    positions.push((random() - .5) * .12, .52 + random() * .12, (random() - .5) * .12);
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      indices.push(0, rings[0][next], rings[0][side]);
      for (let level = 0; level < rings.length - 1; level++) {
        const a = rings[level][side], b = rings[level][next], c = rings[level + 1][side], d = rings[level + 1][next];
        indices.push(a, b, c, b, d, c);
      }
      indices.push(rings[rings.length - 1][side], rings[rings.length - 1][next], top);
    }
    return { positions, indices, sides, levels: levels.length };
  }

  function groundScatter(index, radius, coarse = false, biomeOverride) {
    const islandIndex = Number.isSafeInteger(index) && index >= 0 ? index : 0;
    const maxRadius = Number.isFinite(radius) ? Math.max(5, radius) : 24;
    const island = IslandWorld?.getIsland ? IslandWorld.getIsland(islandIndex) : null;
    const biome = biomeOverride || island?.biome || 'tropical';
    const forestBiome = biome === 'lush' || biome === 'tropical' || biome === 'mangrove' || biome === 'oasis';
    const scatterSeed = IslandWorld?.deriveIslandSeed ? IslandWorld.deriveIslandSeed(0x71A5EED, islandIndex, 0x27D4EB2D) : (0x71A5EED ^ Math.imul(islandIndex + 1, 0x27D4EB2D)) >>> 0;
    const random = makeRng(scatterSeed);
    // Forest floors deliberately use dense, overlapping vegetation clusters.
    // Instance batches keep the larger population inexpensive for draw calls.
    const area = IslandWorld?.landAreaEstimate ? IslandWorld.landAreaEstimate(islandIndex) : Math.PI * maxRadius * maxRadius * .68;
    const clumps = Math.max(forestBiome ? 180 : 96, Math.round(area * (forestBiome ? (coarse ? .0032 : .0050) : (coarse ? .00115 : .00175))));
    const surfaceY = (x, z) => IslandWorld?.terrainHeight ? IslandWorld.terrainHeight(islandIndex, x, z) : 1.62;
    const onGround = (x, z, minimumY = 1.6) => {
      if (IslandWorld?.isLand && !IslandWorld.isLand(islandIndex, x, z)) return false;
      return surfaceY(x, z) >= minimumY;
    };
    const grass = [], shrubs = [], beachGrass = [];
    for (let attempt = 0; grass.length < clumps * 6 && attempt < clumps * 12; attempt++) {
      const angle = random() * Math.PI * 2;
      const coast = IslandWorld?.coastRadius ? IslandWorld.coastRadius(islandIndex, angle) : maxRadius;
      const radial = 2.8 + Math.sqrt(random()) * Math.max(2, coast * (forestBiome ? .84 : .76) - 2.8);
      const cx = Math.cos(angle) * radial, cz = Math.sin(angle) * radial;
      if (!onGround(cx, cz, 1.6)) continue;
      const blades = (forestBiome ? 7 : 5) + (random() * (forestBiome ? 5 : 4) | 0);
      for (let j = 0; j < blades; j++) {
        const yaw = random() * Math.PI * 2;
        const spread = forestBiome ? .72 : .48;
        const x = cx + (random() - .5) * spread, z = cz + (random() - .5) * spread;
        if (!onGround(x, z, 1.6)) continue;
        grass.push({ x, y: surfaceY(x, z) + .12, z,
          scale: (forestBiome ? .78 : .62) + random() * (forestBiome ? 1.28 : 1.08), yaw, lean: (random() - .5) * .62 });
      }
      if (attempt % (forestBiome ? 1 : 2) === 0) shrubs.push({ x: cx, y: surfaceY(cx, cz) + .12, z: cz,
        scale: (forestBiome ? .92 : .62) + random() * (forestBiome ? 1.48 : 1.28), yaw: random() * Math.PI * 2, variant: random() * 4 | 0,
        shade: .84 + random() * .28 });
    }
    // Beach grass stays above the shoreline and never appears in the lake or sea.
    const duneCount = Math.max(18, Math.round(maxRadius * (forestBiome ? .12 : .075)));
    for (let attempt = 0; beachGrass.length < duneCount && attempt < duneCount * 12; attempt++) {
      const angle = random() * Math.PI * 2;
      const coast = IslandWorld?.coastRadius ? IslandWorld.coastRadius(islandIndex, angle) : maxRadius;
      const radial = coast * (.80 + random() * .105);
      const x = Math.cos(angle) * radial, z = Math.sin(angle) * radial;
      if (!onGround(x, z, .45)) continue;
      beachGrass.push({ x, y: surfaceY(x, z) + .12, z, scale: .38 + random() * .5,
        yaw: angle + (random() - .5) * .9, lean: (random() - .5) * .35 });
    }
    return { grass, shrubs, beachGrass, biome, forestBiome };
  }

  // Runtime chunk sizes balance per-chunk culling precision against instanced-batch count.
  // Coarse/touch devices keep the larger bucket to limit scene-graph and draw submission overhead.
  const TREE_CHUNK_SIZE = Object.freeze({ desktop: 120, coarse: 128 });
  function treeChunkSize(coarse) { return coarse ? TREE_CHUNK_SIZE.coarse : TREE_CHUNK_SIZE.desktop; }

  // Deterministic spatial buckets for trees. Trees keep their original slot identity
  // so harvesting, multiplayer sync and saved cut keys remain unchanged.
  function createTreeChunks(layout, chunkSize = 48) {
    const size = Number.isFinite(chunkSize) ? Math.max(16, Math.min(128, chunkSize)) : 48;
    const buckets = new Map();
    (Array.isArray(layout) ? layout : []).forEach((tree, slot) => {
      const angle = Number.isFinite(tree.angle) ? tree.angle : 0;
      const radius = Number.isFinite(tree.radius) ? tree.radius : 0;
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      const ix = Math.floor(x / size), iz = Math.floor(z / size), key = ix + ':' + iz;
      let bucket = buckets.get(key);
      if (!bucket) { bucket = { key, ix, iz, size, x: (ix + .5) * size, z: (iz + .5) * size, slots: [], placements: [], radius: Math.SQRT2 * size * .5 }; buckets.set(key, bucket); }
      const height = Math.max(1, Number.isFinite(tree.height) ? tree.height * (Number.isFinite(tree.scale) ? tree.scale : 1) : 1);
      bucket.radius = Math.max(bucket.radius, Math.SQRT2 * size * .5 + height * .8);
      bucket.slots.push(slot); bucket.placements.push({ slot, key, x, z, localX: x - bucket.x, localZ: z - bucket.z });
    });
    return Array.from(buckets.values()).sort((a, b) => a.ix - b.ix || a.iz - b.iz);
  }

  return Object.freeze({ createPalmCanopy, createBranchingCanopy, createRockGeometry, groundScatter, createTreeChunks, treeChunkSize, TREE_CHUNK_SIZE });
});
