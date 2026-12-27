'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../game/raft/index.html'), 'utf8');

// Water-state and ground-state variables must both be available to the shark update
// later in step(); this guards against the old block-scoped `g2` ReferenceError.
assert.match(source, /const wy=wh\(P\.p\.x,P\.p\.z,tm\),swimUp=ctl&&!!\(K\.Space\|\|jump\),swimDown=ctl&&!!\(K\.ControlLeft\|\|K\.ControlRight\|\|dive\),inW=/);
assert.match(source, /RAFT_SWIM_CORE\.inWater\(P\.p\.y,wy,swimUp\)/, 'swimming contact allows controlled ascent and depth');
assert.match(source, /RAFT_SWIM_CORE\.stepDepth\(swimDepth,axis,dt\)/, 'vertical inputs update the swimmer depth');
assert.match(source, /targetY=window\.RAFT_SWIM_CORE\?RAFT_SWIM_CORE\.targetY\(wy,swimDepth\)/, 'buoyancy follows the controlled depth instead of a fixed surface');
assert.match(source, /groundAtPlayer=ground\(P\.p\.x,P\.p\.z,P\.p\.y\)/);
assert.match(source, /canSharkChase\?\.\(inW,groundAtPlayer!=null,sd,DF\.ch\)/);
assert.doesNotMatch(source, /chase=inW&&!g2/);
assert.ok(html.indexOf('./js/hazard-core.js') < html.indexOf('./js/raft.js'), 'hazard-core must load before the gameplay loop');
assert.ok(html.indexOf('./js/swim-control-core.js') < html.indexOf('./js/raft.js'), 'swim controls must load before the gameplay loop');
assert.match(html, /id=\"bDive\"/, 'mobile UI exposes a dedicated dive button');
assert.match(html, /id=\"joyBase\"/, 'mobile UI contains a visible analog base');
console.log('raft-water-step-regression: scope air/tanah, kondisi hiu, dan urutan modul lulus');
