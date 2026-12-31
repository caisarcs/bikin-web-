'use strict';
const assert = require('node:assert/strict');
const Engine = require('../game/raft/js/vessel-engine-authority-core.js');
const Security = require('../game/raft/js/multiplayer-security-core.js');

const makeWorld = ({ fuel = 20, sails = 0, anchor = false } = {}) => ({ props: [
  { t: 26, level: 0, x: 0, z: 0, fuel },
  ...Array.from({ length: sails }, (_, i) => ({ t: 17, level: 0, x: i + 1, z: 0 })),
  ...(anchor ? [{ t: 18, level: 0, x: -1, z: 0 }] : [])
] });
const previous = { X: 0, D: 0, H: 0, rd: 0, tr: .5, th: .5 };
const next = { ...previous, X: .4 };
const valid = Engine.evaluateUpdate(previous, next, 350, makeWorld());
assert.equal(valid.ok, true, 'valid low-speed host movement passes');
assert.ok(valid.fuelUsed > 0 && valid.fuelUsed <= .2, 'fuel usage is derived from elapsed time and throttle');
assert.ok(valid.fuelAfter < valid.fuelBefore, 'fuel after acceptance decreases');
const idle = Engine.evaluateUpdate(previous, previous, 350, makeWorld());
assert.equal(idle.fuelUsed, 0, 'stationary vessel does not spend engine fuel');
const zeroThrottle = Engine.evaluateUpdate(previous, { ...next, th: 0 }, 350, makeWorld());
assert.equal(zeroThrottle.fuelUsed, 0, 'zero throttle does not spend engine fuel');
const emptyTank = Engine.evaluateUpdate(previous, { ...previous, X: 4 }, 500, makeWorld({ fuel: 0 }));
assert.equal(emptyTank.ok, false, 'client cannot use engine acceleration with an empty tank and no sails');
const sailed = Engine.evaluateUpdate(previous, { ...previous, X: 1.5 }, 500, makeWorld({ fuel: 0, sails: 2 }));
assert.equal(sailed.ok, true, 'legitimate sail movement remains available without engine fuel');
const teleport = Engine.evaluateUpdate(previous, { ...previous, X: 100 }, 500, makeWorld());
assert.equal(teleport.ok, false, 'excessive client travel is rejected');
const anchored = Engine.evaluateUpdate(previous, { ...previous, X: .8 }, 500, makeWorld({ fuel: 20, anchor: true }));
assert.equal(anchored.ok, false, 'server-side anchor state blocks vessel movement');
const anchoredStill = Engine.evaluateUpdate(previous, previous, 500, makeWorld({ fuel: 20, anchor: true }));
assert.equal(anchoredStill.fuelUsed, 0, 'anchored vessel does not burn fuel');
const lowFuel = Engine.evaluateUpdate(previous, { ...previous, X: .4, th: 1 }, 500, makeWorld({ fuel: .1 }));
assert.equal(lowFuel.ok, true);
assert.equal(lowFuel.fuelUsed, .1, 'fuel consumption never exceeds server-held remainder');
assert.equal(Engine.engineFuel(makeWorld({ fuel: 55 })), 55);
assert.equal(Engine.engineFuel({ props: [] }), 0);
assert.equal(Engine.FUEL_CAPACITY, 7200);
assert.equal(Engine.REFUEL_AMOUNT, 80);
assert.equal(Engine.REFUEL_ITEM_COST, 2);
assert.equal(Security.validStory({ D: 0, i: 0, r: [], cut: [], X: 0, H: 0, rd: 0, tr: .5, th: .5, fuel: 999999 }), false,
  'client story protocol rejects any injected fuel field');
assert.equal(Security.validStory({ D: 0, i: 0, r: [], cut: [], X: 0, H: 0, rd: 0, tr: .5, th: .5, rv: 2 }), true,
  'existing vessel story protocol remains compatible');

const server = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.js'), 'utf8');
assert.match(server, /VesselSimulation\.step\(world\.s, input, elapsed, world\.w/,
  'server simulates vessel movement and fuel from held navigation input');
assert.match(server, /engine\.fuel\s*=\s*Math\.max\(0, Math\.min\(VesselEngineAuthority\.FUEL_CAPACITY, Number\(result\.fuelAfter\)/,
  'server commits simulated fuel consumption to the canonical engine prop');
assert.match(server, /'refuelEngine'/, 'server routes refuelling through world transactions');
assert.match(server, /VesselCoordinates\.worldToLocal/, 'server projects player position into vessel-local space for rotated-station range validation');
const client = require('node:fs').readFileSync(require('node:path').join(__dirname, '../game/raft/js/raft.js'), 'utf8');
assert.doesNotMatch(client, /if\(mf&&!props\.some\(p=>p\.t===18\)\)\{fT\+=dt;if\(fT>40\)/, 'reserve inventory is not drained in parallel with the authoritative engine tank');
assert.match(client, /Mesin '\+Math\.ceil\(engineFuel\)\+' dtk/, 'engine status displays the authoritative tank remainder rather than reserve inventory');
console.log('raft-f1171-server-authoritative-engine-fuel: PASS (21 assertions; server movement envelope, host throttle, fuel consumption, empty tank, anchor, client tamper rejection)');
