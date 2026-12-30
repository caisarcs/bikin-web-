'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const World = require('../game/raft/js/island-world-core.js');
const Foliage = require('../game/raft/js/foliage-core.js');
const Security = require('../game/raft/js/multiplayer-security-core.js');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
assert.equal(World.allIslands().length, 16, 'seluruh katalog pulau tersedia');
for (let index = 0; index < 16; index++) {
  const shape = World.islandShape(index), radius = World.radii()[index];
  assert.ok(World.LAND_FORMS.includes(shape.form), `pulau ${index} memakai bentuk acak ter-seed`);
  const coast = Array.from({length: 48}, (_, slot) => World.coastRadius(index, slot / 48 * Math.PI * 2));
  assert.ok(Math.max(...coast) - Math.min(...coast) > radius * .025, `pulau ${index} memiliki garis pantai tidak melingkar`);
  assert.ok(coast.every(value => value > radius * .6 && value < radius * 1.1), `pulau ${index} memiliki garis pantai stabil`);
  const trees = World.treeLayout(index), flora = World.floraLayout(index), rocks = World.rockLayout(index, radius);
  assert.equal(trees.length, World.treeCount(index), `jumlah pohon pulau ${index} diturunkan dari area/bio`);
  assert.equal(trees.length, World.treeLayout(index).length, `pohon pulau ${index} deterministik`);
  assert.ok(trees.every(tree => World.isLand(index, Math.cos(tree.angle) * tree.radius, Math.sin(tree.angle) * tree.radius)), `pohon pulau ${index} tidak melewati shoreline`);
  assert.ok(flora.every(item => World.isLand(index, Math.cos(item.angle) * item.radius, Math.sin(item.angle) * item.radius)), `flora pulau ${index} tidak melewati shoreline`);
  assert.ok(rocks.every(item => World.isLand(index, item.x, item.z)), `batu pulau ${index} tidak melewati shoreline`);
  const scatter = Foliage.groundScatter(index, radius, true);
  assert.ok(scatter.grass.length > 250 && scatter.beachGrass.length > 10, `ground cover pulau ${index} mengikuti area`);
}
assert.equal(Security.MAX_TREE_CUTS, World.totalTreeCount(16), 'server menerima jumlah pohon dinamis dunia penuh');
assert.match(raft, /IWC\.coastRadius\(index,a\)\*\.985/, 'mesh terrain dibangun mengikuti pantai procedural');
assert.doesNotMatch(raft, /loader\.load\('\.\/assets\/islands\//, 'runtime tidak lagi menimpa pulau dengan model GLB statis');
console.log('raft-procedural-islands: PASS (16 formula islands, generated shorelines, terrain, trees, flora, rocks, vegetation and dynamic harvest limits)');
