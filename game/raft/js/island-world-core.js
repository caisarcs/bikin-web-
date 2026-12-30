/* Compatibility facade: existing client/server modules keep using RAFT_ISLAND_WORLD.
 * All procedural world, terrain, biome and vegetation formulas live in
 * open-world-generator-core.js so generator failures can be isolated and tested.
 */
(function (root) {
  'use strict';
  const api = root.RAFT_OPEN_WORLD_GENERATOR || (typeof module === 'object' && module.exports
    ? require('./open-world-generator-core.js') : null);
  if (!api) throw new Error('open-world-generator-core.js belum dimuat sebelum island-world-core.js');
  root.RAFT_ISLAND_WORLD = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
