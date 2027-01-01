'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const foliage = require('../game/raft/js/foliage-core.js');
const islandWorld = require('../game/raft/js/island-world-core.js');
const torch = require('../game/raft/js/torch-core.js');
const graphicsCore = require('../game/raft/js/graphics-core.js');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const preloader = fs.readFileSync('game/raft/js/shader-preloader.js', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

assert.equal(torch.lightColor, 0xffd27a, 'obor memakai rona kuning keemasan');
assert.match(raft, /RAFT_TORCH\.lightColor/, 'model obor memakai warna dari helper');
assert.match(raft, /groundColor\.setRGB/, 'fill light untuk area bayangan berubah menurut waktu/cuaca');
assert.match(raft, /sun\.shadow\.radius/, 'radius shadow dikonfigurasi');
assert.match(graphics, /PCFSoftShadowMap/, 'preset shadow lebih tinggi memakai shadow lembut');
assert.match(graphics, /sepia\(/, 'color grading memasukkan warmth highlight');
assert.equal(graphicsCore.PRESETS.medium.colorGrade, 1, 'Auto/Medium HP langsung mendapat grading ringan');
assert.equal(graphicsCore.PRESETS.low.colorGrade, 0, 'preset Low tetap tanpa grading tambahan untuk performa');
assert.match(raft, /createPalmCanopy/, 'pohon pulau memakai canopy bercabang');
assert.match(raft, /InstancedMesh/, 'ground foliage memakai instancing untuk menahan draw calls');
assert.match(raft, /groundScatter/, 'sebaran tumbuhan dekoratif deterministik per pulau');
assert.match(raft, /g\.scale\.set\(treeScale\*shapeWidth,treeScale\*h\/9,treeScale\*\(1\.78-shapeWidth\)\)/, 'ukuran pohon bervariasi pada semua sumbu tanpa meregangkan proporsi');
assert.match(raft, /createBranchingCanopy/, 'pohon berdaun lebar, pinus, dan bakau memakai geometri ranting procedural');
assert.match(raft, /rockLayout/, 'setiap pulau mendapat sebaran batu procedural');
assert.match(raft, /function makeIslandTerrain\(index,R\)/, 'pulau dibuat dari mesh terrain procedural');
assert.match(raft, /IWC\.terrainHeight\(index,x,z\)/, 'mesh memakai heightfield deterministik yang sama dengan gameplay');
assert.match(raft, /edgeR=IWC\.coastRadius\(index,a\)\*\.985/, 'tepi pulau mengikuti coastline formula yang tidak melingkar');
assert.match(raft, /shrubGeo=\[0,1,2,3\]\.map\(makeShrubGeometry\)/, 'semak memiliki empat siluet instanced yang lebih penuh');
assert.ok(startup.indexOf("'./js/foliage-core.js?v=f1151-dense-ground-cover'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"), 'foliage core dimuat sebelum scene utama dan cache-nya diperbarui');
assert.match(startup, /island-world-core\.js\?v=f1150-modular-open-world/, 'height sampler terdeformasi memakai cache noise baru');
assert.doesNotMatch(startup, /island-model-loader\.js/, 'loader GLB legacy tidak dimuat karena terrain runtime seluruhnya procedural');
assert.doesNotMatch(startup, /island-model-heightmaps\.js/, 'heightmap GLB legacy tidak dimuat agar tidak membebani startup');
assert.match(preloader, /compileIncludingHidden/, 'shader preloader mengompilasi material objek tersembunyi');
assert.match(preloader, /prepareSceneGeometry/, 'loading screen menyiapkan bounding geometry semua aset');
assert.match(preloader, /prewarmAssets/, 'loading screen menjalankan hook pemanasan aset');
assert.match(pkg.scripts.test, /raft-visual-upgrade-preload\.test\.js/, 'tes visual baru masuk ke npm test');

const canopyA = foliage.createPalmCanopy(5.2, 1234);
const canopyB = foliage.createPalmCanopy(5.2, 1234);
assert.ok(canopyA.leafPositions.length > 1200, 'kanopi memiliki banyak helai daun');
assert.ok(canopyA.branchPositions.length > 300, 'kanopi memiliki ranting/pelepah');
const broadleafA = foliage.createBranchingCanopy(6.4, 723, 'broadleaf');
const broadleafB = foliage.createBranchingCanopy(6.4, 723, 'broadleaf');
assert.ok(broadleafA.branchPositions.length > 300 && broadleafA.leafPositions.length > 600, 'pohon broadleaf punya cabang dan daun procedural');
assert.deepEqual(broadleafA.branchPositions, broadleafB.branchPositions, 'cabang pohon deterministik');
assert.deepEqual(broadleafA.leafPositions, broadleafB.leafPositions, 'daun pohon deterministik');
const rockA = foliage.createRockGeometry(992, 9), rockB = foliage.createRockGeometry(992, 9);
assert.ok(rockA.positions.length > 60 && rockA.indices.length > 60, 'batu dibuat dari geometri mesh procedural');
assert.deepEqual(rockA, rockB, 'geometri batu deterministik');
assert.deepEqual(canopyA.leafPositions, canopyB.leafPositions, 'geometri daun deterministik');
assert.deepEqual(canopyA.branchPositions, canopyB.branchPositions, 'geometri ranting deterministik');
const scatterA = foliage.groundScatter(2, 38);
const scatterB = foliage.groundScatter(2, 38);
assert.ok(scatterA.grass.length >= 90, 'setiap pulau menerima rumpun rumput dekoratif');
assert.ok(scatterA.shrubs.length >= 20, 'setiap pulau menerima semak dekoratif yang lebih rapat');
assert.ok(scatterA.shrubs.every(p => p.variant >= 0 && p.variant <= 3 && p.scale >= .55 && Number.isFinite(p.y)), 'semak bervariasi bentuk dan ukurannya');
assert.deepEqual(scatterA, scatterB, 'scatter vegetasi deterministik dan stabil antara klien');
assert.ok(scatterA.grass.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && p.scale > 0), 'posisi dan skala rumput valid');

for (let island = 0; island < islandWorld.ACTIVE_ISLAND_COUNT; island++) {
  const scatter = foliage.groundScatter(island, islandWorld.radii()[island]);
  const points = [...scatter.grass, ...scatter.shrubs, ...scatter.beachGrass];
  assert.ok(points.length > 100, `pulau ${island + 1} memiliki penutup tanah`);
  assert.ok(points.every(point => islandWorld.isLand(island, point.x, point.z)), `rumput/semak pulau ${island + 1} tidak tumbuh di danau atau laut`);
  assert.ok(points.every(point => Math.abs(point.y - islandWorld.terrainHeight(island, point.x, point.z) - .12) < .0011), `rumput/semak pulau ${island + 1} mengikuti elevasi terrain procedural`);
}

function el() {
  const classes = new Set();
  return { hidden: false, textContent: '', style: {}, classList: { add(x){classes.add(x)}, remove(x){classes.delete(x)}, toggle(x,v){v?classes.add(x):classes.delete(x)} }, addEventListener(){}, setAttribute(){} };
}
async function runPreloaderTest() {
  const els = { raftShaderLoading: el(), raftShaderLoadStatus: el(), raftShaderLoadBar: el(), raftShaderLoadPercent: el(), raftShaderRetry: el() };
  const pending = [];
  const document = { getElementById: id => els[id] || null, addEventListener(){} };
  const window = { document, console:{error(){},warn(){}}, requestAnimationFrame(fn){pending.push(fn)}, setTimeout(fn){fn();return 1} };
  const context = { window, document, console:window.console, requestAnimationFrame:window.requestAnimationFrame, setTimeout:window.setTimeout, Promise, Error, Array, Object, Set };
  vm.runInNewContext(preloader, context, { filename:'shader-preloader.js' });
  let prepared = 0, compiled = 0, rendered = 0;
  const hiddenIsland = { visible:false, traverse(fn){fn(this)} };
  const scene = { visible:true, traverse(fn){fn(this); fn(hiddenIsland)}, updateMatrixWorld(){} };
  const renderer = { compile(s){compiled++; assert.equal(hiddenIsland.visible,true,'hidden island temporarily enabled during compile')}, render(){rendered++}, info:{programs:[{diagnostics:{runnable:true}}]} };
  const promise = window.RAFT_SHADER_PRELOADER.prepare({renderer,scene,camera:{},prewarmAssets(){prepared++;},prewarmReflection(){return {reflection:false}},onReady(){}});
  for(let i=0;i<32;i++){const fn=pending.shift();if(fn)fn();await Promise.resolve();await Promise.resolve()}
  assert.equal(await promise,true,'preloader sukses');
  assert.equal(prepared,1,'asset warmup dipanggil satu kali');
  assert.equal(compiled,1,'shader scene dikompilasi satu kali');
  assert.equal(rendered,1,'warmup frame dirender satu kali');
  assert.equal(hiddenIsland.visible,false,'visibility pulau dipulihkan setelah compile');
}
(async()=>{await runPreloaderTest();console.log('raft-visual-upgrade-preload: pemeriksaan visual, vegetasi, determinisme, dan loading screen PASS')})().catch(error=>{console.error(error);process.exitCode=1});
