/* Pure multiplayer security rules shared by the server and regression tests. */
'use strict';

const ISLAND_WORLD = require('./island-world-core.js');
const ISLAND_RADII = Object.freeze(ISLAND_WORLD.radii());
const ISLAND_TREE_COUNTS = Object.freeze(ISLAND_RADII.map((_, index) => ISLAND_WORLD.treeCount(index)));
const MAX_TREE_CUTS = ISLAND_WORLD.MAX_STORED_TREE_CUTS || 65536;
const TREE_COUNT_CACHE = new Map();
function treeSlotLimitForIsland(index) {
  if (TREE_COUNT_CACHE.has(index)) return TREE_COUNT_CACHE.get(index);
  const island = ISLAND_WORLD.getIsland(index);
  const count = island ? ISLAND_WORLD.treeCount(index) : 0;
  if (TREE_COUNT_CACHE.size >= 4096) TREE_COUNT_CACHE.clear();
  TREE_COUNT_CACHE.set(index, count);
  return count;
}
function validTreeCutKey(key) {
  if (typeof key !== 'string' || !/^(?:0|[1-9]\d{0,15}):(?:0|[1-9]\d{0,4})$/.test(key)) return false;
  const separator = key.indexOf(':');
  const island = Number(key.slice(0, separator));
  const tree = Number(key.slice(separator + 1));
  if (!Number.isSafeInteger(island) || !Number.isSafeInteger(tree)) return false;
  return tree < treeSlotLimitForIsland(island);
}
const WEAPONS = Object.freeze({
  tangan: Object.freeze({ damage: 8, range: 2.8, cooldown: 600 }),
  parang: Object.freeze({ damage: 14, range: 3.4, cooldown: 450 }),
  tombak: Object.freeze({ damage: 20, range: 4.6, cooldown: 700 }),
  kapak: Object.freeze({ damage: 26, range: 3.4, cooldown: 900 }),
  kapakbesi: Object.freeze({ damage: 32, range: 3.5, cooldown: 850 }),
  tombakbesi: Object.freeze({ damage: 34, range: 4.8, cooldown: 800 }),
  busur: Object.freeze({ damage: 18, range: 40, cooldown: 900 }),
  belati: Object.freeze({ damage: 10, range: 2.8, cooldown: 280 }),
  pedang: Object.freeze({ damage: 22, range: 3.8, cooldown: 450 }),
  pedangbesi: Object.freeze({ damage: 36, range: 4, cooldown: 500 })
});
const MESSAGE_INTERVALS = Object.freeze({
  s: 45, m: 90, h: 200, c: 400, A: 1000, vc: 300, V: 50, W: 250, S: 400, N: 90, P: 200, E: 350, T: 1200, IT: 180
});

function plainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function allowMessage(state, type, now, interval = MESSAGE_INTERVALS[type] || 1000) {
  if (!state || !Number.isFinite(now) || !Number.isFinite(interval) || interval < 0) return false;
  const last = state[type];
  if (Number.isFinite(last) && now - last < interval) return false;
  state[type] = now;
  return true;
}
function allowGlobalRate(client, now, maxPerSecond = 80) {
  if (!client || !Number.isFinite(now)) return false;
  if (!Number.isFinite(client.msgWindowAt) || now - client.msgWindowAt >= 1000 || now < client.msgWindowAt) {
    client.msgWindowAt = now;
    client.msgCount = 0;
  }
  client.msgCount = (client.msgCount || 0) + 1;
  return client.msgCount <= maxPerSecond;
}
const MAX_WORLD_DISTANCE = ISLAND_WORLD.INFINITE_WORLD_LIMIT;
const MAX_WORLD_COURSE = ISLAND_WORLD.INFINITE_WORLD_LIMIT;
function validIslandPosition(index, x, z) {
  if (!Number.isSafeInteger(index) || index < 0 || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  const island = ISLAND_WORLD.getIsland(index);
  return !!island && Math.hypot(x, z) <= island.radius * 1.05;
}
function validIslandTransition(previous, next, maxSteps = 2) {
  if (!Number.isSafeInteger(previous) || !Number.isSafeInteger(next) || previous < 0 || next < 0 || previous === next) return false;
  if (previous < 16 && next < 16) return ISLAND_WORLD.adjacentIslands(previous, next, maxSteps);
  const a = ISLAND_WORLD.getIsland(previous), b = ISLAND_WORLD.getIsland(next);
  if (!a || !b) return false;
  // Dynamic-to-dynamic island changes are governed by the current raft travel window
  // in validIslandTravelDistance, not by a fixed number of catalogue steps.
  if (a.infinite || b.infinite) return true;
  return Math.hypot(a.x - b.x, a.distance - b.distance) <= ISLAND_WORLD.INFINITE_CELL_SIZE * 4.25;
}
function validIslandTravelDistance(index, distance, margin = 180, course = 0) {
  const island = ISLAND_WORLD.getIsland(index);
  return !!island && ISLAND_WORLD.withinTravelWindow(index, distance, margin)
    && Number.isFinite(course) && Math.abs(island.x - course) <= island.radius + margin;
}
function validMovement(previous, next, elapsedMs, maxSpeed = 14, tolerance = 2.5) {
  if (!next || !Number.isFinite(next.x) || !Number.isFinite(next.z)) return false;
  if (!previous) return true;
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return false;
  const distance = Math.hypot(next.x - previous.x, next.z - previous.z);
  return distance <= maxSpeed * Math.min(elapsedMs, 5000) / 1000 + tolerance;
}
function getWeaponRule(weapon, gear) {
  if (typeof weapon !== 'string' || !Object.hasOwn(WEAPONS, weapon) || !plainObject(gear)) return null;
  // Tangan kosong selalu tersedia; semua senjata lain tetap wajib dimiliki.
  const owned = weapon === 'tangan' || gear[weapon] === true || gear[weapon] === 1;
  return owned ? WEAPONS[weapon] : null;
}
function validStory(value) {
  return plainObject(value)
    && Object.keys(value).every(key => ['D', 'i', 'r', 'cut', 'X', 'rv', 'H', 'rd', 'tr', 'th'].includes(key))
    && Number.isFinite(value.D) && value.D >= -MAX_WORLD_DISTANCE && value.D <= MAX_WORLD_DISTANCE
    && Number.isInteger(value.i) && value.i >= 0 && value.i <= 8
    && (value.X === undefined || (Number.isFinite(value.X) && value.X >= -MAX_WORLD_COURSE && value.X <= MAX_WORLD_COURSE))
    && (value.H === undefined || (Number.isFinite(value.H) && value.H >= -Math.PI * 4 && value.H <= Math.PI * 4))
    && (value.rd === undefined || (Number.isFinite(value.rd) && value.rd >= -1 && value.rd <= 1))
    && (value.tr === undefined || (Number.isFinite(value.tr) && value.tr >= 0 && value.tr <= 1))
    && (value.th === undefined || (Number.isFinite(value.th) && value.th >= 0 && value.th <= 1))
    && (value.rv === undefined || value.rv === 1 || value.rv === 2)
    && Array.isArray(value.r) && value.r.length <= 16
    && value.r.every(flag => flag === 0 || flag === 1 || flag === true || flag === false)
    && (value.cut === undefined || (Array.isArray(value.cut) && value.cut.length <= MAX_TREE_CUTS && new Set(value.cut).size === value.cut.length
      && value.cut.every(validTreeCutKey)));
}
function validVesselTravel(previous, next, elapsedMs, maxSpeed = 18, tolerance = 4) {
  if (!plainObject(previous) || !plainObject(next) || !Number.isFinite(elapsedMs) || elapsedMs <= 0
    || !Number.isFinite(maxSpeed) || maxSpeed <= 0 || !Number.isFinite(tolerance) || tolerance < 0
    || !Number.isFinite(previous.D) || !Number.isFinite(previous.X)
    || !Number.isFinite(next.D) || !Number.isFinite(next.X)) return false;
  const distance = Math.hypot(next.X - previous.X, next.D - previous.D);
  return distance <= maxSpeed * Math.min(elapsedMs, 5000) / 1000 + tolerance;
}
function sameOrigin(origin, host, allowedOrigins = []) {
  if (origin == null || origin === '') return true; // CLI/native clients may omit Origin.
  if (typeof origin !== 'string' || typeof host !== 'string' || !host) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.host.toLowerCase() === host.toLowerCase()) return true;
    return Array.isArray(allowedOrigins) && allowedOrigins.includes(parsed.origin);
  } catch (_) { return false; }
}

module.exports = Object.freeze({ ISLAND_RADII, ISLAND_TREE_COUNTS, MAX_TREE_CUTS, MAX_WORLD_DISTANCE, MAX_WORLD_COURSE, WEAPONS, MESSAGE_INTERVALS, plainObject, allowMessage,
  allowGlobalRate, validIslandPosition, validIslandTransition, validIslandTravelDistance, validMovement, getWeaponRule, validStory, validVesselTravel, sameOrigin });
