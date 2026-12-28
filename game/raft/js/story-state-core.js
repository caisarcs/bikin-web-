/* Normalisation and merging for the complete 16-island story/exploration state. */
(function (root) {
  'use strict';

  const MAX_DISTANCE = 1e7;
  const MAX_COURSE = 48;

  function finite(value, fallback = 0) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  }

  function normalise(source, islandCount = 16) {
    const input = source && typeof source === 'object' && !Array.isArray(source) ? source : {};
    const count = Math.max(1, Math.min(64, Number.isInteger(islandCount) ? islandCount : 16));
    const discovered = Array.isArray(input.r) ? input.r : [];
    const caches = Array.isArray(input.e) ? input.e : [];
    const cuts = Array.isArray(input.cut) ? input.cut : [];
    const r = Array.from({ length: count }, (_, i) => discovered[i] === true || discovered[i] === 1 ? 1 : 0);
    const e = Array.from({ length: count * 3 }, (_, i) => caches[i] === true || caches[i] === 1 ? 1 : 0);
    const cutSet = new Set();
    for (const key of cuts) {
      if (typeof key !== 'string' || !/^(?:[0-9]|[1-5][0-9]):(?:[0-9]|[1-9][0-9])$/.test(key)) continue;
      const [island, tree] = key.split(':').map(Number);
      if (island < count && tree < 8 + island % 5) cutSet.add(key);
      if (cutSet.size >= count * 12) break;
    }
    const D = Math.max(0, Math.min(MAX_DISTANCE, finite(input.D)));
    const i = Math.max(0, Math.min(8, Number.isInteger(input.i) ? input.i : 0));
    const X = Math.max(-MAX_COURSE, Math.min(MAX_COURSE, finite(input.X)));
    return { D, i, r, cut: [...cutSet], e, X };
  }

  function merge(current, incoming, islandCount = 16) {
    const base = normalise(current, islandCount);
    const next = normalise(incoming, islandCount);
    const r = base.r.map((value, index) => value || next.r[index] ? 1 : 0);
    const e = base.e.map((value, index) => value || next.e[index] ? 1 : 0);
    const cut = [...new Set([...base.cut, ...next.cut])].slice(0, Math.min(192, islandCount * 12));
    return {
      D: Math.max(base.D, next.D),
      i: Math.max(base.i, next.i),
      r,
      cut,
      e,
      // Course steering is owned by the host; caller chooses whether incoming course is trusted.
      X: next.X
    };
  }

  const api = Object.freeze({ normalise, merge, MAX_DISTANCE, MAX_COURSE });
  root.RAFT_STORY_CORE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
