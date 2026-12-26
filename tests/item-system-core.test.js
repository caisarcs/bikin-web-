'use strict';
const assert = require('node:assert/strict');
const Catalogue = require('../game/raft/js/items.js');
const Items = require('../game/raft/js/item-system-core.js');

const legacyIds = [
  'kayu','plastik','besi','daun','tali','kelapa','ikan','kaleng','kerang','paku','botol','cangkir','airAsin','air','ikanmatang',
  'batu','pasir','tanahliat','rumputlaut','bijihbesi','bijihtembaga','ingotbesi','ingottembaga','kaca','vinegoo','batabasah','batakering',
  'baut','engsel','papanSirkuit','baterai','bunga','bulu','kulit','wol','madu','kentang','bit','nanas','semangka','mangga',
  'seedkentang','seedbit','seednanas','seedsemangka','seedmangga','jusbuah','supikan','kentangpanggang','bitpanggang','daging','dagingpanggang',
  'obor','koin','cangkang','taring','racun','seedaloe','lidahbuaya','seedrami','seratrami','kompos','perbanherbal','talikuat','tangan'
];

assert.equal(Catalogue.itemIds.length, new Set(Catalogue.itemIds).size, 'seluruh ID katalog harus unik');
assert.ok(legacyIds.every(id => Catalogue.isItem(id)), 'semua ID lama harus tetap tersedia');
assert.ok(Catalogue.itemIds.length >= legacyIds.length, 'katalog Bagian 2 tidak boleh lebih kecil dari katalog legacy');
for (const id of Catalogue.itemIds) {
  const item = Catalogue.get(id);
  assert.ok(item.name && item.icon && item.description && item.category, `${id} punya nama, ikon, deskripsi, dan kategori`);
  assert.ok(['common','uncommon','rare','epic'].includes(item.rarity), `${id} punya rarity yang dikenal`);
  assert.ok(['standard','refined','superior','exceptional'].includes(item.quality), `${id} punya kualitas dasar yang dikenal`);
  assert.ok(Number.isSafeInteger(item.stack) && item.stack >= 1, `${id} punya batas stack positif`);
  assert.ok(Number.isFinite(item.weight) && item.weight >= 0, `${id} punya berat valid`);
  if (item.durability != null) assert.ok(Number.isFinite(item.durability) && item.durability > 0, `${id} punya durability positif`);
}
assert.ok(Catalogue.categories.includes('food') && Catalogue.categories.includes('tool') && Catalogue.categories.includes('protection'));
assert.equal(Items.maxStack('kayu'), Catalogue.get('kayu').stack);
assert.equal(Items.maxStack('unknown-item'), 0);
assert.deepEqual(Items.splitQuantity('kayu', 130), [99, 31], 'split menghasilkan beberapa stack sesuai batas item');
assert.deepEqual(Items.splitQuantity('kayu', 0), []);

const added = Items.add({ kayu: 2 }, 'plastik', 3, { capacity: 3.45 });
assert.equal(added.added, 3, 'penambahan sesuai kapasitas berat');
assert.ok(added.weight <= 3.45);
const capped = Items.add({ kayu: 2 }, 'kayu', 10, { capacity: 3.0 });
assert.equal(capped.added, 0, 'berat tas mencegah item melebihi kapasitas');
assert.equal(capped.overflow, 10);
assert.equal(Items.add({}, 'unknown-item', 1).ok, false, 'item yang tidak ada di katalog ditolak');
assert.equal(Items.add({}, '__proto__', 1).ok, false, 'key prototipe ditolak');
assert.equal(Items.validItemMap({ kayu: 3, air: 2 }), true);
assert.equal(Items.validItemMap({ kayu: -1 }), false);
assert.equal(Items.validItemMap({ unknownItem: 1 }), false);
assert.equal(Items.validItemMap({ kayu: 1000001 }), false);

const pickup = Items.pickup({ kayu: 1 }, 'plastik', 2, { capacity: 2.0 });
assert.equal(pickup.pickedUp, 2, 'pickup memakai jalur penambahan item bersama');
assert.equal(pickup.inventory.plastik, 2);
const partialPickup = Items.pickup({ kayu: 2 }, 'kayu', 10, { capacity: 3.0 });
assert.equal(partialPickup.pickedUp, 0, 'pickup melaporkan item yang tertahan karena berat');

const split = Items.split({ kayu: 10 }, 'kayu', 4);
assert.equal(split.ok, true);
assert.equal(split.inventory.kayu, 6);
assert.deepEqual(split.stack, { id: 'kayu', quantity: 4 });
const failedSplit = Items.split({ kayu: 2 }, 'kayu', 3);
assert.equal(failedSplit.ok, false, 'split tidak boleh mengurangi lebih dari stok');
const dropped = Items.drop({ kayu: 8 }, 'kayu', 3);
assert.deepEqual(dropped.dropped, { id: 'kayu', quantity: 3 });
assert.equal(dropped.inventory.kayu, 5, 'drop mengurangi stok sesuai kuantitas');

