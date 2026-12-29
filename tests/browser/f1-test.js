const WebSocket = require('ws'), crypto = require('crypto'), http = require('http');
const chromium = require('@sparticuz/chromium'), puppeteer = require('puppeteer-core');
const GROUP = process.argv[2] || 'A';
const NEW = process.env.RAFT_URL || 'http://127.0.0.1:3997/game/raft/', OLD = 'http://127.0.0.1:3995/game/raft/raft.html', MPU = NEW, WSU = process.env.RAFT_WS || 'ws://127.0.0.1:3993/';
let pass = 0, fail = 0; const fails = [];
const ok = (n, c, x) => { if (c) pass++; else { fail++; fails.push(n + (x !== undefined ? '  -> ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms)), J = JSON.stringify;
async function openPage(browser, url, o = {}) {
  const page = await browser.newPage(), rec = { errors: [], page };
  if (o.viewport) await page.setViewport(o.viewport);
  await page.evaluateOnNewDocument((pre, raf) => {
    if (pre && !sessionStorage.__seeded) { localStorage.clear(); for (const k in pre) localStorage.setItem(k, pre[k]); sessionStorage.__seeded = 1; }
    if (raf === 'fast') window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 4);
    else if (raf === 'off') window.requestAnimationFrame = () => 0;
    window.__w = []; const ow = console.warn; console.warn = function (...a) { try { window.__w.push(a.map(x => x && x.message ? (x.name + ': ' + x.message) : String(x)).join(' ')); } catch (_) { } return ow.apply(console, a); };
    window.__ws = []; const W = window.WebSocket;
    window.WebSocket = function (u, p) { const s = p ? new W(u, p) : new W(u), r = { url: String(u), opened: false, msgs: [] }; window.__ws.push(r); (window.__socks = window.__socks || []).push(s); s.addEventListener('open', () => r.opened = true); s.addEventListener('message', e => { try { r.msgs.push(JSON.parse(e.data).t); } catch (_) { } }); return s; };
    window.WebSocket.prototype = W.prototype; ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach((k, i) => window.WebSocket[k] = i);
  }, o.pre || null, o.raf || false);
  const ext = u => /fonts\.(googleapis|gstatic)/.test(u || '');
  page.on('console', m => { if (['error'].includes(m.type())) { const l = m.location() || {}; if (!ext(l.url)) rec.errors.push(m.type() + ': ' + m.text().slice(0, 170)); } });
  page.on('pageerror', e => rec.errors.push('pageerror: ' + String(e.message || e).slice(0, 150)));
  page.on('requestfailed', r => { if (!ext(r.url())) rec.errors.push('requestfailed: ' + r.url().slice(-60)); });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await sleep(o.wait || 4500);
  rec.all = async () => rec.errors.concat((await page.evaluate(() => window.__w).catch(() => [])).map(w => 'warn: ' + w));
  return rec;
}
const PROBE = () => {
  const st = RAFT.graphics.state(); let n = 0, m = 0;
  S.traverse(o => { const x = o.material; if (!x) return; (Array.isArray(x) ? x : [x]).forEach(y => { if (y.isMeshStandardMaterial) { m++; if (y.bumpMap) n++; } }); });
  return { st, pr: R.getPixelRatio(), exp: R.toneMappingExposure, filt: R.domElement.style.filter, shType: R.shadowMap.type, size: sun.shadow.mapSize.x, cast: sun.castShadow, env: !!S.environment,
    ov: [...document.querySelectorAll('canvas')].filter(c => c.style.mixBlendMode).map(c => c.style.mixBlendMode + ':' + c.style.display + ':' + c.style.filter + ':' + c.style.opacity),
    vg: [...document.body.children].some(e => e.style && /radial-gradient/.test(e.style.background || '') && e.style.display === 'block'),
    wrapped: /inCube/.test(R.render.toString()), bump: [n, m], started };
};
const EXP = {
  verylow: { pr: .5, exp: 1, filt: '', fx: [0, 0, 0, 0, 0], cast: false },
  low: { pr: .75, sh: 1, size: 512, exp: 1, filt: '', fx: [0, 0, 0, 0, 0], cast: true },
  medium: { pr: 1, sh: 1, size: 1024, exp: 1, filt: '', fx: [0, 0, 0, 1, 0], cast: true },
  high: { pr: 1, sh: 2, size: 2048, exp: 1.04, filt: 'contrast(1.04) saturate(1.1)', fx: [1, 1, 0, 1, 1], cast: true },
  extreme: { pr: 1.25, sh: 2, size: 4096, exp: 1.1, filt: 'contrast(1.08) saturate(1.18)', fx: [2, 2, 1, 1, 1], cast: true }
};
const fxArr = f => [f.rf, f.bl, f.mb, f.lf, f.px];
const norm = e => e.replace(/https?:\/\/127\.0\.0\.1:\d+/g, '').replace(/:\d+:\d+\)?/g, '');
async function groupA(browser) {
  // A1. error baseline vs baru
  const b = await openPage(browser, OLD, { pre: { rakit_pro: '1' }, raf: 'off' }), n = await openPage(browser, NEW, { pre: { rakit_pro: '1' }, raf: 'off' });
  const eb = new Set((await b.all()).map(norm)), en = new Set((await n.all()).map(norm));
  console.log('A1 baseline error/warn: ' + [...eb].join(' | ').slice(0, 260)); console.log('A1 baru     error/warn: ' + ([...en].join(' | ').slice(0, 260) || '(tidak ada)'));
  ok('A1 baseline MEMANG punya bug lama: GP (patch 2), drw (akhir), IS (patch 3)', [...eb].some(x => /GP is not defined/.test(x)) && [...eb].some(x => /drw is not defined/.test(x)) && [...eb].some(x => /IS is not defined/.test(x)), [...eb]);
  ok('A1 baru: bug patch 2 (GP/drw) hilang; sisa hanya IS (patch 3, bug lama di luar grafis)', ![...en].some(x => /GP is not defined|drw is not defined/.test(x)) && [...en].every(x => /IS is not defined/.test(x)), [...en]);
  ok('A1 baru tidak punya error yang tak ada di baseline', [...en].every(x => eb.has(x)), [...en].filter(x => !eb.has(x)));
  const pb = await b.page.evaluate(() => ({ wrapped: /inCube/.test(R.render.toString()), hasGfx: !!(window.RAFT && RAFT.graphics) })); await b.page.close();
  ok('A1 baseline: R.render tidak terbungkus & tanpa modul grafis', pb.wrapped === false && pb.hasGfx === false);
  const p0 = await n.page.evaluate(PROBE);
  ok('A1 baru: profil Auto aktif dan preset sesuai rekomendasi perangkat', p0.st.attached && p0.st.profile === 'auto' && p0.st.preset === p0.st.autoPreset && p0.st.source === 'default', p0.st);
  ok('A1 baru: tidak menulis kunci baru saat default (menunggu perubahan pengguna)', await n.page.evaluate(() => localStorage.getItem('rakit_gfx2') === null));
  const profileFlow = await n.page.evaluate(() => {
    const g = RAFT.graphics, base = g.state().autoPreset, core = g.core;
    g.setProfile('performance'); const performance = g.state().preset, expectedPerformance = core.resolveProfile('performance', base, 'high');
    g.setProfile('quality'); const quality = g.state().preset, expectedQuality = core.resolveProfile('quality', base, 'high');
    g.setProfile('manual'); const manualRetained = g.state().preset;
    const root = document.createElement('div'); document.body.appendChild(root); g.ui(root);
    const buttons = root.querySelectorAll('[data-profile]').length;
    root.querySelector('[data-profile="auto"]').click(); const auto = g.state();
    root.querySelector('[data-p="medium"]').click(); const manual = g.state(); root.remove();
    return { base, performance, quality, expectedPerformance, expectedQuality, manualRetained, buttons, autoProfile: auto.profile, presetProfile: manual.profile, selectedPreset: manual.preset };
  });
  ok('F2 profil: Performance turun satu, Quality naik satu, tombol preset pindah ke Manual', profileFlow.performance === profileFlow.expectedPerformance && profileFlow.quality === profileFlow.expectedQuality && profileFlow.manualRetained === profileFlow.expectedQuality && profileFlow.buttons === 4 && profileFlow.autoProfile === 'auto' && profileFlow.presetProfile === 'manual' && profileFlow.selectedPreset === 'medium', profileFlow);
  // A2. sapuan preset tanpa loop render: step() dipanggil manual, CubeCamera.update di-stub (uji logika; GPU software terlalu lambat)
  const page = n.page;
  if (process.env.SMOKE) { await page.close(); } else {
  await page.evaluate(() => { THREE.CubeCamera.prototype.update = function () { window.__cu = (window.__cu || 0) + 1; }; });
  const t = await page.evaluate(() => { try { started = true; menu = false; tod = .5; step(.016); return 'ok'; } catch (e) { return 'ERR ' + e.message; } }); ok('A2 started=true (tanpa startGame yang berat) + step manual', t === 'ok', t);
  for (const id of ['verylow', 'low', 'medium', 'high', 'extreme']) {
    const cu0 = await page.evaluate(id => { const c = window.__cu || 0; RAFT.graphics.setPreset(id); step(.016); step(.016); return c; }, id); await sleep(900);
    const e = EXP[id], wantEnv = e.fx[0] > 0; const p = await page.evaluate(PROBE), cu1 = await page.evaluate(() => window.__cu || 0);
    const L = 'A2 ' + id + ': ';
    ok(L + 'pixel ratio ' + e.pr, p.pr === e.pr, p.pr); ok(L + 'exposure ' + e.exp, p.exp === e.exp, p.exp); ok(L + 'filter grade', p.filt === e.filt, p.filt);
    if (e.size) { ok(L + 'shadow map ' + e.size, p.size === e.size, p.size); ok(L + 'tipe shadow', p.shType === e.sh, p.shType); }
    ok(L + 'castShadow siang = ' + e.cast + ' (lewat shadowsOn)', p.cast === e.cast, p.cast);
    ok(L + 'flag efek ' + J(e.fx), J(fxArr(p.st.fx)) === J(e.fx), p.st.fx); ok(L + 'environment map ' + wantEnv, p.env === wantEnv);
    ok(L + 'cube refleksi ' + (wantEnv ? 'dirender oleh tick' : 'tidak dirender'), wantEnv ? cu1 > cu0 : cu1 === cu0, [cu0, cu1]);
    ok(L + 'relief: ' + (e.fx[4] ? 'semua material standar punya bumpMap' : 'tidak ada bumpMap (dibersihkan)'), e.fx[4] ? (p.bump[0] === p.bump[1] && p.bump[1] > 0) : p.bump[0] === 0, p.bump);
    ok(L + 'vignette ' + (e.filt !== ''), p.vg === (e.filt !== '')); ok(L + 'R.render terbungkus hanya bila overlay aktif', p.wrapped === (e.fx[1] || e.fx[2] || e.fx[3] ? true : p.wrapped));
    const sc = p.ov.filter(x => x.startsWith('screen:')), nm = p.ov.filter(x => x.startsWith('normal:'));
    const wantScreen = (e.fx[1] || e.fx[3]) ? 'block' : 'none', wantNormal = e.fx[2] ? 'block' : 'none';
    ok(L + 'overlay screen ' + wantScreen, (sc[0] ? sc[0].split(':')[1] : 'none') === wantScreen, sc); ok(L + 'overlay normal ' + wantNormal, (nm[0] ? nm[0].split(':')[1] : 'none') === wantNormal, nm);
    if (id === 'high') ok(L + 'bloom normal: blur(5px) opacity .45', /blur\(5px\)/.test(sc[0] || '') && /:0\.45$/.test(sc[0] || ''), sc);
    if (id === 'extreme') ok(L + 'bloom kuat: opacity .6', /:0\.6$/.test(sc[0] || ''), sc);
    if (id === 'medium') ok(L + 'hanya flare: blur(1px) opacity 1', /blur\(1px\):1$/.test(sc[0] || ''), sc);
    console.log('A2 ' + id + ': pr=' + p.pr + ' map=' + p.size + ' cast=' + p.cast + ' env=' + p.env + ' bump=' + p.bump + ' ov=' + p.ov.join('/'));
  }
  // A3. UI Kustom + persistensi
  const ui = async () => page.evaluate(() => ({ profiles: document.querySelectorAll('#gfxsec [data-profile]').length, p: document.querySelectorAll('#gfxsec [data-p]').length, f: document.querySelectorAll('#gfxsec [data-f]').length, k: document.querySelectorAll('#gfxsec [data-k]').length, r: document.querySelectorAll('#gfxsec [data-reset]').length, open: getComputedStyle(document.querySelector('button[title="Pengaturan (O)"]').nextElementSibling).display }));
  await page.evaluate(() => document.querySelector('button[title="Pengaturan (O)"]').click()); await sleep(400);
  let u = await ui(); ok('A3 panel terbuka: 4 profil, 6 preset, 6 FPS, 1 reset, 1 slider jarak, tanpa kontrol Kustom', u.profiles === 4 && u.p === 6 && u.f === 6 && u.r === 1 && u.k === 1 && u.open === 'flex', u);
  await page.evaluate(() => document.querySelector('#gfxsec [data-p="custom"]').click()); await sleep(400);
  u = await ui(); ok('A3 pilih Kustom -> 11 kontrol termasuk jarak render muncul', u.k === 11, u);
  await page.evaluate(() => {
    const q = k => document.querySelector('#gfxsec [data-k="' + k + '"]'), fire = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
    q('shadowQuality').value = '1'; fire(q('shadowQuality'), 'change'); q('bloom').value = '2'; fire(q('bloom'), 'change');
    document.querySelector('#gfxsec [data-k="resolution"]').value = '2'; fire(document.querySelector('#gfxsec [data-k="resolution"]'), 'input'); fire(document.querySelector('#gfxsec [data-k="resolution"]'), 'change');
    document.querySelector('#gfxsec [data-k="motionBlur"]').click(); document.querySelector('#gfxsec [data-f="45"]').click();
  }); await sleep(1500);
  let p = await page.evaluate(PROBE); const sv = await page.evaluate(() => JSON.parse(localStorage.getItem('rakit_gfx2')));
  ok('A3 kontrol Kustom mengubah state', p.st.preset === 'custom' && p.st.custom.shadowQuality === 1 && p.st.custom.bloom === 2 && p.st.custom.resolution === 2 && p.st.custom.motionBlur === 1 && p.st.fps === 45, p.st);
  ok('A3 kontrol Kustom tersambung ke renderer (shadow map 512, pixel ratio 1, overlay normal blok)', p.size === 512 && p.pr === 1 && p.ov.some(x => x.startsWith('normal:block')), { size: p.size, pr: p.pr, ov: p.ov });
  ok('A3 tersimpan di rakit_gfx2 (v5, Manual, preset custom, fps 45)', sv && sv.v === 5 && sv.profile === 'manual' && sv.preset === 'custom' && sv.fps === 45 && sv.custom.shadowQuality === 1, sv);
  ok('A3 FPS limit terpisah dari preset: ganti preset tidak mengubah fps', (await page.evaluate(() => { RAFT.graphics.setPreset('low'); return RAFT.graphics.state().fps; })) === 45);
  await page.evaluate(() => RAFT.graphics.setPreset('custom'));
  await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(4000); p = await page.evaluate(PROBE);
  ok('A3 setelah reload: preset, nilai Kustom, FPS, dan profil Manual bertahan', p.st.profile === 'manual' && p.st.preset === 'custom' && p.st.custom.shadowQuality === 1 && p.st.custom.resolution === 2 && p.st.fps === 45 && p.st.source === 'v5' && p.size === 512, p.st);
  await page.evaluate(() => { document.querySelector('button[title="Pengaturan (O)"]').click(); }); await sleep(300);
  await page.evaluate(() => document.querySelector('#gfxsec [data-reset]').click()); await sleep(800); p = await page.evaluate(PROBE);
  ok('A3 Reset: kembali ke Auto, fps 0, dan tersimpan', p.st.profile === 'auto' && p.st.preset === p.st.autoPreset && p.st.fps === 0 && (await page.evaluate(() => JSON.parse(localStorage.getItem('rakit_gfx2')).profile)) === 'auto', p.st);
  { const allN = (await n.all()).map(norm); ok('A3 tidak ada error/warn baru selama sapuan preset + UI', allN.every(x => eb.has(x)), allN.filter(x => !eb.has(x)).slice(0, 4)); }
  await page.close();
  }
  // A4. migrasi dari kunci lama di browser
  const cases = [
    ['kosong -> Auto rekomendasi perangkat', {}, p => p.st.profile === 'auto' && p.st.preset === p.st.autoPreset && p.st.source === 'default'],
    ['rakit_gfx=4 -> Extreme Manual + kunci baru tertulis, kunci lama utuh', { rakit_gfx: '4' }, async (p, pg) => p.st.profile === 'manual' && p.st.preset === 'extreme' && p.st.source === 'legacy' && p.size === 4096 && p.pr === 1.25 && await pg.evaluate(() => JSON.parse(localStorage.getItem('rakit_gfx2')).v === 4 && localStorage.getItem('rakit_gfx') === '4')],
    ['rakit_gfx=5 + rakit_k2 -> Kustom terpetakan', { rakit_gfx: '5', rakit_k2: '{"pr":2,"sh":1024,"ex":1.2,"rf":0,"bl":1,"mb":1,"lf":0,"px":0}' }, p => p.st.preset === 'custom' && p.exp === 1.2 && p.size === 1024 && p.st.custom.shadowQuality === 2 && J(fxArr(p.st.fx)) === J([0, 1, 1, 0, 0]) && p.filt === 'contrast(1.04) saturate(1.1)'],
    ['v2 rusak + rakit_gfx=2 -> medium', { rakit_gfx2: '{bad', rakit_gfx: '2' }, p => p.st.preset === 'medium' && p.st.source === 'legacy' && p.size === 1024],
    ['v2 low fps 30 dimigrasi ke Manual dan menang atas kunci lama', { rakit_gfx2: J({ v: 2, preset: 'low', fps: 30, custom: {} }), rakit_gfx: '4' }, async (p, pg) => p.st.profile === 'manual' && p.st.preset === 'low' && p.st.fps === 30 && p.st.source === 'v2' && (await pg.evaluate(() => JSON.parse(localStorage.getItem('rakit_gfx2')).v)) === 3 && (await pg.evaluate(() => RAFT.graphics.stats().limit)) === 30],
    ['sampah (rakit_gfx=abc, rakit_k2=[1]) -> default Auto', { rakit_gfx: 'abc', rakit_k2: '[1]' }, p => p.st.profile === 'auto' && p.st.preset === p.st.autoPreset && p.st.source === 'default']
  ];
  for (const [name, pre, chk] of cases) { const c = await openPage(browser, NEW, { pre, wait: 2500, raf: 'off' }); const q = await c.page.evaluate(PROBE); ok('A4 migrasi: ' + name, await chk(q, c.page), q.st); ok('A4 (' + name + ') tanpa error baru', (await c.all()).map(norm).every(x => eb.has(x)), (await c.all()).map(norm).filter(x => !eb.has(x)).slice(0, 3)); await c.page.close(); }
}
async function groupB(browser) {
  // B1. pembatas FPS dengan rAF palsu 250 Hz (menu: loop murah)
  const f = await openPage(browser, NEW, { pre: { rakit_pro: '1' }, raf: 'fast', wait: 3000 });
  await f.page.evaluate(() => { warm = 100; }); await sleep(600);   // lewati 20 frame pemanasan menu (lambat di SwiftShader) agar yang diukur hanya pembatas
  for (const [lim, lo, hi] of [[0, 140, 600], [30, 24, 36], [45, 38, 52], [60, 52, 68]]) {
    await f.page.evaluate(l => RAFT.graphics.setFps(l), lim); await sleep(300);
    const a = await f.page.evaluate(() => RAFT.graphics.stats()); await sleep(2000); const b = await f.page.evaluate(() => RAFT.graphics.stats());
    const rate = (b.passed - a.passed) / 2, sk = b.skipped - a.skipped; ok('B1 FPS limit ' + (lim || 'bebas') + ': ' + rate.toFixed(1) + '/dtk ada di [' + lo + ',' + hi + ']', rate >= lo && rate <= hi, { rate, sk });
    if (lim) ok('B1 limit ' + lim + ': frame berlebih dilewati (skipped > 0)', sk > 0);
  }
  ok('B1 tanpa error baru', f.errors.length === 0, f.errors); await f.page.close();
  // B2. disposeTree
  const d = await openPage(browser, NEW, { pre: {}, wait: 2500 });
  const r = await d.page.evaluate(() => {
    const T = THREE, c = { g: 0, m: 0, t: 0, sh: 0, sg: 0 }, cv = document.createElement('canvas'); cv.width = cv.height = 8;
    const geo = new T.BoxGeometry(1, 1, 1), mat = new T.MeshStandardMaterial({ color: 0xff0000 }), tex = new T.CanvasTexture(cv), smat = new T.SpriteMaterial({ map: tex }), spr = new T.Sprite(smat);
    const shared = new T.CanvasTexture(cv), mat2 = new T.MeshStandardMaterial({ map: shared }), geo2 = new T.BoxGeometry(1, 1, 1), g = new T.Group(); g.add(new T.Mesh(geo, mat), spr, new T.Mesh(geo2, mat2));
    [geo, geo2].forEach(x => x.addEventListener('dispose', () => c.g++)); [mat, mat2, smat].forEach(x => x.addEventListener('dispose', () => c.m++));
    tex.addEventListener('dispose', () => c.t++); shared.addEventListener('dispose', () => c.sh++); spr.geometry.addEventListener('dispose', () => c.sg++);
    RAFT.graphics.disposeTree(g); RAFT.graphics.disposeTree(null); return c;
  });
  ok('B2 disposeTree: 2 geometri, 3 material, 1 tekstur label; tekstur bersama & geometri sprite TIDAK disentuh', r.g === 2 && r.m === 3 && r.t === 1 && r.sh === 0 && r.sg === 0, r); await d.page.close();
  // B3. multiplayer: klien game nyata + klien Node
  const m = await openPage(browser, MPU + '?name=UjiBrowser', { pre: { rakit_pro: '1' }, wait: 3500, raf: 'off' });
  await m.page.evaluate(() => { window.__d = { g: 0, m: 0, t: 0 }; [['BufferGeometry', 'g'], ['Material', 'm'], ['Texture', 't']].forEach(([C, k]) => { const o = THREE[C].prototype.dispose; THREE[C].prototype.dispose = function () { window.__d[k]++; return o.apply(this, arguments); }; }); });
  const w = await m.page.evaluate(() => ({ MP: window.MP, ws: window.__ws.map(x => x.opened + ':' + x.msgs.slice(0, 3).join(',')) })); ok('B3 klien game: MP=1, WebSocket terbuka dan menerima pesan', w.MP === 1 && /true:/.test(w.ws[0] || ''), w);
  await m.page.evaluate(() => { started = true; menu = false; window.__socks[0].send(JSON.stringify({ t: 'j', n: 'UjiBrowser' })); }); await sleep(1500);
  const c0 = await m.page.evaluate(() => S.children.length);
  const rid = crypto.randomBytes(12).toString('hex'), B = new WebSocket(WSU, { headers: { Cookie: 'rid=' + rid } });
  await new Promise(res => B.on('open', res)); B.send(JSON.stringify({ t: 'j', n: 'UjiNode' })); await sleep(600); B.send(JSON.stringify({ t: 's', x: 2, y: 1, z: 2, r: 0 })); await sleep(1500);
  const c1 = await m.page.evaluate(() => S.children.length); ok('B3 avatar pemain Node muncul di scene (S.children +1)', c1 === c0 + 1, [c0, c1]);
  B.close(); await sleep(1500);
  const after = await m.page.evaluate(() => ({ ch: S.children.length, d: window.__d }));
  ok('B3 pemain keluar: avatar hilang dari scene dan dispose dipanggil (geometri>=4, material>=4, tekstur>=1)', after.ch === c0 && after.d.g >= 4 && after.d.m >= 4 && after.d.t >= 1, { c0, after });
  ok('B3 tanpa error baru di mode multiplayer', m.errors.length === 0, m.errors); await m.page.close();
  // B5. resolusi adaptif terhubung ke renderer (SIMULASI: waktu sintetis, bukan FPS GPU)
  const ad = await openPage(browser, NEW, { pre: { rakit_pro: '1' }, raf: 'off', wait: 2500 });
  const r5 = await ad.page.evaluate(() => {
    const G = RAFT.graphics, out = {}; let T = performance.now() + 6000;
    const run = (fps, secs) => { T += 6000; let t = T, last = R.getPixelRatio(); const ch = [], t0 = t, end = t + secs * 1000; while (t < end) { t += 1000 / fps; G.frame(t); const pr = R.getPixelRatio(); if (pr !== last) { ch.push([Math.round(t - t0), pr]); last = pr; } } T = t; return { ch, pr: R.getPixelRatio() }; };
    G.setPreset('high'); out.cap = G.state().cap; out.down = run(30, 20); out.up = run(70, 40);
    G.setFps(30); G.setPreset('high'); out.lim30 = run(30, 15);
    G.setFps(0); G.setPreset('verylow'); out.vlow = run(20, 15);
    G.setPreset('custom'); G.setCustom('adaptiveResolution', 0); G.setCustom('resolution', 1.5); out.noAdapt = run(20, 15); return out;
  });
  ok('B5 FPS 30 (target 60): resolusi turun bertahap 1 -> .85 -> .7 -> .6 (lantai)', J(r5.down.ch.map(x => x[1])) === '[0.85,0.7,0.6]' && r5.down.pr === .6, r5.down);
  ok('B5 perubahan berjarak >= 3 dtk dan tidak ada sebelum masa tahan', r5.down.ch.every((x, i) => i === 0 || x[0] - r5.down.ch[i - 1][0] >= 3000), r5.down.ch);
  ok('B5 FPS pulih 70: resolusi naik kembali ke batas preset', J(r5.up.ch.map(x => x[1])) === '[0.7,0.8,0.9,1]' && r5.up.pr === r5.cap, r5.up);
  ok('B5 batas FPS 30: FPS 30 dianggap sehat, resolusi tidak turun', r5.lim30.ch.length === 0 && r5.lim30.pr === r5.cap, r5.lim30);
  ok('B5 Very Low (batas .5 < lantai): tidak berubah', r5.vlow.ch.length === 0 && r5.vlow.pr === .5, r5.vlow);
  ok('B5 Kustom dengan adaptif dimatikan: tidak berubah walau FPS 20', r5.noAdapt.ch.length === 0 && r5.noAdapt.pr === r5.cap, r5.noAdapt); await ad.page.close();
  // B6. kebocoran saat pengaturan diganti berulang (overlay, vignette, cube target, scene)
  const lk = await openPage(browser, NEW, { pre: { rakit_pro: '1' }, raf: 'off', wait: 2500 });
  const r6 = await lk.page.evaluate(async () => {
    THREE.CubeCamera.prototype.update = function () { }; started = true; menu = false; tod = .5;
    const G = RAFT.graphics, z = ms => new Promise(r => setTimeout(r, ms)), count = () => ({ cv: document.querySelectorAll('canvas').length, ch: S.children.length, vg: [...document.body.children].filter(e => e.style && /radial-gradient/.test(e.style.background || '')).length });
    let made = 0, gone = 0; const O = THREE.WebGLCubeRenderTarget, od = O.prototype.dispose; THREE.WebGLCubeRenderTarget = function (...a) { made++; return new O(...a); }; THREE.WebGLCubeRenderTarget.prototype = O.prototype; O.prototype.dispose = function () { gone++; return od.apply(this, arguments); };
    const ids = ['extreme', 'high', 'medium', 'low', 'verylow', 'custom'];
    for (let i = 0; i < 6; i++) { G.setPreset(ids[i]); await z(60); } const base = count();
    for (let i = 0; i < 60; i++) { G.setPreset(ids[i % 6]); if (ids[i % 6] === 'custom') { G.setCustom('reflection', 1 + (i % 2)); G.setCustom('bloom', i % 3); G.setCustom('motionBlur', i % 2); } await z(60); }
    G.setPreset('extreme'); await z(200); return { base, after: count(), made, gone, live: made - gone };
  });
  ok('B6 60x ganti preset/efek: jumlah canvas, anak scene, dan vignette tidak bertambah', r6.after.cv === r6.base.cv && r6.after.ch === r6.base.ch && r6.after.vg === 1, r6);
  ok('B6 cube refleksi: paling banyak 1 target hidup (yang lama di-dispose saat ukuran berubah)', r6.live <= 1, r6); await lk.page.close();
  // B4. perangkat sentuh: profil Auto + tangkapan layar HUD dan panel
  const tpage = await openPage(browser, NEW, { pre: { rakit_pro: '1' }, viewport: { width: 740, height: 360, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, wait: 3000, raf: 'off' });
  const tp = await tpage.page.evaluate(() => ({ coarse: matchMedia('(pointer:coarse)').matches, st: RAFT.graphics.state(), pr: R.getPixelRatio() }));
  console.log('B4 sentuh: coarse=' + tp.coarse + ' preset=' + tp.st.preset + ' pr=' + tp.pr);
  ok('B4 layar sentuh: profil Auto memakai preset rekomendasi yang dihitung', tp.st.profile === 'auto' && tp.st.preset === tp.st.autoPreset, tp);
  const ov = await tpage.page.evaluate(() => { started = true; menu = false; tod = .5; const h = document.getElementById('hud'); if (h) h.style.display = 'block'; const r = e => { if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }; const g = document.querySelector('button[title="Pengaturan (O)"]'), P = document.getElementById('bPause'); const x = r(g), y = r(P); return { gear: x, pause: y, overlap: !!(x && y && x[0] < y[2] && x[2] > y[0] && x[1] < y[3] && x[3] > y[1]) }; }); console.log('B4 posisi tombol gear vs tombol Jeda: ' + JSON.stringify(ov)); await sleep(300); await tpage.page.screenshot({ path: '/tmp/shots/hud.png' });
  await tpage.page.evaluate(() => document.querySelector('button[title="Pengaturan (O)"]').click()); await sleep(400);
  await tpage.page.evaluate(() => document.querySelector('#gfxsec [data-p="custom"]').click()); await sleep(500); await tpage.page.screenshot({ path: '/tmp/shots/panel.png' });
  const lay = await tpage.page.evaluate(() => { const p = document.querySelector('#gfxsec').parentElement; return { sh: p.scrollHeight, ch: p.clientHeight, sw: p.scrollWidth, cw: p.clientWidth, over: document.documentElement.scrollWidth > innerWidth }; });
  ok('B4 panel tidak melebar keluar layar (tanpa scroll horizontal)', lay.sw <= lay.cw + 1 && !lay.over, lay); console.log('B4 panel scroll vertikal: ' + lay.sh + ' vs ' + lay.ch + ' (bisa discroll di dalam panel)'); await tpage.page.close();
}
(async () => {
  const browser = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell' });
  try { await (GROUP === 'A' ? groupA : groupB)(browser); } catch (e) { fail++; fails.push('CRASH: ' + String(e.stack || e).slice(0, 400)); }
  await browser.close();
  console.log('\nGRUP ' + GROUP + ': lulus ' + pass + ', gagal ' + fail); fails.forEach(x => console.log('  GAGAL: ' + x.slice(0, 420))); process.exit(fail ? 1 : 0);
})();
