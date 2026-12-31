'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const assetDir = path.join(root, 'game/raft/assets/islands');
const maps = require('../game/raft/js/island-model-heightmaps.js');
const world = require('../game/raft/js/island-world-core.js');
const loader = fs.readFileSync(path.join(root, 'game/raft/js/island-model-loader.js'), 'utf8');
const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');

function inspectGlb(name) {
  const file = path.join(assetDir, name);
  assert.ok(fs.existsSync(file), `asset pulau ${name} tersedia`);
  const bytes = fs.readFileSync(file);
  assert.ok(bytes.length > 1024, `${name} bukan file kosong`);
  assert.equal(bytes.readUInt32LE(0), 0x46546c67, `${name} memiliki magic GLB`);
  assert.equal(bytes.readUInt32LE(4), 2, `${name} menggunakan GLB 2.0`);
  assert.equal(bytes.readUInt32LE(8), bytes.length, `${name} panjang header sesuai`);
  const jsonLength = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16), 0x4e4f534a, `${name} memiliki JSON chunk`);
  const doc = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8').replace(/[\u0000\s]+$/g, ''));
  assert.ok(doc.meshes.some(mesh => mesh.name === 'Terrain'), `${name} menyimpan terrain`);
  assert.ok(doc.meshes.some(mesh => mesh.name === 'Side'), `${name} menyimpan sisi/tebing pulau`);
  assert.ok(doc.meshes.some(mesh => mesh.name === 'Plants'), `${name} menyimpan mesh tanaman bawaan`);
  assert.ok(doc.meshes.some(mesh => mesh.name === 'Water'), `${name} berisi bidang air sumber yang nanti dilewati loader`);
  assert.ok(doc.images?.length, `${name} memiliki tekstur tertanam`);
  assert.ok(!doc.extensionsRequired?.length, `${name} tidak membutuhkan ekstensi GLB khusus`);
  return { bytes: bytes.length, triangles: doc.accessors.filter(row => row.type === 'SCALAR').reduce((sum, row) => sum + row.count, 0) / 3 };
}

const tropical = inspectGlb('tropical-island-with-palm-trees.glb');
const crescent = inspectGlb('crescent-shaped-island.glb');
assert.ok(tropical.bytes > 0 && crescent.bytes > 0);
assert.equal(maps.length, 5, 'tepat lima peta terrain model aktif');
assert.deepEqual(maps.map(row => row.id), ['radio-rocky','vasagatan-wreck','balboa-lush','caravan-mangrove','tangaroa-urban']);
assert.deepEqual(maps.map(row => row.source), [
  'crescent-shaped-island.glb','crescent-shaped-island.glb','tropical-island-with-palm-trees.glb',
  'tropical-island-with-palm-trees.glb','crescent-shaped-island.glb'
]);
for (let index = 0; index < 5; index++) {
  const map = maps[index], radius = world.radii()[index];
  assert.equal(map.grid, 257, `pulau ${index + 1} memakai heightmap 257x257`);
  assert.equal(map.height.length, map.grid * map.grid, `heightmap pulau ${index + 1} lengkap`);
  assert.ok(map.height.some(Number.isFinite), `pulau ${index + 1} punya area daratan`);
  if (index === 0) {
    assert.ok(world.isLake(index, 0, 0), 'pusat pulau 1 adalah danau');
    assert.equal(world.isLand(index, 0, 0), false, 'danau pusat bukan daratan');
    assert.equal(world.terrainHeight(index, 0, 0), world.lakeInfo(index).surfaceY, 'permukaan danau berada pada elevasi air');
  } else {
    assert.ok(world.isLand(index, 0, 0), `pusat pulau ${index + 1} terdeteksi sebagai daratan`);
    assert.ok(Number.isFinite(world.terrainHeight(index, 0, 0)), `tinggi terrain pulau ${index + 1} valid`);
  }
  assert.equal(world.treeLayout(index).length, world.treeCount(index), `pohon pulau ${index + 1} terisi sesuai denah`);
  assert.equal(world.rockLayout(index, radius).length, Math.max(24, Math.round(world.landAreaEstimate(index) * .00029)), `batu pulau ${index + 1} mengikuti luas pulau`);
  assert.equal(world.floraLayout(index).filter(row => row.type !== 'shrub').length, Math.max(36, Math.round(world.landAreaEstimate(index) * .00056)), `flora legacy pulau ${index + 1} mengikuti luas pulau`);
  assert.ok(world.floraLayout(index).some(row => row.type === 'shrub'), `pulau ${index + 1} memiliki semak procedural tambahan`);
}
assert.match(loader, /meshName !== 'water'/, 'loader melewati bidang air GLB dan mempertahankan ocean Raft');
assert.match(loader, /namespace \|\| doc\.asset/, 'cache tekstur dibedakan per file GLB');
assert.ok(fs.existsSync(path.join(assetDir, 'tropical-island-with-palm-trees.glb')) && fs.existsSync(path.join(assetDir, 'crescent-shaped-island.glb')), 'GLB lama tetap dipertahankan sebagai aset legacy');
assert.doesNotMatch(startup, /island-model-loader\.js|island-model-heightmaps\.js/, 'loader dan heightmap GLB tidak ikut diunduh pada runtime procedural');
assert.ok(startup.indexOf("'./js/procedural-noise-core.js?v=f1145-advanced-procedural-noise'") < startup.indexOf("'./js/island-world-core.js?v=f1150-modular-open-world'"), 'procedural noise dimuat sebelum core dunia');
assert.ok(startup.indexOf("'./js/island-world-core.js?v=f1150-modular-open-world'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix'"), 'world core dimuat sebelum gameplay');
assert.match(raft, /RAFT_ISLAND_MODELS_READY=Promise\.resolve\(IS\.map\(island=>\(\{index:island\.index,loaded:false,procedural:true/,'runtime island geometry is generated procedurally');
assert.match(raft, /raftFallbackTerrain/, 'procedural terrain remains the primary terrain mesh');
assert.match(raft, /await window\.RAFT_ISLAND_MODELS_READY/, 'prewarm waits for deterministic procedural island setup');
assert.match(loader, /meshName !== 'plants'/, 'mesh tanaman statis diganti sistem foliage interaktif');
assert.match(loader, /carveCentralLake\(geometry/, 'terrain GLB pulau 1 benar-benar dipotong untuk danau');
console.log('island-model-assets: PASS (2 GLB CC0, lake center, 5 terrain variants, harvestable foliage replacement, water skip and fallback)');
