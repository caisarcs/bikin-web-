/* Slot/instance inventory model with a lossless adapter for legacy item-count maps. */
(function (root) {
  'use strict';
  const Catalogue = typeof module === 'object' && module.exports ? require('./items.js') : root.RAFT_ITEMS;
  const ITEMS = Catalogue.items;
  const MAX_SLOTS = 512;
  const MAX_COUNT = 1000000;
  const QUALITIES = new Set(['standard', 'refined', 'superior', 'exceptional']);
  const plain = value => !!value && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  const clone = value => JSON.parse(JSON.stringify(value));
  function makeId() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID().replace(/-/g, '');
      if (typeof require === 'function') return require('node:crypto').randomBytes(16).toString('hex');
    } catch (_) { /* use the portable fallback below */ }
    return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 18);
  }
  const isId = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, id);
  const stackLimit = id => isId(id) ? ITEMS[id].stack : 0;
  const isDurable = id => isId(id) && Number.isFinite(ITEMS[id].durability) && ITEMS[id].durability > 0;
  const itemWeight = id => isId(id) && Number.isFinite(ITEMS[id].weight) ? ITEMS[id].weight : 0;
  function createEmpty(revision = 0) { return { version: 1, revision, slots: [] }; }
  function slotCount(state) { return state && Array.isArray(state.slots) ? state.slots.length : 0; }
  function totalWeight(state) {
    return (state?.slots || []).reduce((sum, slot) => sum + itemWeight(slot.id) * slot.quantity, 0);
  }
  function count(state, id) {
    return (state?.slots || []).reduce((sum, slot) => sum + (slot.id === id ? slot.quantity : 0), 0);
  }
  function validSlot(slot) {
    if (!plain(slot) || typeof slot.uid !== 'string' || !/^[a-zA-Z0-9_-]{12,64}$/.test(slot.uid)
      || !isId(slot.id) || !Number.isSafeInteger(slot.quantity) || slot.quantity < 1 || slot.quantity > stackLimit(slot.id)
      || !QUALITIES.has(slot.quality)) return false;
    if (isDurable(slot.id)) return slot.quantity === 1 && Number.isFinite(slot.durability)
      && slot.durability >= 0 && slot.durability <= ITEMS[slot.id].durability;
    return slot.durability === undefined;
  }
  function validate(state, options = {}) {
    if (!plain(state) || state.version !== 1 || !Number.isSafeInteger(state.revision) || state.revision < 0
      || !Array.isArray(state.slots) || state.slots.length > (options.maxSlots || MAX_SLOTS)) return false;
    const seen = new Set();
    for (const slot of state.slots) {
      if (!validSlot(slot) || seen.has(slot.uid)) return false;
      seen.add(slot.uid);
    }
    if (Number.isFinite(options.capacity) && totalWeight(state) > options.capacity + 1e-9) return false;
    return true;
  }
  function normalise(state, options = {}) {
    if (!plain(state) || state.version !== 1 || !Array.isArray(state.slots)) return null;
    const slots = [], seen = new Set();
    for (const source of state.slots.slice(0, MAX_SLOTS)) {
      if (!plain(source) || !isId(source.id)) continue;
      let uid = typeof source.uid === 'string' && /^[a-zA-Z0-9_-]{12,64}$/.test(source.uid) ? source.uid : (options.createId || makeId)();
      if (seen.has(uid)) uid = (options.createId || makeId)();
      seen.add(uid);
      const quality = QUALITIES.has(source.quality) ? source.quality : (ITEMS[source.id].quality || 'standard');
      const quantity = Number.isSafeInteger(source.quantity) ? Math.max(1, Math.min(stackLimit(source.id), source.quantity)) : 1;
      if (isDurable(source.id)) {
        const durability = Number.isFinite(source.durability) ? Math.max(0, Math.min(ITEMS[source.id].durability, source.durability)) : ITEMS[source.id].durability;
        slots.push({ uid, id: source.id, quantity: 1, quality, durability });
      } else slots.push({ uid, id: source.id, quantity, quality });
    }
    const result = { version: 1, revision: Number.isSafeInteger(state.revision) && state.revision >= 0 ? state.revision : 0, slots };
    return validate(result) ? result : null;
  }
  function fromLegacy(inventory, durability = {}, options = {}) {
    if (!plain(inventory)) return createEmpty();
    const state = createEmpty(Number.isSafeInteger(options.revision) && options.revision >= 0 ? options.revision : 0);
    const createId = options.createId || makeId;
    for (const [id, raw] of Object.entries(inventory)) {
      if (!isId(id) || !Number.isSafeInteger(raw) || raw <= 0 || raw > MAX_COUNT) continue;
      let remaining = raw;
      if (isDurable(id)) {
        const initial = Number.isFinite(durability[id]) ? Math.max(0, Math.min(ITEMS[id].durability, durability[id])) : ITEMS[id].durability;
        while (remaining > 0 && state.slots.length < MAX_SLOTS) {
          state.slots.push({ uid: createId(), id, quantity: 1, quality: ITEMS[id].quality || 'standard', durability: remaining === raw ? initial : ITEMS[id].durability });
          remaining--;
        }
      } else {
        while (remaining > 0 && state.slots.length < MAX_SLOTS) {
          const quantity = Math.min(stackLimit(id), remaining);
          state.slots.push({ uid: createId(), id, quantity, quality: ITEMS[id].quality || 'standard' });
          remaining -= quantity;
        }
      }
      if (remaining > 0) return null;
    }
    return state;
  }
  function toLegacy(state, template = {}) {
    const result = Object.create(null);
    if (plain(template)) for (const [id, amount] of Object.entries(template)) if (isId(id) && Number.isSafeInteger(amount) && amount === 0) result[id] = 0;
    for (const slot of state?.slots || []) result[slot.id] = (result[slot.id] || 0) + slot.quantity;
    return result;
  }
  function durabilityMap(state) {
    const result = Object.create(null);
    for (const slot of state?.slots || []) if (isDurable(slot.id) && !Object.prototype.hasOwnProperty.call(result, slot.id)) result[slot.id] = slot.durability;
    return result;
  }
  function add(state, id, quantity, options = {}) {
    if (!validate(state) || !isId(id) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_COUNT) return { ok: false, reason: 'Permintaan penambahan item tidak valid.', state };
    const next = clone(state), createId = options.createId || makeId, quality = QUALITIES.has(options.quality) ? options.quality : (ITEMS[id].quality || 'standard');
    const limit = Number.isFinite(options.capacity) ? options.capacity : Infinity;
    let accepted = 0, remaining = quantity;
    const freeWeight = Math.max(0, limit - totalWeight(next)), weight = itemWeight(id);
    if (weight > 0) remaining = Math.min(remaining, Math.floor((freeWeight + 1e-9) / weight));
    if (isDurable(id)) {
      while (remaining > 0 && next.slots.length < MAX_SLOTS) {
        const durability = Number.isFinite(options.durability) ? Math.max(0, Math.min(ITEMS[id].durability, options.durability)) : ITEMS[id].durability;
        next.slots.push({ uid: createId(), id, quantity: 1, quality, durability }); remaining--; accepted++;
      }
    } else {
      for (const slot of next.slots) {
        if (!remaining) break;
        if (slot.id !== id || slot.quality !== quality || slot.quantity >= stackLimit(id)) continue;
        const moved = Math.min(remaining, stackLimit(id) - slot.quantity); slot.quantity += moved; remaining -= moved; accepted += moved;
      }
      while (remaining > 0 && next.slots.length < MAX_SLOTS) {
        const moved = Math.min(remaining, stackLimit(id)); next.slots.push({ uid: createId(), id, quantity: moved, quality }); remaining -= moved; accepted += moved;
      }
    }
    return { ok: accepted === quantity, state: next, added: accepted, overflow: quantity - accepted, weight: totalWeight(next), reason: accepted === quantity ? null : 'Kapasitas atau slot inventaris penuh.' };
  }
  function remove(state, id, quantity) {
    if (!validate(state) || !isId(id) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_COUNT) return { ok: false, reason: 'Permintaan pengurangan item tidak valid.', state };
    if (count(state, id) < quantity) return { ok: false, reason: 'Jumlah item tidak cukup.', state };
    const next = clone(state), removed = []; let remaining = quantity;
    for (let i = next.slots.length - 1; i >= 0 && remaining > 0; i--) {
      const slot = next.slots[i]; if (slot.id !== id) continue;
      const take = Math.min(remaining, slot.quantity);
      if (take === slot.quantity) { removed.push(slot); next.slots.splice(i, 1); }
      else { slot.quantity -= take; removed.push({ ...slot, uid: 'removed_' + slot.uid, quantity: take }); }
      remaining -= take;
    }
    return { ok: true, state: next, removed: removed.reverse(), quantity, weight: totalWeight(next) };
  }
  function transfer(state, destination, slotUid, quantity, options = {}) {
    if (!validate(state) || !validate(destination) || typeof slotUid !== 'string' || !Number.isSafeInteger(quantity) || quantity < 1) return { ok: false, reason: 'Transfer tidak valid.' };
    const sourceSlot = state.slots.find(slot => slot.uid === slotUid);
    if (!sourceSlot || sourceSlot.quantity < quantity) return { ok: false, reason: 'Stack sumber tidak tersedia.' };
    const source = clone(state), target = clone(destination), sourceIndex = source.slots.findIndex(slot => slot.uid === slotUid);
    const incoming = { ...sourceSlot, quantity };
    if (Number.isFinite(options.capacity) && totalWeight(target) + itemWeight(incoming.id) * quantity > options.capacity + 1e-9)
      return { ok: false, reason: 'Tujuan tidak memiliki kapasitas berat yang cukup.' };
    if (isDurable(incoming.id)) {
      if (quantity !== 1 || target.slots.length >= MAX_SLOTS || target.slots.some(slot => slot.uid === incoming.uid))
        return { ok: false, reason: 'Slot tujuan tidak dapat menerima instance perkakas.' };
      target.slots.push(incoming);
    } else {
      let remaining = quantity;
      for (const slot of target.slots) {
        if (slot.id !== incoming.id || slot.quality !== incoming.quality || slot.quantity >= stackLimit(incoming.id)) continue;
        const moved = Math.min(remaining, stackLimit(incoming.id) - slot.quantity); slot.quantity += moved; remaining -= moved;
        if (!remaining) break;
      }
      while (remaining > 0 && target.slots.length < MAX_SLOTS) {
        const moved = Math.min(remaining, stackLimit(incoming.id));
        target.slots.push({ uid: (options.createId || makeId)(), id: incoming.id, quantity: moved, quality: incoming.quality }); remaining -= moved;
      }
      if (remaining > 0) return { ok: false, reason: 'Slot tujuan penuh.' };
    }
    const left = sourceSlot.quantity - quantity;
    if (left === 0) source.slots.splice(sourceIndex, 1); else source.slots[sourceIndex].quantity = left;
    return { ok: true, source, destination: target, moved: quantity, instanceUid: isDurable(incoming.id) ? incoming.uid : null };
  }
  function damage(state, instanceUid, amount = 1) {
    if (!validate(state) || typeof instanceUid !== 'string' || !Number.isFinite(amount) || amount <= 0) return { ok: false, reason: 'Kerusakan durability tidak valid.', state };
    const next = clone(state), slot = next.slots.find(row => row.uid === instanceUid);
    if (!slot || !isDurable(slot.id)) return { ok: false, reason: 'Instance perkakas tidak ditemukan.', state };
    slot.durability = Math.max(0, slot.durability - amount);
    const broken = slot.durability <= 0;
    if (broken) next.slots.splice(next.slots.indexOf(slot), 1);
    return { ok: true, state: next, broken, durability: broken ? 0 : slot.durability, itemId: slot.id, instanceUid };
  }
  function findInstance(state, uid) { return state?.slots?.find(slot => slot.uid === uid) || null; }
  const api = Object.freeze({ MAX_SLOTS, QUALITIES: Object.freeze([...QUALITIES]), createEmpty, slotCount, totalWeight, count, isId, isDurable,
    validate, normalise, fromLegacy, toLegacy, durabilityMap, add, remove, transfer, damage, findInstance });
  root.RAFT_ITEM_INVENTORY = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
