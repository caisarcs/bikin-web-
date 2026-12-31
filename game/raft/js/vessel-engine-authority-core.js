/* F11.71 — server-authoritative vessel engine fuel and travel envelope. */
'use strict';
const Navigation = require('./vessel-navigation-core.js');

const FUEL_CAPACITY = 7200;
const REFUEL_AMOUNT = 80;
const REFUEL_ITEM_COST = 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

function engineProp(snapshot) {
  return Array.isArray(snapshot?.props) ? snapshot.props.find(prop => prop && prop.t === 26) || null : null;
}
function engineFuel(snapshot) {
  const prop = engineProp(snapshot);
  return prop && Number.isFinite(prop.fuel) ? clamp(prop.fuel, 0, FUEL_CAPACITY) : 0;
}
function evaluateUpdate(previous, next, elapsedMs, snapshot) {
  if (!previous || !next || !Number.isFinite(previous.X) || !Number.isFinite(previous.D)
    || !Number.isFinite(next.X) || !Number.isFinite(next.D) || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return Object.freeze({ ok: false, reason: 'invalid-update' });
  }
  const elapsedSeconds = clamp(elapsedMs / 1000, 0.05, 1.5);
  const props = Array.isArray(snapshot?.props) ? snapshot.props : [];
  const sails = Math.floor(clamp(props.filter(prop => prop && prop.t === 17).length, 0, 8));
  const anchorInstalled = props.some(prop => prop && prop.t === 18);
  const engine = engineProp(snapshot);
  const fuelBefore = engine ? engineFuel(snapshot) : 0;
  const throttle = clamp(next.th, 0, 1);
  const trim = clamp(next.tr, 0, 1);
  const heading = Number.isFinite(next.H) ? next.H : (Number.isFinite(previous.H) ? previous.H : 0);
  const wind = Navigation.sampleWind(previous.X, -previous.D);
  const sail = Navigation.sailPerformance(heading, trim, wind);
  const requestedFuel = elapsedSeconds * throttle;
  const fuelFraction = requestedFuel > 0 ? clamp(fuelBefore / requestedFuel, 0, 1) : 1;
  const engineSpeed = fuelBefore > 0 ? 7 * throttle * fuelFraction : 0;
  const maxSpeed = anchorInstalled ? 0 : clamp(.35 + sails * 2.6 * sail.power + engineSpeed, 0, Navigation.MAX_SPEED);
  const distance = Math.hypot(next.X - previous.X, next.D - previous.D);
  const tolerance = anchorInstalled ? .25 : .75;
  const maxDistance = maxSpeed * elapsedSeconds + tolerance;
  if (distance > maxDistance) return Object.freeze({ ok: false, reason: 'travel-envelope', distance, maxDistance, fuelBefore });

  const moved = distance > .001;
  const fuelUsed = !!engine && !anchorInstalled && moved && throttle > 0 && fuelBefore > 0
    ? Math.min(fuelBefore, requestedFuel) : 0;
  return Object.freeze({ ok: true, distance, maxDistance, elapsedSeconds, throttle, fuelBefore, fuelUsed,
    fuelAfter: Math.max(0, fuelBefore - fuelUsed), engineId: engine ? `${engine.t}:${Number(engine.level) || 0}:${Number(engine.x).toFixed(3)}:${Number(engine.z).toFixed(3)}` : null,
    anchorInstalled, moved });
}

module.exports = Object.freeze({ FUEL_CAPACITY, REFUEL_AMOUNT, REFUEL_ITEM_COST, engineProp, engineFuel, evaluateUpdate });
