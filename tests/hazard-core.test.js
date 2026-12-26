'use strict';
const assert = require('node:assert/strict');
const Hazard = require('../game/raft/js/hazard-core.js');
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:1,z:0,type:'poison'}), true);
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:1.21,z:0,type:'poison'}), false);
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:0,z:0,type:'flower'}), false);
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:0,z:0,type:'poison'},0), true);
assert.equal(Hazard.touchesPoisonPlant({x:NaN,z:0},{x:0,z:0,type:'poison'}), false);
console.log('hazard-core: jangkauan tanaman beracun, tanaman aman, dan validasi koordinat lulus');
