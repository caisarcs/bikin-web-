/* F12.10 — pure helpers for the admin island showcase/diagnostics. */
(function (root, factory) {
  'use strict';
  const api = factory();
  root.RAFT_ISLAND_TEST_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function selectUnique(rows, count = 8, random = Math.random) {
    if (!Array.isArray(rows) || !Number.isSafeInteger(count) || count < 1 || typeof random !== 'function') return [];
    const unique = new Map();
    for (const row of rows) {
      const id = row && (Number.isSafeInteger(row.id) ? row.id : Number.isSafeInteger(row.index) ? row.index : null);
      if (id !== null && !unique.has(id)) unique.set(id, row);
    }
    const shuffled = Array.from(unique.values());
    for (let i = shuffled.length - 1; i > 0; i--) {
      const sample = Number(random());
      const j = Math.max(0, Math.min(i, Math.floor((Number.isFinite(sample) ? sample : 0) * (i + 1))));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, count);
  }

  function orbitPose(radius, progress, phase = 0) {
    const r = Number.isFinite(radius) ? Math.max(8, radius) : 40;
    const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
    const a = p * Math.PI * 2 + (Number.isFinite(phase) ? phase : 0);
    return Object.freeze({
      angle: a,
      radius: r * (2.45 + Math.sin(a * 2) * .08),
      height: r * (1.62 + Math.sin(a * 1.5) * .08),
      x: Math.cos(a) * r * (2.45 + Math.sin(a * 2) * .08),
      z: Math.sin(a) * r * (2.45 + Math.sin(a * 2) * .08),
      lookY: r * .16
    });
  }

  function summarize(checks) {
    const result = { pass: 0, warning: 0, fail: 0, total: 0 };
    for (const row of Array.isArray(checks) ? checks : []) {
      const status = String(row && row.status || '').toUpperCase();
      if (status === 'PASS') result.pass++;
      else if (status === 'FAIL') result.fail++;
      else result.warning++;
      result.total++;
    }
    return Object.freeze(result);
  }

  return Object.freeze({ selectUnique, orbitPose, summarize });
});
