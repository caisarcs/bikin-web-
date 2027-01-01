'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Optimization = require('../game/raft/js/raft-optimization-core.js');

assert.equal(Optimization.baseTierForGraphics({ profile: 'performance', preset: 'high' }), 'performance');
assert.equal(Optimization.baseTierForGraphics({ profile: 'quality', preset: 'low' }), 'quality');
assert.equal(Optimization.baseTierForGraphics({ profile: 'manual', preset: 'verylow' }), 'performance');
assert.equal(Optimization.baseTierForGraphics({ profile: 'auto', preset: 'high' }), 'quality');
assert.equal(Optimization.baseTierForGraphics({ profile: 'auto', preset: 'medium' }), 'balanced');

{
  const engine = Optimization.create({ coarse: true, renderDistance: 520 });
  const initial = engine.state();
  assert.equal(initial.engine, 'ROE');
  assert.equal(initial.tier, 'balanced', 'perangkat sentuh mulai dari tier seimbang');
  assert.equal(engine.distance('island'), 520, 'pulau mengikuti jarak render HP');
  assert.equal(engine.distance('loot'), 58, 'loot HP tetap punya radius hemat');
  assert.equal(engine.distance('remotePlayer'), 520, 'pemain lain mengikuti jarak render');
  assert.equal(initial.distanceCulling, true, 'ROE menggabungkan jarak dan frustum');
  const desktop = Optimization.create({ coarse: false, renderDistance: 900 });
  desktop.sample(10, 16, { profile: 'manual', preset: 'medium', fps: 60 });
  assert.equal(desktop.distance('loot'), 82, 'loot desktop tier seimbang dibatasi 82 unit');
  assert.equal(desktop.distance('island'), 900, 'desktop memakai jarak render bawaan');
  assert.equal(desktop.state().renderPolicy, 'distance+frustum');
  desktop.setRenderDistance(560); assert.equal(desktop.distance('island'), 560); assert.equal(desktop.distance('remotePlayer'), 560);
  assert.equal(desktop.setRenderDistance(3500), 3500, 'jarak render dapat melewati batas lama 3200');
  assert.equal(desktop.setRenderDistance(5100), 4800, 'jarak render maksimum 4800 unit');
  assert.equal(engine.interval('itemCull'), 100);
  assert.equal(engine.interval('remoteAnimation'), 66);
  assert.equal(engine.intervalForDistance('vendor', 10), 50);
  assert.equal(engine.intervalForDistance('vendor', 50), 112);
  assert.equal(engine.intervalForDistance('vendor', 140), 240);
  assert.ok(engine.intervalForDistance('vendor', 240) > engine.intervalForDistance('vendor', 50), 'animasi vendor makin jarang pada jarak jauh');
  assert.equal(engine.intervalForDistance('remotePlayer', 10), 16);
  assert.equal(engine.intervalForDistance('remotePlayer', 40), 42);
  assert.equal(engine.intervalForDistance('remotePlayer', 100), 84);
  assert.ok(engine.intervalForDistance('remotePlayer', 190) > engine.intervalForDistance('remotePlayer', 40), 'animasi pemain jauh makin jarang');
  assert.equal(engine.shouldUpdate('vendor-1', 1000, 50), true, 'task baru dijalankan pertama kali');
  assert.equal(engine.shouldUpdate('vendor-1', 1000, 50), false, 'task yang sama tidak dijalankan lagi pada waktu yang sama');
  assert.equal(engine.shouldUpdate('vendor-1', 1050, 50), true, 'task dijalankan kembali setelah interval');
  assert.equal(engine.state().scheduledRuns, 2);
  assert.equal(engine.state().scheduledSkips, 1);
  assert.equal(engine.release('vendor-1'), true);
  assert.equal(engine.state().scheduleCount, 0);
}

