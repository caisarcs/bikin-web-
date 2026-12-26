'use strict';
const assert = require('node:assert/strict');
const Hazard = require('../game/raft/js/hazard-core.js');
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:1,z:0,type:'poison'}), true);
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:1.21,z:0,type:'poison'}), false);
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:0,z:0,type:'flower'}), false);
assert.equal(Hazard.touchesPoisonPlant({x:0,z:0},{x:0,z:0,type:'poison'},0), true);
assert.equal(Hazard.touchesPoisonPlant({x:NaN,z:0},{x:0,z:0,type:'poison'}), false);

assert.equal(Hazard.canSharkChase(true, false, 3, 10), true, 'pemain yang berenang di air dapat dikejar hiu');
assert.equal(Hazard.canSharkChase(true, true, 3, 10), false, 'pemain di atas permukaan tidak dikejar');
assert.equal(Hazard.canSharkChase(false, false, 3, 10), false, 'pemain di luar air tidak dikejar');
assert.equal(Hazard.canSharkChase(true, false, 10, 10), false, 'jarak di batas jangkauan tidak dihitung dekat');
assert.equal(Hazard.canSharkChase(true, false, NaN, 10), false, 'jarak tidak valid ditolak');
assert.equal(Hazard.canSharkChase(true, false, 3, Infinity), false, 'jangkauan tidak valid ditolak');
console.log('hazard-core: tanaman beracun dan aman, koordinat, serta pengejaran hiu di air lulus');
