/* Server-authoritative raft interactions: farming, stations, storage and build deltas. */
'use strict';
const Catalogue = require('./items.js');
const Inventory = require('./item-inventory-core.js');
const ItemSystem = require('./item-system-core.js');
const IslandWorld = require('./island-world-core.js');
const VesselEngine = require('./vessel-engine-authority-core.js');
const TreeInteraction = require('./tree-interaction-core.js');

const BUILD_COSTS = Object.freeze([
  { kayu: 2, plastik: 1 },
  { kayu: 4, besi: 2, plastik: 2 },
  { kayu: 1, plastik: 1 },
  { kayu: 3, plastik: 1 },
  { kayu: 2, plastik: 2 },
  { kayu: 3, besi: 1 },
  { kayu: 2, plastik: 1 },
  { kayu: 5, plastik: 1 },
  { kayu: 3, plastik: 1 },
  { besi: 3, kayu: 4, plastik: 2 },
  { kayu: 4, besi: 2, plastik: 2, paku: 2 },
  { kayu: 4, besi: 2, paku: 2 },
  { kayu: 14, besi: 2 },
  { kayu: 8, besi: 3, tali: 2 },
  { kayu: 6, tali: 3, paku: 3, batakering: 4 },
  { kayu: 6, tali: 4, paku: 2 },
  { kayu: 6, tali: 2 },
  { kayu: 10, daun: 6, tali: 4 },
  { kayu: 6, tali: 4, ingotbesi: 2 },
  { kayu: 6, tanahliat: 4, ingotbesi: 2 },
  { kayu: 6, plastik: 4, ingotbesi: 1 },
  { kayu: 4, daun: 6 },
  { obor: 1 },
  { kayu: 8, plastik: 3 },
  { kayu: 7, tali: 2 },
  { kayu: 5, daun: 2 },
  { ingotbesi: 5, baut: 3, engsel: 2, papanSirkuit: 1 },
  { kayu: 10, ingotbesi: 4, baut: 2 },
  { ingotbesi: 2, plastik: 4, baterai: 1 },
  { kayu: 8, ingotbesi: 2 },
  { kayu: 6, ingotbesi: 2, tali: 2 },
  { kayu: 24, plastik: 20, tali: 12, besi: 8 }
].map(Object.freeze));
const BUILD_REQUIREMENTS = Object.freeze({
  12: ['besi'], 14: ['batakering', 'bijihbesi'], 15: ['paku'], 16: ['batu'], 17: ['tali'],
  18: ['ingotbesi'], 19: ['tanahliat', 'ingotbesi'], 20: ['ingotbesi'], 21: ['tanahliat', 'pasir'],
  26: ['ingotbesi', 'papanSirkuit'], 27: ['ingotbesi'], 28: ['baterai'], 29: ['ingotbesi'], 30: ['ingotbesi'], 31: ['tali', 'besi']
});
const clone = value => JSON.parse(JSON.stringify(value));
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);
const propId = prop => prop && Number.isFinite(prop.t) && Number.isFinite(prop.x) && Number.isFinite(prop.z)
  ? `${prop.t}:${Number(prop.level) || 0}:${Number(prop.x).toFixed(3)}:${Number(prop.z).toFixed(3)}` : null;
