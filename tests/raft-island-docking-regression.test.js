'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I = require('../game/raft/js/island-world-core.js');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');

assert.equal(typeof I.dockClearance, 'function');
assert.equal(typeof I.dockingProgress, 'function');
for (let i = 0; i < 16; i++) {
  const radius = I.radii()[i] * .985;
  const clearance = I.dockClearance(i, 0, 8);
  assert.ok(Math.abs(clearance - (radius + 8)) < 1e-8, `island ${i} straight-on clearance uses shoreline radius and buffer`);
  assert.ok(Math.abs(I.dockingProgress(i, 0, 8) - (I.allIslands()[i].distance - radius - 8)) < 1e-8, `island ${i} dock coordinate matches shore line`);
  const lateral = radius * .5;
  const diagonal = I.dockClearance(i, lateral, 8);
  assert.ok(Math.abs(diagonal - (Math.sqrt(radius * radius - lateral * lateral) + 8)) < 1e-8, `island ${i} diagonal approach clearance is correct`);
  assert.equal(I.dockClearance(i, radius, 8), null, `island ${i} is not a blocker outside its footprint`);
}
assert.match(source, /indices\.push\(0,ringRows\[0\]\[\(side\+1\)%segments\],ringRows\[0\]\[side\]\)/, 'surface triangle winding faces upward');
assert.match(source, /indices\.push\(a,b,c,b,d,c\)/, 'surface ring winding faces upward');
assert.match(source, /nz=R\*\.95/, 'island discovery marker is placed near beach');
assert.match(source, /const nextIslandBlocker=\(\)=>/, 'all undiscovered islands are checked as route blockers');
assert.match(source, /SG\.D>blocker\.progress\+\.5/, 'old saves are corrected before the raft enters land');
assert.match(source, /Math\.min\(blocker\.progress,SG\.D\+v\*dt\)/, 'raft travel clamps to beach docking progress');
assert.match(source, /g\.frustumCulled=false;surface\.frustumCulled=false;cliffs\.frustumCulled=false/);
assert.match(source, /side:T\.DoubleSide/);
console.log('raft-island-docking-regression: PASS (16 islands, shoreline blockers, recovery clamp and mountain visibility)');
