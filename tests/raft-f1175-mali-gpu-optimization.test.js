'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = require('../game/raft/js/graphics-core.js');
const diagCore = require('../game/raft/js/render-diagnostics-core.js');

// GPU family matching is intentionally narrow and never upgrades generic devices.
assert.equal(core.detectGpuFamily('ANGLE (Mali-G615 MC2)'), 'mali-g615');
assert.equal(core.detectGpuFamily('Mali-G615'), 'mali-g615');
assert.equal(core.detectGpuFamily('Mali-G78'), 'mali-other');
assert.equal(core.detectGpuFamily('Adreno (TM) 740'), 'adreno');
assert.equal(core.detectGpuFamily(''), 'unknown');

const highCapabilityMali = {
  gpuRenderer: 'ANGLE (Mali-G615 MC2)', webgl2: true, fragmentHighp: true,
  maxTextureSize: 16384, maxRenderbufferSize: 8192, maxTextureImageUnits: 16,
  deviceMemory: 8, hardwareConcurrency: 8, maxAnisotropy: 8
};
const maliBudget = core.mobileGpuBudget(highCapabilityMali, true);
assert.equal(maliBudget.gpuFamily, 'mali-g615');
assert.equal(maliBudget.label, 'Mali G615 Balanced');
assert.equal(maliBudget.tier, 2, 'Mali G615 is capped to the balanced mobile capability tier');
assert.equal(maliBudget.maxNativeScale, 1);
assert.equal(maliBudget.adaptiveFloorRatio, .68);
assert.equal(maliBudget.maxShadowQuality, 1, 'Mali profile uses 512 shadow maps');
assert.equal(maliBudget.maxReflectionLevel, 1);
assert.equal(maliBudget.reflectionBaseSize, 320);
assert.equal(maliBudget.reflectionMaxSide, 384);
assert.equal(maliBudget.reflectionIntervalMs, 4800);
assert.equal(maliBudget.maxAnisotropy, 2);
assert.equal(maliBudget.pbrTextureSize, 64);
assert.equal(core.mobileGpuBudget(Object.assign({}, highCapabilityMali, { gpuRenderer: '' }), true).tier, 3,
  'masked renderer string falls back to generic measured capability budgeting');
const constrainedMali = core.mobileGpuBudget(Object.assign({}, highCapabilityMali, { webgl2: false }), true);
assert.equal(constrainedMali.tier, 0, 'renderer hint never upgrades an explicitly constrained WebGL device');
assert.equal(constrainedMali.maxReflectionLevel, 0, 'family override preserves the conservative no-reflection tier');

const extreme = core.resolve({ preset: 'extreme', custom: core.defaultCustom() });
const effective = core.applyMobileBudget(extreme, maliBudget, true);
assert.equal(effective.resolution, 1);
assert.equal(effective.shadowQuality, 1);
assert.equal(effective.shadow.size, 512);
assert.equal(effective.reflection, 1);
assert.equal(effective.motionBlur, 0);
assert.equal(extreme.shadowQuality, 4, 'effective policy does not mutate the saved preset');
const reflection = core.reflectionTargetDimensions(720, 1600, effective.reflection, true, maliBudget);
assert.ok(reflection.width <= 384 && reflection.height <= 384);
assert.ok(reflection.width > 0 && reflection.height > 0);

// Adaptive resolution must use GPU timings when available, not punish CPU-bound frames.
function sampleWindow(adaptive, start, fps, values) {
  let now = start;
  const step = 1000 / fps;
  let result = null;
  for (let i = 0; i < Math.ceil(fps * 1.7); i++) {
    now += step;
    const candidate = adaptive.sample(now, values);
    if (candidate) result = candidate;
  }
  return result;
}
const adaptive = core.createAdaptive();
adaptive.reset(100, -1000);
let state = { pr: 1, cap: 1, floor: .68, target: 30, gpuTimerAvailable: true, gpuP95: 35, gpuSamples: 20 };
let pressure = sampleWindow(adaptive, 100, 60, state);
assert.equal(pressure.source, 'gpu-timer');
assert.equal(pressure.pr, .88, 'sustained GPU over-budget time lowers render scale');
state = Object.assign({}, state, { pr: .88, gpuP95: 8 });
const cpuBound = sampleWindow(adaptive, 1900, 20, state);
assert.equal(cpuBound, null, 'low GPU time prevents resolution reduction when FPS loss is CPU-bound');
state = Object.assign({}, state, { pr: .88, gpuP95: 10 });
const recovered = sampleWindow(adaptive, 3900, 60, state);
assert.ok(recovered && recovered.pr > .88, 'headroom slowly restores render scale');
const fallbackAdaptive = core.createAdaptive();
fallbackAdaptive.reset(100, -1000);
const fallback = sampleWindow(fallbackAdaptive, 100, 20, { pr: 1, cap: 1, floor: .6, target: 60 });
assert.ok(fallback && fallback.source === 'frame-rate', 'unsupported GPU timer uses the prior frame-rate fallback');

