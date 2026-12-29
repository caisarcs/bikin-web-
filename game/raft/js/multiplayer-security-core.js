/* Pure multiplayer security rules shared by the server and regression tests. */
'use strict';

const ISLAND_WORLD = require('./island-world-core.js');
const ISLAND_RADII = Object.freeze(ISLAND_WORLD.radii());
const ISLAND_TREE_COUNTS = Object.freeze(ISLAND_RADII.map((_, index) => ISLAND_WORLD.treeCount(index)));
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
  s: 45, m: 90, h: 200, c: 400, A: 1000, vc: 300, V: 50, W: 250, S: 2500, P: 200, E: 350, T: 1200, IT: 180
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
function validIslandPosition(index, x, z) {
  if (!Number.isInteger(index) || index < 0 || index >= ISLAND_RADII.length
    || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  return Math.hypot(x, z) <= ISLAND_RADII[index] * 1.05;
}
function validIslandTransition(previous, next, maxSteps = 2) {
  return Number.isInteger(previous) && Number.isInteger(next)
    && ISLAND_WORLD.adjacentIslands(previous, next, maxSteps);
}
function validIslandTravelDistance(index, distance, margin = 180) {
  return ISLAND_WORLD.withinTravelWindow(index, distance, margin);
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
    && Object.keys(value).every(key => key === 'D' || key === 'i' || key === 'r' || key === 'cut' || key === 'X' || key === 'rv')
    && Number.isFinite(value.D) && value.D >= 0 && value.D <= 1e7
    && Number.isInteger(value.i) && value.i >= 0 && value.i <= 8
    && (value.X === undefined || (Number.isFinite(value.X) && value.X >= -48 && value.X <= 48))
    && (value.rv === undefined || value.rv === 1 || value.rv === 2)
    && Array.isArray(value.r) && value.r.length <= 16
    && value.r.every(flag => flag === 0 || flag === 1 || flag === true || flag === false)
    && (value.cut === undefined || (Array.isArray(value.cut) && value.cut.length <= 740 && new Set(value.cut).size === value.cut.length
      && value.cut.every(key => {
        if (typeof key !== 'string' || !/^(?:[0-9]|1[0-5]):[0-9]{1,3}$/.test(key)) return false;
        const [island, tree] = key.split(':').map(Number);
        return island < ISLAND_RADII.length && tree < ISLAND_TREE_COUNTS[island];
      })));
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

module.exports = Object.freeze({ ISLAND_RADII, ISLAND_TREE_COUNTS, WEAPONS, MESSAGE_INTERVALS, plainObject, allowMessage,
  allowGlobalRate, validIslandPosition, validIslandTransition, validIslandTravelDistance, validMovement, getWeaponRule, validStory, sameOrigin });
