/* Stable procedural supply-cache identities and validation. Rewards remain server-only. */
'use strict';
const IslandWorld = require('./island-world-core.js');
const MAX_CLAIMS = 50000;
function keyFor(island, slot) {
  if (!Number.isSafeInteger(island) || island < 16 || !Number.isInteger(slot) || slot < 0 || slot > 2) return null;
  return `${island}:${slot}`;
}
function validateSnapshot(snapshot) {
  if (snapshot === undefined || snapshot === null) return true;
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return false;
  const entries = Object.entries(snapshot);
  if (entries.length > MAX_CLAIMS) return false;
  return entries.every(([key, value]) => {
    if (value !== 1 && value !== true) return false;
    const match = /^(\d{1,16}):([0-2])$/.exec(key);
    if (!match) return false;
    const islandIndex = Number(match[1]), island = IslandWorld.getIsland(islandIndex);
    return Number.isSafeInteger(islandIndex) && String(islandIndex) === match[1] && islandIndex >= 16 && !!island?.infinite;
  });
}
function isClaimed(snapshot, island, slot) {
  const key = keyFor(island, slot);
  return !!key && !!snapshot?.[key];
}
function markClaimed(snapshot, island, slot) {
  const key = keyFor(island, slot);
  if (!key) return null;
  return { ...(snapshot || {}), [key]:1 };
}
function position(island, slot, seed = IslandWorld.DEFAULT_SEED) {
  const key = keyFor(island, slot);
  if (!key || !IslandWorld.getIsland(island, seed)?.infinite) return null;
  return IslandWorld.cacheOffsets(island, seed)[slot] || null;
}
function reward(island, slot, seed = IslandWorld.DEFAULT_SEED) {
  if (!keyFor(island, slot)) return null;
  return IslandWorld.cacheReward(island, slot, seed);
}
module.exports = Object.freeze({ MAX_CLAIMS, keyFor, validateSnapshot, isClaimed, markClaimed, position, reward });
