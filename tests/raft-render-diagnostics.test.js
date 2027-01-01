'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Core = require('../game/raft/js/render-diagnostics-core.js');

const published = [];
const diagnostics = Core.create({ sampleWindow: 30, targetFps: 30, publishIntervalMs: 250, onPublish: row => published.push(row) });
diagnostics.beginFrame(0, 10);
diagnostics.recordRender({ render: { calls: 17, triangles: 4200, points: 4, lines: 6 }, memory: { geometries: 22, textures: 13 }, programs: [1, 2] }, 4);
diagnostics.recordStage('render', 4);
diagnostics.endFrame(18, { tier: 'balanced', coarse: true });
diagnostics.beginFrame(33.33, 20);
diagnostics.recordRender({ render: { calls: 19, triangles: 4600 }, memory: { geometries: 23, textures: 14 }, programs: [] }, 5);
diagnostics.recordGpu(6.25);
diagnostics.endFrame(30, { tier: 'balanced' });
const snapshot = diagnostics.snapshot({ renderDistance: 1200 });
assert.equal(snapshot.renderedFrames, 2);
assert.equal(snapshot.fps > 29 && snapshot.fps < 31, true, 'FPS uses rendered frame intervals');
assert.equal(snapshot.drawCalls.last, 19);
assert.equal(snapshot.triangles.max, 4600);
assert.equal(snapshot.renderer.geometries, 23);
assert.equal(snapshot.renderer.textures, 14);
assert.equal(snapshot.gpuMs.last, 6.25);
assert.equal(snapshot.context.renderDistance, 1200);
assert.ok(published.length >= 1, 'diagnostics publish snapshots at a bounded cadence');
diagnostics.recordSkippedFrame();
assert.equal(diagnostics.snapshot().gatedFrames, 1);
diagnostics.reset();
assert.equal(diagnostics.snapshot().renderedFrames, 0);

const unavailable = Core.createGpuTimer({ getExtension: () => null });
assert.equal(unavailable.available, false, 'unsupported extension is safely reported');
assert.equal(unavailable.begin(), false);
assert.equal(unavailable.poll(), null);

let queryId = 0;
const removed = [];
const ext = { TIME_ELAPSED_EXT: 0x88BF, GPU_DISJOINT_EXT: 0x8FBB };
const gl = {
  QUERY_RESULT_AVAILABLE: 0x8867,
  QUERY_RESULT: 0x8866,
  getExtension: name => name === 'EXT_disjoint_timer_query_webgl2' ? ext : null,
  createQuery: () => ({ id: ++queryId }),
  beginQuery: (target, query) => { assert.equal(target, ext.TIME_ELAPSED_EXT); gl.active = query; },
  endQuery: target => { assert.equal(target, ext.TIME_ELAPSED_EXT); gl.finished = gl.active; gl.active = null; },
  getParameter: () => false,
  getQueryParameter: (query, key) => key === gl.QUERY_RESULT_AVAILABLE ? true : 4_500_000,
  deleteQuery: query => removed.push(query.id)
};
const timer = Core.createGpuTimer(gl);
assert.equal(timer.available, true);
assert.equal(timer.begin(), true);
assert.equal(timer.end(), true);
assert.equal(timer.pendingCount, 1);
assert.equal(timer.poll(), 4.5, 'GPU time converts asynchronous nanoseconds to milliseconds');
assert.deepEqual(removed, [1]);
timer.dispose();

const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
assert.ok(startup.indexOf('./js/render-diagnostics-core.js?v=f1175-mali-gpu-optimization') < startup.indexOf('./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'), 'diagnostics core loads before renderer bootstrap');
assert.match(raft, /RAFT_PERFORMANCE_DIAGNOSTICS/, 'runtime exposes a read-only diagnostics snapshot');
assert.match(raft, /recordRender\(R\.info/, 'renderer counters are sampled');
assert.match(raft, /RAFT_GPU_TIMER_QUERY/, 'optional non-blocking GPU timer is wired');
console.log('raft-render-diagnostics: PASS (frame/FPS, renderer counters, rolling stats, optional WebGL2 timer query, boot order)');
