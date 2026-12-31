/* F11.59 — Lightweight frame/render diagnostics. No gameplay or renderer policy changes. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.RAFT = root.RAFT || {};
    root.RAFT.renderDiagnosticsCore = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function create(options = {}) {
    const sampleWindow = clamp(Math.floor(finite(options.sampleWindow) ? options.sampleWindow : 180), 30, 600);
    const targetFps = clamp(finite(options.targetFps) ? options.targetFps : 60, 15, 120);
    const publishIntervalMs = clamp(finite(options.publishIntervalMs) ? options.publishIntervalMs : 1000, 250, 10000);
    const onPublish = typeof options.onPublish === 'function' ? options.onPublish : null;
    const samples = {
      frameIntervalMs: [], cpuFrameMs: [], renderCpuMs: [], gpuMs: [], drawCalls: [], triangles: [],
      points: [], lines: [], stages: Object.create(null)
    };
    let previousFrameAt = null;
    let activeCpuStart = null;
    let lastPublishAt = -Infinity;
    let renderedFrames = 0;
    let gatedFrames = 0;
    let lastRenderer = { geometries: 0, textures: 0, programs: 0 };
    let gpuTimerAvailable = false;

    function push(list, value) {
      if (!finite(value) || value < 0) return;
      list.push(value);
      if (list.length > sampleWindow) list.shift();
    }
    function summarize(list) {
      if (!list.length) return Object.freeze({ samples: 0, last: null, average: null, p50: null, p95: null, max: null });
      const sorted = list.slice().sort((a, b) => a - b);
      const sum = list.reduce((total, value) => total + value, 0);
      const at = p => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))];
      return Object.freeze({
        samples: list.length,
        last: list[list.length - 1],
        average: sum / list.length,
        p50: at(.5),
        p95: at(.95),
        max: sorted[sorted.length - 1]
      });
    }
    function beginFrame(rafTimestamp, cpuStart) {
      const stamp = finite(rafTimestamp) ? rafTimestamp : null;
      if (stamp !== null && previousFrameAt !== null && stamp >= previousFrameAt) {
        push(samples.frameIntervalMs, stamp - previousFrameAt);
      }
      if (stamp !== null) previousFrameAt = stamp;
      activeCpuStart = finite(cpuStart) ? cpuStart : stamp;
      renderedFrames++;
    }
    function endFrame(cpuEnd, context = {}) {
      if (finite(cpuEnd) && finite(activeCpuStart) && cpuEnd >= activeCpuStart) push(samples.cpuFrameMs, cpuEnd - activeCpuStart);
      activeCpuStart = null;
      if (finite(cpuEnd) && cpuEnd - lastPublishAt >= publishIntervalMs) {
        lastPublishAt = cpuEnd;
        if (onPublish) {
          try { onPublish(snapshot(context)); } catch (_) { /* Diagnostics must never interrupt gameplay. */ }
        }
      }
    }
    function recordSkippedFrame() { gatedFrames++; }
    function recordRender(info, cpuMs) {
      if (finite(cpuMs)) push(samples.renderCpuMs, cpuMs);
      const render = info && info.render ? info.render : {};
      push(samples.drawCalls, render.calls);
      push(samples.triangles, render.triangles);
      push(samples.points, render.points);
      push(samples.lines, render.lines);
      const memory = info && info.memory ? info.memory : {};
      const programs = info && Array.isArray(info.programs) ? info.programs.length : 0;
      lastRenderer = {
        geometries: finite(memory.geometries) ? memory.geometries : null,
        textures: finite(memory.textures) ? memory.textures : null,
        programs
      };
    }
    function recordGpu(milliseconds) { push(samples.gpuMs, milliseconds); }
    function recordStage(name, milliseconds) {
      const key = String(name || 'unknown').slice(0, 48);
      if (!samples.stages[key]) samples.stages[key] = [];
      push(samples.stages[key], milliseconds);
    }
    function setGpuTimerAvailable(value) { gpuTimerAvailable = !!value; }
    function snapshot(context = {}) {
      const frameInterval = summarize(samples.frameIntervalMs);
      const cpuFrame = summarize(samples.cpuFrameMs);
      const renderCpu = summarize(samples.renderCpuMs);
      const gpu = summarize(samples.gpuMs);
      const targetFrameMs = 1000 / targetFps;
      const enoughSamples = cpuFrame.samples >= 10;
      let budgetStatus = 'collecting';
      if (enoughSamples && cpuFrame.p95 > targetFrameMs) budgetStatus = 'cpu-pressure';
      else if (enoughSamples && gpu.samples >= 10 && gpu.p95 > targetFrameMs) budgetStatus = 'gpu-pressure';
      else if (enoughSamples && (!gpuTimerAvailable || gpu.samples >= 10)) budgetStatus = 'within-cpu-budget';
      const stages = {};
      for (const [name, values] of Object.entries(samples.stages)) stages[name] = summarize(values);
      return Object.freeze({
        version: 'F11.59',
        renderedFrames,
        gatedFrames,
        fps: frameInterval.average > 0 ? 1000 / frameInterval.average : null,
        targetFps,
        targetFrameMs,
        frameIntervalMs: frameInterval,
        cpuFrameMs: cpuFrame,
        renderCpuMs: renderCpu,
        gpuMs: gpu,
        gpuTimerAvailable,
        drawCalls: summarize(samples.drawCalls),
        triangles: summarize(samples.triangles),
        points: summarize(samples.points),
        lines: summarize(samples.lines),
        renderer: Object.freeze({ ...lastRenderer }),
        stages: Object.freeze(stages),
        budgetStatus,
        context: Object.freeze({ ...context })
      });
    }
    function reset() {
      for (const key of Object.keys(samples)) {
        if (key === 'stages') samples.stages = Object.create(null);
        else samples[key].length = 0;
      }
      previousFrameAt = null; activeCpuStart = null; lastPublishAt = -Infinity;
      renderedFrames = 0; gatedFrames = 0;
      lastRenderer = { geometries: 0, textures: 0, programs: 0 };
    }
    return Object.freeze({ beginFrame, endFrame, recordSkippedFrame, recordRender, recordGpu, recordStage, setGpuTimerAvailable, snapshot, reset });
  }

  // WebGL2 timer queries are polled asynchronously; no QUERY_RESULT read occurs before availability.
  // Unsupported browsers return an inert capability object rather than affecting rendering.
  function createGpuTimer(gl) {
    if (!gl || typeof gl.getExtension !== 'function' || typeof gl.createQuery !== 'function' ||
        typeof gl.beginQuery !== 'function' || typeof gl.endQuery !== 'function' || typeof gl.getQueryParameter !== 'function') {
      return Object.freeze({ available: false, reason: 'webgl2-timer-query-unavailable', begin: () => false, end: () => false, poll: () => null, dispose: () => {} });
    }
    let extension;
    try { extension = gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch (_) { extension = null; }
    if (!extension || !finite(extension.TIME_ELAPSED_EXT) || !finite(extension.GPU_DISJOINT_EXT)) {
      return Object.freeze({ available: false, reason: 'timer-query-extension-unavailable', begin: () => false, end: () => false, poll: () => null, dispose: () => {} });
    }
    const pending = [];
    let active = null;
    let disposed = false;
    let failed = false;
    function remove(query) { try { gl.deleteQuery(query); } catch (_) { /* Context may already be lost. */ } }
    function fail() {
      failed = true;
      if (active) remove(active);
      active = null;
      pending.splice(0).forEach(remove);
      return null;
    }
    function begin() {
      if (disposed || failed || active || pending.length >= 3) return false;
      try {
        active = gl.createQuery();
        if (!active) return false;
        gl.beginQuery(extension.TIME_ELAPSED_EXT, active);
        return true;
      } catch (_) { fail(); return false; }
    }
    function end() {
      if (!active || disposed || failed) return false;
      try {
        gl.endQuery(extension.TIME_ELAPSED_EXT);
        pending.push(active); active = null;
        return true;
      } catch (_) { fail(); return false; }
    }
    function poll() {
      if (disposed || failed || !pending.length) return null;
      try {
        if (gl.getParameter(extension.GPU_DISJOINT_EXT)) { pending.splice(0).forEach(remove); return null; }
        for (let index = 0; index < pending.length; index++) {
          const query = pending[index];
          if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) continue;
          const nanoseconds = gl.getQueryParameter(query, gl.QUERY_RESULT);
          pending.splice(index, 1); remove(query);
          return finite(nanoseconds) && nanoseconds >= 0 ? nanoseconds / 1e6 : null;
        }
      } catch (_) { return fail(); }
      return null;
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      if (active) remove(active);
      active = null;
      pending.splice(0).forEach(remove);
    }
    return Object.freeze({ available: true, begin, end, poll, dispose, get pendingCount() { return pending.length; } });
  }

  return Object.freeze({ create, createGpuTimer });
});
