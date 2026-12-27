/* Per-client interest filtering for world item drops. Does not mutate or delete server world state. */
'use strict';
const DEFAULT_RADIUS = 82;
const DEFAULT_LIMIT = 48;
function pointForClient(client, now = Date.now()) {
  if (!client || typeof client !== 'object') return null;
  const onIsland = !!(client.il && Number.isInteger(client.il.i) && Number.isFinite(client.il.t) && now - client.il.t <= 1500);
  const x = onIsland ? client.il.x : client.x;
  const z = onIsland ? client.il.z : client.z;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { x, z, island: onIsland ? client.il.i : -1 };
}
function isVisibleToClient(drop, client, now = Date.now(), radius = DEFAULT_RADIUS) {
  const point = pointForClient(client, now);
  if (!point || !drop || !Number.isFinite(drop.x) || !Number.isFinite(drop.z)
    || !Number.isInteger(drop.island) || !Number.isFinite(radius) || radius < 0) return false;
  // A player's island coordinates are island-local; never compare them to ocean world coordinates.
  // Floating loot is streamed while the player is at sea, while island drops stay on their own island.
  if (point.island >= 0 ? drop.island !== point.island : drop.island !== -1) return false;
  return Math.hypot(drop.x - point.x, drop.z - point.z) <= radius;
}
function selectForClient(drops, client, now = Date.now(), radius = DEFAULT_RADIUS, limit = DEFAULT_LIMIT) {
  if (!Array.isArray(drops) || !Number.isSafeInteger(limit) || limit < 0) return [];
  const point = pointForClient(client, now);
  if (!point) return [];
  return drops.filter(drop => isVisibleToClient(drop, client, now, radius))
    .sort((a, b) => Math.hypot(a.x - point.x, a.z - point.z) - Math.hypot(b.x - point.x, b.z - point.z))
    .slice(0, limit).map(drop => ({ ...drop }));
}
module.exports = Object.freeze({ DEFAULT_RADIUS, DEFAULT_LIMIT, pointForClient, isVisibleToClient, selectForClient });
