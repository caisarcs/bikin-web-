/* Shared inventory, stack, transfer, crafting, durability and environment-loot rules. */
(function (root) {
  'use strict';
  const Catalogue = typeof module === 'object' && module.exports
    ? require('./items.js') : root.RAFT_ITEMS;
  const ITEMS = Catalogue.items;
  const MAX_COUNT = 1000000;
  const DEFAULT_CAPACITY = 250;
  const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor']);
  let RECIPE_MAP = Object.freeze({});
  const ENVIRONMENT_LOOT = Object.freeze({
    ocean: Object.freeze([{ id: 'kayu', min: 1, max: 3, weight: 40 }, { id: 'plastik', min: 1, max: 3, weight: 28 }, { id: 'daun', min: 1, max: 2, weight: 18 }, { id: 'tali', min: 1, max: 1, weight: 6 }, { id: 'botol', min: 1, max: 1, weight: 4 }, { id: 'kaleng', min: 1, max: 1, weight: 4 }]),
    tropical: Object.freeze([{ id: 'kayu', min: 1, max: 3, weight: 22 }, { id: 'kelapa', min: 1, max: 2, weight: 22 }, { id: 'daun', min: 1, max: 3, weight: 20 }, { id: 'nanas', min: 1, max: 2, weight: 12 }, { id: 'mangga', min: 1, max: 2, weight: 10 }, { id: 'seedaloe', min: 1, max: 1, weight: 7 }, { id: 'bunga', min: 1, max: 2, weight: 7 }]),
    rocky: Object.freeze([{ id: 'batu', min: 1, max: 3, weight: 28 }, { id: 'pasir', min: 1, max: 3, weight: 22 }, { id: 'tanahliat', min: 1, max: 2, weight: 18 }, { id: 'bijihbesi', min: 1, max: 2, weight: 14 }, { id: 'bijihtembaga', min: 1, max: 1, weight: 10 }, { id: 'kerang', min: 1, max: 2, weight: 8 }]),
    reef: Object.freeze([{ id: 'rumputlaut', min: 1, max: 3, weight: 30 }, { id: 'kerang', min: 1, max: 3, weight: 25 }, { id: 'pasir', min: 1, max: 2, weight: 18 }, { id: 'batu', min: 1, max: 2, weight: 12 }, { id: 'cangkang', min: 1, max: 1, weight: 8 }, { id: 'bunga', min: 1, max: 2, weight: 7 }]),
    mangrove: Object.freeze([{ id: 'kayu', min: 1, max: 3, weight: 22 }, { id: 'daun', min: 1, max: 3, weight: 20 }, { id: 'rumputlaut', min: 1, max: 2, weight: 18 }, { id: 'tanahliat', min: 1, max: 2, weight: 14 }, { id: 'seedrami', min: 1, max: 1, weight: 12 }, { id: 'kelapa', min: 1, max: 2, weight: 14 }]),
    lush: Object.freeze([{ id: 'kelapa', min: 1, max: 2, weight: 20 }, { id: 'bunga', min: 1, max: 3, weight: 18 }, { id: 'nanas', min: 1, max: 2, weight: 16 }, { id: 'mangga', min: 1, max: 2, weight: 16 }, { id: 'seedaloe', min: 1, max: 1, weight: 10 }, { id: 'seedrami', min: 1, max: 1, weight: 10 }, { id: 'madu', min: 1, max: 1, weight: 10 }]),
    cold: Object.freeze([{ id: 'batu', min: 1, max: 3, weight: 24 }, { id: 'bijihbesi', min: 1, max: 2, weight: 20 }, { id: 'bijihtembaga', min: 1, max: 2, weight: 14 }, { id: 'bulu', min: 1, max: 3, weight: 16 }, { id: 'kulit', min: 1, max: 2, weight: 14 }, { id: 'wol', min: 1, max: 1, weight: 12 }]),
    wreck: Object.freeze([{ id: 'besi', min: 1, max: 3, weight: 22 }, { id: 'plastik', min: 1, max: 2, weight: 18 }, { id: 'kayu', min: 1, max: 2, weight: 16 }, { id: 'tali', min: 1, max: 2, weight: 12 }, { id: 'baut', min: 1, max: 1, weight: 12 }, { id: 'engsel', min: 1, max: 1, weight: 8 }, { id: 'koin', min: 1, max: 2, weight: 12 }]),
    urban: Object.freeze([{ id: 'besi', min: 1, max: 3, weight: 24 }, { id: 'baut', min: 1, max: 2, weight: 18 }, { id: 'engsel', min: 1, max: 2, weight: 16 }, { id: 'ingotbesi', min: 1, max: 1, weight: 12 }, { id: 'papanSirkuit', min: 1, max: 1, weight: 8 }, { id: 'baterai', min: 1, max: 1, weight: 8 }, { id: 'koin', min: 1, max: 2, weight: 14 }]),
    oasis: Object.freeze([{ id: 'kelapa', min: 1, max: 2, weight: 24 }, { id: 'air', min: 1, max: 2, weight: 22 }, { id: 'bunga', min: 1, max: 2, weight: 12 }, { id: 'nanas', min: 1, max: 2, weight: 14 }, { id: 'semangka', min: 1, max: 1, weight: 14 }, { id: 'mangga', min: 1, max: 2, weight: 14 }])
  });

  function plain(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }
  function isItemId(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, id) && !FORBIDDEN.has(id); }
  function validItemMap(map, maxKeys = 80) {
    if (!plain(map)) return false;
    const entries = Object.entries(map);
    return entries.length <= maxKeys && entries.every(([id, count]) => isItemId(id) && Number.isSafeInteger(count) && count >= 0 && count <= MAX_COUNT);
  }
  function cloneMap(map) { return Object.assign(Object.create(null), map && plain(map) ? map : {}); }
  function itemWeight(id) { return ITEMS[id] ? ITEMS[id].weight : 0; }
  function totalWeight(map) { return Object.entries(map && plain(map) ? map : {}).reduce((sum, [id, count]) => sum + (isItemId(id) && Number.isSafeInteger(count) && count > 0 ? itemWeight(id) * count : 0), 0); }
  function maxStack(id) { return isItemId(id) ? ITEMS[id].stack : 0; }
  function splitQuantity(id, quantity) {
    if (!isItemId(id) || !Number.isSafeInteger(quantity) || quantity < 0) return [];
    const size = maxStack(id);
    if (!size) return [];
    const result = [];
    for (let remaining = quantity; remaining > 0; remaining -= Math.min(size, remaining)) result.push(Math.min(size, remaining));
    return result;
  }
  function add(inventory, id, quantity, options = {}) {
    if (!plain(inventory) || !isItemId(id) || !Number.isSafeInteger(quantity) || quantity < 0) return { ok: false, reason: 'Item atau jumlah tidak valid.', inventory: inventory };
    const next = cloneMap(inventory), current = next[id] || 0;
    const roomByCount = MAX_COUNT - current;
    let accepted = Math.min(quantity, roomByCount);
    if (Number.isFinite(options.capacity)) {
      const free = Math.max(0, options.capacity - totalWeight(next));
      const weight = itemWeight(id);
      if (weight > 0) accepted = Math.min(accepted, Math.floor((free + 1e-9) / weight));
    }
    next[id] = current + accepted;
    return { ok: accepted === quantity, inventory: next, added: accepted, overflow: quantity - accepted, weight: totalWeight(next), reason: accepted === quantity ? null : 'Kapasitas atau batas jumlah tercapai.' };
  }
  function remove(inventory, id, quantity) {
    if (!plain(inventory) || !isItemId(id) || !Number.isSafeInteger(quantity) || quantity < 0) return { ok: false, reason: 'Permintaan item tidak valid.' };
    const current = inventory[id] || 0;
    if (current < quantity) return { ok: false, reason: 'Jumlah item tidak cukup.' };
    const next = cloneMap(inventory);
    // Keep explicit zero counts for compatibility with the legacy inventory map.
    next[id] = current - quantity;
    return { ok: true, inventory: next, removed: quantity, weight: totalWeight(next) };
  }
  function canAfford(inventory, costs) {
    return plain(inventory) && plain(costs) && Object.entries(costs).length > 0
      && Object.entries(costs).every(([id, qty]) => isItemId(id) && Number.isSafeInteger(qty) && qty > 0 && (inventory[id] || 0) >= qty);
  }
  function consume(inventory, costs) {
    if (!canAfford(inventory, costs)) return { ok: false, reason: 'Bahan tidak cukup atau resep tidak valid.', inventory };
    const next = cloneMap(inventory);
    for (const [id, qty] of Object.entries(costs)) next[id] = (next[id] || 0) - qty;
    return { ok: true, inventory: next, consumed: { ...costs }, weight: totalWeight(next) };
  }
  function split(inventory, id, quantity) {
    const result = remove(inventory, id, quantity);
    if (!result.ok) return result;
    return { ...result, stack: Object.freeze({ id, quantity }), stacks: Object.freeze(splitQuantity(id, quantity)) };
  }
  function transfer(source, destination, id, quantity, options = {}) {
    if (!plain(source) || !plain(destination) || !isItemId(id) || !Number.isSafeInteger(quantity) || quantity < 0)
      return { ok: false, moved: 0, reason: 'Transfer tidak valid.' };
    const available = source[id] || 0;
    const desired = Math.min(quantity, available);
    if (desired <= 0) return { ok: false, moved: 0, reason: 'Item tidak tersedia.' };
    const dstKeys = Object.keys(destination).filter(key => (destination[key] || 0) > 0);
    if (!(destination[id] > 0) && Number.isFinite(options.maxSlots) && dstKeys.length >= options.maxSlots)
      return { ok: false, moved: 0, reason: 'Slot penyimpanan penuh.' };
    const received = add(destination, id, desired, { capacity: options.capacity });
    if (received.added <= 0) return { ok: false, moved: 0, reason: received.reason || 'Penyimpanan penuh.' };
    const taken = remove(source, id, received.added);
    return { ok: true, source: taken.inventory, destination: received.inventory, moved: received.added,
      leftover: desired - received.added, stack: Object.freeze({ id, quantity: received.added }), weight: received.weight };
  }
  function pickup(inventory, id, quantity = 1, options = {}) {
    const result = add(inventory, id, quantity, options);
    return { ...result, pickedUp: result.added || 0 };
  }
  function drop(inventory, id, quantity = 1) {
    const result = split(inventory, id, quantity);
    if (!result.ok) return result;
    return { ok: true, inventory: result.inventory, dropped: result.stack, stacks: result.stacks };
  }
  function validateRecipe(recipe) {
    if (!plain(recipe) || typeof recipe.id !== 'string' || !/^[a-z][a-zA-Z0-9-]{0,39}$/.test(recipe.id)) return false;
    if (!plain(recipe.cost) || !Object.entries(recipe.cost).length || !Object.entries(recipe.cost).every(([id, n]) => isItemId(id) && Number.isSafeInteger(n) && n > 0 && n <= MAX_COUNT)) return false;
    if (!isItemId(recipe.out || recipe.id)) return false;
    return Number.isSafeInteger(recipe.quantity || recipe.outCount || 1) && (recipe.quantity || recipe.outCount || 1) > 0;
  }
  function registerRecipes(recipes) {
    if (!Array.isArray(recipes)) return false;
    const next = { ...RECIPE_MAP };
    for (const recipe of recipes) {
      if (!validateRecipe(recipe)) return false;
      next[recipe.id] = Object.freeze({ ...recipe, cost: Object.freeze({ ...recipe.cost }) });
    }
    RECIPE_MAP = Object.freeze(next);
    return true;
  }
  function recipes() { return RECIPE_MAP; }
  function craft(inventory, recipeOrId, options = {}) {
    const recipe = typeof recipeOrId === 'string' ? RECIPE_MAP[recipeOrId] : recipeOrId;
    if (!validateRecipe(recipe)) return { ok: false, reason: 'Resep tidak dikenal.', inventory };
    if (options.unlocked === false || options.stationReady === false || options.alreadyOwned === true) return { ok: false, reason: 'Resep terkunci, stasiun tidak sesuai, atau sudah dimiliki.', inventory };
    for (const [id, qty] of Object.entries(recipe.cost)) if ((inventory[id] || 0) < qty) return { ok: false, reason: 'Bahan tidak cukup.', inventory };
    const used = consume(inventory, recipe.cost);
    if (!used.ok) return used;
    const outId = recipe.out || recipe.id, outQty = recipe.quantity || recipe.outCount || 1;
    if (recipe.equipment === true) return { ok: true, inventory: used.inventory, output: { id: outId, quantity: outQty, equipped: true }, weight: used.weight };
    const added = add(used.inventory, outId, outQty, { capacity: options.capacity });
    if (!added.ok) return { ok: false, reason: 'Kapasitas tas tidak cukup untuk hasil crafting.', inventory };
    return { ok: true, inventory: added.inventory, output: { id: outId, quantity: outQty }, weight: added.weight };
  }
  function initialiseDurability(durability = {}, id) {
    if (!isItemId(id) || !ITEMS[id].durability) return { ...durability };
    return { ...durability, [id]: Number.isFinite(durability[id]) ? Math.max(0, Math.min(ITEMS[id].durability, durability[id])) : ITEMS[id].durability };
  }
  function damageDurability(durability = {}, id, amount = 1) {
    if (!isItemId(id) || !ITEMS[id].durability || !Number.isFinite(amount) || amount < 0) return { ok: false, durability: { ...durability }, broken: false };
    const current = initialiseDurability(durability, id)[id];
    const value = Math.max(0, current - amount);
    return { ok: true, durability: { ...durability, [id]: value }, current: value, broken: value <= 0 };
  }
  function validDurabilityMap(map) {
    return plain(map) && Object.entries(map).length <= 40 && Object.entries(map).every(([id, value]) =>
      isItemId(id) && Number.isFinite(ITEMS[id].durability) && Number.isFinite(value) && value >= 0 && value <= ITEMS[id].durability);
  }
  function normaliseDurabilityMap(map) {
    if (!plain(map)) return {};
    const result = {};
    for (const [id, value] of Object.entries(map)) {
      if (isItemId(id) && Number.isFinite(ITEMS[id].durability) && Number.isFinite(value))
        result[id] = Math.max(0, Math.min(ITEMS[id].durability, value));
    }
    return result;
  }
  function rollEnvironment(environment, rng = Math.random, options = {}) {
    const table = ENVIRONMENT_LOOT[environment];
    if (!table || typeof rng !== 'function') return {};
    const draws = Number.isInteger(options.draws) ? Math.max(1, Math.min(8, options.draws)) : 3;
    const weightTotal = table.reduce((sum, row) => sum + row.weight, 0), loot = {};
    for (let draw = 0; draw < draws; draw++) {
      let roll = rng() * weightTotal, entry = table[table.length - 1];
      for (const row of table) { roll -= row.weight; if (roll < 0) { entry = row; break; } }
      const amount = entry.min + Math.floor(rng() * (entry.max - entry.min + 1));
      loot[entry.id] = (loot[entry.id] || 0) + amount;
    }
    return loot;
  }
  function normaliseLegacyInventory(inventory) {
    if (!plain(inventory)) return {};
    const result = {};
    for (const [id, amount] of Object.entries(inventory)) {
      if (isItemId(id) && Number.isSafeInteger(amount) && amount >= 0 && amount <= MAX_COUNT) result[id] = amount;
    }
    return result;
  }
  const api = Object.freeze({ ITEMS, MAX_COUNT, DEFAULT_CAPACITY, ENVIRONMENT_LOOT, isItemId, validItemMap,
    itemWeight, totalWeight, maxStack, splitQuantity, add, pickup, remove, canAfford, consume, split, transfer, drop,
    validateRecipe, registerRecipes, recipes, craft, initialiseDurability, damageDurability, validDurabilityMap, normaliseDurabilityMap,
    rollEnvironment, normaliseLegacyInventory });
  root.RAFT_ITEM_SYSTEM = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
