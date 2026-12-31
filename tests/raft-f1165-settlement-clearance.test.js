'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const World = require('../game/raft/js/open-world-generator-core.js');
const Noise = require('../game/raft/js/procedural-noise-core.js');
const Forest = require('../game/raft/js/forest-ecosystem-core.js');
const Authority = require('../game/raft/js/raft-world-authority-core.js');
const Inventory = require('../game/raft/js/item-inventory-core.js');
const fs = require('node:fs');
const path = require('node:path');

const digest = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const treeProjection = rows => rows.map(({ angle, radius, groundY, height, scale, species, assetName }) =>
  ({ angle, radius, groundY, height, scale, species, assetName }));
const floraProjection = rows => rows.map(({ angle, radius, type, scale, yaw, y }) =>
  ({ angle, radius, type, scale, yaw, y }));

// The original F11.64 harvest slots remain in the same order and at the same locations.
const legacySlotFixtures = [
  { id: 6000000000000108, trees: 328, tree: 'b76afc9185f5d54a2b236b221e0628590db305b9d8b8bc451fea785874f2a91e', flora: 271, floraHash: '492af1654cefa64bcb989077604cd3ebadd3b2123700d39021fdbcfcb3802e80', shrubs: 44, shrubHash: 'b5f43d3a2cb919965bbaea78efb81717015e5cae428e2c3fe88c0fb0ad340bb7' },
  { id: 6000000000000198, trees: 333, tree: 'df2c6674c01ea4bcdb3a95451a49a4a8cf8e17bb2b080b750253bd103dc899e7', flora: 276, floraHash: '7f216acb86620606669648ec72a1d7d44ef5ad189d78a4bd072fab526cb02767', shrubs: 44, shrubHash: 'ab7a1fc79e3052aefcb63650996f86135c7547311ee747e90a67930561a848c1' },
  { id: 6000000000000218, trees: 394, tree: 'b94f53d75267d89b26a8dcc098a1887bffa90f4736b5b4289bdea85c18ce1c0d', flora: 333, floraHash: 'c804732399dedb56a2b0291621c4604eec177940daee3199295bd98087a5b7e8', shrubs: 42, shrubHash: 'd1b158ab31b3ebba1eeb0d6133fb3eb7f20de52adf83270af7eb5124557e0b30' }
];
for (const row of legacySlotFixtures) {
  const trees = World.treeLayout(row.id);
  const flora = World.floraLayout(row.id);
  const shrubs = World.shrubLayout(row.id);
  assert.equal(trees.length, row.trees);
  assert.equal(digest(treeProjection(trees)), row.tree, 'tree slot coordinates/species must remain unchanged');
  assert.equal(shrubs.length, row.shrubs);
  assert.equal(digest(floraProjection(flora.slice(0, row.flora))), row.floraHash,
    'all pre-existing harvestable flora must retain position/type/slot order');
  assert.equal(digest(floraProjection(shrubs)), row.shrubHash, 'shrub harvest slots must remain stable');
  assert.equal(World.shrubLayout(row.id), World.shrubLayout(row.id), 'shrub generator results must be cached');
}

