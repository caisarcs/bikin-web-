'use strict';
const assert = require('node:assert/strict');
const World = require('../game/raft/js/raft-world-authority-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');
const Transactions = require('../game/raft/js/item-transaction-core.js');
const Items = require('../game/raft/js/items.js');
const IslandWorld = require('../game/raft/js/island-world-core.js');
const Validation = require('../game/raft/js/server-validation-core.js');

let uid = 0;
const createId = () => `instance_${String(++uid).padStart(8, '0')}`;
const profileItems = {
  kayu: 50, plastik: 20, besi: 10, tali: 10, daun: 10,
  seedkentang: 2, kompos: 1, ikan: 3, kentang: 2, bit: 2,
  bijihbesi: 2, pasir: 1, rumputlaut: 1, batabasah: 2,
  nanas: 1, semangka: 1, mangga: 1, botol: 1, airAsin: 1,
  kapak: 1, kapakbesi: 1
};
const stateFrom = (items = profileItems) => Inventory.fromLegacy(items, {}, { createId });
const prop = (t, x, z, extra = {}) => ({ t, k: '0,0', x, z, level: 0, ...extra });
const makeWorld = () => ({ cells: ['0,0'], floors: [], decks: [], fences: [], rg: {}, props: [
  prop(16, 0, 0), prop(11, 1, 0), prop(14, 0, 1), prop(21, 1, 1),
  prop(19, -1, 0), prop(20, -1, 1), prop(10, 0, -1), prop(13, 1, -1, { storage: {} }),
  prop(28, 2, 0, { tank: 100 })
] });
let world = makeWorld();
let ledger = Transactions.createLedger(stateFrom());
let harvestedTrees = {}, harvestedFlora = {};
let requestSeq = 0;
function txWorld(action, payload = {}, options = {}) {
  const requestId = options.requestId || `world-action-${String(++requestSeq).padStart(4, '0')}`;
  const request = { requestId, baseRevision: options.baseRevision ?? ledger.state.revision,
    action: 'world', worldAction: action, ...payload };
  return Transactions.apply(ledger, request, {
    capacity: 5000,
    uid: options.uid || 'aaaaaaaaaaaaaaaaaaaaaaaa',
    applyWorldAction: (req, inventoryState) => {
      if (req.worldAction === 'chopTree') return World.applyTreeChop(harvestedTrees, inventoryState, req,
        { position: options.position, random: () => .99, capacity: 5000 });
      if (req.worldAction === 'gatherFlora') return World.applyFloraGather(harvestedFlora, inventoryState, req,
        { position: options.position, capacity: 5000 });
      return World.applyPropAction(world, inventoryState, { ...req, action: req.worldAction }, { uid: options.uid || 'aaaaaaaaaaaaaaaaaaaaaaaa', capacity: 5000 });
    },
    commitWorld: applied => {
      if (applied.world) world = applied.world;
      if (applied.harvestedTrees) harvestedTrees = applied.harvestedTrees;
      if (applied.harvestedFlora) harvestedFlora = applied.harvestedFlora;
    }
  });
}
function propId(t, x, z, level = 0) { return `${t}:${level}:${x.toFixed(3)}:${z.toFixed(3)}`; }

// Planting, fertilizer, timer and harvest are all owned by the server-side ledger.
const plotId = propId(16, 0, 0);
let planted = txWorld('plantCrop', { propId: plotId, seedId: 'seedkentang' });
assert.equal(planted.ok, true);
assert.equal(Inventory.count(ledger.state, 'seedkentang'), 1);
assert.equal(World.getProp(world, plotId).crop.ownerUid, 'aaaaaaaaaaaaaaaaaaaaaaaa');
assert.equal(txWorld('plantCrop', { propId: plotId, seedId: 'seedkentang' }).ok, false, 'lahan tidak dapat ditanami dua kali');
assert.equal(txWorld('harvestCrop', { propId: plotId }, { uid: 'bbbbbbbbbbbbbbbbbbbbbbbb' }).ok, false, 'pemain lain tidak dapat memanen tanaman yang bukan miliknya');
assert.equal(txWorld('fertilizeCrop', { propId: plotId }).ok, true);
world.props.find(p => World.propId(p) === plotId).crop.remaining = 1;
const cropTick = World.advanceWorld(world, 1.1);
world = cropTick.world;
assert.ok(cropTick.changed.some(row => row.id === plotId && row.prop.crop.ready), 'timer server menandai tanaman siap');
assert.equal(txWorld('harvestCrop', { propId: plotId }).ok, true);
assert.equal(Inventory.count(ledger.state, 'kentang'), 4);
assert.equal(Inventory.count(ledger.state, 'seedkentang'), 2);
assert.equal(txWorld('harvestCrop', { propId: plotId }).ok, false, 'hasil panen hanya dapat diklaim sekali');

