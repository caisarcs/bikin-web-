/* F11.68 — deterministic visual targets for the sailing hull, rudder, wheel and sail. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  const normalize = value => {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return ((n + Math.PI) % TAU + TAU) % TAU - Math.PI;
  };
  const angleDelta = (from, to) => normalize(to - from);

  function computeVisualState(state = {}, wind = {}, time = 0, speed = 0) {
    const heading = normalize(state.heading);
    const rudder = clamp(state.rudder, -1, 1);
    const trim = clamp(state.trim, 0, 1);
    const windDirection = normalize(wind.direction);
    const windSpeed = clamp(wind.speed, 0, 12);
    const vesselSpeed = clamp(speed, 0, 18);
    const relativeWind = angleDelta(heading, windDirection);
    const side = Math.sign(relativeWind);
    const sailYaw = side === 0 ? 0 : -side * Math.min(1.15, Math.abs(relativeWind) * 0.68) * trim;
    const flexAmplitude = Math.min(0.055, windSpeed * 0.006) * (0.22 + trim * 0.78);
    const safeTime = Number.isFinite(time) ? time : 0;

    return Object.freeze({
      headingYaw: heading === 0 ? 0 : -heading,
      rudderYaw: clamp(rudder * 0.58, -0.58, 0.58),
      sailYaw,
      sailFlex: Math.sin(safeTime * (2.1 + windSpeed * 0.24)) * flexAmplitude,
      helmRate: rudder === 0 ? 0 : -rudder * (1.25 + vesselSpeed * 0.095),
      wakeStrength: clamp(vesselSpeed / 12, 0, 1),
      relativeWind,
      trim
    });
  }

  const api = Object.freeze({ clamp, normalize, angleDelta, computeVisualState });
  root.RAFT_VESSEL_VISUAL_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
