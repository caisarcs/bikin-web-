'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const World = require('../game/raft/js/island-world-core.js');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const foliage = fs.readFileSync('game/raft/js/foliage-core.js', 'utf8');
const security = require('../game/raft/js/multiplayer-security-core.js');
const counts = Array.from({length: 5}, (_, i) => World.treeLayout(i).length);
assert.deepEqual(counts, [144, 146, 148, 150, 152], 'lima pulau aktif mempunyai dua kali pohon baseline');
assert.equal(counts.reduce((a, b) => a + b, 0), 740, 'kapasitas slot tebang sinkron dengan seluruh pohon aktif');
for (let island = 0; island < 5; island++) {
  const layout = World.treeLayout(island);
  assert.ok(layout.every(tree => Number.isFinite(tree.groundY)), `pulau ${island}: semua akar memiliki sampel elevasi`);
  assert.ok(layout.every(tree => Number.isFinite(tree.normalY) && tree.normalY > 0), `pulau ${island}: normal permukaan valid`);
  assert.ok(layout.every(tree => Math.hypot(tree.normalX, tree.normalY, tree.normalZ) > .98), `pulau ${island}: normal akar ternormalisasi`);
  assert.ok(layout.every(tree => World.sampleModelHeight(island, Math.cos(tree.angle) * tree.radius, Math.sin(tree.angle) * tree.radius) !== null), `pulau ${island}: akar berada di permukaan GLB`);
}
assert.match(raft, /hasRealSurface=!modelBacked\|\|IWC\.sampleModelHeight/);
assert.match(raft, /syncTreeVisual\(tree\)/);
assert.match(raft, /new T\.InstancedMesh\(geometry,material,count\)/);
assert.match(raft, /groundY\+\.012/);
assert.ok(raft.includes('SG.cut=d&&Array.isArray(d.cut)?d.cut.slice(0,740):[]'), 'save lokal memuat semua 740 status pohon yang bisa ditebang');
assert.match(raft, /TREE_CHUNK_STATES/);
assert.match(foliage, /const hardwood = species === 'hardwood'/);
assert.match(foliage, /Mangrove gets long stilt roots; hardwood gets shorter, thicker buttress roots/);
assert.equal(security.validStory({D:0,i:0,r:[],cut:['0:143']}), true, 'slot terakhir Menara Radio diterima');
assert.equal(security.validStory({D:0,i:0,r:[],cut:['0:144']}), false, 'slot di luar batas tetap ditolak');
console.log('raft-dense-forest-terrain-regression: PASS (740 harvestable trees, terrain roots, slopes, real collision samples, tree instancing and save bounds)');