// Cooking, smelting, drying and purification consume materials only on the server.
const grillId = propId(11, 1, 0);
const grill = txWorld('startStation', { propId: grillId, processKind: 'grill', inputId: 'ikan' });
assert.equal(grill.ok, true);
assert.equal(Inventory.count(ledger.state, 'ikan'), 2);
assert.equal(txWorld('startStation', { propId: grillId, processKind: 'grill', inputId: 'ikan' }).ok, false, 'grill tidak memulai dua proses bersamaan');
assert.equal(txWorld('collectProcess', { propId: grillId }, { uid: 'bbbbbbbbbbbbbbbbbbbbbbbb' }).ok, false, 'proses hanya dapat diklaim pemiliknya');
world.props.find(p => World.propId(p) === grillId).cook.remaining = .5;
world = World.advanceWorld(world, 1).world;
assert.equal(txWorld('collectProcess', { propId: grillId }).ok, true);
assert.equal(Inventory.count(ledger.state, 'ikanmatang'), 1);

const smelterId = propId(14, 0, 1);
assert.equal(txWorld('startStation', { propId: smelterId, processKind: 'smelt', inputId: 'bijihbesi' }).ok, true);
world.props.find(p => World.propId(p) === smelterId).job.remaining = .5;
world = World.advanceWorld(world, 1).world;
assert.equal(txWorld('collectProcess', { propId: smelterId }).ok, true);
assert.equal(Inventory.count(ledger.state, 'ingotbesi'), 1);

const dryId = propId(21, 1, 1);
assert.equal(txWorld('startStation', { propId: dryId, processKind: 'dry' }).ok, true);
world.props.find(p => World.propId(p) === dryId).dryJob.remaining = .5;
world = World.advanceWorld(world, 1).world;
assert.equal(txWorld('collectProcess', { propId: dryId }).ok, true);
assert.equal(Inventory.count(ledger.state, 'batakering'), 1);

const potId = propId(19, -1, 0);
assert.equal(txWorld('startStation', { propId: potId, processKind: 'pot', recipeId: 'supikan' }).ok, true);
world.props.find(p => World.propId(p) === potId).cook.remaining = .5;
world = World.advanceWorld(world, 1).world;
assert.equal(txWorld('collectProcess', { propId: potId }).ok, true);
assert.equal(Inventory.count(ledger.state, 'supikan'), 1);

const purifierId = propId(10, 0, -1);
assert.equal(txWorld('startStation', { propId: purifierId, processKind: 'purify' }).ok, true);
world.props.find(p => World.propId(p) === purifierId).cook.remaining = .5;
world = World.advanceWorld(world, 1).world;
assert.equal(txWorld('collectProcess', { propId: purifierId }).ok, true);
assert.equal(Inventory.count(ledger.state, 'air'), 1);

// Engine refuelling is a server-owned inventory/world transaction with a fixed cost and output.
const engineWorld = { cells: ['0,0'], props: [prop(26, 0, 1, { fuel: 20 })] };
const engineInventory = stateFrom({ bahanbakar: 4 });
const engineRefuel = World.applyPropAction(engineWorld, engineInventory,
  { action: 'refuelEngine', propId: propId(26, 0, 1), fuel: 999999 }, { canUseProp: () => true, capacity: 5000 });
