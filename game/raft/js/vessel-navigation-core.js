/* F11.67 — deterministic vessel heading, rudder, sail trim, wind and engine model. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const HALF_PI = Math.PI / 2;
  const MAX_SPEED = 18;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  function heading(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return ((n + Math.PI) % TAU + TAU) % TAU - Math.PI;
  }
  function angleDelta(from, to) { return heading(to - from); }
  function cleanState(value = {}) {
    return Object.freeze({
      heading: heading(value.heading),
      rudder: clamp(value.rudder, -1, 1),
      trim: clamp(value.trim, 0, 1),
      throttle: clamp(value.throttle, 0, 1)
    });
  }
  // Smooth deterministic wind field: every client samples the same wind at the same world coordinates.
  // Wind direction is the direction it comes FROM; heading 0 points toward +world-D.
  function sampleWind(worldX = 0, worldD = 0, seed = 0x51A17) {
    const x = Number.isFinite(worldX) ? worldX : 0;
    const d = Number.isFinite(worldD) ? worldD : 0;
    const phase = (Number(seed) >>> 0) * 1e-7;
    const waveA = Math.sin(x * 0.000112 + d * 0.000071 + phase);
    const waveB = Math.cos(d * 0.000094 - x * 0.000053 + phase * 1.7);
    const waveC = Math.sin((x + d) * 0.000041 - phase * 0.6);
    const direction = heading(1.08 + waveA * 0.72 + waveB * 0.38 + waveC * 0.16);
    const speed = clamp(5.3 + waveB * 1.45 + waveC * 0.85, 2.2, 8.2);
    return Object.freeze({ direction, speed });
  }
  function sailPerformance(headingValue, trimValue, windValue) {
    const wind = windValue && Number.isFinite(windValue.direction) && Number.isFinite(windValue.speed)
      ? windValue : sampleWind();
    const relativeAngle = Math.abs(angleDelta(heading(headingValue), wind.direction));
    const idealTrim = clamp(relativeAngle / Math.PI, 0, 1);
    const trim = clamp(trimValue, 0, 1);
    const trimEfficiency = clamp(1 - Math.abs(trim - idealTrim) * 0.72, 0.28, 1);
    const pointOfSail = 0.16 + 0.84 * Math.sin(relativeAngle / 2);
    const windStrength = clamp(wind.speed / 7, 0.2, 1.25);
    return Object.freeze({ relativeAngle, idealTrim, trimEfficiency, power: pointOfSail * trimEfficiency * windStrength });
  }
  function courseTo(fromX, fromD, targetX, targetD) {
    const dx = Number(targetX) - Number(fromX), dd = Number(targetD) - Number(fromD);
    if (![dx, dd].every(Number.isFinite) || Math.hypot(dx, dd) < 1e-9) return 0;
    return heading(Math.atan2(dx, dd));
  }
  function advance(rawState, deltaSeconds, windValue, options = {}) {
    const state = cleanState(rawState);
    const dt = clamp(deltaSeconds, 0, 0.25);
    const sails = Math.floor(clamp(options.sails, 0, 8));
    const engineFuel = Math.max(0, Number(options.engineFuel) || 0);
    const engineAvailable = options.engineAvailable === true && engineFuel > 0;
    const anchored = options.anchored === true;
    const wind = windValue && Number.isFinite(windValue.direction) && Number.isFinite(windValue.speed)
      ? windValue : sampleWind(options.worldX, options.worldD);
    const windDrive = sailPerformance(state.heading, state.trim, wind);
    const sailSpeed = sails * 2.6 * windDrive.power;
    const requestedFuel = dt * state.throttle;
    const engineFuelFraction = requestedFuel > 0 ? clamp(engineFuel / requestedFuel, 0, 1) : 1;
    const engineSpeed = engineAvailable ? 7 * state.throttle * engineFuelFraction : 0;
    const speed = anchored ? 0 : clamp(0.35 + sailSpeed + engineSpeed, 0, MAX_SPEED);
    const turnRate = speed <= 0.01 ? 0 : 0.14 + Math.min(speed, 14) / 14 * 0.42;
    const nextHeading = heading(state.heading + state.rudder * turnRate * dt);
    const dx = anchored ? 0 : Math.sin(nextHeading) * speed * dt;
    const dd = anchored ? 0 : Math.cos(nextHeading) * speed * dt;
    const fuelUsed = !anchored && engineAvailable ? Math.min(engineFuel, requestedFuel) : 0;
    return Object.freeze({
      state: cleanState({ ...state, heading: nextHeading }),
      speed, dx, dd, fuelUsed,
      wind: Object.freeze({ direction: wind.direction, speed: wind.speed }),
      sail: windDrive,
      engineSpeed
    });
  }
  function compass(headingValue) {
    const degrees = ((heading(headingValue) * 180 / Math.PI) % 360 + 360) % 360;
    const names = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
    return Object.freeze({ degrees, label: names[Math.round(degrees / 45) % 8] });
  }
  const api = Object.freeze({ TAU, MAX_SPEED, clamp, heading, angleDelta, cleanState, sampleWind, sailPerformance, courseTo, advance, compass });
  root.RAFT_VESSEL_NAV = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
