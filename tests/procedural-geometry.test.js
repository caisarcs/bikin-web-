// Geometry regression tests use the exact Three.js r128 vendor build shipped with Raft.
const fs = require('fs');
const path = require('path');
const T = require('../game/raft/assets/vendor/three.r128.min.js');
const G = require('../game/raft/js/procedural-geometry.js');
const IWC = require('../game/raft/js/island-world-core.js');
let pass = 0, fail = 0;
const failed = [];
const test = (name, fn) => {
  try { if (fn()) { pass++; } else { fail++; failed.push(name); } }
  catch (error) { fail++; failed.push(name + ' -> ' + error.message); }
};
const finiteAttribute = (attribute) => !!attribute && Array.from(attribute.array).every(Number.isFinite);
const meshes = (object) => object && object.isGroup ? object.children : [object];

 test('Three.js vendor build is the expected r128 runtime', () => T.REVISION === '128');
 test('seed hash and random streams are deterministic', () => {
  const a = G.random(78123), b = G.random(78123), c = G.random(78124);
  const aa = Array.from({ length: 16 }, a), bb = Array.from({ length: 16 }, b), cc = Array.from({ length: 16 }, c);
  return JSON.stringify(aa) === JSON.stringify(bb) && JSON.stringify(aa) !== JSON.stringify(cc) && aa.every(v => v >= 0 && v < 1);
 });
 test('value noise and fBm stay finite and bounded', () => {
  for (let i = -30; i <= 30; i++) for (let j = -30; j <= 30; j++) {
    const n = G.valueNoise(i * 0.17, j * 0.21, 99), f = G.fbm(i * 0.12, j * 0.13, 99, 5);
    if (!Number.isFinite(n) || n < 0 || n > 1 || !Number.isFinite(f) || Math.abs(f) > 0.6) return false;
  }
  return true;
 });
 test('terrain profile creates gentle relief and remains near gameplay ground level', () => {
  const samples = [];
  for (let i = 0; i < 180; i++) { const a = i / 180 * Math.PI * 2; samples.push(G.terrainHeight(Math.cos(a) * 22, Math.sin(a) * 22, { radius: 28, baseY: 1.6, seed: 12 })); }
  return samples.every(Number.isFinite) && Math.min(...samples) > 1.35 && Math.max(...samples) < 1.9 && Math.max(...samples) - Math.min(...samples) > 0.015;
 });
 test('terrain profile is reproducible for the same seed', () => {
  const a = G.terrainHeight(5.4, -12.2, { radius: 30, seed: 444 }), b = G.terrainHeight(5.4, -12.2, { radius: 30, seed: 444 });
  return a === b && G.terrainHeight(5.4, -12.2, { radius: 30, seed: 445 }) !== a;
 });
 test('biomes map to distinct tree archetypes', () => {
  return G.biomeSpecies('tropical') === 'palm' && G.biomeSpecies('mangrove') === 'mangrove'
    && G.biomeSpecies('cold') === 'pine' && G.biomeSpecies('lush') === 'broadleaf'
    && G.biomeSpecies('rocky') === 'dry';
 });
 test('detail scatter is deterministic, bounded and evenly disk-sampled', () => {
  const a = G.detailLayout(50, 64, 2026), b = G.detailLayout(50, 64, 2026);
  return JSON.stringify(a) === JSON.stringify(b) && a.length === 64
    && a.every(p => Number.isFinite(p.angle) && p.radius >= 21 && p.radius <= 46 && p.scale > 0.6 && p.scale < 1.5 && p.variant >= 0 && p.variant < 4);
 });
 test('procedural island terrain generates top and cliff meshes with PBR UV/color/normal attributes', () => {
  const island = G.islandTerrain(T, { radius: 42, seed: 103, segments: 40, rings: 7 });
  const ms = meshes(island);
  return island.userData.procedural.kind === 'island-terrain' && ms.length === 2
    && ms.every(m => m.isMesh && finiteAttribute(m.geometry.attributes.position)
      && finiteAttribute(m.geometry.attributes.normal) && finiteAttribute(m.geometry.attributes.color)
      && finiteAttribute(m.geometry.attributes.uv)
      && m.geometry.attributes.position.count === m.geometry.attributes.color.count
      && m.geometry.attributes.position.count === m.geometry.attributes.uv.count);
 });
 test('terrain generator clamps unsafe dimensions and topology options', () => {
  const island = G.islandTerrain(T, { radius: -900, segments: 1000, rings: 99, depth: 1000 });
  return island.userData.procedural.radius === 8 && island.userData.procedural.segments === 80 && island.userData.procedural.rings === 12;
 });
 test('rock scatter merges all stones into one draw-call mesh', () => {
  const rocks = G.createRockField(T, { radius: 44, count: 48, seed: 91 });
  return rocks.isMesh && rocks.userData.procedural.count === 48
    && finiteAttribute(rocks.geometry.attributes.position) && finiteAttribute(rocks.geometry.attributes.normal)
    && finiteAttribute(rocks.geometry.attributes.color) && finiteAttribute(rocks.geometry.attributes.uv)
    && rocks.geometry.attributes.position.count === rocks.geometry.attributes.color.count;
 });
 test('rock scatter geometry is deterministic for a stable island seed', () => {
  const a = G.createRockField(T, { radius: 35, count: 22, seed: 118 }), b = G.createRockField(T, { radius: 35, count: 22, seed: 118 });
  return a.geometry.attributes.position.array.length === b.geometry.attributes.position.array.length
    && a.geometry.attributes.position.array.every((v, i) => v === b.geometry.attributes.position.array[i]);
 });
 test('all biome tree archetypes produce valid meshes with bounded vertices', () => {
  for (const biome of ['tropical','mangrove','lush','cold','oasis','coral','rocky','wreck','urban']) {
    const tree = G.createTree(T, { biome, height: 4.8, seed: 700 + biome.length, quality: 1 });
    const ms = meshes(tree);
    if (tree.userData.procedural.kind !== 'tree' || ms.length !== 2) return false;
    for (const m of ms) {
      if (!finiteAttribute(m.geometry.attributes.position) || !finiteAttribute(m.geometry.attributes.normal)
        || !finiteAttribute(m.geometry.attributes.color) || !finiteAttribute(m.geometry.attributes.uv)
        || m.geometry.attributes.position.count > 18000) return false;
    }
  }
  return true;
 });
 test('tree LOD lowers vertex density without changing species', () => {
  const high = G.createTree(T, { biome: 'tropical', seed: 88, height: 5, quality: 1 });
  const low = G.createTree(T, { biome: 'tropical', seed: 88, height: 5, quality: 0 });
  const count = x => meshes(x).reduce((n, m) => n + m.geometry.attributes.position.count, 0);
  return high.userData.procedural.species === low.userData.procedural.species && count(low) < count(high);
 });
 test('all ten flora types produce one merged mesh with valid PBR attributes', () => {
  for (const type of ['grass','flower','fern','aloe','poison','cactus','mangrove','coral','rami','iceflower']) {
    const plant = G.createFlora(T, { type, seed: 80 + type.length, quality: 1 });
    const ms = meshes(plant);
    if (plant.userData.procedural.kind !== 'flora' || plant.userData.procedural.type !== type || ms.length !== 1) return false;
    const g = ms[0].geometry;
    if (!finiteAttribute(g.attributes.position) || !finiteAttribute(g.attributes.normal)
      || !finiteAttribute(g.attributes.color) || !finiteAttribute(g.attributes.uv)
      || g.attributes.position.count === 0 || g.attributes.position.count > 18000) return false;
  }
  return true;
 });
 test('flora low quality mode stays lower density than high quality', () => {
  const high = G.createFlora(T, { type: 'fern', seed: 18, quality: 1 });
  const low = G.createFlora(T, { type: 'fern', seed: 18, quality: 0 });
  return low.children[0].geometry.attributes.position.count < high.children[0].geometry.attributes.position.count;
 });
 test('complete 16-island coarse world stays inside its geometry budget', () => {
  let vertices = 0, meshCount = 0;
  const count = object => object.isGroup ? object.children.reduce((n, child) => n + count(child), 0) : 1;
  const verts = object => object.isGroup ? object.children.reduce((n, child) => n + verts(child), 0) : object.geometry.attributes.position.count;
  const islands = IWC.allIslands(IWC.DEFAULT_SEED);
  islands.forEach((island, k) => {
    const terrain = G.islandTerrain(T, { radius: island.radius, seed: IWC.DEFAULT_SEED + k, segments: 28, rings: 5, landColor: IWC.BIOMES[island.biome].land, grassColor: IWC.BIOMES[island.biome].grass });
    const rocks = G.createRockField(T, { radius: island.radius * 0.72, count: 13, seed: IWC.DEFAULT_SEED + k, quality: 0 });
    vertices += verts(terrain) + verts(rocks); meshCount += count(terrain) + count(rocks);
    IWC.treeLayout(k).forEach((spec, j) => { const tree = G.createTree(T, { biome: island.biome, height: spec.height, seed: IWC.DEFAULT_SEED + k * 101 + j, quality: 0 }); vertices += verts(tree); meshCount += count(tree); });
    IWC.floraLayout(k).forEach((spec, j) => { const plant = G.createFlora(T, { type: spec.type, seed: IWC.DEFAULT_SEED + k * 211 + j, quality: 0 }); vertices += verts(plant); meshCount += count(plant); });
  });
  return islands.length === 16 && vertices > 250000 && vertices < 500000 && meshCount > 550 && meshCount < 700;
 });
 test('complete 16-island fine world has higher detail but bounded geometry', () => {
  let vertices = 0;
  const countVerts = object => object.isGroup ? object.children.reduce((n, child) => n + countVerts(child), 0) : object.geometry.attributes.position.count;
  const islands = IWC.allIslands(IWC.DEFAULT_SEED);
  islands.forEach((island, k) => {
    vertices += countVerts(G.islandTerrain(T, { radius: island.radius, seed: IWC.DEFAULT_SEED + k, segments: 48, rings: 8 }));
    vertices += countVerts(G.createRockField(T, { radius: island.radius * 0.72, count: 31, seed: IWC.DEFAULT_SEED + k, quality: 1 }));
    IWC.treeLayout(k).forEach((spec, j) => { vertices += countVerts(G.createTree(T, { biome: island.biome, height: spec.height, seed: IWC.DEFAULT_SEED + k * 101 + j, quality: 1 })); });
    IWC.floraLayout(k).forEach((spec, j) => { vertices += countVerts(G.createFlora(T, { type: spec.type, seed: IWC.DEFAULT_SEED + k * 211 + j, quality: 1 })); });
  });
  return vertices > 800000 && vertices < 1300000;
 });
 test('raft loads procedural geometry before the main scene and calls terrain/tree/flora generators', () => {
  const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');
  const raft = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
  return html.indexOf('procedural-geometry.js') >= 0 && html.indexOf('procedural-geometry.js') < html.indexOf('./js/raft.js')
    && raft.includes('PGeo.islandTerrain') && raft.includes('PGeo.createRockField')
    && raft.includes('pg.createTree') && raft.includes('pg.createFlora');
 });

console.log('procedural-geometry: lulus ' + pass + ', gagal ' + fail);
failed.forEach(name => console.log('  GAGAL: ' + name));
process.exit(fail ? 1 : 0);