function getProp(snapshot, id) {
  if (!snapshot || !Array.isArray(snapshot.props) || typeof id !== 'string') return null;
  return snapshot.props.find(prop => propId(prop) === id) || null;
}
function addMany(state, map, capacity = ItemSystem.DEFAULT_CAPACITY, createId) {
  let next = state;
  for (const [id, quantity] of Object.entries(map || {})) {
    if (!Inventory.isId(id) || !Number.isSafeInteger(quantity) || quantity < 0) return { ok: false, reason: 'Item hadiah tidak valid.' };
    if (quantity === 0) continue;
    const added = Inventory.add(next, id, quantity, { capacity, createId });
    if (!added.ok) return { ok: false, reason: 'Kapasitas tas tidak cukup.' };
    next = added.state;
  }
  return { ok: true, state: next };
}
function removeMany(state, map) {
  let next = state;
  for (const [id, quantity] of Object.entries(map || {})) {
    const cut = Inventory.remove(next, id, quantity);
    if (!cut.ok) return { ok: false, reason: 'Bahan tidak cukup: ' + id };
    next = cut.state;
  }
  return { ok: true, state: next };
}
const GRILL = Object.freeze({ ikan: ['ikanmatang', 30], kentang: ['kentangpanggang', 30], bit: ['bitpanggang', 30], daging: ['dagingpanggang', 30] });
const POT = Object.freeze({
  supikan: { station: 19, cost: { ikan: 1, kentang: 1, bit: 1 }, out: 'supikan', time: 90, name: 'Sup Ikan' },
  jusbuah: { station: 20, cost: { nanas: 1, semangka: 1, mangga: 1 }, out: 'jusbuah', time: 90, name: 'Jus Buah' }
});
const SMELT = Object.freeze({
  bijihbesi: ['ingotbesi', 80, 'Ingot Logam'], bijihtembaga: ['ingottembaga', 80, 'Ingot Tembaga'],
  pasir: ['kaca', 45, 'Kaca'], rumputlaut: ['vinegoo', 45, 'Vine Goo']
});
function applyPropAction(snapshot, inventoryState, request, context = {}) {
  if (!Inventory.validate(inventoryState) || !snapshot || !Array.isArray(snapshot.props)) return { ok: false, reason: 'Dunia atau inventaris belum siap.' };
  const nextWorld = clone(snapshot), prop = getProp(nextWorld, request.propId);
  if (!prop) return { ok: false, reason: 'Stasiun tidak ditemukan.' };
  if (context.canUseProp && !context.canUseProp(prop, request)) return { ok: false, reason: 'Terlalu jauh dari stasiun.' };
  let nextInventory = inventoryState, result = { ok: false, reason: 'Aksi dunia tidak didukung.' }, extra = {};
  const consume = cost => { const r = removeMany(nextInventory, cost); if (r.ok) nextInventory = r.state; return r; };
  const reward = items => { const r = addMany(nextInventory, items, context.capacity || ItemSystem.DEFAULT_CAPACITY, context.createId); if (r.ok) nextInventory = r.state; return r; };

  if (request.action === 'plantCrop') {
    const crop = Catalogue.crops[request.seedId];
    if (prop.t !== 16 || prop.crop) result = { ok: false, reason: 'Lahan tidak kosong atau bukan lahan tanam.' };
    else if (!crop || !Inventory.isId(request.seedId)) result = { ok: false, reason: 'Benih tidak dikenal.' };
    else {
      const paid = consume({ [request.seedId]: 1 });
      if (!paid.ok) result = paid;
      else { prop.crop = { seed: request.seedId, produce: crop.produce, remaining: crop.seconds, total: crop.seconds, ready: false, ownerUid: context.uid || '' }; result = { ok: true }; }
    }
  } else if (request.action === 'fertilizeCrop') {
    if (prop.t !== 16 || !prop.crop || prop.crop.ready) result = { ok: false, reason: 'Tanaman belum siap dipupuk.' };
    else if (prop.crop.ownerUid && context.uid && prop.crop.ownerUid !== context.uid) result = { ok: false, reason: 'Hanya pemilik tanaman yang dapat memupuknya.' };
    else {
      const paid = consume({ kompos: 1 });
      if (!paid.ok) result = paid;
      else { prop.crop.remaining = Math.max(1, Number(prop.crop.remaining) * .55); prop.crop.total = Math.max(prop.crop.remaining, Number(prop.crop.total) || prop.crop.remaining); result = { ok: true }; }
    }
  } else if (request.action === 'harvestCrop') {
    const crop = prop.crop, profile = crop && Catalogue.crops[crop.seed];
    if (prop.t !== 16 || !crop || !crop.ready || !profile || profile.produce !== crop.produce) result = { ok: false, reason: 'Tanaman belum siap dipanen.' };
    else if (crop.ownerUid && context.uid && crop.ownerUid !== context.uid) result = { ok: false, reason: 'Hanya pemilik tanaman yang dapat memanen hasilnya.' };
    else {
      const gained = { [crop.produce]: profile.yield || 2, [crop.seed]: 1 };
      const paid = reward(gained);
      if (!paid.ok) result = paid;
      else { prop.crop = null; extra.harvest = gained; result = { ok: true }; }
    }
  } else if (request.action === 'collectSaltWater') {
    if (prop.t !== 10 || (Inventory.count(nextInventory, 'botol') < 1 && Inventory.count(nextInventory, 'cangkir') < 1)) result = { ok: false, reason: 'Butuh botol atau cangkir kosong di pemurni.' };
    else if (Inventory.count(nextInventory, 'airAsin') >= 5) result = { ok: false, reason: 'Persediaan air laut sudah penuh.' };
    else { const paid = reward({ airAsin: 1 }); result = paid.ok ? { ok: true } : paid; }
  } else if (request.action === 'startStation') {
    if (request.processKind === 'grill') {
      const rule = GRILL[request.inputId];
      if (prop.t !== 11 || prop.cook) result = { ok: false, reason: 'Panggangan tidak tersedia.' };
      else if (!rule || !Inventory.isId(request.inputId)) result = { ok: false, reason: 'Resep panggangan tidak dikenal.' };
      else { const paid = consume({ [request.inputId]: 1, kayu: 1 }); if (!paid.ok) result = paid; else { prop.cook = { out: rule[0], name: `Memasak ${request.inputId}`, remaining: rule[1], total: rule[1], ownerUid: context.uid || '' }; result = { ok: true }; } }
    } else if (request.processKind === 'pot') {
      const rule = POT[request.recipeId];
      if (!rule || prop.t !== rule.station || prop.cook) result = { ok: false, reason: 'Panci atau juicer tidak tersedia.' };
      else { const paid = consume(rule.cost); if (!paid.ok) result = paid; else { prop.cook = { out: rule.out, name: rule.name, remaining: rule.time, total: rule.time, ownerUid: context.uid || '' }; result = { ok: true }; } }
    } else if (request.processKind === 'smelt') {
      const rule = SMELT[request.inputId];
      if (prop.t !== 14 || prop.job) result = { ok: false, reason: 'Pelebur sedang digunakan.' };
      else if (!rule) result = { ok: false, reason: 'Bahan peleburan tidak dikenal.' };
      else { const paid = consume({ [request.inputId]: 1, kayu: 1 }); if (!paid.ok) result = paid; else { prop.job = { out: rule[0], name: rule[2], remaining: rule[1], ownerUid: context.uid || '' }; result = { ok: true }; } }
    } else if (request.processKind === 'dry') {
      if (prop.t !== 21 || prop.dryJob) result = { ok: false, reason: 'Rak pengering sedang digunakan.' };
      else { const paid = consume({ batabasah: 1 }); if (!paid.ok) result = paid; else { prop.dryJob = { remaining: 300, ownerUid: context.uid || '' }; result = { ok: true }; } }
    } else if (request.processKind === 'purify') {
      if (prop.t !== 10 || prop.cook) result = { ok: false, reason: 'Pemurni sedang digunakan.' };
      else { const paid = consume({ airAsin: 1, kayu: 1 }); if (!paid.ok) result = paid; else { prop.cook = { out: 'air', name: 'Pemurnian', remaining: 30, total: 30, ownerUid: context.uid || '' }; result = { ok: true }; } }
    } else result = { ok: false, reason: 'Jenis proses tidak didukung.' };
  } else if (request.action === 'refuelEngine') {
    const currentFuel = Number.isFinite(prop.fuel) ? Math.max(0, Math.min(VesselEngine.FUEL_CAPACITY, prop.fuel)) : 0;
    const capacity = VesselEngine.FUEL_CAPACITY;
    if (prop.t !== 26) result = { ok: false, reason: 'Objek ini bukan mesin kapal.' };
    else if (currentFuel >= capacity) result = { ok: false, reason: 'Tangki mesin sudah penuh.' };
    else {
      const paid = consume({ bahanbakar: VesselEngine.REFUEL_ITEM_COST });
      if (!paid.ok) result = paid;
      else {
        prop.fuel = Math.min(capacity, currentFuel + VesselEngine.REFUEL_AMOUNT);
        extra.fuel = prop.fuel;
        result = { ok: true };
      }
    }
  } else if (request.action === 'collectProcess') {
    const field = prop.cook ? 'cook' : prop.job ? 'job' : prop.dryJob ? 'dryJob' : null;
    const job = field && prop[field];
    const output = field === 'dryJob' ? 'batakering' : job?.out;
    if (!job || Number(job.remaining) > 0 || !Inventory.isId(output)) result = { ok: false, reason: 'Proses belum selesai.' };
    else if (job.ownerUid && context.uid && job.ownerUid !== context.uid) result = { ok: false, reason: 'Hanya pemain yang memulai proses yang dapat mengambil hasilnya.' };
    else { const paid = reward({ [output]: 1 }); if (!paid.ok) result = paid; else { prop[field] = null; extra.output = output; result = { ok: true }; } }
  } else if (request.action === 'storageTransfer') {
    if (![13, 29].includes(prop.t)) result = { ok: false, reason: 'Objek ini bukan peti atau gudang.' };
    else if (!Inventory.isId(request.itemId) || !Number.isSafeInteger(request.quantity) || request.quantity < 1 || request.quantity > 999) result = { ok: false, reason: 'Jumlah transfer tidak valid.' };
    else {
      prop.storage = plain(prop.storage) ? prop.storage : {};
      const qty = request.quantity, current = prop.storage[request.itemId] || 0;
      if (request.direction === 'deposit') {
        if (current + qty > ItemSystem.MAX_COUNT) result = { ok: false, reason: 'Batas jumlah penyimpanan tercapai.' };
        else if (!current && Object.values(prop.storage).filter(n => n > 0).length >= 20) result = { ok: false, reason: 'Peti hanya dapat menyimpan 20 jenis item aktif.' };
        else { const paid = consume({ [request.itemId]: qty }); if (!paid.ok) result = paid; else { prop.storage[request.itemId] = current + qty; result = { ok: true }; } }
      } else if (request.direction === 'withdraw') {
        if (current < qty) result = { ok: false, reason: 'Isi peti tidak mencukupi.' };
        else { const paid = reward({ [request.itemId]: qty }); if (!paid.ok) result = paid; else { prop.storage[request.itemId] = current - qty; result = { ok: true }; } }
      } else result = { ok: false, reason: 'Arah transfer tidak valid.' };
      if (result.ok) extra.storage = clone(prop.storage);
    }
  }
  if (!result.ok) return { ...result, world: snapshot, inventoryState };
  nextInventory = { ...nextInventory, revision: inventoryState.revision };
  return { ok: true, world: nextWorld, inventoryState: nextInventory, propUpdate: { id: propId(prop), prop: clone(prop) }, ...extra };
}
function addRewardMap(state, rewards, context = {}) {
  return addMany(state, rewards, context.capacity || ItemSystem.DEFAULT_CAPACITY, context.createId);
}
function applyTreeChop(harvestedTrees, inventoryState, request, context = {}) {
  if (!Inventory.validate(inventoryState) || !request || !Number.isSafeInteger(request.island) || request.island < 0
    || !Number.isInteger(request.slot) || typeof context.position !== 'object') return { ok: false, reason: 'Permintaan tebang pohon tidak valid.' };
  const seed = Number.isSafeInteger(context.seed) ? context.seed : IslandWorld.DEFAULT_SEED;
  const layout = IslandWorld.treeLayout(request.island, seed), spec = layout[request.slot];
  if (!spec) return { ok: false, reason: 'Pohon tidak ditemukan.' };
  if (spec.villageBlocked) return { ok: false, reason: 'Pohon ini berada di area pemukiman dan tidak dapat ditebang.' };
  const key = `${request.island}:${request.slot}`, previous = harvestedTrees && harvestedTrees[key] || { hits: 0, cut: false };
  if (previous.cut || previous.hits >= 5) return { ok: false, reason: 'Pohon ini sudah ditebang.' };
  const expected = { x: Math.cos(spec.angle) * spec.radius, z: Math.sin(spec.angle) * spec.radius };
  if (!Number.isFinite(context.position.x) || !Number.isFinite(context.position.z) || Math.hypot(context.position.x - expected.x, context.position.z - expected.z) > 4.4)
    return { ok: false, reason: 'Dekati pohon untuk menebangnya.' };
  const weapon = request.weapon;
  if (!['kapak', 'kapakbesi'].includes(weapon)) return { ok: false, reason: 'Gunakan kapak untuk menebang pohon.' };
  const instance = (inventoryState.slots || []).find(slot => slot.id === weapon && Inventory.isDurable(weapon));
  if (!instance) return { ok: false, reason: 'Kapak tidak tersedia di inventaris server.' };
  const nextHits = previous.hits + 1, cut = nextHits >= 5;
  const identity = context.identity || globalThis.RAFT_WORLD_IDENTITY || null;
  const treeMeta = typeof IslandWorld.treeGenerationLayout === 'function'
    ? IslandWorld.treeGenerationLayout(request.island, seed)[request.slot] : null;
  const interactionProfile = TreeInteraction.profileFor(treeMeta || spec, identity);
  let rewards, impact, fallMotion = null;
  if (interactionProfile) {
    rewards = TreeInteraction.rewardFor(treeMeta || spec, { identity, seed, island: request.island, slot: request.slot, hit: nextHits });
    impact = TreeInteraction.impactFor(treeMeta || spec, nextHits, identity);
    if (cut) fallMotion = TreeInteraction.fallMotion(seed, request.island, request.slot, treeMeta || spec, identity);
  } else {
    // Keep the exact legacy reward randomness and item counts for identity v1-v15.
    rewards = { kayu: 1 };
    const random = typeof context.random === 'function' ? context.random : Math.random;
    if (random() < .4) rewards.daun = 1;
    if (cut) { rewards.kayu += 3; if (random() < .5) rewards.kelapa = 1; }
  }
  const added = addRewardMap(inventoryState, rewards, context);
  if (!added.ok) return added;
  const damaged = Inventory.damage(added.state, instance.uid, 1);
  if (!damaged.ok) return damaged;
  const state = { ...damaged.state, revision: inventoryState.revision };
  const treeUpdate = { island: request.island, slot: request.slot, hits: nextHits, cut, key,
    ...(impact ? { interactionVersion: TreeInteraction.VERSION, ...impact, ...(fallMotion ? { fallMotion } : {}) } : {}) };
  return { ok: true, inventoryState: state, harvestedTrees: { ...(harvestedTrees || {}), [key]: { hits: nextHits, cut } },
    treeUpdate, damage: { itemId: weapon, instanceUid: instance.uid, durability: damaged.durability, broken: damaged.broken }, reward: rewards };
}
function applyFloraGather(harvestedFlora, inventoryState, request, context = {}) {
  if (!Inventory.validate(inventoryState) || !request || !Number.isSafeInteger(request.island) || request.island < 0
    || !Number.isInteger(request.slot) || typeof context.position !== 'object') return { ok: false, reason: 'Permintaan panen tumbuhan tidak valid.' };
  const seed = Number.isSafeInteger(context.seed) ? context.seed : IslandWorld.DEFAULT_SEED;
  const spec = IslandWorld.floraLayout(request.island, seed)[request.slot];
  if (!spec) return { ok: false, reason: 'Tumbuhan tidak ditemukan.' };
  if (spec.villageBlocked) return { ok: false, reason: 'Tanaman ini berada di area pemukiman dan tidak dapat dipanen.' };
  const key = `${request.island}:${request.slot}`;
  if (harvestedFlora && harvestedFlora[key]) return { ok: false, reason: 'Tumbuhan ini sudah dikumpulkan.' };
  const expected = { x: Math.cos(spec.angle) * spec.radius, z: Math.sin(spec.angle) * spec.radius };
  if (!Number.isFinite(context.position.x) || !Number.isFinite(context.position.z) || Math.hypot(context.position.x - expected.x, context.position.z - expected.z) > 3.8)
    return { ok: false, reason: 'Dekati tumbuhan untuk mengumpulkannya.' };
  const rewards = ({
    rami: { seratrami: 2, seedrami: 1 }, aloe: { lidahbuaya: 1 }, poison: { racun: 1 }, mangrove: { kayu: 1, daun: 2 },
    coral: { kerang: 1, rumputlaut: 1 }, cactus: { lidahbuaya: 1 }, flower: { bunga: 1 }, iceflower: { bunga: 1 }, fern: { daun: 1 }, grass: { daun: 1 }, shrub: { daun: 2 }
  })[spec.type];
  if (!rewards) return { ok: false, reason: 'Tumbuhan ini tidak menghasilkan material.' };
  const added = addRewardMap(inventoryState, rewards, context);
  if (!added.ok) return added;
  return { ok: true, inventoryState: { ...added.state, revision: inventoryState.revision },
    harvestedFlora: { ...(harvestedFlora || {}), [key]: true }, floraUpdate: { island: request.island, slot: request.slot, type: spec.type, key }, reward: rewards };
}
function dynamicFieldsCopy(previous, incoming) {
  const old = new Map((previous?.props || []).map(p => [propId(p), p]));
  const result = clone(incoming);
  result.props = result.props.map(prop => {
    const prior = old.get(propId(prop));
    if (prior) {
      // The server retains the full canonical state of every pre-existing object.
      return clone(prior);
    }
    // A newly placed object has no earned contents or running process. Never trust
    // client-supplied storage, crop, job, timer, tank, or fuel fields on construction.
    const fresh = { ...prop };
    for (const key of ['crop', 'job', 'dryJob', 'res', 'cook', 'storage', 'tank', 'fuel', 'boatFuel']) delete fresh[key];
    if ([13, 29].includes(fresh.t)) fresh.storage = {};
    if (fresh.t === 28) fresh.tank = 0;
    return fresh;
  });
  result.rg = { ...(previous?.rg || {}), ...(incoming.rg || {}) };
  return result;
}
function diffAdd(map, source) { for (const [id, qty] of Object.entries(source || {})) map[id] = (map[id] || 0) + qty; }
function buildDelta(previous, incoming, state, options = {}) {
  if (!Inventory.validate(state) || !incoming || !Array.isArray(incoming.props)) return { ok: false, reason: 'Snapshot rakit tidak valid.' };
  if (!previous) return { ok: true, world: clone(incoming), inventoryState: state, charged: {}, refunded: {}, imported: true };
  const oldCells = new Set(previous.cells || []), newCells = new Set(incoming.cells || []);
  const oldFloors = new Set(previous.floors || []), newFloors = new Set(incoming.floors || []);
  const oldDecks = new Set((previous.decks || []).map(d => typeof d === 'string' ? d : d.k));
  const newDecks = new Set((incoming.decks || []).map(d => typeof d === 'string' ? d : d.k));
  const oldProps = new Map((previous.props || []).map(p => [propId(p), p]));
  const newProps = new Map((incoming.props || []).map(p => [propId(p), p]));
  const oldFences = new Map((previous.fences || []).map(f => [`${f.t}:${f.level || 0}:${f.k}:${Number(f.x).toFixed(3)}:${Number(f.z).toFixed(3)}`, f]));
  const newFences = new Map((incoming.fences || []).map(f => [`${f.t}:${f.level || 0}:${f.k}:${Number(f.x).toFixed(3)}:${Number(f.z).toFixed(3)}`, f]));
  const cost = {}, refund = {};
  const addBuild = (type, to, count = 1) => { const rule = BUILD_COSTS[type]; if (!rule) return false; for (const [id, qty] of Object.entries(rule)) to[id] = (to[id] || 0) + qty * count; return true; };
  for (const key of newCells) if (!oldCells.has(key) && !addBuild(0, cost)) return { ok: false, reason: 'Jenis pondasi tidak dikenal.' };
  // Cell removal is not a supported demolition operation; prevent mass-delete exploits.
  for (const key of oldCells) if (!newCells.has(key)) return { ok: false, reason: 'Pondasi rakit utama tidak dapat dihapus.' };
  for (const key of newFloors) if (!oldFloors.has(key) && !addBuild(8, cost)) return { ok: false, reason: 'Lantai tidak dikenal.' };
  for (const key of oldFloors) if (!newFloors.has(key) && !addBuild(8, refund)) return { ok: false, reason: 'Refund lantai tidak valid.' };
  for (const key of newDecks) if (!oldDecks.has(key) && !addBuild(8, cost)) return { ok: false, reason: 'Dek tidak dikenal.' };
  for (const key of oldDecks) if (!newDecks.has(key) && !addBuild(8, refund)) return { ok: false, reason: 'Refund dek tidak valid.' };
  for (const [id, prop] of newProps) if (!oldProps.has(id)) {
    if (!Number.isInteger(prop.t) || !addBuild(prop.t, cost)) return { ok: false, reason: 'Tipe bangunan tidak dikenal.' };
    const required = BUILD_REQUIREMENTS[prop.t] || [];
    if (required.some(item => !(options.researched || {})[item])) return { ok: false, reason: 'Riset bangunan belum dibuka.' };
  }
  for (const [id, prop] of oldProps) if (!newProps.has(id)) {
    if (!Number.isInteger(prop.t) || prop.t < 1 || prop.t > 31) return { ok: false, reason: 'Bangunan ini tidak dapat dibongkar.' };
    if (prop.crop || prop.job || prop.dryJob || prop.res || prop.cook) return { ok: false, reason: 'Selesaikan proses pada bangunan sebelum membongkar.' };
    if (!addBuild(prop.t, refund)) return { ok: false, reason: 'Refund bangunan tidak valid.' };
    if (prop.storage) for (const [item, qty] of Object.entries(prop.storage)) if (qty > 0) refund[item] = (refund[item] || 0) + qty;
  }
  for (const [id, fence] of newFences) if (!oldFences.has(id)) if (!addBuild(fence.t, cost)) return { ok: false, reason: 'Tipe pagar tidak dikenal.' };
  for (const [id, fence] of oldFences) if (!newFences.has(id)) if (!addBuild(fence.t, refund)) return { ok: false, reason: 'Refund pagar tidak valid.' };
  const charged = Object.fromEntries(Object.entries(cost).filter(([, qty]) => qty > 0));
  const refunded = Object.fromEntries(Object.entries(refund).filter(([, qty]) => qty > 0));
  let next = state;
  const paid = removeMany(next, charged); if (!paid.ok) return { ok: false, reason: 'Bahan bangunan tidak cukup: ' + paid.reason };
  next = paid.state;
  const reimbursed = addMany(next, refunded, options.capacity || ItemSystem.DEFAULT_CAPACITY, options.createId);
  if (!reimbursed.ok) return { ok: false, reason: 'Tas tidak cukup untuk menerima refund pembongkaran.' };
  next = reimbursed.state;
  const mergedWorld = dynamicFieldsCopy(previous, incoming);
  return { ok: true, world: mergedWorld, inventoryState: { ...next, revision: next.revision + (Object.keys(charged).length || Object.keys(refunded).length ? 1 : 0) }, charged, refunded };
}
function advanceWorld(snapshot, seconds) {
  if (!snapshot || !Array.isArray(snapshot.props) || !Number.isFinite(seconds) || seconds <= 0) return { world: snapshot, changed: [] };
  const world = clone(snapshot), changed = new Map(), sprinklerChanged = new Set();
  for (const prop of world.props) {
    let touched = false;
    if (prop.t === 16 && prop.crop && !prop.crop.ready) {
      let rate = 1;
      const sprinkler = world.props.find(q => q.t === 28 && Number(q.tank) > 0 && Math.hypot(q.x - prop.x, q.z - prop.z) < 9);
      if (sprinkler) { rate = 2; sprinkler.tank = Math.max(0, sprinkler.tank - seconds * .025); sprinklerChanged.add(propId(sprinkler)); }
      prop.crop.remaining = Math.max(0, Number(prop.crop.remaining) - seconds * rate);
      if (prop.crop.remaining <= 0) { prop.crop.remaining = 0; prop.crop.ready = true; }
      touched = true;
    }
    for (const field of ['job', 'dryJob', 'cook']) if (prop[field] && Number(prop[field].remaining) > 0) {
      prop[field].remaining = Math.max(0, Number(prop[field].remaining) - seconds); touched = true;
    }
    if (touched) changed.set(propId(prop), { id: propId(prop), prop: clone(prop) });
  }
  for (const id of sprinklerChanged) {
    const prop = world.props.find(row => propId(row) === id);
    if (prop) changed.set(id, { id, prop: clone(prop) });
  }
  return { world, changed: [...changed.values()] };
}
module.exports = Object.freeze({ BUILD_COSTS, BUILD_REQUIREMENTS, propId, getProp, applyPropAction, applyTreeChop, applyFloraGather, buildDelta, advanceWorld });