const transfer = Items.transfer({ kayu: 12 }, { plastik: 1 }, 'kayu', 8, { maxSlots: 2 });
assert.equal(transfer.ok, true);
assert.equal(transfer.moved, 8);
assert.equal(transfer.source.kayu, 4);
assert.equal(transfer.destination.kayu, 8);
const fullChest = Items.transfer({ kayu: 5 }, { plastik: 1, batu: 1 }, 'kayu', 2, { maxSlots: 2 });
assert.equal(fullChest.ok, false, 'jumlah jenis item peti dibatasi');
const halfCapacity = Items.transfer({ kayu: 5 }, {}, 'kayu', 5, { capacity: 2.4 });
assert.equal(halfCapacity.moved, 2, 'transfer sebagian saat kapasitas berat hampir penuh');
assert.equal(halfCapacity.leftover, 3);

assert.equal(Items.registerRecipes([
  { id: 'test-rope', out: 'tali', cost: { daun: 3 }, quantity: 2 },
  { id: 'test-tool', out: 'kapak', cost: { kayu: 2, tali: 1 }, equipment: true }
]), true, 'resep terdaftar setelah divalidasi');
const crafted = Items.craft({ daun: 6 }, 'test-rope', { capacity: 10 });
assert.equal(crafted.ok, true);
assert.equal(crafted.inventory.daun, 3);
assert.equal(crafted.inventory.tali, 2);
const craftShort = Items.craft({ daun: 1 }, 'test-rope');
assert.equal(craftShort.ok, false, 'crafting gagal tanpa bahan yang cukup');
assert.equal(craftShort.inventory.daun, 1, 'gagal crafting tidak mengubah inventaris sumber');
const craftLocked = Items.craft({ daun: 6 }, 'test-rope', { unlocked: false });
assert.equal(craftLocked.ok, false, 'resep terkunci tidak dapat dibuat');
const craftTool = Items.craft({ kayu: 2, tali: 1 }, 'test-tool');
assert.equal(craftTool.ok, true);
assert.equal(craftTool.output.equipped, true, 'perlengkapan unik tidak menjadi stack biasa');
assert.equal(craftTool.inventory.kayu, 0, 'jumlah nol tetap eksplisit untuk format save lama');
const craftTooHeavy = Items.craft({ daun: 3 }, 'test-rope', { capacity: 0.01 });
assert.equal(craftTooHeavy.ok, false, 'hasil crafting tidak boleh melewati kapasitas');
assert.equal(craftTooHeavy.inventory.daun, 3, 'gagal karena kapasitas mengembalikan inventaris utuh');

const freshDurability = Items.initialiseDurability({}, 'kapak');
assert.equal(freshDurability.kapak, Catalogue.get('kapak').durability);
const damaged = Items.damageDurability(freshDurability, 'kapak', 7);
assert.equal(damaged.ok, true);
assert.equal(damaged.current, Catalogue.get('kapak').durability - 7);
const broken = Items.damageDurability({ kapak: 1 }, 'kapak', 5);
assert.equal(broken.broken, true);
assert.equal(broken.durability.kapak, 0);
assert.equal(Items.validDurabilityMap({ kapak: 20 }), true);
assert.equal(Items.validDurabilityMap({ kayu: 20 }), false, 'durability hanya untuk item yang memang aus');
assert.equal(Items.validDurabilityMap({ kapak: 9999 }), false);
assert.equal(Items.normaliseDurabilityMap({ kapak: 9999, kayu: 10, busur: 80 }).kapak, Catalogue.get('kapak').durability);

for (const [environment, table] of Object.entries(Items.ENVIRONMENT_LOOT)) {
  assert.ok(table.length >= 4, `${environment} punya tabel loot yang bervariasi`);
  assert.ok(table.every(row => Items.isItemId(row.id) && row.weight > 0 && row.min > 0 && row.max >= row.min), `${environment} hanya berisi item valid`);
  const loot = Items.rollEnvironment(environment, () => 0.01, { draws: 3 });
  assert.ok(Object.keys(loot).length > 0, `${environment} menghasilkan loot deterministik`);
  assert.ok(Object.entries(loot).every(([id, amount]) => Items.isItemId(id) && Number.isInteger(amount) && amount > 0));
}
assert.deepEqual(Items.rollEnvironment('not-a-biome', () => 0), {});

const migrated = Items.normaliseLegacyInventory({ kayu: 4, talikuat: 2, tangan: 1, removedId: 50, bad: -1 });
assert.deepEqual(migrated, { kayu: 4, talikuat: 2, tangan: 1 }, 'save legacy mempertahankan ID lama dan menyaring data tidak valid');
console.log(`item-system-core: ${Catalogue.itemIds.length} item tervalidasi; metadata, stack/split, kapasitas, pickup/drop, transfer, crafting, durability, loot, dan kompatibilitas legacy lulus`);
