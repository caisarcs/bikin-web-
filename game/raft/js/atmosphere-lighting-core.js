/* RAFT atmosphere-lighting-core: deterministic, renderer-independent atmosphere controls.
   Returns bounded values for the existing sky shader and dynamic light rig. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RAFT_ATMOSPHERE_LIGHTING = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
  const smooth = (a, b, x) => { const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1); return t * t * (3 - 2 * t); };
  const bell = (x, center, width) => Math.exp(-Math.pow((x - center) / Math.max(.001, width), 2));

  function evaluate(input) {
    const p = input && typeof input === 'object' ? input : {};
    const elevation = clamp(p.sunElevation, -1, 1);
    const clouds = clamp(p.cloudCoverage, 0, 1);
    const rain = clamp(p.rain, 0, 1);
    const fog = clamp(p.fog, 0, .002);
    const coarse = !!p.coarse;
    const daylight = smooth(-.12, .34, elevation);
    const twilight = bell(elevation, .035, .19);
    const cloudBreaks = smooth(.12, .43, clouds) * (1 - smooth(.78, .98, clouds));
    const weatherHaze = clamp(fog * 780, 0, .62);

    // Expensive-looking light shafts are shader-only and disabled on coarse/touch devices.
    const shafts = coarse ? 0 : clamp(
      twilight * .72 + daylight * .18,
      0, 1
    ) * cloudBreaks * (1 - rain * .72);
    const horizonHaze = clamp(.055 + twilight * .16 + clouds * .10 + rain * .09 + weatherHaze, 0, .78);
    const mieStrength = clamp(.82 + twilight * .42 + rain * .22 + weatherHaze * .24, .75, 1.55);
    const sunEnergy = clamp(1 - clouds * .075 - rain * .055, .82, 1);
    const ambientEnergy = clamp(1 + clouds * .075 + rain * .045 - daylight * .025, .94, 1.14);
    const warmth = clamp(twilight * (.72 + clouds * .16) + rain * .045, 0, 1);

    return Object.freeze({ daylight, twilight, shafts, horizonHaze, mieStrength, sunEnergy, ambientEnergy, warmth });
  }

  return Object.freeze({ evaluate, clamp, smooth });
});