assert.equal(engineRefuel.ok, true, 'server accepts refuelling for the real engine prop');
assert.equal(World.getProp(engineRefuel.world, propId(26, 0, 1)).fuel, 100, 'server adds exactly 80 seconds regardless of forged client amount');
assert.equal(Inventory.count(engineRefuel.inventoryState, 'bahanbakar'), 2, 'server consumes exactly two bahan bakar');
const insufficientFuel = World.applyPropAction(engineWorld, stateFrom({ bahanbakar: 1 }),
  { action: 'refuelEngine', propId: propId(26, 0, 1) }, { canUseProp: () => true });
assert.equal(insufficientFuel.ok, false, 'refuelling without two fuel items is rejected');
const fullEngine = World.applyPropAction({ cells: ['0,0'], props: [prop(26, 0, 1, { fuel: 7200 })] }, engineInventory,
  { action: 'refuelEngine', propId: propId(26, 0, 1) }, { canUseProp: () => true });
assert.equal(fullEngine.ok, false, 'server rejects refuelling a full tank');
const wrongStation = World.applyPropAction(engineWorld, engineInventory,
  { action: 'refuelEngine', propId: propId(11, 1, 0) }, { canUseProp: () => true });
assert.equal(wrongStation.ok, false, 'ordinary stations cannot be used as engines');

// Storage transfers are atomic, capacity/type-limited and use the same ledger.
const chestId = propId(13, 1, -1);
const beforeDeposit = Inventory.count(ledger.state, 'kayu');
assert.equal(txWorld('storageTransfer', { propId: chestId, direction: 'deposit', itemId: 'kayu', quantity: 4 }).ok, true);
assert.equal(Inventory.count(ledger.state, 'kayu'), beforeDeposit - 4);
assert.equal(World.getProp(world, chestId).storage.kayu, 4);
assert.equal(txWorld('storageTransfer', { propId: chestId, direction: 'withdraw', itemId: 'kayu', quantity: 3 }).ok, true);
assert.equal(Inventory.count(ledger.state, 'kayu'), beforeDeposit - 1);
assert.equal(World.getProp(world, chestId).storage.kayu, 1);
assert.equal(txWorld('storageTransfer', { propId: chestId, direction: 'withdraw', itemId: 'kayu', quantity: 99 }).ok, false);
assert.equal(txWorld('storageTransfer', { propId: chestId, direction: 'deposit', itemId: 'kayu', quantity: 1000 }).ok, false);

// Chest type cap: 20 active item IDs; a 21st kind is rejected.
const itemIds = Items.itemIds.slice(0, 21);
const storageWorld = { cells: ['0,0'], props: [prop(13, 0, 0, { storage: Object.fromEntries(itemIds.slice(0, 20).map(id => [id, 1])) })] };
const storageId = propId(13, 0, 0);
const storageState = stateFrom(Object.fromEntries(itemIds.map(id => [id, 1])));
const typeCap = World.applyPropAction(storageWorld, storageState, { action: 'storageTransfer', propId: storageId, direction: 'deposit', itemId: itemIds[20], quantity: 1 });
assert.equal(typeCap.ok, false, 'peti menolak jenis item aktif ke-21');

