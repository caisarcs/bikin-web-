'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pbr = require('../game/raft/js/pbr-core.js');
const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

assert.deepEqual(Object.keys(pbr.PROFILES).sort(), ['fabric', 'foliage', 'grass', 'metal', 'rock', 'sand', 'stone', 'water', 'wood']);
assert.equal(pbr.NOISE_VERSION, '1.0.0', 'PBR height generation consumes the installed procedural-noise core');
assert.ok(pbr.PROFILES.wood.bumpScale > pbr.PROFILES.metal.bumpScale, 'wood relief is stronger than polished metal');
assert.ok(pbr.PROFILES.rock.bumpScale > pbr.PROFILES.foliage.bumpScale, 'rock relief is stronger than foliage');
assert.equal(pbr.classifyProfile({ hasWoodMap: true }), 'wood');
assert.equal(pbr.classifyProfile({ metalness: .85 }), 'metal');
assert.equal(pbr.classifyProfile({ hue: .31, saturation: .7, roughness: .8 }), 'foliage');
assert.equal(pbr.classifyProfile({ hue: .04, saturation: .55, roughness: .9 }), 'wood');
assert.equal(pbr.classifyProfile({ hue: .02, saturation: .05, roughness: .95 }), 'stone');
assert.equal(pbr.classifyProfile({ hue: .62, saturation: .45, roughness: .6 }), 'fabric');
assert.equal(pbr.classifyProfile({ name: 'raft-ocean-water' }), 'water');
assert.equal(pbr.classifyProfile({ name: 'island-shore-sand' }), 'sand');
assert.equal(pbr.classifyProfile({ name: 'island-grass-meadow' }), 'grass');
assert.equal(pbr.classifyProfile({ name: 'island-rock-cliff' }), 'rock');

for (const profile of Object.keys(pbr.PROFILES)) {
  for (const channel of ['albedo', 'normal', 'roughness', 'metalness', 'ao', 'height']) {
    const a = pbr.textureData(profile, channel, 64, 37);
    const b = pbr.textureData(profile, channel, 64, 37);
    assert.equal(a.length, 64 * 64 * 4, profile + ' ' + channel + ' data size');
    assert.deepEqual(a, b, profile + ' ' + channel + ' generation deterministic');
    for (let i = 3; i < a.length; i += 4) assert.equal(a[i], 255, profile + ' ' + channel + ' alpha opaque');
  }
  const normal = pbr.textureData(profile, 'normal', 64, 37);
  let validNormal = 0;
  for (let i = 0; i < normal.length; i += 4) {
    const nx = normal[i] / 127.5 - 1, ny = normal[i + 1] / 127.5 - 1, nz = normal[i + 2] / 127.5 - 1;
    if (nz > .5 && Math.abs(nx) < .9 && Math.abs(ny) < .9) validNormal++;
  }
  assert.ok(validNormal > 4000, profile + ' normal map stores usable tangent-space normals');
}
for (const channel of ['albedo', 'normal', 'roughness', 'metalness', 'height']) {
  const a = pbr.terrainTextureData('tropical', channel, 32, 91, [{ x: .22, z: -.16, width: .12 }]);
  const b = pbr.terrainTextureData('tropical', channel, 32, 91, [{ x: .22, z: -.16, width: .12 }]);
  assert.equal(a.length, 32 * 32 * 4, 'terrain ' + channel + ' size');
  assert.deepEqual(a, b, 'terrain ' + channel + ' deterministic');
  for (let i = 3; i < a.length; i += 4) assert.equal(a[i], 255, 'terrain ' + channel + ' alpha opaque');
}
const terrainAlbedo = pbr.terrainTextureData('tropical', 'albedo', 64, 91);
const terrainColors = new Set(); for (let i = 0; i < terrainAlbedo.length; i += 4) terrainColors.add(terrainAlbedo[i] + ',' + terrainAlbedo[i + 1] + ',' + terrainAlbedo[i + 2]);
assert.ok(terrainColors.size > 150, 'terrain albedo mixes grass, sand, beach grain and rock instead of flat colors');
const metal = pbr.textureData('metal', 'metalness', 32, 1);
const nonMetal = pbr.textureData('wood', 'metalness', 32, 1);
assert.ok(metal[0] > 180, 'metalness texture logam tinggi');
assert.ok(nonMetal[0] < 15, 'metalness texture bahan non-logam tetap rendah');
assert.match(graphics, /new T\.DataTexture/);
assert.match(graphics, /material\.normalMap = normal/);
assert.match(graphics, /material\.roughnessMap = roughness/);
assert.match(graphics, /material\.metalnessMap = makePbrTexture\(profile, 'metalness'\)/);
assert.match(graphics, /material\.aoMap = ao/);
assert.match(graphics, /syncBumpMapping/);
assert.match(graphics, /material\.bumpMap = heightMap/);
assert.match(graphics, /raftBumpOriginalMap/);
assert.match(graphics, /Bump Mapping/);
assert.match(graphics, /uv2/);
assert.match(graphics, /refreshPbr: applyPbrMaterials/);
assert.match(raft, /refreshPbr\?\.\(\)/);
assert.match(graphics, /const pbrSummary = applyPbrMaterials\(\)/);
assert.ok(startup.indexOf("'./js/procedural-noise-core.js?v=f1145-advanced-procedural-noise'") < startup.indexOf("./js/pbr-core.js?v=f1147-advanced-bump-mapping"), 'Noise core dimuat sebelum PBR height generator');
assert.ok(startup.indexOf("'./js/pbr-core.js?v=f1147-advanced-bump-mapping'") < startup.indexOf("./js/graphics.js?v=f1175-mali-gpu-optimization"), 'PBR core dimuat sebelum graphics bridge');
assert.ok(startup.indexOf('softbox-key-light.js') < startup.indexOf('./js/graphics.js'), 'Softbox rig dimuat sebelum graphics bridge');
assert.match(raft, /new T\.MeshPhysicalMaterial/);
assert.match(raft, /raft-ocean-water-'\+channel/);
assert.match(raft, /roughnessMap:waterRoughness/);
assert.match(raft, /islandTerrainMaterial/);
assert.match(raft, /raftGeneratedBumpMap=height/);
assert.match(raft, /terrainTextureData\(biome,channel/);
assert.match(raft, /clearcoat:COARSE\?\.34:\.68/);
assert.match(raft, /ior:1\.333/);
assert.match(pkg.scripts.test, /raft-pbr-materials\.test\.js/);
console.log('raft-pbr-materials: profile classification, deterministic albedo/normal/roughness/metalness maps, material wiring, and water physical material PASS');
