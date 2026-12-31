'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pbr = require('../game/raft/js/pbr-core.js');
const noise = require('../game/raft/js/procedural-noise-core.js');
const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

assert.equal(pbr.NOISE_VERSION, noise.version, 'PBR is connected to the installed deterministic procedural-noise module');
for (const profile of Object.keys(pbr.PROFILES)) {
  const cfg = pbr.PROFILES[profile];
  assert.ok(Number.isFinite(cfg.bumpScale) && cfg.bumpScale > 0 && cfg.bumpScale <= .05, profile + ' has a subtle, bounded bump strength');
  const heightA = pbr.textureData(profile, 'height', 64, 812);
  const heightB = pbr.textureData(profile, 'height', 64, 812);
  assert.deepEqual(heightA, heightB, profile + ' height map generation is deterministic');
  const values = new Set();
  for (let i = 0; i < heightA.length; i += 4) values.add(heightA[i]);
  assert.ok(values.size > 20, profile + ' height map contains usable surface relief');
}
for (const biome of Object.keys(pbr.TERRAIN_PALETTES)) {
  const a = pbr.terrainTextureData(biome, 'height', 64, 731);
  const b = pbr.terrainTextureData(biome, 'height', 64, 731);
  assert.deepEqual(a, b, biome + ' terrain height map is deterministic');
  const values = new Set();
  for (let i = 0; i < a.length; i += 4) values.add(a[i]);
  assert.ok(values.size > 12, biome + ' terrain height map has variation');
}
assert.match(graphics, /function syncBumpMaterial/);
assert.match(graphics, /function syncBumpMapping/);
assert.match(graphics, /raftBumpOriginalMap/);
assert.match(graphics, /raftGeneratedBumpMap/);
assert.match(graphics, /material\.bumpScale = nextScale/);
assert.match(graphics, /material\.bumpMap = u\.raftBumpOriginalMap \|\| null/);
assert.match(graphics, /FX\.px = cur\.surfaceRelief \| 0;\s*syncBumpMapping\(\)/);
assert.match(raft, /islandPbrTexture\(profile,'height'/);
assert.match(raft, /terrainTextureData\(biome,channel/);
assert.match(raft, /raftGeneratedBumpMap=height/);
assert.match(startup, /pbr-core\.js\?v=f1147-advanced-bump-mapping/);
assert.match(startup, /graphics\.js\?v=f1175-mali-gpu-optimization/);
assert.match(startup, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/);
assert.match(pkg.scripts.test, /raft-bump-mapping\.test\.js/);
console.log('raft-bump-mapping: deterministic PBR/terrain height maps, per-material bump strength, setting toggle and authored-map restoration PASS');