// Tree and flora rewards use deterministic world slots, distance and one-time claims.
const treeSpec = IslandWorld.treeLayout(0)[0];
const treePos = { x: Math.cos(treeSpec.angle) * treeSpec.radius, z: Math.sin(treeSpec.angle) * treeSpec.radius };
const treeLedger = Transactions.createLedger(stateFrom({ kapak: 1 }));
let treeMap = {};
const treeReq = { requestId: 'tree-hit-request-01', baseRevision: 0, action: 'world', worldAction: 'chopTree', island: 0, slot: 0, weapon: 'kapak' };
let firstTree = Transactions.apply(treeLedger, treeReq, { capacity: 5000, applyWorldAction: (request, inv) => World.applyTreeChop(treeMap, inv, request, { position: treePos, random: () => .99, capacity: 5000 }), commitWorld: applied => { treeMap = applied.harvestedTrees; } });
assert.equal(firstTree.ok, true);
const replayTree = Transactions.apply(treeLedger, treeReq, { applyWorldAction: () => { throw new Error('replay must not call world action'); } });
assert.equal(replayTree.replayed, true);
assert.equal(treeLedger.state.revision, 1, 'replay tidak mengurangi durability atau menambah hadiah');
for (let hit = 2; hit <= 5; hit++) {
  const result = Transactions.apply(treeLedger, { ...treeReq, requestId: `tree-hit-request-${String(hit).padStart(2, '0')}`, baseRevision: treeLedger.state.revision }, {
    capacity: 5000, applyWorldAction: (request, inv) => World.applyTreeChop(treeMap, inv, request, { position: treePos, random: () => .99, capacity: 5000 }),
    commitWorld: applied => { treeMap = applied.harvestedTrees; }
  });
  assert.equal(result.ok, true);
}
assert.equal(treeMap['0:0'].cut, true);
// Every currently playable island uses the same server-authoritative harvest slots,
// including trees on the imported/external island models.
for (let island = 0; island < IslandWorld.ACTIVE_ISLAND_COUNT; island++) {
  const spec = IslandWorld.treeLayout(island)[0];
  const position = { x: Math.cos(spec.angle) * spec.radius, z: Math.sin(spec.angle) * spec.radius };
  const result = World.applyTreeChop({}, stateFrom({ kapak: 1 }),
    { island, slot: 0, weapon: 'kapak' }, { position, random: () => .99, capacity: 5000 });
  assert.equal(result.ok, true, `pohon dari pulau aktif ${island + 1} bisa ditebang oleh server`);
  assert.equal(result.treeUpdate.island, island, `hasil panen tersinkron ke pulau ${island + 1}`);
}
assert.equal(Inventory.count(treeLedger.state, 'kayu'), 8, 'pohon memberi delapan kayu dalam lima hit');
assert.equal(treeLedger.state.slots.find(slot => slot.id === 'kapak').durability, Items.items.kapak.durability - 5);
assert.equal(Transactions.apply(treeLedger, { ...treeReq, requestId: 'tree-hit-request-06', baseRevision: treeLedger.state.revision }, {
  capacity: 5000, applyWorldAction: (request, inv) => World.applyTreeChop(treeMap, inv, request, { position: treePos, random: () => .99, capacity: 5000 })
}).ok, false, 'pohon selesai ditebang tidak dapat dipanen ulang');

const floraSpec = IslandWorld.floraLayout(0)[0];
const floraPos = { x: Math.cos(floraSpec.angle) * floraSpec.radius, z: Math.sin(floraSpec.angle) * floraSpec.radius };
const floraLedger = Transactions.createLedger(stateFrom({}));
let floraMap = {};
const floraRequest = { requestId: 'flora-pickup-request-01', baseRevision: 0, action: 'world', worldAction: 'gatherFlora', island: 0, slot: 0 };
const floraTx = Transactions.apply(floraLedger, floraRequest, {
  capacity: 5000, applyWorldAction: (request, inv) => World.applyFloraGather(floraMap, inv, request, { position: floraPos, capacity: 5000 }),
  commitWorld: applied => { floraMap = applied.harvestedFlora; }
});
assert.equal(floraTx.ok, true);
assert.equal(Transactions.apply(floraLedger, { ...floraRequest, requestId: 'flora-pickup-request-02', baseRevision: floraLedger.state.revision }, {
  capacity: 5000, applyWorldAction: (request, inv) => World.applyFloraGather(floraMap, inv, request, { position: floraPos, capacity: 5000 })
}).ok, false, 'flora hanya dapat dikumpulkan sekali');
assert.equal(Transactions.apply(floraLedger, { ...floraRequest, requestId: 'flora-pickup-request-03', island: 1, baseRevision: floraLedger.state.revision }, {
  capacity: 5000, applyWorldAction: (request, inv) => World.applyFloraGather(floraMap, inv, request, { position: { x: 500, z: 500 }, capacity: 5000 })
}).ok, false, 'panen flora di luar jarak ditolak');

