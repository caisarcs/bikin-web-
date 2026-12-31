'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const World = require('../game/raft/js/island-world-core.js');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const foliage = fs.readFileSync('game/raft/js/foliage-core.js', 'utf8');
const security = require('../game/raft/js/multiplayer-security-core.js');
const counts = Array.from({length: 5}, (_, i) => World.treeLayout(i).length);
assert.ok(counts.every((count, index) => count === World.treeCount(index) && count >= 24), 'jumlah pohon mengikuti luas dan kepadatan habitat tanpa kuota konstan');
assert.equal(counts.reduce((a, b) => a + b, 0), World.totalTreeCount(5), 'kapasitas slot tebang sinkron dengan jumlah pohon procedural');
for (let island = 0; island < 5; island++) {
  const layout = World.treeLayout(island);
  assert.ok(layout.every(tree => Number.isFinite(tree.groundY)), `pulau ${island}: semua akar memiliki sampel elevasi`);
  assert.ok(layout.every(tree => Number.isFinite(tree.normalY) && tree.normalY > 0), `pulau ${island}: normal permukaan valid`);
  assert.ok(layout.every(tree => Math.hypot(tree.normalX, tree.normalY, tree.normalZ) > .98), `pulau ${island}: normal akar ternormalisasi`);
  assert.ok(layout.every(tree => World.isLand(island, Math.cos(tree.angle) * tree.radius, Math.sin(tree.angle) * tree.radius)), `pulau ${island}: akar berada di permukaan procedural`);
}
assert.match(raft, /if\(!window\.RAFT_CAVE_RUNTIME\?\.isInside\?\.\(id\)\&\&IWC\.isLand\(id,lx,lz\)\)/, 'surface collision remains aligned to the terrain mask outside underground caves');
assert.match(raft, /syncTreeVisual\(tree\)/);
assert.match(raft, /new T\.InstancedMesh\(geometry,material,count\)/);
assert.match(raft, /groundY\+\.012/);
assert.ok(raft.includes('SG.cut=d&&Array.isArray(d.cut)?d.cut.slice(0,MAX_TREE_CUTS):[]'), 'save lokal memuat seluruh status pohon berdasarkan jumlah dinamis');
assert.match(raft, /TREE_CHUNK_STATES/);
assert.match(foliage, /const hardwood = species === 'hardwood'/);
assert.match(foliage, /Mangrove gets long stilt roots; hardwood gets shorter, thicker buttress roots/);
assert.equal(security.validStory({D:0,i:0,r:[],cut:['0:'+(World.treeCount(0)-1)]}), true, 'slot terakhir Menara Radio diterima');
assert.equal(security.validStory({D:0,i:0,r:[],cut:['0:'+World.treeCount(0)]}), false, 'slot di luar batas tetap ditolak');
console.log('raft-dense-forest-terrain-regression: PASS (area-density tree population, procedural roots/collision, tree instancing and dynamic save bounds)');