// Bounded, explicit benchmark capture includes frame pacing, CPU/GPU times and renderer counters.
const diagnostics = diagCore.create({ sampleWindow: 30, targetFps: 30, publishIntervalMs: 250 });
const started = diagnostics.startBenchmark(0, 1000, 'mali-g615-validation');
assert.equal(started.started, true);
assert.equal(started.durationMs, 1000);
diagnostics.setGpuTimerAvailable(true);
for (let i = 1; i <= 75; i++) {
  const timestamp = i * (1000 / 60);
  diagnostics.beginFrame(timestamp, timestamp);
  diagnostics.recordRender({ render: { calls: 24, triangles: 12000, points: 0, lines: 0 }, memory: { geometries: 40, textures: 22 }, programs: [1, 2, 3] }, 2.5);
  diagnostics.recordGpu(9.5);
  diagnostics.recordStage('simulation', 1.2);
  diagnostics.endFrame(timestamp + 3, { gpuFamily: 'mali-g615' });
}
const captured = diagnostics.snapshot().benchmark.last;
assert.ok(captured, 'benchmark automatically finalizes at the requested duration');
assert.equal(captured.label, 'mali-g615-validation');
assert.ok(captured.durationMs >= 1000);
assert.ok(captured.renderedFrames >= 60);
assert.ok(captured.frameIntervalMs.samples > 0);
assert.ok(captured.cpuFrameMs.samples > 0);
assert.ok(captured.renderCpuMs.samples > 0);
assert.ok(captured.gpuMs.samples > 0);
assert.equal(captured.drawCalls.last, 24);
assert.equal(captured.triangles.last, 12000);
assert.equal(captured.renderer.geometries, 40);
assert.equal(captured.renderer.textures, 22);
assert.equal(captured.renderer.programs, 3);
assert.equal(captured.stages.simulation.samples, captured.cpuFrameMs.samples);
assert.equal(captured.context.gpuFamily, 'mali-g615');

// WebGL1 timer-query path for compatible fallback renderers.
let removed = 0;
const ext1 = {
  TIME_ELAPSED_EXT: 0x88BF, GPU_DISJOINT_EXT: 0x8FBB,
  QUERY_RESULT_AVAILABLE_EXT: 0x8867, QUERY_RESULT_EXT: 0x8866,
  createQueryEXT: () => ({ id: 1 }), beginQueryEXT: () => {}, endQueryEXT: () => {},
  getQueryObjectEXT: (query, key) => key === 0x8867 ? true : 7_000_000,
  deleteQueryEXT: () => { removed++; }
};
const gl1 = { getExtension: name => name === 'EXT_disjoint_timer_query' ? ext1 : null, getParameter: () => false };
const timer1 = diagCore.createGpuTimer(gl1);
assert.equal(timer1.available, true);
assert.equal(timer1.backend, 'webgl1');
assert.equal(timer1.begin(), true);
assert.equal(timer1.end(), true);
assert.equal(timer1.poll(), 7);
assert.equal(removed, 1);
timer1.dispose();

const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const index = fs.readFileSync('game/raft/index.html', 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
assert.match(graphics, /WEBGL_debug_renderer_info/);
assert.match(graphics, /gpuP95: gpu && gpu\.p95/);
assert.match(graphics, /gpuBudget\.gpuFamily/);
assert.match(raft, /startBenchmark:\(durationMs=15000,label='manual'\)/);
assert.match(raft, /stopBenchmark:/);
assert.match(raft, /gpuTimerBackend:GPU_TIMER\?\.backend/);
assert.match(startup, /render-diagnostics-core\.js\?v=f1175-mali-gpu-optimization/);
assert.match(startup, /raft\.js\?v=f1181-terrain-heightfield-geology-runtime/);
assert.match(startup, /graphics-core\.js\?v=f1175-mali-gpu-optimization/);
assert.match(index, /startup-auth\.js\?v=f1181-terrain-heightfield-geology/);
assert.match(pkg.scripts.test, /raft-f1175-mali-gpu-optimization\.test\.js/);
console.log('raft-f1175-mali-gpu-optimization: PASS — Mali budget, GPU-aware adaptive resolution, bounded benchmark capture, WebGL1/2 timer-query support, cache wiring');