// Construction/deconstruction charges and refunds server-side; active jobs block demolition.
const buildStart = { cells: ['0,0'], floors: [], decks: [], fences: [], props: [], rg: {} };
const buildItems = stateFrom({ kayu: 40, plastik: 20, besi: 20, tali: 20, paku: 10, ingotbesi: 10, baut: 10, baterai: 2, batu: 2 });
const chestWorld = { ...buildStart, props: [prop(13, 0, 0, { storage: { kayu: 3 } })] };
const charged = World.buildDelta(buildStart, chestWorld, buildItems, { capacity: 5000 });
assert.equal(charged.ok, true);
assert.equal(Inventory.count(charged.inventoryState, 'kayu'), 32, 'pembangunan peti menarik delapan kayu');
assert.equal(Inventory.count(charged.inventoryState, 'besi'), 17);
const busyWorld = { ...chestWorld, props: [{ ...chestWorld.props[0], cook: { out: 'ikanmatang', remaining: 10 } }] };
assert.equal(World.buildDelta(busyWorld, buildStart, charged.inventoryState, { capacity: 5000 }).ok, false, 'stasiun aktif tidak dapat dibongkar');
const refunded = World.buildDelta(chestWorld, buildStart, charged.inventoryState, { capacity: 5000 });
assert.equal(refunded.ok, true);
assert.equal(Inventory.count(refunded.inventoryState, 'kayu'), 43, 'pembongkaran mengembalikan biaya dan isi peti');
assert.equal(Inventory.count(refunded.inventoryState, 'besi'), 20);

// A client cannot seed a newly built chest, farm plot, processing station, or sprinkler with forged state.
const forgedNewWorld = { ...buildStart, props: [
  prop(13, 1, 0, { storage: { kayu: 999999, koin: 999999 } }),
  prop(16, 2, 0, { crop: { seed: 'seedkentang', produce: 'kentang', remaining: 0, ready: true } }),
  prop(11, 3, 0, { cook: { out: 'ikanmatang', remaining: 0 } }),
  prop(28, 4, 0, { tank: 100 })
] };
const forgedSanitised = World.buildDelta(buildStart, forgedNewWorld, buildItems, { capacity: 5000, researched: { batu: true, baterai: true } });
assert.equal(forgedSanitised.ok, true);
assert.deepEqual(World.getProp(forgedSanitised.world, propId(13, 1, 0)).storage, {}, 'peti baru selalu kosong');
assert.equal(World.getProp(forgedSanitised.world, propId(16, 2, 0)).crop, undefined, 'lahan baru tidak membawa tanaman palsu');
assert.equal(World.getProp(forgedSanitised.world, propId(11, 3, 0)).cook, undefined, 'stasiun baru tidak membawa hasil proses palsu');
assert.equal(World.getProp(forgedSanitised.world, propId(28, 4, 0)).tank, 0, 'penyiram baru tidak membawa air palsu');

// Dynamic timer changes update tank and process state without permitting client duplicates.
const sprinklerWorld = { cells: ['0,0'], props: [prop(16, 0, 0, { crop: { seed: 'seedkentang', produce: 'kentang', remaining: 10, total: 10, ready: false } }), prop(28, 1, 0, { tank: 100 })] };
const sprinklerTick = World.advanceWorld(sprinklerWorld, 1);
assert.ok(sprinklerTick.changed.some(row => row.prop.t === 28 && row.prop.tank < 100), 'perubahan tangki penyiram ikut disinkronkan');
assert.ok(sprinklerTick.changed.some(row => row.prop.t === 16 && row.prop.crop.remaining < 10), 'timer pertumbuhan hanya diubah oleh server');

// Unique placement IDs prevent duplicate prop/fence aliasing in client snapshots.
const duplicatePropRaft = { cells: ['0,0'], props: [prop(13, 0, 0), prop(13, 0, 0)] };
assert.equal(Validation.isRaft(duplicatePropRaft), false, 'snapshot dengan ID properti duplikat ditolak');
const duplicateFenceRaft = { cells: ['0,0'], props: [], fences: [
  { t: 2, ax: 0, k: '0,0', x: 0, z: 0 }, { t: 2, ax: 0, k: '0,0', x: 0, z: 0 }
] };
assert.equal(Validation.isRaft(duplicateFenceRaft), false, 'snapshot dengan ID pagar duplikat ditolak');

console.log('raft-world-authority-core: panen, proses stasiun, peti, konstruksi, refund, timer, anti-replay, flora/pohon dan validasi duplikasi PASS');
