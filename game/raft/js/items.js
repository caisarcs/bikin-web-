/* Shared item and crop catalogue for the Raft gameplay layer. */
(function (root) {
  'use strict';
  const ITEMS = Object.freeze({
    koin: { name: 'Koin Pedagang', category: 'material', icon: '🪙' },
    cangkang: { name: 'Cangkang Tebal', category: 'material', icon: '🐚' },
    taring: { name: 'Taring Hewan', category: 'material', icon: '🦷' },
    racun: { name: 'Kantung Racun', category: 'material', icon: '🧪' },
    seedaloe: { name: 'Benih Lidah Buaya', category: 'plant', icon: '🌱' },
    lidahbuaya: { name: 'Lidah Buaya', category: 'plant', icon: '🌿' },
    seedrami: { name: 'Benih Rami', category: 'plant', icon: '🌱' },
    seratrami: { name: 'Serat Rami', category: 'plant', icon: '🧵' },
    kompos: { name: 'Kompos', category: 'material', icon: '🪴' },
    perbanherbal: { name: 'Perban Herbal', category: 'consumable', icon: '🩹' },
    talikuat: { name: 'Tali Rami Kuat', category: 'material', icon: '🪢' }
  });
  const CROPS = Object.freeze({
    seedkentang: Object.freeze({ produce: 'kentang', seconds: 45, yield: 2 }),
    seedbit: Object.freeze({ produce: 'bit', seconds: 45, yield: 2 }),
    seednanas: Object.freeze({ produce: 'nanas', seconds: 65, yield: 2 }),
    seedsemangka: Object.freeze({ produce: 'semangka', seconds: 65, yield: 2 }),
    seedmangga: Object.freeze({ produce: 'mangga', seconds: 70, yield: 2 }),
    seedaloe: Object.freeze({ produce: 'lidahbuaya', seconds: 80, yield: 2 }),
    seedrami: Object.freeze({ produce: 'seratrami', seconds: 70, yield: 3 })
  });
  const api = Object.freeze({ items: ITEMS, crops: CROPS, itemIds: Object.freeze(Object.keys(ITEMS)) });
  root.RAFT_ITEMS = api;
  if (root.RAFT) root.RAFT.register('items', { version: 2, status: 'active', desc: 'Katalog material langka, tanaman, dan hasil panen.', api });
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
