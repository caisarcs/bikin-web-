'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I = require('../game/raft/js/island-world-core.js');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');

assert.equal(typeof I.dockClearance, 'function');
assert.equal(typeof I.dockingProgress, 'function');
for (let i = 0; i < 16; i++) {
  const shoreline = I.coastRadius(i, Math.PI / 2) * .985;
  const clearance = I.dockClearance(i, 0, 8);
  assert.ok(Number.isFinite(clearance) && clearance > 0 && Math.abs(clearance - (shoreline + 8)) < 2, `island ${i} straight-on clearance follows generated shore`);
  assert.ok(Math.abs(I.dockingProgress(i, 0, 8) - (I.allIslands()[i].distance - clearance)) < 1e-8, `island ${i} dock coordinate matches generated shore`);
  const lateral = shoreline * .35;
  const diagonal = I.dockClearance(i, lateral, 8);
  const shoreZ = diagonal - 8, shoreAngle = Math.atan2(shoreZ, lateral);
  assert.ok(Number.isFinite(diagonal) && Math.abs(Math.hypot(lateral, shoreZ) - I.coastRadius(i, shoreAngle) * .985) < 2, `island ${i} diagonal approach follows generated coastline`);
  assert.equal(I.dockClearance(i, I.radii()[i] * 1.1, 8), null, `island ${i} is not a blocker outside its footprint`);
}
assert.match(source, /indices\.push\(0,ringRows\[0\]\[\(side\+1\)%segments\],ringRows\[0\]\[side\]\)/, 'surface triangle winding faces upward');
assert.match(source, /indices\.push\(a,b,c,b,d,c\)/, 'surface ring winding faces upward');
assert.match(source, /nz=IWC\.coastRadius\(i,Math\.PI\/2\)\*\.78/, 'island discovery marker follows generated beach contour');
assert.match(source, /const nextIslandBlocker=\(\)=>/, 'all undiscovered islands are checked as route blockers');
assert.match(source, /SG\.D>blocker\.progress\+\.5/, 'old saves are corrected before the raft enters land');
assert.match(source, /Math\.min\(blocker\.progress,nextD\)/, 'raft forward travel clamps to beach docking progress while preserving lateral steering');
assert.match(source, /g\.frustumCulled=false;surface\.frustumCulled=false;cliffs\.frustumCulled=false/);
assert.match(source, /side:T\.DoubleSide/);
console.log('raft-island-docking-regression: PASS (16 islands, shoreline blockers, recovery clamp and mountain visibility)');
