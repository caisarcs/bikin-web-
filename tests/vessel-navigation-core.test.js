'use strict';
const assert = require('node:assert/strict');
const Vessel = require('../game/raft/js/vessel-navigation-core.js');

assert.equal(Vessel.heading(0), 0);
assert.ok(Math.abs(Vessel.heading(Math.PI * 3) + Math.PI) < 1e-9, 'heading wraps into [-pi, pi)');
assert.equal(Vessel.cleanState({ heading: 0, rudder: 9, trim: -1, throttle: 4 }).rudder, 1);
assert.equal(Vessel.cleanState({ heading: 0, rudder: -9, trim: 4, throttle: -1 }).rudder, -1);
assert.equal(Vessel.cleanState({ heading: 0, rudder: 0, trim: -1, throttle: 1 }).trim, 0);
assert.equal(Vessel.cleanState({ heading: 0, rudder: 0, trim: 1, throttle: 4 }).throttle, 1);

const wind = Vessel.sampleWind(1250, -980);
assert.deepEqual(wind, Vessel.sampleWind(1250, -980), 'wind is deterministic for shared world coordinates');
assert.ok(wind.speed >= 2.2 && wind.speed <= 8.2);
assert.ok(wind.direction >= -Math.PI && wind.direction < Math.PI);

const headwind = { direction: 0, speed: 7 };
const tailwind = { direction: Math.PI, speed: 7 };
const upwind = Vessel.sailPerformance(0, 0, headwind);
const downwind = Vessel.sailPerformance(0, 1, tailwind);
assert.ok(downwind.power > upwind.power, 'tailwind sail power exceeds direct headwind power');
const ideal = Vessel.sailPerformance(0, .5, { direction: Math.PI / 2, speed: 7 });
const poorTrim = Vessel.sailPerformance(0, 0, { direction: Math.PI / 2, speed: 7 });
assert.ok(ideal.power > poorTrim.power, 'trim adjustment improves sail efficiency for a beam reach');

const turning = Vessel.advance({ heading: 0, rudder: 1, trim: .5, throttle: 0 }, .25, tailwind, { sails: 1 });
assert.ok(turning.state.heading > 0, 'starboard rudder turns toward positive world X');
assert.ok(turning.dx > 0, 'positive heading produces positive world X movement');
assert.ok(turning.dd > 0, 'forward heading advances world D');
const reverseHeading = Vessel.advance({ heading: Math.PI, rudder: 0, trim: .5, throttle: 0 }, .25, tailwind, { sails: 0 });
assert.ok(reverseHeading.dd < 0, 'heading south permits negative world D travel');
assert.ok(Math.abs(reverseHeading.dx) < 1e-9, 'due-south heading does not drift sideways due to floating-point noise');

const engine = Vessel.advance({ heading: 0, rudder: 0, trim: .5, throttle: .5 }, .2, headwind, {
  sails: 0, engineAvailable: true, engineFuel: 10
});
assert.equal(engine.engineSpeed, 3.5);
assert.equal(engine.fuelUsed, .1);
const noFuel = Vessel.advance({ heading: 0, rudder: 0, trim: .5, throttle: 1 }, .2, headwind, {
  sails: 0, engineAvailable: true, engineFuel: 0
});
assert.equal(noFuel.engineSpeed, 0);
assert.equal(noFuel.fuelUsed, 0);
const nearlyEmpty = Vessel.advance({ heading: 0, rudder: 0, trim: .5, throttle: 1 }, .2, headwind, {
  sails: 0, engineAvailable: true, engineFuel: .05
});
assert.equal(nearlyEmpty.fuelUsed, .05, 'engine consumes only the fuel remaining');
assert.ok(nearlyEmpty.engineSpeed < 7, 'last fraction of fuel gives only a proportional engine impulse');
const anchored = Vessel.advance({ heading: 0, rudder: 1, trim: .5, throttle: 1 }, .2, tailwind, {
  sails: 2, engineAvailable: true, engineFuel: 10, anchored: true
});
assert.equal(anchored.speed, 0);
assert.equal(anchored.dx, 0);
assert.equal(anchored.dd, 0);
assert.equal(anchored.fuelUsed, 0);
assert.equal(anchored.state.heading, 0, 'rudder cannot rotate a stationary anchored vessel');

assert.ok(Math.abs(Vessel.courseTo(0, 0, 10, 10) - Math.PI / 4) < 1e-9);
assert.deepEqual(Vessel.compass(0), { degrees: 0, label: 'U' });
assert.deepEqual(Vessel.compass(Math.PI / 2), { degrees: 90, label: 'T' });
console.log('vessel-navigation-core: PASS (30 assertions; 360° heading, wind, sail trim, rudder, engine and signed world travel)');
