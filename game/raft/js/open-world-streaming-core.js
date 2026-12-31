/* F11.50 — Open-world island streaming scheduler.
 * Keeps the update queue, load budget and unload policy outside raft.js.
 * Rendering stays injected through callbacks, keeping this module engine-agnostic.
 */
(function (root) {
  'use strict';

  function create(options = {}) {
    const world = options.world;
    if (!world || typeof world.nearbyInfiniteIslands !== 'function' || typeof world.getIsland !== 'function') {
      throw new TypeError('OpenWorldStreaming membutuhkan world core yang valid.');
    }
    const getCenter = typeof options.getCenter === 'function' ? options.getCenter : () => ({ x: 0, d: 0 });
    const getLoaded = typeof options.getLoaded === 'function' ? options.getLoaded : () => [];
    const isLoaded = typeof options.isLoaded === 'function' ? options.isLoaded : () => false;
    const createIsland = typeof options.createIsland === 'function' ? options.createIsland : () => {};
    const disposeIsland = typeof options.disposeIsland === 'function' ? options.disposeIsland : () => {};
    const onError = typeof options.onError === 'function' ? options.onError : (error, id) => {
      if (root.console && typeof root.console.error === 'function') root.console.error('[RAFT open-world stream]', id, error);
    };
    let intervalMs = Number.isFinite(options.intervalMs) ? Math.max(100, options.intervalMs) : 850;
    const rangeX = Number.isFinite(options.rangeX) ? Math.max(0, options.rangeX) : 5200;
    const rangeD = Number.isFinite(options.rangeD) ? Math.max(0, options.rangeD) : 5800;
    const maxKeepDistance = Number.isFinite(options.maxKeepDistance) ? Math.max(100, options.maxKeepDistance) : 9000;
    let maxLoaded = Number.isFinite(options.maxLoaded) ? Math.max(1, Math.floor(options.maxLoaded)) : 40;
    let maxAddPerTick = Number.isFinite(options.maxAddPerTick) ? Math.max(1, Math.floor(options.maxAddPerTick)) : 1;
    const seed = Number.isSafeInteger(options.seed) ? options.seed : world.DEFAULT_SEED;
    let lastTick = -Infinity;
    let queue = [];
    let queued = new Set();
    let created = 0;
    let disposed = 0;
    let failures = 0;

    function distanceTo(info, center) {
      return Math.hypot(info.x - center.x, info.distance - center.d);
    }

    function trimQueue(wantedSet) {
      queue = queue.filter(id => wantedSet.has(id) && !isLoaded(id));
      queued = new Set(queue);
    }

    function update(now = Date.now()) {
      const tick = Number.isFinite(now) ? now : Date.now();
      if (tick - lastTick < intervalMs) return { skipped: true, queued: queue.length, created: 0, disposed: 0 };
      lastTick = tick;
      const center = getCenter() || {};
      const x = Number(center.x), d = Number(center.d);
      if (!Number.isFinite(x) || !Number.isFinite(d)) return { skipped: true, reason: 'invalid-center', queued: queue.length, created: 0, disposed: 0 };

      const wanted = world.nearbyInfiniteIslands(x, d, rangeX, rangeD, seed);
      const wantedSet = new Set(wanted);
      trimQueue(wantedSet);
      for (const id of wanted) {
        if (!isLoaded(id) && !queued.has(id)) {
          queued.add(id);
          queue.push(id);
        }
      }
      queue.sort((a, b) => {
        const A = world.getIsland(a), B = world.getIsland(b);
        return distanceTo(A, center) - distanceTo(B, center);
      });

      let createdNow = 0, disposedNow = 0;
      for (let n = 0; n < maxAddPerTick && queue.length; n++) {
        const id = queue.shift();
        queued.delete(id);
        const info = world.getIsland(id);
        if (!info || !info.infinite || isLoaded(id)) continue;
        try {
          createIsland(id, info);
          created++; createdNow++;
        } catch (error) {
          failures++;
          onError(error, id);
        }
      }

      const loaded = Array.from(getLoaded() || []);
      for (const island of loaded) {
        if (!island || !island.infinite) continue;
        const info = world.getIsland(island.index);
        if (!info || distanceTo(info, center) > maxKeepDistance) {
          try { disposeIsland(island.index); disposed++; disposedNow++; }
          catch (error) { onError(error, island.index); }
        }
      }

      const current = Array.from(getLoaded() || []);
      if (current.length > maxLoaded) {
        const farthest = current.filter(island => island && island.infinite).sort((a, b) => {
          const A = world.getIsland(a.index), B = world.getIsland(b.index);
          return distanceTo(B, center) - distanceTo(A, center);
        });
        while (current.length > maxLoaded && farthest.length) {
          const island = farthest.shift();
          if (disposeIsland(island.index)) { current.pop(); disposed++; disposedNow++; }
          else break;
        }
      }
      return { skipped: false, wanted: wanted.length, queued: queue.length, created: createdNow, disposed: disposedNow };
    }

    function setBudget(next = {}) {
      if (Number.isFinite(next.intervalMs)) intervalMs = Math.max(250, Math.min(5000, Math.round(next.intervalMs)));
      if (Number.isFinite(next.maxLoaded)) maxLoaded = Math.max(8, Math.min(64, Math.floor(next.maxLoaded)));
      if (Number.isFinite(next.maxAddPerTick)) maxAddPerTick = Math.max(1, Math.min(3, Math.floor(next.maxAddPerTick)));
      return budgetState();
    }
    function budgetState() { return Object.freeze({ intervalMs, maxLoaded, maxAddPerTick }); }
    function reset() { queue = []; queued.clear(); lastTick = -Infinity; }
    return Object.freeze({ update, reset, setBudget, budgetState, get queuedCount() { return queue.length; },
      get totals() { return Object.freeze({ created, disposed, failures }); } });
  }

  const api = Object.freeze({ create });
  root.RAFT_OPEN_WORLD_STREAMING = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