// Multi-seed settlement property test: no overlapping house footprints, plaza, or path.
const seeds = [1, 2, 3, 4, 5, 0xdeadbeef, 0xabcdef01, 0x10203040, 0xffffffff, 0x12345678];
let testedIslands = 0, blockedTrees = 0, blockedFlora = 0, totalLakes = 0, totalRivers = 0;
let blockedTreeRejected = false, blockedFloraRejected = false;
for (const seed of seeds) {
  const ids = World.nearbyWorldIslands(0, 0, 16000, 16000, seed)
    .filter(id => World.getIsland(id, seed)?.worldLayer === 'large-procedural').slice(0, 6);
  assert.ok(ids.length >= 4, `seed ${seed} should create at least four large procedural islands`);
  for (const id of ids) {
    testedIslands++;
    const island = World.getIsland(id, seed), layout = World.landscapeLayout(id, seed);
    const houseRows = layout.buildings;
    assert.ok(houseRows.length >= 9 && houseRows.length <= 20);
    for (let a = 0; a < houseRows.length; a++) {
      const A = houseRows[a], ar = Math.min(A.width, A.depth) * .52;
      assert.equal(World.isLand(id, A.x, A.z, seed), true);
      assert.ok(Noise.sample(A.x, A.z, World.deriveIslandSeed(seed, id, 0x51A7E11), island.biome).slope <= .78);
      for (let b = a + 1; b < houseRows.length; b++) {
        const B = houseRows[b], br = Math.min(B.width, B.depth) * .52;
        assert.ok(Math.hypot(A.x - B.x, A.z - B.z) >= ar + br + 6.5,
          `house footprints overlap on island ${id}`);
      }
      const ringRadius = layout.settlementRadius * .78;
      assert.ok(Math.abs(Math.hypot(A.x, A.z) - ringRadius) >= ar + 5.5,
        `house overlaps the village path on island ${id}`);
      const plaza = layout.village.plaza, half = layout.village.sizeClass === 'giant' ? 8 : 6;
      assert.ok(Math.abs(A.x - plaza.x) > ar + half || Math.abs(A.z - plaza.z) > ar + half,
        `house overlaps the central plaza on island ${id}`);
    }
    const plaza = layout.village.plaza;
    assert.ok(plaza && World.isLand(id, plaza.x, plaza.z, seed), 'village plaza must be on land');
    assert.ok(Noise.sample(plaza.x, plaza.z, World.deriveIslandSeed(seed, id, 0x51A7E11), island.biome).slope <= .68,
      'village plaza must use low-slope terrain');
    const ringRadius = layout.settlementRadius * .78;
    let pathOnLand = 0;
    for (let step = 0; step < layout.village.pathSegments; step++) {
      const angle = step / layout.village.pathSegments * Math.PI * 2;
      const x = Math.cos(angle) * ringRadius, z = Math.sin(angle) * ringRadius;
      if (World.isLand(id, x, z, seed) && World.terrainHeight(id, x, z, seed) >= 1.5) pathOnLand++;
    }
    assert.equal(pathOnLand, layout.village.pathSegments, 'all village path stones must be placed on usable land');
    for (const ruin of layout.ruins) {
      for (const house of houseRows) {
        const radius = Math.min(house.width, house.depth) * .52 + 5;
        assert.ok(Math.hypot(ruin.x - house.x, ruin.z - house.z) >= radius,
          'outer ruins must not overlap village houses');
      }
      assert.ok(Math.hypot(ruin.x - plaza.x, ruin.z - plaza.z) >= 20,
        'outer ruins must remain outside the village plaza');
      assert.ok(Math.abs(Math.hypot(ruin.x, ruin.z) - ringRadius) >= 10,
        'outer ruins must not obstruct the circular village path');
    }
    for (const person of layout.people) {
      assert.equal(World.isLand(id, person.x, person.z, seed), true);
      assert.ok(Noise.sample(person.x, person.z, World.deriveIslandSeed(seed, id, 0x51A7E11), island.biome).slope <= .88,
        'villager spawn must avoid steep terrain');
      for (const house of houseRows) {
        const radius = Math.min(house.width, house.depth) * .52 + 2.2;
        assert.ok(Math.hypot(person.x - house.x, person.z - house.z) >= radius,
          `villager spawn overlaps a house on island ${id}`);
      }
      assert.ok(Math.abs(Math.hypot(person.x, person.z) - layout.settlementRadius * .78) > 7.5,
        `villager spawn overlaps the village path on island ${id}`);
    }

    const trees = World.treeLayout(id, seed), flora = World.floraLayout(id, seed), shrubs = World.shrubLayout(id, seed);
    assert.ok(trees.some(row => row.villageBlocked), 'some legacy tree slots must be hidden rather than removed');
    assert.ok(flora.some(row => row.villageBlocked), 'some flora slots must be hidden rather than removed');
    blockedTrees += trees.filter(row => row.villageBlocked).length;
    blockedFlora += flora.filter(row => row.villageBlocked).length;
    for (const row of trees) {
      const x = Math.cos(row.angle) * row.radius, z = Math.sin(row.angle) * row.radius;
      assert.equal(!!row.villageBlocked, World.villageClearance(id, x, z, 5 + row.scale * 1.6, seed));
    }
    for (const row of flora) {
      const x = Math.cos(row.angle) * row.radius, z = Math.sin(row.angle) * row.radius;
      if (!row.villageBlocked) assert.equal(World.villageClearance(id, x, z, row.type === 'shrub' ? 3.4 : 2.2, seed), false);
    }
    const shrubAgain = World.shrubLayout(id, seed);
    assert.deepEqual(shrubAgain, shrubs);

    const blockedTreeSlot = trees.findIndex(row => row.villageBlocked);
    if (blockedTreeSlot >= 0 && !blockedTreeRejected) {
      const row = trees[blockedTreeSlot], position = { x: Math.cos(row.angle) * row.radius, z: Math.sin(row.angle) * row.radius };
      const inventory = Inventory.fromLegacy({ kapak: 1 }, {}, { createId: (() => { let n = 0; return () => `f1165_block_tree_${++n}`; })() });
      const result = Authority.applyTreeChop({}, inventory, { island: id, slot: blockedTreeSlot, weapon: 'kapak' }, { position, capacity: 5000, seed });
      assert.equal(result.ok, false, 'the authoritative server must reject harvesting inside a village');
      assert.match(result.reason, /pemukiman/);
      blockedTreeRejected = true;
    }
    const blockedFloraSlot = flora.findIndex(row => row.villageBlocked);
    if (blockedFloraSlot >= 0 && !blockedFloraRejected) {
      const row = flora[blockedFloraSlot], position = { x: Math.cos(row.angle) * row.radius, z: Math.sin(row.angle) * row.radius };
      const inventory = Inventory.fromLegacy({}, {}, { createId: (() => { let n = 0; return () => `f1165_block_flora_${++n}`; })() });
      const result = Authority.applyFloraGather({}, inventory, { island: id, slot: blockedFloraSlot }, { position, capacity: 5000, seed });
      assert.equal(result.ok, false, 'the authoritative server must reject gathering inside a village');
      assert.match(result.reason, /pemukiman/);
      blockedFloraRejected = true;
    }

    const forest = Forest.layout(id, { seed, coarse: true });
    for (const row of [...forest.ferns, ...forest.saplings, ...forest.roots]) {
      assert.equal(World.villageClearance(id, row.x, row.z, 1.6, seed), false,
        'render-only forest layers must not grow inside settlement footprints');
    }
    for (const lake of World.naturalLakeLayout(id, seed)) {
      totalLakes++;
      assert.equal(World.villageClearance(id, lake.x, lake.z, lake.radius + 5, seed), false,
        'natural lake must not overlap village zones');
    }
    for (const river of World.waterwayLayout(id, seed)) {
      totalRivers++;
      for (let slot = 0; slot < river.points.length - 1; slot++) {
        assert.equal(World.villageSegmentClearance(id, river.points[slot], river.points[slot + 1], 2.2, seed), 0,
          'river routes must avoid village houses, plaza and ring path');
      }
    }
    for (const rock of World.rockLayout(id, island.radius, seed)) {
      assert.equal(World.villageClearance(id, rock.x, rock.z, 5.5, seed), false,
        'rocks must not spawn inside village build zones');
    }
  }
}
assert.ok(blockedTreeRejected && blockedFloraRejected, 'blocked tree and flora harvests are rejected server-side');
assert.ok(blockedTrees > 100 && blockedFlora > 20, 'multi-seed samples should exercise many village clearances');
assert.ok(totalLakes > 0 && totalRivers > 0, 'test seeds should exercise lake and river generation');

