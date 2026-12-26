/* Deterministic vendor locations and server-authoritative barter rules. */
(function (root) {
  'use strict';
  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const VENDOR_ISLANDS = Object.freeze([0, 3, 6, 9, 12, 15]);
  const OFFERS = Object.freeze([
    Object.freeze({ id: 'aloe-seeds', name: 'Benih Lidah Buaya ×2', detail: 'Bahan perban herbal.', cost: Object.freeze({ koin: 2 }), reward: Object.freeze({ seedaloe: 2 }) }),
    Object.freeze({ id: 'rami-seeds', name: 'Benih Rami ×2', detail: 'Serat kuat untuk perlengkapan.', cost: Object.freeze({ koin: 3 }), reward: Object.freeze({ seedrami: 2 }) }),
    Object.freeze({ id: 'metal-ingot', name: 'Ingot Besi ×1', detail: 'Tukar cangkang dan koin untuk logam.', cost: Object.freeze({ koin: 2, cangkang: 2 }), reward: Object.freeze({ ingotbesi: 1 }) }),
    Object.freeze({ id: 'herbal-wrap', name: 'Perban Herbal ×1', detail: 'Pemulih kesehatan untuk perjalanan.', cost: Object.freeze({ koin: 1, lidahbuaya: 1 }), reward: Object.freeze({ perbanherbal: 1 }) }),
    Object.freeze({ id: 'sell-fangs', name: 'Jual Taring ×1', detail: 'Tukar 2 taring menjadi 2 koin.', cost: Object.freeze({ taring: 2 }), reward: Object.freeze({ koin: 2 }) }),
    Object.freeze({ id: 'sell-shells', name: 'Jual Cangkang ×1', detail: 'Tukar 3 cangkang tebal menjadi 1 koin.', cost: Object.freeze({ cangkang: 3 }), reward: Object.freeze({ koin: 1 }) }),
    Object.freeze({ id: 'sell-venom', name: 'Jual Kantung Racun ×2', detail: 'Tukar 1 kantung racun menjadi 2 koin.', cost: Object.freeze({ racun: 1 }), reward: Object.freeze({ koin: 2 }) }),
    Object.freeze({ id: 'sell-hide', name: 'Jual Kulit ×1', detail: 'Tukar 2 kulit menjadi 1 koin.', cost: Object.freeze({ kulit: 2 }), reward: Object.freeze({ koin: 1 }) }),
    Object.freeze({ id: 'sell-flowers', name: 'Jual Bunga ×1', detail: 'Tukar 3 bunga menjadi 1 koin.', cost: Object.freeze({ bunga: 3 }), reward: Object.freeze({ koin: 1 }) }),
    Object.freeze({ id: 'sell-honey', name: 'Jual Madu ×2', detail: 'Tukar 1 madu menjadi 2 koin.', cost: Object.freeze({ madu: 1 }), reward: Object.freeze({ koin: 2 }) }),
    Object.freeze({ id: 'sell-wool', name: 'Jual Wol ×1', detail: 'Tukar 2 wol menjadi 2 koin.', cost: Object.freeze({ wol: 2 }), reward: Object.freeze({ koin: 2 }) })
  ]);
  function hasVendor(island) { return Number.isInteger(island) && VENDOR_ISLANDS.includes(island); }
  function vendorPosition(island) { return hasVendor(island) ? Object.freeze({ x: 0, z: 0 }) : null; }
  function nearVendor(island, x, z, radius = 4.2) {
    const p = vendorPosition(island);
    return !!p && Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x - p.x, z - p.z) <= radius;
  }
  function findOffer(id) { return OFFERS.find(offer => offer.id === id) || null; }
  function applyTrade(inventory, offerId) {
    const offer = findOffer(offerId);
    if (!offer || !ItemSystem.validItemMap(inventory, 80)) return { ok: false, reason: 'Penawaran atau data inventaris tidak valid.' };
    let next = { ...inventory };
    for (const [id, qty] of Object.entries(offer.cost)) {
      const result = ItemSystem.remove(next, id, qty);
      if (!result.ok) return { ok: false, reason: 'Bahan barter belum cukup.' };
      next = result.inventory;
    }
    for (const [id, qty] of Object.entries(offer.reward)) {
      const result = ItemSystem.add(next, id, qty, { capacity: ItemSystem.DEFAULT_CAPACITY });
      if (!result.ok) return { ok: false, reason: 'Tas mencapai batas aman.' };
      next = result.inventory;
    }
    return { ok: true, inventory: next, offer };
  }
  const api = Object.freeze({ VENDOR_ISLANDS, OFFERS, hasVendor, vendorPosition, nearVendor, findOffer, applyTrade });
  root.RAFT_NPC = api;
  if (root.RAFT) root.RAFT.register('npc', { version: 2, status: 'active', desc: 'Pedagang pulau dan aturan barter.', api });
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
