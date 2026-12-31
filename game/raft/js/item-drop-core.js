/* Validated persistent world drops with single-claim semantics. */
'use strict';
const crypto = require('node:crypto');
const Inventory = require('./item-inventory-core.js');
const ItemSystem = require('./item-system-core.js');
const VesselAttachment = require('./vessel-attachment-core.js');
const MAX_DROPS = 256;
const TTL_MS = 30 * 60 * 1000;
const id = () => crypto.randomBytes(12).toString('hex');
function validDrop(drop, now = Date.now()) {
  return !!drop && typeof drop === 'object' && !Array.isArray(drop)
    && typeof drop.id === 'string' && /^[a-f0-9]{24}$/.test(drop.id)
    && Inventory.isId(drop.itemId) && Number.isSafeInteger(drop.quantity) && drop.quantity > 0 && drop.quantity <= ItemSystem.maxStack(drop.itemId)
    && [drop.x, drop.y, drop.z].every(Number.isFinite)
    && Number.isInteger(drop.island) && drop.island >= -1 && drop.island < 16
    && (drop.floating === undefined || typeof drop.floating === 'boolean')
    && (drop.attachment === undefined || (VesselAttachment.validAttachment(drop.attachment) && drop.island === -1 && drop.floating !== true))
    && ['vx', 'vz'].every(key => drop[key] === undefined || (Number.isFinite(drop[key]) && Math.abs(drop[key]) <= 3))
    && Number.isSafeInteger(drop.createdAt) && drop.createdAt <= now + 60000 && now - drop.createdAt <= TTL_MS;
}
function normaliseDrops(raw, now = Date.now()) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(row => validDrop(row, now)).slice(-MAX_DROPS).map(row => ({ ...row }));
}
function createDrops(itemId, quantity, position, now = Date.now()) {
  if (!Inventory.isId(itemId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999
    || !position || ![position.x, position.y, position.z].every(Number.isFinite)
    || !Number.isInteger(position.island) || position.island < -1 || position.island >= 16) return [];
  const result = [];
  for (let remaining = quantity; remaining > 0; remaining -= Math.min(remaining, ItemSystem.maxStack(itemId))) {
    result.push({ id: id(), itemId, quantity: Math.min(remaining, ItemSystem.maxStack(itemId)), x: position.x, y: position.y, z: position.z, island: position.island, floating: position.floating === true && !position.attachment, ...(position.attachment ? { attachment: { ...position.attachment } } : {}), ...(position.floating === true && !position.attachment ? { vx: Number.isFinite(position.vx) ? position.vx : 0, vz: Number.isFinite(position.vz) ? position.vz : 0 } : {}), createdAt: now });
  }
  return result;
}
function near(drop, player, now = Date.now(), radius = 3.5) {
  if (!validDrop(drop, now) || !player || !Number.isFinite(player.x) || !Number.isFinite(player.z)
    || !Number.isInteger(player.island)) return false;
  return drop.island === player.island && Math.hypot(drop.x - player.x, drop.z - player.z) <= radius;
}
function withinReach(drop, player, now = Date.now(), radius = 3.5, maxVertical = 8) {
  if (!validDrop(drop, now) || !player || !Number.isFinite(player.x) || !Number.isFinite(player.z)
    || !Number.isInteger(player.island) || !Number.isFinite(radius) || radius < 0
    || !Number.isFinite(maxVertical) || maxVertical < 0) return false;
  // Hook may reel in genuinely floating ocean loot across a shoreline boundary.
  // Ground drops still remain scoped to their originating island.
  if (drop.island !== player.island && !(drop.floating === true && radius > 3.5)) return false;
  if (Number.isFinite(player.y) && Math.abs(drop.y - player.y) > maxVertical) return false;
  return Math.hypot(drop.x - player.x, drop.z - player.z) <= radius;
}
function take(drops, dropId, now = Date.now()) {
  if (!Array.isArray(drops) || typeof dropId !== 'string') return { ok: false, reason: 'Drop tidak valid.' };
  const index = drops.findIndex(row => row.id === dropId && validDrop(row, now));
  if (index < 0) return { ok: false, reason: 'Item sudah diambil atau kedaluwarsa.' };
  const item = drops[index];
  return { ok: true, item, drops: drops.filter((_, i) => i !== index) };
}
function driftFloating(drops, dt, now = Date.now()) {
  if (!Array.isArray(drops) || !Number.isFinite(dt) || dt <= 0) return drops;
  const step = Math.max(0, Math.min(.25, dt));
  for (const drop of drops) {
    if (!drop || drop.floating !== true) continue;
    const seed = parseInt(String(drop.id || '0').slice(0, 6), 16) / 0xffffff || 0;
    const phase = seed * Math.PI * 2;
    const vx = Number.isFinite(drop.vx) ? drop.vx : Math.cos(phase) * .35;
    const vz = Number.isFinite(drop.vz) ? drop.vz : .22 + Math.sin(phase * .7) * .3;
    const currentX = Math.cos(now / 12000 + phase) * .16;
    const currentZ = Math.sin(now / 15000 + phase * .8) * .13;
    drop.vx = vx; drop.vz = vz;
    drop.x = Math.round((drop.x + (vx + currentX) * step) * 1000) / 1000;
    drop.z = Math.round((drop.z + (vz + currentZ) * step) * 1000) / 1000;
  }
  return drops;
}
function pruneDistantFloating(drops, players, now = Date.now(), maxDistance = 120, minAge = 45000) {
  if (!Array.isArray(drops) || !Array.isArray(players) || !players.length) return { drops: Array.isArray(drops) ? drops : [], removed: [] };
  const kept = [], removed = [];
  for (const drop of drops) {
    const oldEnough = drop && drop.floating === true && now - drop.createdAt >= minAge;
    const distant = oldEnough && players.every(player => player && Number.isFinite(player.x) && Number.isFinite(player.z)
      && Math.hypot(drop.x - player.x, drop.z - player.z) > maxDistance);
    (distant ? removed : kept).push(drop);
  }
  return { drops: kept, removed };
}
function expire(drops, now = Date.now()) { return normaliseDrops(drops, now); }
module.exports = Object.freeze({ MAX_DROPS, TTL_MS, validDrop, normaliseDrops, createDrops, near, withinReach, take, driftFloating, pruneDistantFloating, expire });