// Legacy layers are never filtered by the new village clearance helper.
assert.equal(World.villageClearance(4600000000000088, 0, 0, 100), false);

// Runtime enforces the visual and server-side exclusions without shifting slot indices.
const raftRuntime = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const authorityRuntime = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft-world-authority-core.js'), 'utf8');
const forestRuntime = fs.readFileSync(path.join(__dirname, '../game/raft/js/forest-ecosystem-core.js'), 'utf8');
const serverRuntime = fs.readFileSync(path.join(__dirname, '../index.js'), 'utf8');
assert.match(raftRuntime, /g\.visible=!cut&&!blocked/);
assert.match(raftRuntime, /function setTreeAlive\(tree,alive\)\{tree\.g\.visible=!!alive&&!tree\.blocked/);
assert.match(raftRuntime, /f\.villageBlocked\|\|floraHarvestState/);
assert.match(raftRuntime, /villageSafe = rows => rows\.filter/);
assert.match(authorityRuntime, /spec\.villageBlocked\) return \{ ok: false, reason: 'Pohon ini berada di area pemukiman/);
assert.match(authorityRuntime, /spec\.villageBlocked\) return \{ ok: false, reason: 'Tanaman ini berada di area pemukiman/);
assert.match(authorityRuntime, /Number\.isSafeInteger\(context\.seed\) \? context\.seed : IslandWorld\.DEFAULT_SEED/);
assert.match(serverRuntime, /capacity: ItemSystem\.DEFAULT_CAPACITY, seed: IslandWorld\.DEFAULT_SEED/);
assert.match(forestRuntime, /World\.villageClearance/);
assert.match(raftRuntime, /const shapeV2=IWC\.SHAPE_VERSION>=2,segments=largeWorld\?\(COARSE\?64:shapeV2\?\(giant\?96:84\):\(giant\?88:76\)\):\(shapeV2\?\(COARSE\?64:80\):56\)/,
  'terrain coastline sampling preserves legacy density and adds v2 contour detail');
assert.match(raftRuntime, /rings=largeWorld\?\(COARSE\?22:shapeV2\?\(giant\?30:28\):\(giant\?30:26\)\):\(shapeV2\?\(COARSE\?20:22\):20\)/);
assert.match(raftRuntime, /headPivot\.userData\.keep=true/);
assert.match(raftRuntime, /legPivot\.userData\.keep=true/);
assert.match(raftRuntime, /armPivot\.userData\.keep=true/);
assert.match(raftRuntime, /homeX:person\.x,homeZ:person\.z,homeYaw:person\.yaw,targetX:person\.x,targetZ:person\.z,targetYaw:person\.yaw,action:'rest',role:person\.role,head:headPivot,arms,legs/);
assert.match(raftRuntime, /if\(p\.userData\.keep\)return/);
assert.match(raftRuntime, /a\.legs\[0\]\.rotation\.x=sway/);
assert.match(raftRuntime, /nearbyInfiniteIslands\(centerX,centerD,halfX,halfD,IWC\.DEFAULT_SEED\)/,
  'the map must request procedural islands across its panned and zoomed viewport');
assert.match(raftRuntime, /mapCenterX-=dx/);
assert.match(raftRuntime, /mapCenterD\+=dy/);
assert.match(raftRuntime, /mapZoom=Math\.max\(\.25,Math\.min\(12,value\)\)/);
assert.match(raftRuntime, /addEventListener\('pointermove'/);
assert.match(raftRuntime, /addEventListener\('wheel'/);

console.log(`raft-f1165-settlement-clearance: PASS (${testedIslands} islands / ${seeds.length} seeds; ${blockedTrees} blocked trees; ${blockedFlora} blocked flora; ${totalLakes} lakes; ${totalRivers} rivers; house/plaza/path/villager clearance; server harvest guard; F11.64 slots unchanged)`);
