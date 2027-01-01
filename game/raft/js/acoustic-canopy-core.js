/* F12.05: spatially-binned canopy acoustics derived from existing live tree instances.
 * No mesh raycasts, scene traversal, timers, or frame-loop allocations are used here.
 */
(function (root) {
  'use strict';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

  function createSampler(trees, options = {}) {
    const cellSize = clamp(options.cellSize === undefined ? 18 : options.cellSize, 8, 32);
    const searchRadius = clamp(options.searchRadius === undefined ? 18 : options.searchRadius, 8, 32);
    const grid = new Map();
    const rows = Array.isArray(trees) ? trees : [];
    let indexed = 0;
    for (const tree of rows) {
      if (!tree || !tree.g || !tree.g.position) continue;
      const chunk = tree.chunk && tree.chunk.group;
      const x = (chunk && Number(chunk.position.x) || 0) + (Number(tree.g.position.x) || 0);
      const z = (chunk && Number(chunk.position.z) || 0) + (Number(tree.g.position.z) || 0);
      const cellX = Math.floor(x / cellSize), cellZ = Math.floor(z / cellSize), key = cellX + ':' + cellZ;
      let bucket = grid.get(key);
      if (!bucket) { bucket = []; grid.set(key, bucket); }
      const sx = Math.abs(Number(tree.g.scale && tree.g.scale.x) || 1);
      const sz = Math.abs(Number(tree.g.scale && tree.g.scale.z) || 1);
      const leafDensity = clamp(tree.generation && tree.generation.leafDensity || .68, .2, 1);
      bucket.push({ tree, x, z, radius: Math.max(3.1, Math.min(7.2, 2.9 + Math.max(sx, sz) * 1.65)), density: leafDensity });
      indexed++;
    }

    function sample(x, z, playerY = 0) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return Object.freeze({ cover: 0, nearby: 0, trees: indexed, zone: 'open_land' });
      const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize), reach = Math.ceil(searchRadius / cellSize);
      const headY = (Number(playerY) || 0) + 1.55;
      let transmittance = 1, nearby = 0;
      for (let ix = cx - reach; ix <= cx + reach; ix++) {
        for (let iz = cz - reach; iz <= cz + reach; iz++) {
          const bucket = grid.get(ix + ':' + iz);
          if (!bucket) continue;
          for (const row of bucket) {
            const tree = row.tree;
            if (!tree || tree.blocked || !(Number(tree.hp) > 0)) continue;
            const dx = x - row.x, dz = z - row.z, distance = Math.hypot(dx, dz);
            if (distance >= row.radius) continue;
            const baseY = Number(tree.g.position.y) || 0;
            const height = Math.max(2, Number(tree.h) || 9);
            const crownBottom = baseY + height * .48, crownTop = baseY + height * .99;
            if (headY > crownTop + 1.8) continue;
            const radial = 1 - distance / row.radius;
            const vertical = headY < crownBottom
              ? Math.max(.26, Math.min(1, (headY - (baseY + height * .16)) / Math.max(1, crownBottom - (baseY + height * .16))))
              : Math.max(.12, Math.min(1, 1 - (headY - crownTop) / 1.8));
            const leafDensity = clamp(tree.generation && tree.generation.leafDensity || row.density, .2, 1);
            const contribution = clamp(.52 * leafDensity * radial * radial * vertical, 0, .62);
            if (contribution > .035) { transmittance *= 1 - contribution; nearby++; }
          }
        }
      }
      const cover = clamp(1 - transmittance, 0, .92);
      return Object.freeze({ cover, nearby, trees: indexed, zone: cover >= .58 ? 'dense_canopy' : cover >= .22 ? 'light_canopy' : 'open_land' });
    }

    return Object.freeze({ sample, stats: () => Object.freeze({ cells: grid.size, trees: indexed, cellSize, searchRadius }) });
  }

  const api = Object.freeze({ createSampler });
  root.RAFT_ACOUSTIC_CANOPY_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
