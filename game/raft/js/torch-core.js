/* Data and deterministic lighting helpers for the craftable raft torch. */
(function (root) {
  'use strict';

  const recipe = Object.freeze({
    id: 'obor',
    n: 'Obor',
    cat: 'Perlengkapan',
    d: 'Obor kayu dengan api kecil yang menerangi area rakit.',
    cost: Object.freeze({ kayu: 3, daun: 2, plastik: 1 })
  });

  const building = Object.freeze({
    n: 'Obor',
    c: Object.freeze({ obor: 1 }),
    modelIndex: 22,
    footprint: Object.freeze({ hx: 0.22, hz: 0.22 })
  });

  function lightIntensity(tod) {
    const value = Number(tod);
    const time = Number.isFinite(value) ? ((value % 1) + 1) % 1 : 0;
    const elevation = Math.sin((time - 0.25) * Math.PI * 2);
    const daylight = Math.max(0, Math.min(1, (elevation + 0.12) / 0.37));
    return 0.25 + (1 - daylight) * 0.95;
  }

  const lightColor = 0xffd27a;
  const flameColor = 0xffbd4f;
  const flameEmissive = 0xff861d;
  const coreColor = 0xffe8a0;
  const coreEmissive = 0xffc34d;
  const visual = Object.freeze({ lightColor, flameColor, flameEmissive, coreColor, coreEmissive });

  const api = Object.freeze({ id: 'obor', recipe, building, lightIntensity, lightColor, visual });
  root.RAFT_TORCH = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
