'use strict';
const assert=require('assert');
const noise=require('../game/raft/js/procedural-noise-core.js');
assert.strictEqual(noise.version,'1.0.0');
for(const fn of ['valueNoise','gradientNoise','fbm','ridged','worley']) {
 const a=noise[fn](12.34,-5.67,1234), b=noise[fn](12.34,-5.67,1234);
 assert(Number.isFinite(a)); assert.strictEqual(a,b);
}
for(const biome of Object.keys(noise.BIOMES)) {
 const a=noise.sample(123,-456,987,biome);
 assert(Number.isFinite(a.height)); assert(a.density>=0&&a.density<=1);
}
const IslandWorld=require('../game/raft/js/island-world-core.js');
for(let i=0;i<5;i++){
 const a=IslandWorld.treeLayout(i,12345),b=IslandWorld.treeLayout(i,12345);
 assert.deepStrictEqual(a,b);
 assert(a.length>0);
 const flora=IslandWorld.floraLayout(i,12345);
 assert(flora.length>0);
 for(const row of a) assert(Number.isFinite(row.groundY));
}
console.log('PASS procedural noise deterministic + 9 biomes + 5 island tree/flora layouts');
