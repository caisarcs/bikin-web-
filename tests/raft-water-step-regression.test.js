'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const startup = fs.readFileSync(path.join(__dirname, '../game/raft/js/startup-auth.js'), 'utf8');

// Water-state and ground-state variables must both be available to the shark update
// later in step(); this guards against the old block-scoped `g2` ReferenceError.
assert.match(source, /const wy=wh\(P\.p\.x,P\.p\.z,tm\),inW=!adminFlying&&!drivingBoat&&P\.p\.y<wy-\.15;let groundAtPlayer=null;/);
assert.match(source, /groundAtPlayer=ground\(P\.p\.x,P\.p\.z,P\.p\.y\)/);
assert.match(source, /canSharkChase\?\.\(inW,groundAtPlayer!=null,sd,DF\.ch\)/);
assert.doesNotMatch(source, /chase=inW&&!g2/);
assert.ok(startup.indexOf("'./js/hazard-core.js'") < startup.indexOf("'./js/raft.js?v=f1144-glb-worldspace-tree-pbr-atmo-gpu-particles'"), 'hazard-core must load before the gameplay loop');
console.log('raft-water-step-regression: scope air/tanah, kondisi hiu, dan urutan modul lulus');
