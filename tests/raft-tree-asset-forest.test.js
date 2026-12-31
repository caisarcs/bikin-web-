'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const assetRoot = path.join(root, 'game/raft/assets/tree-library');
const TreeForest = require('../game/raft/js/tree-asset-forest.js');
const World = require('../game/raft/js/open-world-generator-core.js');
const Foliage = require('../game/raft/js/foliage-core.js');

const catalog = JSON.parse(fs.readFileSync(path.join(assetRoot, 'metadata/catalog.json'), 'utf8'));
assert.equal(catalog.count, 25);
assert.equal(catalog.assets.length, 25);
const species = new Map();
let embeddedImageCount = 0;
for (const entry of catalog.assets) {
  species.set(entry.species, (species.get(entry.species) || 0) + 1);
  assert.equal(entry.lods.length, 3, `${entry.name}: model harus punya LOD0/1/2`);
  const filename = path.join(assetRoot, entry.file);
  assert.ok(fs.existsSync(filename), `${entry.name}: GLB harus ada di paket`);
  const buffer = fs.readFileSync(filename);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const decoded = TreeForest.decodeGLB(arrayBuffer);
  assert.equal(decoded.json.asset.version, '2.0');
  const lodNodes = decoded.json.nodes.filter(node => node.extras && Number.isInteger(node.extras.lod));
  assert.deepEqual([...new Set(lodNodes.map(node => node.extras.lod))].sort(), [0, 1, 2], `${entry.name}: tiga tingkat detail harus terdaftar`);
  assert.ok(decoded.json.images.every(image => image.bufferView !== undefined), `${entry.name}: tekstur harus tertanam agar tidak bergantung path luar`);
  embeddedImageCount += decoded.json.images.length;
  for (const node of lodNodes) {
    const mesh = decoded.json.meshes[node.mesh];
    assert.ok(mesh && mesh.primitives.length >= 1, `${entry.name}: LOD ${node.extras.lod} mempunyai mesh`);
    for (const primitive of mesh.primitives) {
      assert.ok(primitive.attributes.POSITION !== undefined, 'POSITION wajib ada');
      assert.ok(primitive.attributes.NORMAL !== undefined, 'NORMAL wajib ada');
      assert.ok(primitive.attributes.TEXCOORD_0 !== undefined, 'UV wajib ada');
    }
  }
}
assert.deepEqual([...species.keys()].sort(), ['bambu', 'beringin', 'kelapa', 'mangga', 'pisang']);
assert.ok([...species.values()].every(count => count === 5), 'lima spesies masing-masing mempunyai lima variasi');
assert.ok(embeddedImageCount > 25, 'semua GLB mengandung tekstur albedo/foliage dan material PBR yang tertanam');
const allPooledAssets = new Set(Object.values(World.TREE_ASSET_POOLS).flat());
assert.equal(allPooledAssets.size, 25, 'semua 25 model pohon masuk ke set habitat yang sesuai');

const forestIslands = [2, 3, 7, 8, 10];
for (const id of forestIslands) {
  const layout = World.treeLayout(id);
  const base = World.baseTreeCount(id);
  assert.ok(layout.length === World.treeCount(id) && layout.length > base, `pulau ${id}: jumlah pohon harus naik dari baseline F11.50`);
  assert.ok(layout.slice(base).length > 0, `pulau ${id}: tambahan pohon hutan harus dibuat`);
  assert.ok(layout.every(row => row.assetName), `pulau ${id}: setiap pohon memilih variasi GLB deterministik`);
  assert.deepEqual(World.treeLayout(id), layout, `pulau ${id}: posisi dan variasi pohon harus deterministik`);
  assert.ok(new Set(layout.map(row => row.assetName)).size >= 4, `pulau ${id}: tampilkan beberapa variasi pohon`);
}
// F11.50 tree IDs and positions remain stable; extra forest trees are appended after legacy slots.
const legacyRadio = World.treeLayout(0)[0];
assert.equal(legacyRadio.angle, 4.351485);
assert.equal(legacyRadio.radius, 129.9285);
assert.equal(legacyRadio.species, 'hardwood');
const legacyBalboa = World.treeLayout(2)[0];
assert.equal(legacyBalboa.angle, 1.869983);
assert.equal(legacyBalboa.radius, 140.8817);
assert.equal(legacyBalboa.species, 'mangrove');

const lushGround = Foliage.groundScatter(2, World.getIsland(2).radius, false, 'lush');
const coarseLushGround = Foliage.groundScatter(2, World.getIsland(2).radius, true, 'lush');
assert.ok(lushGround.forestBiome && coarseLushGround.forestBiome);
assert.ok(lushGround.shrubs.length >= 950, `dataran hutan luas harus punya banyak semak (${lushGround.shrubs.length})`);
assert.ok(lushGround.grass.length >= 8500, `lapisan rumput harus rapat di dataran luas (${lushGround.grass.length})`);
assert.ok(lushGround.grass.length > lushGround.shrubs.length * 5, 'lapisan rumput/ground cover harus rapat');
assert.ok(coarseLushGround.shrubs.length > 600, 'mode kasar tetap mempertahankan hutan yang terlihat penuh');

