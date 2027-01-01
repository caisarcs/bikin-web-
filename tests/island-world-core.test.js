'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const I = require('../game/raft/js/island-world-core.js');
const MODEL_HEIGHTMAPS = require('../game/raft/js/island-model-heightmaps.js');
const NOISE = require('../game/raft/js/procedural-noise-core.js');

const extras = I.generateExtras();
assert.equal(extras.length, 8, 'delapan pulau eksplorasi dibuat');
assert.deepEqual(I.generateExtras(), extras, 'posisi dan bioma pulau stabil untuk seed yang sama');
assert.equal(I.allIslands().length, 16, 'delapan pulau cerita + delapan pulau eksplorasi');
assert.equal(I.radii().length, 16, 'server mengenali radius keenam belas pulau');
assert.deepEqual(I.legacyRadii().slice(0, 8), [318, 354, 372, 372, 402, 372, 402, 438], 'radius dunia baru memakai skala enam kali');
assert.deepEqual(I.legacyRadii(), I.legacyRadii(), 'radius anchor legacy deterministik');
assert.deepEqual(I.routeOrder(), [0, 8, 1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15], 'rute mengikuti urutan jarak dan menyelingi pulau opsional');
assert.equal(I.adjacentIslands(0, 8), true, 'pulau opsional pertama berada di antara pulau cerita pertama dan kedua');
assert.equal(I.adjacentIslands(0, 1), true, 'dua pulau cerita berurutan tetap dapat dicapai');
assert.equal(I.adjacentIslands(0, 2), false, 'lompatan rute yang terlalu jauh ditolak');
assert.equal(I.adjacentIslands(0, 15), false, 'ujung peta tidak dianggap berdekatan');
assert.ok(extras.every(x => I.BIOMES[x.biome] && x.radius >= 300 && x.radius <= 408), 'pulau eksplorasi diperbesar enam kali dan valid');
assert.equal(I.WORLD_DISTANCE_SCALE, 5, 'skala ukuran dunia asli tetap 5x');
assert.equal(I.ROUTE_SPACING_SCALE, 1.6, 'jarak rute antarpulau diperlebar 60%');
assert.ok(I.STORY.every((x,i)=>x.distance===I.BASE_STORY[i].distance*5*1.6 && x.radius===I.BASE_STORY[i].radius*6), 'jarak pulau cerita 8x efektif dan radius tetap 6x');
assert.deepEqual(I.EXTRA_DISTANCE,[2320,4720,7680,11280,15360,19920,25520,32160], 'jarak pulau opsional diperjauh 8x efektif');
const route=I.allIslands(), order=I.routeOrder();
for(let n=1;n<order.length;n++){const a=route[order[n-1]],b=route[order[n]],shoreGap=b.distance-a.distance-(a.radius*.985+8)-(b.radius*.985+8);assert.ok(shoreGap>=300, `laut terbuka minimal 300 unit antara ${a.name} dan ${b.name}`)}
const anchor=route[5], oldDistance=anchor.distance/I.ROUTE_SPACING_SCALE, oldProgress=5000, oldCenterZ=oldProgress-oldDistance;
const migrated=I.migrateStory({D:oldProgress,i:5,r:[1,1,1,1,1,0,0,0],rv:1},anchor.x,oldCenterZ,0);
assert.equal(migrated.story.rv,2,'story tersimpan memakai versi rute baru');
assert.ok(migrated.migrated && migrated.anchorIndex===5,'migrasi menemukan pulau terdekat sebagai jangkar');
assert.ok(Math.abs((migrated.story.D-anchor.distance)-oldCenterZ)<1e-8,'migrasi menjaga posisi pulau jangkar tanpa memindahkan posisi pemain');
assert.equal(I.migrateStory(migrated.story,anchor.x,oldCenterZ,0).migrated,false,'story versi baru tidak dimigrasikan dua kali');
assert.ok(I.radii()[0] >= 318 && I.radii()[7] >= 438, 'pulau cerita juga diperbesar enam kali secara konsisten');
for (let i = 0; i < 16; i++) {
  const layout = I.treeLayout(i);
  assert.ok(layout.length >= 24, `jumlah pohon pulau ${i} berasal dari estimasi luas dan kepadatan habitat`);
  assert.equal(layout.length, I.treeCount(i), `server dan klien memakai jumlah pohon pulau ${i} yang sama`);
  assert.ok(layout.every(t => ['palm','broadleaf','pine','mangrove','hardwood'].includes(t.species) && t.scale >= .78 && t.scale <= 1.7), `spesies dan ukuran pohon pulau ${i} valid`);
  assert.deepEqual(I.treeLayout(i), layout, `posisi pohon pulau ${i} deterministik`);
  assert.ok(layout.every(t => Number.isFinite(t.angle) && t.radius > 0 && t.radius < I.radii()[i] && t.height >= 6.4 && t.height <= 13.8 && I.isLand(i,Math.cos(t.angle)*t.radius,Math.sin(t.angle)*t.radius)), `pohon pulau ${i} berada dalam kontur daratan procedural`);
  assert.ok(layout.every(t => Number.isFinite(t.groundY) && Math.abs(t.groundY-I.terrainHeight(i,Math.cos(t.angle)*t.radius,Math.sin(t.angle)*t.radius)) <= .0011), `akar pohon pulau ${i} sesuai terrain procedural`);
  const flora = I.floraLayout(i);
  assert.ok(flora.length >= 36, `vegetasi pulau ${i} mengikuti luas area dan kepadatan bioma`);
  assert.deepEqual(I.floraLayout(i), flora, `posisi vegetasi pulau ${i} stabil`);
  assert.ok(flora.filter(f => f.type !== 'shrub').every(f => I.FLORA_BY_BIOME[I.allIslands()[i].biome].includes(f.type) && I.isLand(i,Math.cos(f.angle)*f.radius,Math.sin(f.angle)*f.radius) && f.scale >= .58 && f.scale <= 1.53 && Math.abs(f.y-I.terrainHeight(i,Math.cos(f.angle)*f.radius,Math.sin(f.angle)*f.radius))<=.0011 && f.yaw >= 0 && f.yaw < Math.PI * 2), `flora legacy pulau ${i} cocok dengan bioma`);
  assert.ok(flora.filter(f => f.type === 'shrub').every(f => I.isLand(i,Math.cos(f.angle)*f.radius,Math.sin(f.angle)*f.radius) && f.scale >= .62 && f.scale <= 1.40), `semak pulau ${i} valid dan berada di daratan`);
  const rocks = I.rockLayout(i, I.radii()[i]);
  assert.ok(rocks.length >= 24, `pulau ${i} punya sebaran batu berbasis luas procedural`);
  assert.deepEqual(I.rockLayout(i, I.radii()[i]), rocks, `batu pulau ${i} deterministik`);
  assert.ok(rocks.every(r => Number.isFinite(r.x) && Number.isFinite(r.y) && I.isLand(i,r.x,r.z) && r.scaleX > .5 && r.scaleY > .3 && r.scaleZ > .4 && r.variant >= 0 && r.variant <= 2), `posisi dan ukuran batu pulau ${i} valid`);
  const offsets = I.cacheOffsets(i);
  assert.equal(offsets.length, 3, `pulau ${i} punya tiga peti`);
  assert.deepEqual(I.cacheOffsets(i), offsets, `lokasi peti pulau ${i} deterministik`);
  assert.ok(offsets.every(p => I.isLand(i,p.x,p.z) && Math.hypot(p.x, p.z) < I.radii()[i] * .7), `peti pulau ${i} berada di daratan dekat pantai`);
  for (let c = 0; c < 3; c++) {
    const reward = I.cacheReward(i, c);
    assert.ok(reward && Object.keys(reward).length > 0, `peti ${i}:${c} memberi hadiah`);
    assert.deepEqual(I.cacheReward(i, c), reward, `hadiah peti ${i}:${c} deterministik`);
    assert.ok(Object.values(reward).every(n => Number.isInteger(n) && n > 0), `jumlah hadiah peti ${i}:${c} valid`);
  }
}
for (let i=0;i<16;i++) {
  const layout=I.landscapeLayout(i),R=I.radii()[i];
  assert.ok(layout.peaks.length>=2&&layout.peaks.length<=4, `pulau ${i} punya 2-4 puncak gunung`);
  assert.ok(layout.waterfalls.length>=1&&layout.waterfalls.length<=3, `pulau ${i} punya air terjun`);
  assert.ok(layout.buildings.length>=5&&layout.ruins.length>=7&&layout.people.length>=4, `pulau ${i} punya permukiman, reruntuhan dan penduduk`);
  const peakHeight=Math.max(...layout.peaks.map(peak=>I.terrainHeight(i,peak.x,peak.z))),coastHeight=I.terrainHeight(i,R*.975,0),centerHeight=I.terrainHeight(i,0,0);
  assert.ok(I.LAND_FORMS.includes(I.islandShape(i).form), `pulau ${i} mendapat bentuk procedural`);
  assert.ok(layout.peaks.every(peak=>I.isLand(i,peak.x,peak.z)), `titik puncak pulau ${i} berada di kontur procedural`);
  assert.ok(peakHeight>centerHeight+R*.05, `pulau ${i} punya relief gunung yang menonjol`);
  assert.ok(Number.isFinite(coastHeight)&&peakHeight>coastHeight+R*.05, `pulau ${i} punya lereng menuju tebing pantai`);
  assert.ok(layout.waterfalls.every(w=>w.radius<R*.9&&w.fall>R*.05&&I.isLand(i,Math.cos(w.angle)*w.radius,Math.sin(w.angle)*w.radius)), `air terjun pulau ${i} berada di lereng daratan`);
}
const radioLake = I.lakeInfo(0);
assert.ok(radioLake && radioLake.radius > 15 && radioLake.waterRadius > radioLake.radius, 'Pulau Menara Radio memiliki danau pusat dengan tepian air yang jelas');
assert.equal(I.isLake(0, 0, 0), true, 'titik tengah Pulau 1 masuk area danau');
assert.equal(I.sampleModelHeight(0, 0, 0), null, 'heightmap legacy tidak menganggap air danau sebagai tanah');
assert.equal(I.isLand(0, 0, 0), false, 'danau tidak dapat menjadi titik spawn tanah');
assert.equal(I.terrainHeight(0, 0, 0), radioLake.surfaceY, 'tinggi permukaan danau stabil');
assert.equal(I.isLake(1, 0, 0), false, 'danau hanya dimiliki Pulau Menara Radio');
const radioVillage = I.landscapeLayout(0);
assert.ok(radioVillage.buildings.every(b => I.isLand(0, b.x, b.z) && Math.hypot(b.x,b.z) > radioLake.maskRadius), 'bangunan desa Pulau 1 tidak menutupi danau');
assert.ok(radioVillage.people.every(person => I.isLand(0, person.x, person.z) && Math.hypot(person.x,person.z) > radioLake.maskRadius), 'penduduk Pulau 1 tidak berjalan di atas danau');
assert.notDeepEqual(I.generateExtras(123), extras, 'seed berbeda menghasilkan peta berbeda');
assert.notDeepEqual(I.islandShape(4,123), I.islandShape(4), 'seed berbeda menghasilkan profil kontur pulau berbeda');
assert.ok(I.coastRadius(4,0) !== I.coastRadius(4,Math.PI/2), 'kontur pulau tidak lagi berupa lingkaran sempurna');
assert.equal(I.totalTreeCount(16), I.allIslands().reduce((sum, island, index) => sum + I.treeCount(index), 0), 'jumlah pohon total dihitung dari luas dan kepadatan semua pulau');
assert.ok(I.treeCount(7) !== I.treeCount(0), 'kuota pohon tetap per pulau telah diganti kepadatan area/bioma');
assert.deepEqual(I.treeLayout(12, 123), I.treeLayout(12, 123), 'seed dan indeks sama menghasilkan posisi pohon sama');
assert.equal(I.cacheReward(99, 0), null, 'indeks pulau tidak valid tidak memberi hadiah');
assert.equal(I.cacheReward(0, 3), null, 'indeks peti tidak valid tidak memberi hadiah');
const raftSource = fs.readFileSync(require.resolve('../game/raft/js/raft.js'), 'utf8');
const inventory = raftSource.match(/const inv=\{([^}]+)\}/);
assert.ok(inventory, 'inventaris game ditemukan untuk validasi hadiah bioma');
const itemIds = new Set([...inventory[1].matchAll(/([A-Za-z_$][\w$]*):/g)].map(match => match[1]));
for (const [biome, definition] of Object.entries(I.BIOMES)) {
  for (const item of definition.pool) assert.ok(itemIds.has(item), `bioma ${biome} tidak memberi item yang tidak dikenal (${item})`);
}
const html = fs.readFileSync(require.resolve('../game/raft/index.html'), 'utf8');
const startup = fs.readFileSync(require.resolve('../game/raft/js/startup-auth.js'), 'utf8');
assert.ok(startup.indexOf("'./js/island-world-core.js?v=f1150-modular-open-world'") < startup.indexOf("'./js/island-collision-core.js'") && startup.indexOf("'./js/island-collision-core.js'") < startup.indexOf("'./js/islands.js'") && startup.indexOf("'./js/islands.js'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"), 'world dan collision core dimuat sesuai urutan setelah autentikasi');
console.log('island-world-core: PASS (jarak antarpulau 60% lebih renggang, 16-entry katalog legacy + grid procedural, migrasi save, gunung, air terjun, desa, hutan dan 48 peti)');