{
  const engine = Optimization.create({ coarse: false });
  let now = 1000;
  for (let i = 0; i < 120; i++, now += 30) engine.sample(now, 30, { profile: 'auto', preset: 'high', fps: 60 });
  assert.equal(engine.state().tier, 'performance', 'Auto turun ke Performance setelah tekanan frame berkelanjutan');
  for (let i = 0; i < 750; i++, now += 10) engine.sample(now, 10, { profile: 'auto', preset: 'high', fps: 60 });
  assert.equal(engine.state().tier, 'quality', 'Auto pulih perlahan ke tier preset setelah headroom stabil');
}

{
  const engine = Optimization.create({ coarse: true });
  engine.sample(10, 50, { profile: 'performance', preset: 'high', fps: 60 });
  assert.equal(engine.state().tier, 'performance', 'profil Performance dihormati');
  engine.sample(20, 10, { profile: 'quality', preset: 'low', fps: 60 });
  assert.equal(engine.state().tier, 'quality', 'profil Quality dihormati');
  engine.sample(30, 10, { profile: 'manual', preset: 'verylow', fps: 60 });
  assert.equal(engine.state().tier, 'performance', 'preset Manual dipetakan ke tier yang sesuai');
}

{
  const root = process.cwd();
  const startup = fs.readFileSync(root + '/game/raft/js/startup-auth.js', 'utf8');
  const game = fs.readFileSync(root + '/game/raft/js/raft.js', 'utf8');
  const shake = fs.readFileSync(root + '/game/raft/js/tree-shake-core.js', 'utf8');
  const scripts = ['./js/raft-optimization-core.js', './js/raft.js'];
  assert.ok(startup.indexOf("'./js/raft-optimization-core.js?v=f1154-layered-forest-ecosystem'") >= 0 && startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'") > startup.indexOf("'./js/raft-optimization-core.js?v=f1154-layered-forest-ecosystem'"), 'ROE dimuat sebelum runtime utama');
  assert.match(game, /ROE\?\.sample\(now,dt\*1000,GFX\.state\?\.\(\)\)/, 'Auto memantau frame time dan profil grafis');
  assert.match(game, /ROE\?\.distance\('island'\)/, 'pulau memakai jarak render sebelum frustum culling');
  assert.match(game, /ROE\?\.distance\('loot'\)/, 'loot memakai radius jarak dan frustum');
  assert.match(game, /distance<=ROE\.distance\('remotePlayer'\)/, 'pemain lain dibatasi menurut jarak render');
  assert.match(game, /ROE\.shouldUpdate\('remote-position:'/,'interpolasi pemain jauh dijadwalkan');
  assert.match(game, /ROE\.shouldUpdate\('vendor:'/,'animasi pedagang dijadwalkan');
  assert.match(game, /ROE\.shouldUpdate\('remote-animation:'/,'animasi avatar jauh dijadwalkan');
  assert.match(game, /function createBatch\(geometry,material,count,castShadow,label\)[\s\S]*?new T\.InstancedMesh\(/, 'pohon menggunakan InstancedMesh untuk mengurangi draw call per chunk/spesies');
  assert.match(game, /const batch=\{trunk:createBatch\([\s\S]*?lowCanopy:createBatch\(/, 'batch pohon memisahkan geometri high/low LOD');
  assert.match(game, /function syncTreeVisual\(tree\)[\s\S]*?writeInstance\(b\.lowCanopy/, 'setiap pohon tetap punya indeks instans untuk tebang dan LOD independen');
  assert.match(game, /bake\(g\);g\.traverse/, 'tanaman menggabungkan mesh per material');
  assert.match(game, /if\(m&&m\.vertexColors\)g\.setAttribute\('color'/, 'vertex color daun tetap ada setelah batching');
  assert.match(game, /ACTIVE_TREE_SHAKES\.size\)return 0/, 'animasi pohon idle tidak memindai semua pohon');
  assert.match(shake, /function updateOne\(tree, dt\)/, 'tree shake menyediakan update per pohon');
}

console.log('raft-optimization-core: adaptive tiers, adjustable world visibility, distance-aware scheduling, instanced tree batching, LOD integration, and idle tree culling PASS');