const startup = fs.readFileSync(path.join(root, 'game/raft/js/startup-auth.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'game/raft/index.html'), 'utf8');
const manager = fs.readFileSync(path.join(root, 'game/raft/js/tree-asset-forest.js'), 'utf8');
const raft = fs.readFileSync(path.join(root, 'game/raft/js/raft.js'), 'utf8');
const treeIndex = startup.indexOf("'./js/tree.js");
const managerIndex = startup.indexOf("'./js/tree-asset-forest.js");
const raftIndex = startup.indexOf("'./js/raft.js");
assert.ok(treeIndex >= 0 && managerIndex > treeIndex && raftIndex > managerIndex, 'wind renderer dan tree asset manager dimuat sebelum raft.js');
assert.match(html, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);
assert.match(manager, /new T\.InstancedMesh/);
assert.match(raft, /rangeX:5200,rangeD:5800,maxKeepDistance:9000,maxLoaded:40/, 'runtime streaming covers the extended open-world view');
assert.match(raft, /setRGB\(\.92\+\(\(variant\*7\+index\)%5\)\*\.012,1\.02\+\(shade-\.84\)\*\.42,\.88\+\(\(index\+variant\*3\)%4\)\*\.018\)/, 'shrub tint preserves leaf albedo with a healthy green multiplier');
assert.match(manager, /const byName = new Map\(\), treeBySlot = new Map\(\)/, 'slot lookup must be linear rather than nested scans');
assert.match(manager, /relative\.decompose\(position, quaternion, modelScale\)/, 'GLB instance scale preserves procedural tree dimensions');
assert.match(manager, /new T\.Vector3\(sx, sy, sz\)/, 'model scale retains tree width/height variation');
assert.match(manager, /function decodeGLB\(/);
assert.match(manager, /function update\(camera, maxDistance, now, options = \{\}\)/);
assert.match(manager, /raftConservativeInstanceBounds = true/);
assert.match(manager, /if \(!state\.island \|\| !state\.island\.g \|\| !state\.island\.g\.visible\) continue/);
assert.match(manager, /Math\.min\(5000, maxDistance\)/, 'tree LOD update supports the expanded 4800-unit setting');
assert.match(manager, /lod1Range = Math\.min\(520/, 'medium tree LOD remains detailed farther from the camera');
assert.match(manager, /material\.emissiveIntensity = \.16/, 'GLB leaf material receives a subtle healthy foliage bounce');
assert.match(manager, /mesh\.setColorAt\(treeIndex/, 'individual tree foliage has restrained per-instance green variation');
assert.doesNotMatch(manager, /GLTFLoader|BABYLON|babylonjs/, 'loader khusus tidak menambah dependensi GLTFLoader/Babylon');
assert.match(raft, /TREE_ASSET_FOREST\.attachIsland\(q,treeRenderLayout,islandTrees\)/);
assert.match(raft, /treeGenerationLayout\?\./, 'the additive tree profile is passed to the GLB renderer');
assert.match(raft, /raftTreeGeneration/, 'tree species/growth traits are kept as render metadata');
assert.match(raft, /TREE_ASSET_FOREST\?\.update\(C,max,now,\{intervalMs:budget\.treeAssetIntervalMs\}\)/);
assert.match(raft, /TREE_ASSET_FOREST\?\.detachIsland\(id\)/);
assert.match(raft, /Math\.max\(\.000055,\.30\/\(GFX\.state\?\.\(\)\.renderDistance\|\|1000\)\)\+Math\.min\(\.00012,Math\.max\(0,localFog\)\*\.28\)/);

assert.match(manager, /mesh\.geometry\.dispose\(\)/, 'per-island cloned InstancedMesh geometry is disposed when streaming unloads an island');
assert.match(manager, /disposedMaterials\.has\(material\)/, 'shared wind materials used by three LOD batches are disposed only once');
assert.match(manager, /disposeWindMaterial\(material\)/, 'wind material registry entries are released when an island unloads');
assert.match(manager, /raftTreeForestOwned/, 'only per-island cloned materials are owned by the forest and disposed');
const TreeRenderer = require('../game/raft/js/tree.js');
const materialsBeforeDispose = TreeRenderer.getMaterialCount();
let windMaterialDisposed = 0;
const sourceMaterial = { clone() { return { userData: {}, dispose() { windMaterialDisposed++; } }; } };
const windMaterial = TreeRenderer.windMaterial({}, sourceMaterial, { amplitude: .04, frequency: .7 });
assert.equal(TreeRenderer.getMaterialCount(), materialsBeforeDispose + 1, 'wind material is registered while in use');
assert.equal(TreeRenderer.disposeWindMaterial(windMaterial), true, 'wind material can be released from the global wind registry');
assert.equal(windMaterialDisposed, 1, 'wind material disposal releases its GPU material exactly once');
assert.equal(TreeRenderer.getMaterialCount(), materialsBeforeDispose, 'disposed wind material no longer remains in the global update list');
assert.equal(TreeRenderer.disposeWindMaterial(windMaterial), false, 'repeated disposal is harmless');

console.log('PASS — 25 tree GLB assets, 5 species, all 25 variants mapped to biomes, 3 LOD, embedded PBR textures, deterministic dense forest, full grass/shrubs, stable harvest slots, Three.js instancing and fog/render-distance integration.');
