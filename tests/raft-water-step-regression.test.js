'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');

// Water-state and ground-state variables must both be available to the shark update
// later in step(); this guards against the old block-scoped `g2` ReferenceError.
assert.match(source, /const wy=wh\(P\.p\.x,P\.p\.z,tm\),inW=!drivingBoat&&P\.p\.y<wy-\.15;let groundAtPlayer=null;/);
assert.match(source, /groundAtPlayer=ground\(P\.p\.x,P\.p\.z,P\.p\.y\)/);
assert.match(source, /canSharkChase\?\.\(inW,groundAtPlayer!=null,sd,DF\.ch\)/);
assert.doesNotMatch(source, /chase=inW&&!g2/);
assert.ok(html.indexOf('./js/hazard-core.js') < html.indexOf('./js/raft.js'), 'hazard-core must load before the gameplay loop');
console.log('raft-water-step-regression: scope air/tanah, kondisi hiu, dan urutan modul lulus');
