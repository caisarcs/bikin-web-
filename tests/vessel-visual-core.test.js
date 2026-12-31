'use strict';
const assert = require('node:assert/strict');
const visual = require('../game/raft/js/vessel-visual-core.js');

assert.equal(visual.normalize(0), 0);
assert.ok(Math.abs(visual.normalize(Math.PI) + Math.PI) < 1e-12);
assert.ok(Math.abs(visual.normalize(-Math.PI) + Math.PI) < 1e-12);
assert.ok(Math.abs(visual.angleDelta(0, Math.PI / 2) - Math.PI / 2) < 1e-12);
assert.ok(Math.abs(visual.angleDelta(Math.PI * .9, -Math.PI * .9) - Math.PI * .2) < 1e-12);

const calm = visual.computeVisualState({ heading: 0, rudder: 0, trim: .5 }, { direction: 0, speed: 0 }, 0, 0);
assert.equal(calm.headingYaw, 0);
assert.equal(calm.rudderYaw, 0);
assert.equal(calm.sailYaw, 0);
assert.equal(calm.helmRate, 0);
assert.equal(calm.wakeStrength, 0);
assert.equal(calm.trim, .5);

const starboardWind = visual.computeVisualState({ heading: 0, rudder: 0, trim: 1 }, { direction: Math.PI / 2, speed: 7 }, .4, 6);
assert.ok(starboardWind.sailYaw < 0, 'wind from starboard sheets the visual sail to port');
assert.ok(starboardWind.sailFlex > 0, 'cloth flex follows the deterministic wind phase');
assert.ok(starboardWind.wakeStrength > 0 && starboardWind.wakeStrength <= 1);

const lowTrim = visual.computeVisualState({ heading: 0, rudder: 0, trim: .25 }, { direction: Math.PI / 2, speed: 7 }, .4, 6);
assert.ok(Math.abs(lowTrim.sailYaw) < Math.abs(starboardWind.sailYaw));
assert.ok(Math.abs(lowTrim.sailFlex) < Math.abs(starboardWind.sailFlex));

const portWind = visual.computeVisualState({ heading: 0, rudder: 0, trim: 1 }, { direction: -Math.PI / 2, speed: 7 }, .4, 6);
assert.ok(portWind.sailYaw > 0, 'wind from port sheets the visual sail to starboard');

const helmRight = visual.computeVisualState({ heading: .6, rudder: 1, trim: .5 }, { direction: .2, speed: 8 }, 2, 8);
const helmLeft = visual.computeVisualState({ heading: .6, rudder: -1, trim: .5 }, { direction: .2, speed: 8 }, 2, 8);
assert.ok(helmRight.rudderYaw > 0);
assert.ok(helmLeft.rudderYaw < 0);
assert.ok(helmRight.helmRate < 0);
assert.ok(helmLeft.helmRate > 0);
assert.ok(Math.abs(helmRight.helmRate) > 1.25);

const bounded = visual.computeVisualState({ heading: 99, rudder: 12, trim: -2 }, { direction: -99, speed: 100 }, Infinity, 100);
assert.ok(Number.isFinite(bounded.headingYaw));
assert.ok(Number.isFinite(bounded.sailYaw));
assert.ok(Number.isFinite(bounded.sailFlex));
assert.ok(Number.isFinite(bounded.helmRate));
assert.equal(bounded.rudderYaw, .58);
assert.equal(bounded.trim, 0);
assert.equal(bounded.wakeStrength, 1);
assert.equal(visual.clamp(NaN, -1, 1), -1);

console.log('vessel-visual-core: PASS (28 assertions; heading, wind response, trim, rudder, helm and bounds)');
