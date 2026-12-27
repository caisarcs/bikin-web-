/* Server-side shark target filtering for players standing on raft cells. */
'use strict';
const TILE_SIZE = 3;
const TILE_HALF = TILE_SIZE / 2;
function hasRaftSupport(world, x, z, tolerance = 0.08) {
  if (!world || !Array.isArray(world.cells) || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  for (const key of world.cells) {
    if (typeof key !== 'string') continue;
    const match = /^(-?\d+),(-?\d+)$/.exec(key);
    if (!match) continue;
    const cx = Number(match[1]) * TILE_SIZE;
    const cz = Number(match[2]) * TILE_SIZE;
    if (Math.abs(x - cx) <= TILE_HALF + tolerance && Math.abs(z - cz) <= TILE_HALF + tolerance) return true;
  }
  return false;
}
function isProtectedOnRaft(player, world) {
  return !!player && player.safeSurface === true && hasRaftSupport(world, player.x, player.z);
}
function canBeTargeted(player, world) {
  return !!player && !isProtectedOnRaft(player, world);
}
module.exports = Object.freeze({ TILE_SIZE, hasRaftSupport, isProtectedOnRaft, canBeTargeted });
