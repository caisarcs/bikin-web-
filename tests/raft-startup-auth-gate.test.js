'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('game/raft/index.html', 'utf8');
const auth = fs.readFileSync('game/raft/js/startup-auth.js', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');

assert.ok(html.indexOf('id="raftAuthGate"') < html.indexOf('id="raftShaderLoading"'), 'auth gate is placed before the world loading overlay');
assert.match(html, /id="raftShaderLoading"[^>]*hidden/, 'world loading overlay is initially hidden');
assert.match(html, /<div id="nav" role="status" aria-live="polite"><\/div>/, 'navigation HUD element exists before game modules load');
for (const id of ['nt','en','wp','cl2','ci','ma','bChop','mg2','mc']) assert.ok(html.includes('id="' + id + '"'), 'required legacy HUD element #' + id + ' exists');
assert.ok(html.includes('id="raftShaderLoadTitle"'), 'loading overlay has a stage title');
assert.match(raft, /const ci=\$\('ci'\)\|\|\(\(\)=>\{const input=document\.createElement\('input'\)/, 'chat input has a defensive DOM fallback');
assert.ok(raft.includes('window.RAFT_START_SHADER_PRELOAD=()=>'), 'raft renderer waits for an explicit post-module preload release');
assert.ok(auth.includes('window.RAFT_BOOT_MODULES_READY = true'), 'bootstrap marks module completion before releasing render loop');
assert.ok(auth.includes("setLoadingProgress(percent, 'Memuat modul "), 'module progress is rendered on the loading screen');
assert.match(raft, /const nav=\$\('nav'\)\|\|\(\(\)=>\{const el=document\.createElement\('div'\)/, 'navigation HUD has a defensive fallback if its markup is missing');
assert.match(html, /src="\.\/js\/startup-auth\.js\?v=f1181-terrain-heightfield-geology&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195\.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events&f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures&f1203=spatial-wildlife-audio-behaviour&f1204=wildlife-ecosystem-acoustic-events&f1205=wildlife-habitat-acoustic-zones&f1206=acoustic-zone-transitions&f1207=acoustic-event-crossfades-doppler&f1208=acoustic-occlusion-dynamics-moving-source-attenuation&f1209=acoustic-source-direction-terrain-edge-diffraction&f1210=admin-island-showcase-diagnostics" defer/, 'versioned bootstrap handles pre-auth flow');
assert.doesNotMatch(html, /<script[^>]+src="\.\/(?:js\/raft\.js|assets\/vendor\/three\.r128\.min\.js|js\/shader-preloader\.js)/, 'no 3D engine or game module is loaded directly before auth');
assert.match(auth, /api\('\/api\/raft\/auth\/me'\)/, 'startup checks the authenticated session first');
assert.match(auth, /'\/api\/raft\/auth\/' \+ \(mode === 'register' \? 'register' : 'login'\)/, 'startup login and registration use the existing server endpoints');
assert.match(auth, /api\('\/api\/raft\/auth\/change-password'/, 'mandatory password change happens before loading modules');
const inspect = auth.slice(auth.indexOf('async function inspectSession()'), auth.indexOf("form.addEventListener('submit'"));
assert.ok(inspect.indexOf("await api('/api/raft/auth/me')") < inspect.indexOf('await bootGame()'), 'session verification precedes the call that loads game modules');
assert.ok(auth.indexOf('for (let i = 0; i < gameScripts.length; i++) await loadOne') > auth.indexOf('async function bootGame()'), 'game modules load sequentially after auth');
assert.ok(auth.indexOf("'./assets/vendor/three.r128.min.js'") < auth.indexOf("'./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events'"), 'Three.js r128 is preserved and loads before raft.js');
assert.doesNotMatch(raft, /Akun awal admin:\s*admin\s*\/\s*admin|admin\/admin harus/i, 'fallback auth UI no longer exposes the bootstrap password');

function makeElement() {
  const listeners = Object.create(null);
  return {
    hidden: false, disabled: false, value: '', textContent: '', autocomplete: '', placeholder: '',
    addEventListener(type, callback) { listeners[type] = callback; },
    dispatch(type, event = {}) { if (listeners[type]) return listeners[type](event); },
    focus() {}, listeners,
    classList: { add() {}, remove() {}, toggle() {} },
    style: {}
  };
}
async function runScenario({ me, login, change, submitMode, worldIdentity }) {
  const ids = ['raftAuthGate','raftAuthForm','raftAuthStatus','raftAuthTitle','raftAuthUser','raftAuthPass','raftAuthOld','raftAuthConfirm','raftAuthUserWrap','raftAuthOldWrap','raftAuthPassWrap','raftAuthConfirmWrap','raftAuthPassLabel','raftAuthHint','raftAuthSubmit','raftAuthToggle','raftAuthRetry','raftShaderLoading','raftShaderLoadTitle','raftShaderLoadStatus','raftShaderLoadBar','raftShaderLoadPercent','raftShaderRetry'];
  const elements = Object.fromEntries(ids.map(id => [id, makeElement()]));
  const scripts = [], calls = [];
  let preloadStarted = 0, globalErrorHandler = null;
  const window = { location: { reload() { throw new Error('unexpected reload'); } }, addEventListener(type, callback) { if (type === 'error') globalErrorHandler = callback; } };
  const document = {
    readyState: 'complete',
    getElementById: id => elements[id] || null,
    createElement(tag) {
      assert.equal(tag, 'script');
      return { onload: null, onerror: null, async: true, src: '' };
    },
    head: { appendChild(script) {
      scripts.push(script.src);
      if (scripts.length === 1) {
        assert.equal(elements.raftAuthGate.hidden, true, 'auth gate closes before module download begins');
        assert.equal(elements.raftShaderLoading.hidden, false, 'loading screen is visible before the first module downloads');
      }
      if (script.src.includes('/js/raft.js?')) window.RAFT_START_SHADER_PRELOAD = () => { preloadStarted++; return Promise.resolve(true); };
      queueMicrotask(() => script.onload && script.onload());
    } }
  };
  const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  const fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith('/me')) return me;
    if (url.endsWith('/world/identity')) return reply(200, { identity: worldIdentity || { version: 3, id: 'test-world-identity-0001', seed: 305419896, shapeVersion: 2, terrainVersion: 2, createdAt: 1760000000000, source: 'generated' } });
    if (url.endsWith('/login') || url.endsWith('/register')) return login;
    if (url.endsWith('/change-password')) return change;
    return reply(404, { error: 'missing' });
  };
  const context = { window, document, fetch, console, Promise, Error, JSON, String, setTimeout, clearTimeout };
  vm.runInNewContext(auth, context, { filename: 'startup-auth.js' });
  assert.equal(typeof globalErrorHandler, 'function', 'bootstrap observes runtime exceptions from loading modules');
  await new Promise(resolve => setImmediate(resolve));
  if (submitMode) {
    elements.raftAuthUser.value = 'tester';
    elements.raftAuthPass.value = 'test-password';
    if (submitMode === 'change') {
      elements.raftAuthOld.value = 'old-password';
      elements.raftAuthPass.value = 'NewPassword2026';
      elements.raftAuthConfirm.value = 'NewPassword2026';
    }
    await elements.raftAuthForm.dispatch('submit', { preventDefault() {} });
    for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(elements.raftAuthGate.hidden, true, 'auth gate hides after successful authentication');
  assert.equal(elements.raftShaderLoading.hidden, false, 'loading screen remains visible while modules and shaders are prepared');
  assert.ok(scripts.length >= 38, 'all game modules were loaded');
  assert.equal(window.RAFT_WORLD_IDENTITY?.seed, 305419896, 'persisted server world seed is installed before generator modules load');
  assert.equal(window.RAFT_WORLD_IDENTITY?.shapeVersion, 2, 'new world shape version is installed before generator modules load');
  assert.equal(window.RAFT_WORLD_IDENTITY?.terrainVersion, 2, 'F11.81 terrain version is installed before generator modules load');
  if (worldIdentity?.version >= 8) assert.equal(window.RAFT_WORLD_IDENTITY?.jungleVersion, 2, 'F11.86 jungle version is installed before generator modules load');
  if (worldIdentity?.version >= 15) assert.equal(window.RAFT_WORLD_IDENTITY?.plantVersion, 2, 'F11.93 plant/ground-cover version is installed before generator modules load');
  assert.equal(preloadStarted, 1, 'shader warmup starts once, after every game module has loaded');
  assert.equal(window.RAFT_BOOT_MODULES_READY, true, 'bootstrap marks all modules ready before rendering');
  assert.equal(scripts[0], './js/error-log-core.js');
  assert.equal(scripts[2], './assets/vendor/three.r128.min.js');
  assert.ok(scripts.indexOf('./js/raft.js?v=f1181-terrain-heightfield-geology-runtime&f1182=coastline-beach-formation&f1183=island-geological-layers&f1184=biome-architecture&f1185=tropical-island-biome&f1186=dense-jungle-biome&f1187=mountain-rocky-biome&f1188=mangrove-swamp-biome&f1189=volcanic-island-biome&f1190=mysterious-rare-island-biome&f1191=biome-blending-transition&f1192=tree-generation-system&f1193=plants-grass-ground-cover&f1194=tree-interaction-harvesting&f1194.1=tree-chunk-render-tuning&f1194.2=climate-rope-hotfix&f1195=resource-node-system&f1195.1=world-space-hook-rope&f1196=resource-distribution-rarity&f1197=environmental-objects-props&f1198=ambient-events&f1199=spatial-ambient-audio&f1200=gameplay-audio-cues&f1201=audio-mixing-surface-refinement&f1202=acoustic-propagation-biome-signatures&f1203=spatial-wildlife-audio-behaviour&f1204=wildlife-ecosystem-acoustic-events&f1205=wildlife-habitat-acoustic-zones&f1206=acoustic-zone-transitions&f1207=acoustic-event-crossfades-doppler&f1208=acoustic-occlusion-dynamics-moving-source-attenuation&f1209=acoustic-source-direction-terrain-edge-diffraction&f1210=admin-island-showcase-diagnostics') > scripts.indexOf('./js/shader-preloader.js'));
  assert.equal(window.RAFT_AUTHENTICATED, true);
  return calls;
}

(async () => {
  const ok = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  const existingCalls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }) });
  assert.deepEqual(existingCalls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'session is checked and world identity is fetched before loading modules');
  const loginCalls = await runScenario({ me: ok({ authenticated: false }, 401), login: ok({ ok: true, account: { username: 'tester', mustChangePassword: false } }), submitMode: 'login' });
  assert.deepEqual(loginCalls.map(call => call.url), ['/api/raft/auth/me','/api/raft/auth/login','/api/raft/world/identity'], 'login succeeds and world identity is fetched before game module requests');
  const passwordCalls = await runScenario({ me: ok({ authenticated: true, account: { username: 'admin', mustChangePassword: true } }), change: ok({ ok: true, account: { username: 'admin', mustChangePassword: false } }), submitMode: 'change' });
  assert.deepEqual(passwordCalls.map(call => call.url), ['/api/raft/auth/me','/api/raft/auth/change-password','/api/raft/world/identity'], 'mandatory password change precedes world identity and game module requests');
  const v8Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 8, id: 'test-world-identity-v8', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v8Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.86 world identity is accepted before loading modules');
  const v10Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 10, id: 'test-world-identity-v10', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v10Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.88 identity remains accepted before loading modules');
  const v11Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 11, id: 'test-world-identity-v11', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v11Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.89 identity is accepted before loading modules');
  const v14Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 14, id: 'test-world-identity-v14', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v14Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.92 identity remains accepted before loading modules');
  const v15Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 15, id: 'test-world-identity-v15', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v15Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.93 identity v15 is accepted before loading modules');
  const v16Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 16, id: 'test-world-identity-v16', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v16Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.94 identity v16 remains accepted without forced migration');
  const v17Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 17, id: 'test-world-identity-v17', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2, resourceDistributionVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v17Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.96 identity v17 is accepted before loading modules');
  const v18Calls = await runScenario({ me: ok({ authenticated: true, account: { username: 'tester', mustChangePassword: false } }), worldIdentity: { version: 18, id: 'test-world-identity-v18', seed: 305419896, shapeVersion: 2, terrainVersion: 2, coastVersion: 2, geologyVersion: 2, biomeVersion: 2, tropicalVersion: 2, jungleVersion: 2, mountainVersion: 2, swampVersion: 2, volcanoVersion: 2, rareVersion: 2, biomeBlendVersion: 2, treeVersion: 2, plantVersion: 2, treeInteractionVersion: 2, resourceDistributionVersion: 2, environmentalPropsVersion: 2, createdAt: 1760000000000, source: 'generated' } });
  assert.deepEqual(v18Calls.map(call => call.url), ['/api/raft/auth/me','/api/raft/world/identity'], 'F11.97 identity v18 is accepted before loading modules');
  console.log('raft-startup-auth-gate: PASS (auth-before-Three.js, legacy through v18 world identity, full loading-screen module progress, ordered post-module shader warmup, legacy HUD DOM, mandatory password change)');
})().catch(error => { console.error(error); process.exitCode = 1; });
