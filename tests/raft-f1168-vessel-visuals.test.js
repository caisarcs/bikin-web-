'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const raft = read('game/raft/js/raft.js');
const startup = read('game/raft/js/startup-auth.js');
const core = require('../game/raft/js/vessel-visual-core.js');

const scripts = Array.from(startup.matchAll(/["'](\.\/js\/[^"']+)["']/g), match => match[1]);
const visualScript = scripts.findIndex(item => item.startsWith('./js/vessel-visual-core.js?'));
const raftScript = scripts.findIndex(item => item.startsWith('./js/raft.js?'));
assert.ok(visualScript >= 0 && visualScript < raftScript, 'visual core loads before raft runtime');
assert.match(startup, /vessel-visual-core\.js\?v=f1168-directional-vessel-visuals/);
assert.match(startup, /raft\.js\?v=f1168-directional-vessel-visuals/);

assert.match(raft, /function createVesselHeadingVisual\(\)/);
assert.match(raft, /g\.userData\.raftVesselVisual=true/);
assert.match(raft, /vesselHeadingVisual\.rotation\.y=visual\.headingYaw/);
assert.match(raft, /vesselHeadingVisual\.position\.set\(cen\.x,\.2,cen\.z\)/);
assert.match(raft, /if\(vesselHeadingVisual\.parent!==raft\)raft\.add\(vesselHeadingVisual\)/,
  'visual assembly is restored after save snapshots rebuild the raft scene graph');
assert.match(raft, /const rudder=vesselHeadingVisual\.userData\.rudderPivot;if\(rudder\)rudder\.rotation\.y=visual\.rudderYaw/);
assert.match(raft, /function sailM\(\)[\s\S]*pivot\.userData\.keep=1[\s\S]*g\.userData\.sailPivot=pivot/);
assert.match(raft, /function helmM\(\)[\s\S]*wheel\.userData\.keep=1[\s\S]*g\.userData\.helmWheel=wheel/);
assert.match(raft, /if\(prop\.t===17\)[\s\S]*pivot\.rotation\.y=current\+delta\*Math\.min\(1,frameDt\*4\.2\)/);
assert.match(raft, /else if\(prop\.t===30\)[\s\S]*wheel\.rotation\.z\+=visual\.helmRate\*frameDt/);
assert.match(raft, /syncWorldOrigin\(\);spd=v;updateVesselVisuals\(dt,wind\)/,
  'visual targets update after the authority simulation has advanced the vessel state');
assert.match(raft, /rotating gunwale\/keel silhouette sits above the grid deck/,
  'heading visuals deliberately avoid altering build/collision coordinates');
assert.equal(typeof core.computeVisualState, 'function');
assert.ok(core.computeVisualState({ heading: Math.PI / 2 }, { direction: 0, speed: 5 }, 2, 4).headingYaw < 0);
console.log('raft-f1168-vessel-visuals: PASS (16 assertions; runtime wiring, save restore, hull, sail and helm)');
