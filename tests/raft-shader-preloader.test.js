'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('game/raft/index.html', 'utf8');
const css = fs.readFileSync('game/raft/css/raft.css', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8');
const source = fs.readFileSync('game/raft/js/shader-preloader.js', 'utf8');
const startup = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');

assert.match(html, /id="raftShaderLoading"/, 'loading overlay exists in page markup');
assert.match(html, /id="raftShaderLoading"[^>]*hidden/, 'shader loading overlay stays hidden until authentication completes');
assert.match(html, /src="\.\/js\/startup-auth\.js\?v=f1181-terrain-heightfield-geology&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195\.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events&f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures&f1203=spatial-wildlife-audio-behaviour&f1204=wildlife-ecosystem-acoustic-events&f1205=wildlife-habitat-acoustic-zones&f1206=acoustic-zone-transitions&f1207=acoustic-event-crossfades-doppler&f1208=acoustic-occlusion-dynamics-moving-source-attenuation&f1209=acoustic-source-direction-terrain-edge-diffraction&f1210=admin-island-showcase-diagnostics" defer/, 'versioned authentication bootstrap is the only game loader in the page');
assert.doesNotMatch(html, /src="\.\/(?:assets\/vendor\/three\.r128\.min\.js|js\/raft\.js)/, 'Three.js and raft.js are not loaded before authentication');
assert.ok(startup.indexOf("'./js/shader-preloader.js'") < startup.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"), 'preloader remains before raft.js in deferred module sequence');
assert.match(css, /\.raft-shader-loading[\s\S]*z-index:\s*100050/, 'loading overlay sits above menu but below fatal error overlay');
assert.match(source, /renderer\.compile\(scene\s*,\s*camera\)/, 'uses r128 compile API through the hidden-object helper');
assert.match(source, /compileIncludingHidden\(context\.renderer\s*,\s*context\.scene\s*,\s*context\.camera\)/, 'preloader compiles hidden island vegetation too');
assert.doesNotMatch(source, /compileAsync/, 'does not call compileAsync (not available in r128)');
assert.doesNotMatch(source, /event\.key\s*===\s*'F9'/, 'no longer exempts the removed diagnostics hotkey during loading');
assert.match(source, /diagnostics[\s\S]{0,180}runnable\s*===?\s*false/, 'checks non-runnable shader diagnostics');
assert.match(source, /context\.renderer\.render\(context\.scene\s*,\s*context\.camera\)/, 'draws one warmup frame before ready');
assert.match(source, /onReady/, 'notifies raft loop only after warmup');
assert.match(raft, /window\.RAFT_START_SHADER_PRELOAD=\(\)=>[\s\S]{0,180}shaderPreloader\.prepare\(/, 'raft exposes preloader behind the post-module boot gate');
assert.match(raft, /onReady:\(\)=>requestAnimationFrame\(loop\)/, 'render loop starts only from preloader ready callback');
assert.match(graphics, /function\s+prewarm\s*\(/, 'graphics exposes a safe warmup status');
assert.match(graphics, /captureDeferred: true/, 'reflection capture is deferred until gameplay is active');
assert.match(graphics, /Core\.patchWaterSurfaceShader\(shader, waterUniforms\)/, 'water shader is compiled by the normal scene preloader');
assert.doesNotMatch(source, /prewarmReflection/, 'loading screen no longer calls reflection warmup');

function element() {
  const classes = new Set();
  return {
    hidden: false, textContent: '', style: {}, dataset: {},
    classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x), toggle: (x, on) => on ? classes.add(x) : classes.delete(x) },
    addEventListener(type, fn) { this['on' + type] = fn; },
    setAttribute() {},
    isConnected: true
  };
}
async function pump(pending, rounds = 32) {
  for (let i = 0; i < rounds; i++) {
    const frame = pending.shift();
    if (frame) frame();
    await Promise.resolve();
    await Promise.resolve();
  }
}
(async () => {
  const els = { raftShaderLoading: element(), raftShaderLoadStatus: element(), raftShaderLoadBar: element(), raftShaderLoadPercent: element(), raftShaderRetry: element() };
  const progressWidths = [];
  els.raftShaderLoadBar.style = new Proxy({}, { set(target, key, value) { if (key === 'width') progressWidths.push(Number.parseInt(value, 10)); target[key] = value; return true; } });
  const pending = [];
  const documentEvents = Object.create(null);
  const document = { getElementById: id => els[id] || null, addEventListener(type, fn, capture) { documentEvents[type] = { fn, capture }; } };
  const context = { window: { document, console: { error() {}, warn() {} }, requestAnimationFrame: fn => pending.push(fn), setTimeout: fn => { fn(); return 1; } }, document, console: { error() {} }, requestAnimationFrame: fn => pending.push(fn), setTimeout: fn => { fn(); return 1; }, Promise, Error, Array, Object };
  vm.runInNewContext(source, context, { filename: 'shader-preloader.js' });
  assert.equal(documentEvents.keydown.capture, true, 'loading keyboard guard remains in capture phase');
  let keyPrevented = 0, keyStopped = 0;
  documentEvents.keydown.fn({ key: 'F9', preventDefault() { keyPrevented++; }, stopImmediatePropagation() { keyStopped++; } });
  assert.equal(keyPrevented, 1, 'removed F9 diagnostics shortcut is blocked during loading');
  assert.equal(keyStopped, 1, 'F9 cannot leak through to page keyboard handlers while loading');
  let compiled = 0, rendered = 0, warmed = 0, textureWarmupCalls = 0, readyCalls = 0;
  const geometry = { boundingSphere: null, boundingBox: null, attributes: { position: {} }, computeBoundingSphere() { this.boundingSphere = {}; }, computeBoundingBox() { this.boundingBox = {}; } };
  const geometryObject = { geometry, isMesh: true, frustumCulled: false, userData: {} };
  const scene = { traverse(fn) { fn(geometryObject); } };
  const renderer = { compile() { compiled++; this.info = { programs: [{ diagnostics: { runnable: true } }] }; }, render() { rendered++; } };
  const promise = context.window.RAFT_SHADER_PRELOADER.prepare({ renderer, scene, camera: {}, prewarmReflection() { warmed++; return { ok: true, reflection: true }; }, prewarmAssets(onProgress) { textureWarmupCalls++; onProgress({ phase: 'textures', progress: .5, done: 1, total: 2, message: 'Tekstur GPU 1/2' }); onProgress({ phase: 'textures', progress: 1, done: 2, total: 2, message: 'Tekstur GPU 2/2' }); return { textures: 2, materials: 3 }; }, onReady() { readyCalls++; } });
  await pump(pending);
  assert.equal(await promise, true, 'successful prewarm resolves true');
  assert.equal(compiled, 1, 'compiles exactly once');
  assert.equal(rendered, 1, 'draws exactly one warmup frame');
  assert.equal(warmed, 0, 'no reflection capture runs during the loading screen');
  assert.equal(textureWarmupCalls, 1, 'texture warmup hook runs once');
  assert.equal(geometryObject.frustumCulled, true, 'geometry preparation enables valid frustum bounds');
  assert.ok(progressWidths.length >= 6 && progressWidths[progressWidths.length - 1] === 100 && progressWidths.every((v, i) => i === 0 || v >= progressWidths[i - 1]), 'loading progress follows completed stages and never moves backwards');
  assert.equal(readyCalls, 1, 'starts loop once');
  assert.equal(context.window.RAFT_SHADER_PRELOADER.ready, true, 'ready becomes true only after warmup');

  const els2 = { raftShaderLoading: element(), raftShaderLoadStatus: element(), raftShaderLoadBar: element(), raftShaderLoadPercent: element(), raftShaderRetry: element() };
  const pending2 = [];
  const doc2 = { getElementById: id => els2[id] || null, addEventListener() {} };
  const context2 = { window: { document: doc2, console: { error() {}, warn() {} }, requestAnimationFrame: fn => pending2.push(fn), setTimeout: fn => { fn(); return 1; } }, document: doc2, console: { error() {} }, requestAnimationFrame: fn => pending2.push(fn), setTimeout: fn => { fn(); return 1; }, Promise, Error, Array, Object };
  vm.runInNewContext(source, context2, { filename: 'shader-preloader-retry.js' });
  let attempts = 0, retryReady = 0;
  const failingRenderer = { compile() { attempts++; this.info = { programs: [{ diagnostics: { runnable: attempts > 1 } }] }; }, render() {} };
  const first = context2.window.RAFT_SHADER_PRELOADER.prepare({ renderer: failingRenderer, scene: {}, camera: {}, onReady() { retryReady++; } });
  await pump(pending2);
  assert.equal(await first, false, 'non-runnable shader keeps preloader failed');
  assert.equal(context2.window.RAFT_SHADER_PRELOADER.ready, false, 'not ready after failed compile');
  assert.equal(els2.raftShaderRetry.hidden, false, 'retry button is exposed on failure');
  const retry = context2.window.RAFT_SHADER_PRELOADER.retry();
  await pump(pending2);
  assert.equal(await retry, true, 'retry succeeds after diagnostics recover');
  assert.equal(retryReady, 1, 'retry starts render loop only once');
  console.log('raft-shader-preloader: lulus 30 pemeriksaan');
})().catch(error => { console.error(error); process.exitCode = 1; });
