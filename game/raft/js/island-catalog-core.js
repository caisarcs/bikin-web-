(function (root) {
  'use strict';
  const KEYS = ['id','name','shape','vegetation','minerals','fauna','food','poi','bonus','environment','landmark','difficulty','settlement','unique'];
  const ROWS = [
    ['tropis','Pulau Tropis','bulat berpantai lebar','kelapa, pisang, mangga','tanah liat, pasir','burung, kepiting','kelapa, mangga','laguna',{mangga:2,seedmangga:1},'hangat, hujan singkat','kebun buah liar',1,.3,'sumber buah paling aman'],
    ['vulkanik','Pulau Vulkanik','kerucut berkawah','semak tahan panas','bijih besi, batu','kadal, burung pemangsa','ikan pantai','kawah',{bijihbesi:3,batu:4},'panas, abu','aliran lava beku',4,.05,'mineral padat'],
    ['salju','Pulau Bersalju','punggungan terjal','pinus jarang','batu, bijih tembaga','serigala, burung laut','ikan dingin','gua es',{wol:2,bijihtembaga:2},'beku, angin kencang','tebing es',3,.1,'perlu pakaian hangat'],
    ['rawa','Pulau Rawa','datar berkanal','bakau, rumput air','tanah liat','reptil, serangga','ikan, akar','kanal tersembunyi',{tanahliat:4,rumputlaut:2},'lembap, berlumpur','pohon bakau raksasa',2,.25,'jalur air berliku'],
    ['terumbu','Pulau Terumbu Karang','cincin rendah','palem pendek','pasir, kerang','ikan karang, hiu','kerang, ikan','taman karang',{kerang:4,ikan:2},'cerah, air dangkal','laguna karang',2,.15,'loot bawah air'],
    ['bambu','Pulau Hutan Bambu','bukit bergelombang','rumpun bambu','batu','babi hutan, burung','rebung, buah','celah bambu',{kayu:8,tali:3},'teduh, berkabut','lorong bambu',2,.2,'kayu dan tali melimpah'],
    ['pegunungan','Pulau Pegunungan','puncak bertingkat','hutan lereng','bijih besi, tembaga','kambing, elang','buah liar','puncak pandang',{bijihbesi:2,bijihtembaga:2},'sejuk, curam','air terjun',3,.15,'pendakian vertikal'],
    ['gurun','Pulau Gurun','bukit pasir memanjang','kaktus, semak kering','pasir, tembaga','kalajengking, kadal','nanas, semangka','oasis kecil',{pasir:5,seedsemangka:1},'terik, kering','batu lengkung',3,.1,'air tawar langka'],
    ['misterius','Pulau Misterius','bentuk tak beraturan','tanaman bercahaya','bijih tembaga','makhluk malam','jamur, buah aneh','monolit',{papanSirkuit:1,baterai:1},'kabut pekat','stasiun tua',4,.05,'petunjuk cerita'],
    ['langka','Pulau Langka','pulau kecil terisolasi','bunga endemik','semua jenis bijih','satwa jinak unik','madu, buah','taman tersembunyi',{madu:2,ingotbesi:1},'tenang','pohon purba',2,.05,'loot bernilai tinggi'],
    ['berbahaya','Pulau Berbahaya','tebing bergerigi','semak berduri','bijih besi','predator kelompok','daging buruan','sarang predator',{kulit:3,daging:2},'badai sering','tulang raksasa',5,0,'risiko dan hadiah besar'],
    ['pemukiman','Pulau dengan Pemukiman','dataran layak huni','kebun tanam','batu','ternak, burung','kentang, bit','pasar warga',{seedkentang:2,seedbit:2},'aman, terawat','dermaga desa',1,1,'pedagang dan warga'],
    ['reruntuhan','Pulau dengan Reruntuhan','teras buatan','tumbuhan merambat','besi bekas','kelelawar, tikus','makanan kaleng','aula runtuh',{engsel:2,baut:3},'lembap, rapuh','menara roboh',3,.3,'komponen bekas']
  ];
  const TYPES = Object.freeze(ROWS.map(row => Object.freeze(Object.fromEntries(KEYS.map((key, i) => [key, row[i]])))));
  const BY_ID = Object.freeze(Object.fromEntries(TYPES.map(type => [type.id, type])));
  const BIOME_TYPES = Object.freeze({
    tropical: ['tropis','bambu'], lush: ['bambu','tropis','rawa'], mangrove: ['rawa'], coral: ['terumbu'],
    cold: ['salju','pegunungan'], rocky: ['pegunungan','gurun','berbahaya'], oasis: ['gurun','langka'],
    volcanic: ['vulkanik','berbahaya'], mysterious: ['misterius','langka','berbahaya'],
    urban: ['pemukiman','reruntuhan'], wreck: ['reruntuhan','pemukiman']
  });
  // Lapisan klasifikasi deterministik: geometri, penemuan, dan navigasi pulau lama tidak diubah.
  function classify(island, seed = 0) {
    const pool = BIOME_TYPES[island && island.biome] || BIOME_TYPES.tropical;
    let hash = 2166136261;
    for (const char of `${seed}:${island && island.id}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    const type = BY_ID[pool[(hash >>> 8) % pool.length]];
    const radius = Number(island && island.radius) || 0;
    return Object.freeze({ ...type, size: radius >= 90 ? 'besar' : radius >= 55 ? 'sedang' : 'kecil' });
  }
  function withBonus(reward, type, cache) {
    const result = { ...reward };
    if (cache === 0) for (const [id, amount] of Object.entries(type.bonus)) result[id] = (result[id] || 0) + amount;
    return result;
  }
  const api = Object.freeze({ TYPES, BIOME_TYPES, classify, withBonus });
  root.RAFT_ISLAND_CATALOG = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
