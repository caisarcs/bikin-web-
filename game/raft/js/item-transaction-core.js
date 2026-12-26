/* Idempotent server-side inventory transaction ledger. */
'use strict';
const Inventory = require('./item-inventory-core.js');
const ItemSystem = require('./item-system-core.js');
const Trade = require('./npc.js');
const crypto = require('node:crypto');
const REQUEST_ID = /^[a-zA-Z0-9_-]{12,64}$/;
const HISTORY_LIMIT = 128;
function createLedger(inventoryState) {
  if (!Inventory.validate(inventoryState)) throw new TypeError('Inventory state tidak valid');
  return { state: inventoryState, history: new Map() };
}
function response(ledger, requestId, result, extra = {}) {
  const payload = { ok: !!result.ok, requestId, revision: ledger.state.revision, inventoryState: ledger.state, inventory: Inventory.toLegacy(ledger.state), durability: Inventory.durabilityMap(ledger.state), ...extra };
  if (!result.ok) payload.reason = result.reason || 'Transaksi ditolak.';
  return payload;
}
function apply(ledger, request, context = {}) {
  if (!ledger || !(ledger.history instanceof Map) || !Inventory.validate(ledger.state)) throw new TypeError('Ledger transaksi tidak valid');
  if (!request || typeof request !== 'object' || !REQUEST_ID.test(request.requestId || '') || !Number.isSafeInteger(request.baseRevision) || request.baseRevision < 0 || typeof request.action !== 'string')
    return { ok: false, requestId: request && request.requestId, reason: 'Format transaksi tidak valid.' };
  const prior = ledger.history.get(request.requestId);
  if (prior) return { ...prior, replayed: true };
  if (request.baseRevision !== ledger.state.revision) return { ok: false, requestId: request.requestId, reason: 'Inventaris berubah. Sinkronkan ulang sebelum mencoba lagi.', revision: ledger.state.revision, inventoryState: ledger.state, inventory: Inventory.toLegacy(ledger.state), durability: Inventory.durabilityMap(ledger.state) };
  let next = ledger.state, extra = {}, result = { ok: false, reason: 'Jenis transaksi tidak didukung.' };
  const createId = context.createId || (() => crypto.randomBytes(16).toString('hex'));
  if (request.action === 'craft') {
    const recipe = ItemSystem.recipes()[request.recipeId];
    if (!recipe) result = { ok: false, reason: 'Resep tidak dikenal.' };
    else if (context.canCraft && !context.canCraft(recipe, request)) result = { ok: false, reason: 'Stasiun crafting tidak valid atau terlalu jauh.' };
    else {
      const legacy = Inventory.toLegacy(next);
      const crafted = ItemSystem.craft(legacy, recipe, { capacity: Number.isFinite(context.capacity) ? context.capacity : ItemSystem.DEFAULT_CAPACITY,
        unlocked: context.unlocked ? context.unlocked(recipe) : true, stationReady: true,
        alreadyOwned: recipe.equipment === true && !!(context.gear && context.gear[recipe.out || recipe.id]) });
      if (!crafted.ok) result = { ok: false, reason: crafted.reason };
      else {
        const removed = Inventory.createEmpty(next.revision);
        let working = next;
        for (const [id, qty] of Object.entries(recipe.cost)) {
          const cut = Inventory.remove(working, id, qty); if (!cut.ok) { working = null; break; } working = cut.state;
        }
        if (!working) result = { ok: false, reason: 'Bahan berubah sebelum crafting selesai.' };
        else {
          const outputId = recipe.out || recipe.id, outputQty = recipe.quantity || recipe.outCount || 1;
          const gear = { ...(context.gear || {}) };
          if (recipe.equipment === true) {
            for (let i = 0; i < outputQty; i++) {
              const added = Inventory.add(working, outputId, 1, { capacity: Number.isFinite(context.capacity) ? context.capacity : ItemSystem.DEFAULT_CAPACITY, createId });
              if (!added.ok) { working = null; break; }
              working = added.state;
            }
            if (working) gear[outputId] = true;
          } else {
            const added = Inventory.add(working, outputId, outputQty, { capacity: Number.isFinite(context.capacity) ? context.capacity : ItemSystem.DEFAULT_CAPACITY, createId });
            if (!added.ok) working = null; else working = added.state;
          }
          if (!working) result = { ok: false, reason: 'Kapasitas atau slot tidak cukup untuk hasil crafting.' };
          else { next = working; extra.gear = gear; extra.output = { id: outputId, quantity: outputQty }; result = { ok: true }; }
        }
      }
    }
  } else if (request.action === 'drop' || request.action === 'consume' || request.action === 'grant') {
    const { itemId, quantity } = request;
    if (!Inventory.isId(itemId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) result = { ok: false, reason: 'Item atau jumlah tidak valid.' };
    else if (request.action === 'grant' && !(context.allowGrant && context.allowGrant(request))) result = { ok: false, reason: 'Sumber hadiah tidak terverifikasi.' };
    else {
      const changed = request.action === 'grant'
        ? Inventory.add(next, itemId, quantity, { capacity: context.capacity || ItemSystem.DEFAULT_CAPACITY, createId })
        : Inventory.remove(next, itemId, quantity);
      if (!changed.ok) result = { ok: false, reason: changed.reason };
      else {
        next = request.action === 'grant' ? changed.state : changed.state;
        if (request.action === 'drop') extra.dropped = { id: itemId, quantity };
        result = { ok: true };
      }
    }
  } else if (request.action === 'pickup') {
    const drop = context.drop;
    if (!drop || !Inventory.isId(drop.itemId) || !Number.isSafeInteger(drop.quantity) || drop.quantity < 1) result = { ok: false, reason: 'Sumber pickup tidak valid.' };
    else if (context.canPickup && !context.canPickup(drop, request)) result = { ok: false, reason: 'Item terlalu jauh atau sudah tidak tersedia.' };
    else {
      const added = Inventory.add(next, drop.itemId, drop.quantity, { capacity: context.capacity || ItemSystem.DEFAULT_CAPACITY, createId });
      if (!added.ok) result = { ok: false, reason: 'Kapasitas atau slot inventaris tidak cukup untuk mengambil seluruh item.' };
      else { next = added.state; extra.pickedUp = { id: drop.itemId, quantity: drop.quantity }; extra.dropId = drop.id; result = { ok: true }; }
    }
  } else if (request.action === 'trade') {
    const offer = Trade.findOffer(request.offerId);
    if (!offer) result = { ok: false, reason: 'Penawaran barter tidak ditemukan.' };
    else {
      let working = next;
      for (const [id, qty] of Object.entries(offer.cost)) { const cut = Inventory.remove(working, id, qty); if (!cut.ok) { working = null; break; } working = cut.state; }
      if (!working) result = { ok: false, reason: 'Bahan barter belum cukup.' };
      else {
        for (const [id, qty] of Object.entries(offer.reward)) { const added = Inventory.add(working, id, qty, { capacity: context.capacity || ItemSystem.DEFAULT_CAPACITY, createId }); if (!added.ok) { working = null; break; } working = added.state; }
        if (!working) result = { ok: false, reason: 'Tas atau slot tidak cukup untuk hadiah barter.' };
        else { next = working; extra.offer = offer.id; result = { ok: true }; }
      }
    }
  } else if (request.action === 'damage') {
    const changed = Inventory.damage(next, request.instanceUid, request.amount);
    if (!changed.ok) result = { ok: false, reason: changed.reason };
    else { next = changed.state; extra.damage = { broken: changed.broken, itemId: changed.itemId, instanceUid: changed.instanceUid, durability: changed.durability }; result = { ok: true }; }
  }
  if (result.ok) next = { ...next, revision: next.revision + 1 };
  ledger.state = next;
  const out = response(ledger, request.requestId, result, extra);
  ledger.history.set(request.requestId, out);
  while (ledger.history.size > HISTORY_LIMIT) ledger.history.delete(ledger.history.keys().next().value);
  return out;
}
module.exports = Object.freeze({ createLedger, apply, REQUEST_ID, HISTORY_LIMIT });
