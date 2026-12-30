/* RAFT Optimization Engine (ROE): scheduler ringan, adaptive scene budgets, dan cadence berbasis jarak.
   Tidak mengubah simulasi server, aturan pickup, fisika pemain, atau state dunia. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.RAFT = root.RAFT || {};
    root.RAFT.optimizationCore = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TIERS = Object.freeze({
    performance: Object.freeze({
      lootRange: 58, itemCullMs: 150, remoteAnimationMs: 82,
      vendorNearMs: 72, vendorMidMs: 150, vendorFarMs: 320,
      remoteNearMs: 24, remoteMidMs: 64, remoteFarMs: 112
    }),
    balanced: Object.freeze({
      lootRange: 82, itemCullMs: 100, remoteAnimationMs: 66,
      vendorNearMs: 50, vendorMidMs: 112, vendorFarMs: 240,
      remoteNearMs: 16, remoteMidMs: 42, remoteFarMs: 84
    }),
    quality: Object.freeze({
      lootRange: 92, itemCullMs: 80, remoteAnimationMs: 50,
      vendorNearMs: 40, vendorMidMs: 84, vendorFarMs: 180,
      remoteNearMs: 16, remoteMidMs: 32, remoteFarMs: 64
    })
  });

  function isFiniteNumber(value) { return typeof value === 'number' && Number.isFinite(value); }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function hash(value) {
    const text = String(value);
    let out = 2166136261;
    for (let i = 0; i < text.length; i++) out = Math.imul(out ^ text.charCodeAt(i), 16777619);
    return out >>> 0;
  }
  function baseTierForGraphics(graphics) {
    const state = graphics && typeof graphics === 'object' ? graphics : {};
    if (state.profile === 'performance') return 'performance';
    if (state.profile === 'quality') return 'quality';
    if (state.preset === 'verylow' || state.preset === 'low') return 'performance';
    if (state.preset === 'high' || state.preset === 'extreme') return 'quality';
    return 'balanced';
  }

  function create(options) {
    const config = options && typeof options === 'object' ? options : {};
    const coarse = !!config.coarse;
    const schedules = new Map();
    let tier = coarse ? 'balanced' : 'quality';
    let avgFrameMs = 1000 / 60;
    let pressureMs = 0;
    let headroomMs = 0;
    let lastSample = 0;
    let lastTierChange = 0;
    let scheduledRuns = 0;
    let scheduledSkips = 0;
    let lastCleanup = 0;
    let renderDistance = clamp(isFiniteNumber(config.renderDistance) ? config.renderDistance : (coarse ? 1000 : 2000), 100, 4800);
    renderDistance = Math.round(renderDistance / 20) * 20;

    function chooseTier(now, frameMs, graphics) {
      const state = graphics && typeof graphics === 'object' ? graphics : {};
      const frame = isFiniteNumber(frameMs) ? clamp(frameMs, 0, 250) : 0;
      if (frame > 0) avgFrameMs = avgFrameMs * .88 + frame * .12;

      const profile = state.profile || 'auto';
      if (profile === 'performance' || profile === 'quality' || profile === 'manual') {
        const fixed = profile === 'performance' ? 'performance' : profile === 'quality' ? 'quality' : baseTierForGraphics(state);
        pressureMs = 0;
        headroomMs = 0;
        if (fixed !== tier) { tier = fixed; lastTierChange = now; }
        return tier;
      }

      const base = baseTierForGraphics(state);
      const targetFps = isFiniteNumber(state.fps) && state.fps > 0 ? Math.min(state.fps, 60) : 60;
      const targetMs = 1000 / targetFps;
      if (avgFrameMs > targetMs * 1.2) {
        pressureMs += frame;
        headroomMs = 0;
      } else if (avgFrameMs < targetMs * .9) {
        headroomMs += frame;
        pressureMs = Math.max(0, pressureMs - frame * 1.5);
      } else {
        pressureMs = Math.max(0, pressureMs - frame * .5);
        headroomMs = 0;
      }

      // Turun setelah tekanan berlanjut; pulih lebih lambat agar profil tidak bolak-balik.
      if (pressureMs >= 1600 && tier !== 'performance') {
        tier = 'performance';
        lastTierChange = now;
        headroomMs = 0;
      } else if (headroomMs >= 6500 && now - lastTierChange >= 5000 && tier !== base) {
        tier = base;
        lastTierChange = now;
        pressureMs = 0;
      } else if (tier === 'performance' && base === 'performance') {
        tier = 'performance';
      }
      return tier;
    }

    function sample(now, frameMs, graphics) {
      if (!isFiniteNumber(now) || now < 0) return state();
      if (lastSample && now > lastSample) {
        const elapsed = clamp(now - lastSample, 0, 250);
        if (!isFiniteNumber(frameMs) || frameMs <= 0) avgFrameMs = avgFrameMs * .88 + elapsed * .12;
      }
      lastSample = now;
      chooseTier(now, frameMs, graphics);
      if (now - lastCleanup > 30000 && schedules.size > 256) {
        for (const [key, last] of schedules) if (now - last > 60000) schedules.delete(key);
        lastCleanup = now;
      }
      return state();
    }

    function tuning() { return TIERS[tier] || TIERS.balanced; }
    function distance(kind) {
      const values = tuning();
      if (kind === 'island' || kind === 'remotePlayer') return renderDistance;
      if (kind === 'loot') return coarse ? Math.min(58, values.lootRange) : values.lootRange;
      return 0;
    }
    function interval(kind) {
      const values = tuning();
      if (kind === 'itemCull') return values.itemCullMs;
      if (kind === 'remoteAnimation') return values.remoteAnimationMs;
      return 0;
    }
    function intervalForDistance(kind, rawDistance) {
      const d = isFiniteNumber(rawDistance) ? Math.max(0, rawDistance) : Infinity;
      const values = tuning();
      if (kind === 'vendor') {
        if (d <= 28) return values.vendorNearMs;
        if (d <= 85) return values.vendorMidMs;
        if (d <= 160) return values.vendorFarMs;
        return Math.min(1400, values.vendorFarMs * 2.5);
      }
      if (kind === 'remotePlayer') {
        if (d <= 24) return values.remoteNearMs;
        if (d <= 75) return values.remoteMidMs;
        if (d <= 140) return values.remoteFarMs;
        return Math.min(700, values.remoteFarMs * 2.5);
      }
      return 0;
    }
    function shouldUpdate(key, now, rawInterval) {
      if (!isFiniteNumber(now)) return true;
      const id = String(key);
      const intervalMs = isFiniteNumber(rawInterval) ? clamp(rawInterval, 0, 10000) : 0;
      const previous = schedules.get(id);
      if (previous === undefined || now - previous >= intervalMs) {
        schedules.set(id, now - (previous === undefined ? hash(id) % Math.max(1, intervalMs || 1) : 0));
        scheduledRuns++;
        return true;
      }
      scheduledSkips++;
      return false;
    }
    function release(key) { return schedules.delete(String(key)); }
    function setRenderDistance(value) { if (!isFiniteNumber(Number(value))) return renderDistance; renderDistance = clamp(Math.round(Number(value) / 20) * 20, 100, 4800); return renderDistance; }
    function state() {
      return {
        engine: 'ROE', version: 1, tier, coarse,
        avgFrameMs: Number(avgFrameMs.toFixed(2)), estimatedFps: Number((1000 / Math.max(1, avgFrameMs)).toFixed(1)),
        renderDistance, distances: { island: distance('island'), loot: distance('loot'), remotePlayer: distance('remotePlayer') }, renderPolicy: 'distance+frustum', distanceCulling: true,
        scheduledRuns, scheduledSkips, scheduleCount: schedules.size
      };
    }
    return Object.freeze({ sample, state, distance, interval, intervalForDistance, shouldUpdate, release, setRenderDistance });
  }

  return Object.freeze({ TIERS, baseTierForGraphics, create });
});
