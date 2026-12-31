/* Central Raft item catalogue. Existing item IDs are intentionally kept stable. */
(function (root) {
  'use strict';
  const make = (name, category, icon, description, rarity = 'common', stack = 99, weight = 0.2, durability = null, extra = {}) =>
    Object.freeze({ name, category, icon, description, rarity, quality: extra.quality || ({ common: 'standard', uncommon: 'refined', rare: 'superior', epic: 'exceptional' }[rarity] || 'standard'), stack, weight, durability, ...extra });

  const ITEMS = Object.freeze({
    // Material dasar dan konstruksi
    kayu: make('Kayu', 'material', '🪵', 'Kayu hanyut untuk pondasi, alat, bahan bakar, dan struktur rakit.', 'common', 99, 1.2),
    plastik: make('Plastik', 'material', '🧴', 'Plastik bekas untuk wadah, pemurni, dan perangkat rakit.', 'common', 99, 0.35),
    besi: make('Besi Bekas', 'material', '⚙️', 'Scrap logam untuk paku, komponen, dan peralatan awal.', 'common', 99, 1.1),
    daun: make('Daun', 'material', '🌿', 'Daun palem untuk tali, anyaman, dan makanan bungkus.', 'common', 99, 0.08),
    tali: make('Tali', 'material', '🪢', 'Anyaman daun sebagai pengikat konstruksi dan perkakas.', 'common', 99, 0.25),
    batu: make('Batu', 'construction', '🪨', 'Batu padat untuk konstruksi dan bahan proses.', 'common', 99, 1.4),
    pasir: make('Pasir', 'mineral', '🏖️', 'Pasir pantai yang dapat dilebur menjadi kaca.', 'common', 99, 0.7),
    tanahliat: make('Tanah Liat', 'mineral', '🟤', 'Tanah liat untuk bata, panci, dan proses kerajinan.', 'common', 99, 0.9),
    paku: make('Paku', 'construction', '📌', 'Pengikat untuk bangunan dan stasiun rakit.', 'common', 99, 0.08),
    batabasah: make('Bata Basah', 'construction', '🧱', 'Bata tanah liat yang harus dikeringkan di rak pengering.', 'common', 50, 1.5),
    batakering: make('Bata Kering', 'construction', '🧱', 'Bata kuat untuk membuat stasiun pemrosesan.', 'uncommon', 50, 1.4),
    baut: make('Baut', 'construction', '🔧', 'Komponen mekanis untuk teknologi dan upgrade rakit.', 'uncommon', 99, 0.12),
    engsel: make('Engsel', 'construction', '⚙️', 'Komponen bergerak untuk peti dan mesin.', 'uncommon', 99, 0.18),
    // Mineral dan logam
    bijihbesi: make('Bijih Besi', 'mineral', '⛏️', 'Bijih mentah yang dilebur menjadi ingot besi.', 'uncommon', 99, 1.3),
    bijihtembaga: make('Bijih Tembaga', 'mineral', '🟠', 'Bijih tembaga untuk komponen elektronik.', 'uncommon', 99, 1.25),
    ingotbesi: make('Ingot Besi', 'mineral', '🔩', 'Logam hasil peleburan bijih besi untuk teknologi dan senjata.', 'uncommon', 99, 1.1),
    ingottembaga: make('Ingot Tembaga', 'mineral', '🟠', 'Tembaga murni untuk perangkat elektronik.', 'uncommon', 99, 1.05),
    kaca: make('Kaca', 'construction', '🪟', 'Hasil peleburan pasir untuk perangkat dan bangunan.', 'uncommon', 50, 0.55),
    papanSirkuit: make('Papan Sirkuit', 'technology', '💾', 'Komponen elektronik untuk antena dan mesin kapal.', 'rare', 20, 0.25),
    baterai: make('Baterai', 'technology', '🔋', 'Sumber energi untuk perangkat dan penyiram otomatis.', 'uncommon', 20, 0.5),
    vinegoo: make('Vine Goo', 'material', '🧪', 'Bahan lengket hasil pengolahan rumput laut untuk teknologi.', 'uncommon', 50, 0.3),
    // Material laut dan wadah
    ikan: make('Ikan Mentah', 'food', '🐟', 'Hasil pancingan yang dapat dimakan atau dimasak.', 'common', 20, 0.45, null, { perishable: true }),
    ikanmatang: make('Ikan Matang', 'food', '🍖', 'Ikan yang telah dimasak untuk memulihkan status.', 'common', 20, 0.4, null, { perishable: true }),
    kerang: make('Kerang', 'sea', '🐚', 'Hasil pantai untuk kerang bakar atau barter.', 'common', 50, 0.12),
    cangkang: make('Cangkang Tebal', 'rare', '🐚', 'Cangkang kuat dari fauna laut untuk barter dan material.', 'uncommon', 50, 0.4),
    rumputlaut: make('Rumput Laut', 'sea', '🌱', 'Tanaman laut untuk Vine Goo, kompos, dan bahan bakar.', 'common', 99, 0.15),
    airAsin: make('Air Laut', 'sea', '🌊', 'Air mentah yang harus dimurnikan sebelum diminum.', 'common', 20, 1.0),
    air: make('Air Bersih', 'food', '💧', 'Air minum hasil pemurnian untuk memulihkan hidrasi.', 'common', 20, 1.0),
    botol: make('Botol Kosong', 'exploration', '🍶', 'Wadah berulang pakai untuk mengambil dan memurnikan air.', 'common', 10, 0.25),
    cangkir: make('Cangkir Kosong', 'exploration', '🥛', 'Wadah kecil berulang pakai untuk mengambil air laut.', 'common', 10, 0.12),
    kaleng: make('Makanan Kaleng', 'food', '🥫', 'Ransum tahan lama yang dapat langsung dikonsumsi untuk memulihkan status.', 'common', 20, 0.32, null, { perishable: false }),
    // Tumbuhan, hasil panen, dan benih
    kelapa: make('Kelapa', 'food', '🥥', 'Buah yang memulihkan kenyang dan hidrasi.', 'common', 20, 0.5),
    bunga: make('Bunga', 'decoration', '🌼', 'Bunga hias yang dapat ditukar kepada pedagang; dekorasi tetap memiliki nilai gameplay.', 'common', 50, 0.05),
    seedkentang: make('Benih Kentang', 'plant', '🌱', 'Benih untuk menumbuhkan kentang di lahan tanam.', 'common', 50, 0.02),
    seedbit: make('Benih Bit', 'plant', '🌱', 'Benih untuk menumbuhkan bit di lahan tanam.', 'common', 50, 0.02),
    seednanas: make('Benih Nanas', 'plant', '🌱', 'Benih untuk menumbuhkan nanas di lahan tanam.', 'uncommon', 30, 0.03),
    seedsemangka: make('Benih Semangka', 'plant', '🌱', 'Benih untuk menumbuhkan semangka di lahan tanam.', 'uncommon', 30, 0.03),
    seedmangga: make('Benih Mangga', 'plant', '🌱', 'Benih untuk menumbuhkan mangga di lahan tanam.', 'uncommon', 30, 0.03),
    seedaloe: make('Benih Lidah Buaya', 'plant', '🌱', 'Benih tanaman obat untuk menghasilkan lidah buaya.', 'uncommon', 30, 0.03),
    lidahbuaya: make('Lidah Buaya', 'plant', '🌿', 'Tanaman obat untuk membuat perban herbal.', 'uncommon', 30, 0.15),
    seedrami: make('Benih Rami', 'plant', '🌱', 'Benih tanaman penghasil serat rami.', 'uncommon', 30, 0.03),
    seratrami: make('Serat Rami', 'plant', '🧵', 'Serat kuat untuk tali khusus dan perlengkapan.', 'uncommon', 50, 0.08),
    kompos: make('Kompos', 'plant', '🪴', 'Pupuk organik untuk mempercepat pertumbuhan tanaman.', 'common', 50, 0.35),
    kentang: make('Kentang', 'food', '🥔', 'Hasil panen yang dapat dimakan atau dipanggang.', 'common', 20, 0.25, null, { perishable: true }),
    bit: make('Bit', 'food', '🥬', 'Hasil panen yang dapat dimakan atau diolah menjadi sup.', 'common', 20, 0.2, null, { perishable: true }),
    nanas: make('Nanas', 'food', '🍍', 'Buah tropis untuk makanan dan jus.', 'common', 20, 0.45, null, { perishable: true }),
    semangka: make('Semangka', 'food', '🍉', 'Buah kaya air untuk makanan dan jus.', 'common', 10, 1.1, null, { perishable: true }),
    mangga: make('Mangga', 'food', '🥭', 'Buah tropis untuk makanan dan jus.', 'common', 20, 0.3, null, { perishable: true }),
    // Fauna, material langka, perdagangan
    daging: make('Daging Mentah', 'food', '🥩', 'Daging hasil berburu untuk dimasak atau diolah menjadi kompos.', 'common', 20, 0.6, null, { perishable: true }),
    kulit: make('Kulit Hewan', 'rare', '🟫', 'Bahan perlindungan dan barang barter dari fauna pulau.', 'uncommon', 50, 0.45),
    bulu: make('Bulu', 'rare', '🪶', 'Bahan ringan untuk membuat anak panah.', 'common', 50, 0.03),
    wol: make('Wol', 'rare', '🧶', 'Serat hewan untuk barter dan perlengkapan perlindungan.', 'rare', 30, 0.2),
    taring: make('Taring Hewan', 'rare', '🦷', 'Material langka dari fauna untuk barter.', 'rare', 30, 0.08),
    racun: make('Kantung Racun', 'rare', '🧪', 'Material berbahaya dari fauna yang bernilai tinggi bagi pedagang.', 'rare', 20, 0.12),
    madu: make('Madu', 'food', '🍯', 'Bahan pangan untuk olahan makanan.', 'uncommon', 20, 0.25),
    koin: make('Koin Pedagang', 'trade', '🪙', 'Mata uang untuk membeli bahan dan perlengkapan dari pedagang.', 'uncommon', 999, 0.01),
    // Makanan dan minuman olahan
    jusbuah: make('Jus Buah', 'food', '🧃', 'Minuman olahan buah untuk memulihkan hidrasi.', 'uncommon', 10, 0.45, null, { perishable: true }),
    supikan: make('Sup Ikan', 'food', '🍲', 'Hidangan hangat untuk memulihkan banyak status.', 'uncommon', 10, 0.65, null, { perishable: true }),
    kentangpanggang: make('Kentang Panggang', 'food', '🥔', 'Kentang matang yang lebih mengenyangkan.', 'common', 20, 0.25, null, { perishable: true }),
    bitpanggang: make('Bit Panggang', 'food', '🥬', 'Bit matang untuk memulihkan status.', 'common', 20, 0.2, null, { perishable: true }),
    dagingpanggang: make('Daging Panggang', 'food', '🍖', 'Daging matang untuk memulihkan kesehatan dan stamina.', 'common', 20, 0.55, null, { perishable: true }),
    kerangbakar: make('Kerang Bakar', 'food', '🐚', 'Kerang yang dipanggang untuk makanan praktis.', 'common', 20, 0.15, null, { perishable: true }),
    pepesikan: make('Pepes Ikan', 'food', '🍲', 'Ikan berbumbu daun untuk memulihkan banyak status.', 'uncommon', 10, 0.55, null, { perishable: true }),
    supkentang: make('Sup Kentang', 'food', '🥣', 'Sup kentang dan bit untuk kenyang dan hidrasi.', 'uncommon', 10, 0.55, null, { perishable: true }),
    nasikelapa: make('Nasi Kelapa', 'food', '🍚', 'Hidangan berat untuk memulihkan banyak status.', 'uncommon', 10, 0.6, null, { perishable: true }),
    saladbuah: make('Salad Buah', 'food', '🥗', 'Campuran buah segar untuk memulihkan status.', 'common', 10, 0.4, null, { perishable: true }),
    ikanasap: make('Ikan Asap', 'food', '🍢', 'Ikan olahan yang lebih awet untuk perjalanan.', 'uncommon', 20, 0.4, null, { perishable: false }),
    // Perlengkapan perlindungan dan senjata
    perbanherbal: make('Perban Herbal', 'protection', '🩹', 'Perlengkapan medis sekali pakai untuk memulihkan kesehatan.', 'uncommon', 10, 0.15),
    talikuat: make('Tali Rami Kuat', 'material', '🪢', 'Tali khusus untuk upgrade perlengkapan tingkat lanjut.', 'rare', 30, 0.3),
    hook: make('Hook', 'tool', '🪝', 'Kail utama untuk menarik barang hanyut.', 'common', 1, 1.1, null, { equipment: true }),
    jangkar: make('Hook Besi', 'tool', '🪝', 'Kail upgrade yang menjangkau barang lebih jauh dan menarik lebih cepat.', 'uncommon', 1, 1.4, 180, { equipment: true }),
    parang: make('Parang', 'tool', '🔪', 'Senjata cepat untuk pertahanan saat menjelajah.', 'common', 1, 1.3, 120, { equipment: true }),
    tombak: make('Tombak', 'tool', '🔱', 'Senjata berjangkauan panjang untuk pertahanan.', 'common', 1, 1.6, 140, { equipment: true }),
    kapak: make('Kapak', 'tool', '🪓', 'Perkakas tebang dan senjata dengan pukulan berat.', 'uncommon', 1, 1.8, 160, { equipment: true }),
    kapakbesi: make('Kapak Baja', 'tool', '🪓', 'Kapak upgrade untuk menebang dengan lebih efektif.', 'rare', 1, 2.0, 240, { equipment: true }),
    beliung: make('Beliung', 'tool', '⛏️', 'Alat untuk menambang urat mineral di goa bawah tanah.', 'uncommon', 1, 1.7, 150, { equipment: true }),
    beliungbesi: make('Beliung Besi', 'tool', '⛏️', 'Beliung kuat untuk menambang mineral lebih cepat.', 'rare', 1, 1.9, 230, { equipment: true }),
    tombakbesi: make('Tombak Besi', 'tool', '🗡️', 'Tombak kuat untuk menghadapi fauna berbahaya.', 'rare', 1, 1.9, 220, { equipment: true }),
    busur: make('Busur', 'tool', '🏹', 'Senjata jarak jauh yang menggunakan anak panah.', 'uncommon', 1, 1.2, 160, { equipment: true }),
    belati: make('Belati', 'tool', '🔪', 'Senjata ringan dengan serangan cepat.', 'common', 1, 0.8, 110, { equipment: true }),
    pedang: make('Pedang Kayu', 'tool', '🗡️', 'Senjata seimbang untuk pertahanan awal.', 'common', 1, 1.4, 120, { equipment: true }),
    pedangbesi: make('Pedang Besi', 'tool', '⚔️', 'Senjata kuat untuk pertahanan tingkat lanjut.', 'rare', 1, 1.8, 240, { equipment: true }),
    zirah: make('Zirah Rakit', 'protection', '🛡️', 'Perlengkapan pelindung yang mengurangi kerusakan gigitan hiu.', 'uncommon', 1, 3.0, 220, { equipment: true }),
    zirahkuat: make('Zirah Tebal', 'protection', '🛡️', 'Upgrade zirah untuk mengurangi kerusakan fauna lebih besar.', 'rare', 1, 3.5, 320, { equipment: true }),
    sarung: make('Sarung Tangan', 'protection', '🧤', 'Membantu mempercepat proses menarik kail.', 'common', 1, 0.35, null, { equipment: true }),
    sepatu: make('Sepatu Katak', 'protection', '🩴', 'Perlengkapan yang meningkatkan kecepatan berenang.', 'uncommon', 1, 0.8, null, { equipment: true }),
    kacamata: make('Kacamata Selam', 'exploration', '🥽', 'Perlengkapan untuk membantu eksplorasi bawah air.', 'uncommon', 1, 0.3, null, { equipment: true }),
    topi: make('Topi Jerami', 'protection', '👒', 'Perlengkapan yang mengurangi laju kebutuhan hidrasi.', 'common', 1, 0.2, null, { equipment: true }),
    tangan: make('Tangan Kosong', 'tool', '✊', 'Perlengkapan bawaan untuk interaksi saat tidak memegang senjata.', 'common', 1, 0, null, { equipment: true }),
    panah: make('Anak Panah', 'tool', '🏹', 'Amunisi standar untuk busur.', 'common', 50, 0.06),
    panahbesi: make('Panah Baja', 'tool', '🎯', 'Amunisi kuat untuk busur.', 'uncommon', 50, 0.08),
    // Teknologi, eksplorasi, dan konstruksi fungsional
    obor: make('Obor', 'construction', '🔥', 'Sumber penerangan yang dapat dipasang di rakit.', 'common', 10, 0.8),
    bahanbakar: make('Bahan Bakar', 'technology', '⛽', 'Bahan bakar nabati untuk mengoperasikan mesin kapal.', 'uncommon', 50, 0.6),
    penerima: make('Penerima Radio', 'technology', '📻', 'Perangkat untuk menangkap sinyal cerita dari pulau tujuan.', 'rare', 1, 2.0, null, { equipment: true }),
    antena: make('Antena Pemandu', 'technology', '📡', 'Perangkat navigasi untuk menemukan pulau cerita berikutnya.', 'rare', 1, 2.5, null, { equipment: true }),
    mesin: make('Mesin Kapal', 'technology', '⚙️', 'Perangkat penggerak rakit yang menggunakan bahan bakar.', 'rare', 1, 8.0, null, { equipment: true }),
    kemudi: make('Roda Kemudi', 'technology', '🧭', 'Perangkat untuk mengatur dan menjaga arah pelayaran.', 'rare', 1, 3.0, null, { equipment: true })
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
  const CATEGORY_NAMES = Object.freeze({
    material: 'Material Dasar', mineral: 'Mineral & Logam', sea: 'Material Laut', plant: 'Tumbuhan',
    rare: 'Material Langka', food: 'Makanan & Minuman', tool: 'Peralatan & Perkakas',
    protection: 'Perlindungan', construction: 'Konstruksi', decoration: 'Dekorasi Fungsional',
    exploration: 'Eksplorasi', trade: 'Perdagangan', technology: 'Teknologi'
  });
  const ids = Object.keys(ITEMS);
  const api = Object.freeze({ items: ITEMS, crops: CROPS, itemIds: Object.freeze(ids), categoryNames: CATEGORY_NAMES,
    categories: Object.freeze([...new Set(ids.map(id => ITEMS[id].category))]),
    isItem(id) { return Object.prototype.hasOwnProperty.call(ITEMS, id); },
    get(id) { return ITEMS[id] || null; }
  });
  root.RAFT_ITEMS = api;
  if (root.RAFT) root.RAFT.register('items', { version: 3, status: 'active', desc: 'Katalog item terpusat dengan metadata, kualitas, berat, stack, dan durability.', api });
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
