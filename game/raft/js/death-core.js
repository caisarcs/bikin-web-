/* F10.2 player-death drops: validated, deterministic helpers shared by browser/server tests. */
(function (root) {
  'use strict';
  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const VesselAttachment = typeof module === 'object' && module.exports ? require('./vessel-attachment-core.js') : root.RAFT_VESSEL_ATTACHMENT_CORE;
  const TTL_MS = 15 * 60 * 1000;
  const MAX_ITEMS = 80;
  const MAX_COUNT = 1000000;
  const KEY = /^[A-Za-z][A-Za-z0-9]{0,39}$/;

  function cleanItems(items) {
    if (!items || typeof items !== 'object' || Array.isArray(items)) return {};
    const out = {};
    for (const [id, count] of Object.entries(items).slice(0, MAX_ITEMS)) {
      if (KEY.test(id) && ItemSystem.isItemId(id) && Number.isSafeInteger(count) && count > 0 && count <= MAX_COUNT) out[id] = count;
    }
    return out;
  }
  function createDrop({ id, owner = 'Penyintas', items, x = 0, y = 0, z = 0, island = -1, attachment, now = Date.now(), ttl = TTL_MS }) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{6,64}$/.test(id)) return null;
    if (![x, y, z, island, now, ttl].every(Number.isFinite) || !Number.isInteger(island) || island < -1 || island > 63 || Math.abs(x) > 5000 || Math.abs(z) > 5000 || y < -100 || y > 1000 || ttl <= 0 || ttl > TTL_MS) return null;
    if (attachment !== undefined && (!VesselAttachment?.validAttachment?.(attachment) || island !== -1)) return null;
    const contents = cleanItems(items);
    if (!Object.keys(contents).length) return null;
    return { id, owner: String(owner).slice(0, 32), items: contents, x, y, z, island, ...(attachment ? { attachment: { ...attachment } } : {}), createdAt: now, expiresAt: now + ttl };
  }
  function validDrop(drop, now = Date.now()) {
    if (!drop || typeof drop !== 'object' || Array.isArray(drop)) return false;
    if (typeof drop.id !== 'string' || !/^[a-zA-Z0-9_-]{6,64}$/.test(drop.id)) return false;
    if (![drop.x, drop.y, drop.z, drop.createdAt, drop.expiresAt, now].every(Number.isFinite)) return false;
    if (drop.island !== undefined && (!Number.isInteger(drop.island) || drop.island < -1 || drop.island > 63)) return false;
    if (drop.attachment !== undefined && (!VesselAttachment?.validAttachment?.(drop.attachment) || drop.island !== -1)) return false;
    if (Math.abs(drop.x) > 5000 || Math.abs(drop.z) > 5000 || drop.y < -100 || drop.y > 1000) return false;
    if (drop.expiresAt <= drop.createdAt || drop.expiresAt - drop.createdAt > TTL_MS || drop.expiresAt <= now) return false;
    return Object.keys(cleanItems(drop.items)).length > 0;
  }
  function expireDrops(drops, now = Date.now()) {
    if (!Array.isArray(drops)) return [];
    return drops.filter(drop => validDrop(drop, now)).slice(-128).map(drop => ({
      id: drop.id, owner: String(drop.owner || 'Penyintas').slice(0, 32), items: cleanItems(drop.items),
      x: drop.x, y: drop.y, z: drop.z, island: Number.isInteger(drop.island) ? drop.island : -1, ...(drop.attachment ? { attachment: { ...drop.attachment } } : {}), createdAt: drop.createdAt, expiresAt: drop.expiresAt
    }));
  }
  function takeDrop(drops, id, now = Date.now()) {
    const live = expireDrops(drops, now);
    const index = live.findIndex(drop => drop.id === id);
    if (index < 0) return { drops: live, items: null };
    const [drop] = live.splice(index, 1);
    return { drops: live, items: drop.items };
  }
  const api = Object.freeze({ TTL_MS, cleanItems, createDrop, validDrop, expireDrops, takeDrop });
  root.RAFT_DEATH_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
