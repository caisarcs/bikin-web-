// Jalankan: node tests/graphics-core.test.js   (tanpa dependensi)
const core = require('../game/raft/js/graphics-core.js');
const fs = require('node:fs');
let pass = 0, fail = 0; const bad = [];
const t = (name, cond, info) => { if (cond) pass++; else { fail++; bad.push(name + (info !== undefined ? '  -> ' + info : '')); } };
const J = JSON.stringify, eq = (a, b) => J(a) === J(b);
const mk = (o) => k => (k in o ? o[k] : null);

// 1. preset dan skema
for (const id of Object.keys(core.PRESETS)) {
  const p = core.PRESETS[id]; t('preset ' + id + ': semua kunci skema ada & valid', core.SCHEMA.every(s => id && p[s.key] !== undefined && core.clampSetting(s.key, p[s.key]) === p[s.key]), J(p));
}
const P = core.PRESETS;
t('High = tabel lama (1.5, exp 1.04, grade 1, refl 1, bloom 1, mb 0, lf 1, relief 1)', P.high.resolution === 1.5 && P.high.exposure === 1.04 && P.high.colorGrade === 1 && P.high.reflection === 1 && P.high.bloom === 1 && P.high.motionBlur === 0 && P.high.lensFlare === 1 && P.high.surfaceRelief === 1);
t('Extreme = tabel lama (2.25, exp 1.1, grade 2, refl 2, bloom 2, mb 1, shadow 4096)', P.extreme.resolution === 2.25 && P.extreme.exposure === 1.1 && P.extreme.colorGrade === 2 && P.extreme.reflection === 2 && P.extreme.bloom === 2 && P.extreme.motionBlur === 1 && core.SHADOW[P.extreme.shadowQuality].size === 4096);
t('Medium = 1024 PCF, grading sinematik ringan, refleksi ringan dan lens flare', core.SHADOW[P.medium.shadowQuality].size === 1024 && !core.SHADOW[P.medium.shadowQuality].soft && P.medium.colorGrade === 1 && P.medium.lensFlare === 1 && P.medium.bloom === 0 && P.medium.reflection === 1);
t('Very Low tanpa shadow & efek; Low shadow sederhana 512', P.verylow.shadowQuality === 0 && P.low.shadowQuality === 1 && core.SHADOW[1].size === 512 && P.verylow.lensFlare === 0 && P.low.lensFlare === 0);
t('High/Extreme shadow PCFSoft, Medium/Low PCF', core.SHADOW[3].soft && core.SHADOW[4].soft && !core.SHADOW[2].soft && !core.SHADOW[1].soft);
t('tidak ada pengaturan VSync di skema/preset/peta jalan', ![].concat(core.SCHEMA.map(s => s.key), core.PLANNED, Object.keys(P.high)).some(k => /vsync/i.test(k)));
t('FPS limit terpisah dari preset (bukan kunci skema)', !core.SCHEMA.some(s => /fps/i.test(s.key)) && J(core.FPS_OPTIONS) === '[0,30,45,60,90,120]');

// 2. clampSetting
const c = core.clampSetting;
t('range: batas', c('resolution', 9) === 2.5 && c('resolution', -3) === .5 && c('exposure', 5) === 1.4 && c('exposure', 0) === .8);
t('range: string numerik & sampah', c('resolution', '1.25') === 1.25 && c('resolution', 'abc') === 1.5 && c('resolution', null) === 1.5 && c('resolution', NaN) === 1.5 && c('resolution', Infinity) === 1.5 && c('resolution', '') === 1.5);
t('enum: valid / tak valid', c('shadowQuality', 2) === 2 && c('shadowQuality', 7) === 3 && c('shadowQuality', '4') === 4 && c('shadowQuality', 1.6) === 2 && c('colorGrade', -1) === 1);
t('bool: variasi', c('motionBlur', true) === 1 && c('motionBlur', '1') === 1 && c('lensFlare', false) === 0 && c('lensFlare', 0) === 0 && c('lensFlare', 'x') === 1 && c('motionBlur', 2) === 0 && c('adaptiveResolution', undefined) === 1);
t('kunci tak dikenal -> undefined', c('vsync', 1) === undefined);

// Anisotropy capability probe must never crash texture creation.
t('anisotropy renderer penuh dibatasi sesuai ceiling', core.maxAnisotropy({ capabilities: { getMaxAnisotropy: () => 16 } }, 4) === 4);
t('anisotropy renderer level rendah tetap dipakai', core.maxAnisotropy({ capabilities: { getMaxAnisotropy: () => 2 } }, 4) === 2);
t('anisotropy renderer null / capability hilang fallback 1', core.maxAnisotropy(null, 4) === 1 && core.maxAnisotropy({}, 4) === 1);
t('anisotropy probe yang melempar fallback 1', core.maxAnisotropy({ capabilities: { getMaxAnisotropy() { throw new Error('no GL'); } } }, 4) === 1);
t('anisotropy NaN / nol / ceiling tidak valid fallback aman', core.maxAnisotropy({ capabilities: { getMaxAnisotropy: () => NaN } }, 4) === 1 && core.maxAnisotropy({ capabilities: { getMaxAnisotropy: () => 8 } }, 0) === 1);

// 3. normalizeConfig
const D = core.defaultConfig(false), DM = core.defaultConfig(true);
t('default desktop = Auto/High fallback, HP = Auto/Medium fallback, fps 0', D.profile === 'auto' && DM.profile === 'auto' && D.preset === 'high' && DM.preset === 'medium' && D.fps === 0 && DM.fps === 60 && D.v === 6 && eq(D.custom, core.PRESETS.high));
for (const bad1 of [null, undefined, 5, 'x', [], true]) t('normalize sampah ' + J(bad1) + ' -> default', eq(core.normalizeConfig(bad1, false), D));
t('normalize preset tak valid -> default perangkat', core.normalizeConfig({ preset: 'ultra' }, true).preset === 'medium');
t('F11.6 default Auto/Medium 45 FPS naik ke 60 tanpa mengubah custom yang diedit', core.normalizeConfig({ v: 3, profile: 'auto', preset: 'medium', fps: 45, custom: core.defaultCustom() }, true).fps === 60 && core.normalizeConfig({ v: 3, profile: 'auto', preset: 'medium', fps: 45, custom: Object.assign({}, core.defaultCustom(), { resolution: 2 }) }, true).fps === 45);
t('normalize fps tak valid -> 0; valid dipertahankan', core.normalizeConfig({ fps: 77 }, false).fps === 0 && core.normalizeConfig({ fps: 45 }, false).fps === 45 && core.normalizeConfig({ fps: '60' }, false).fps === 60);
t('konfigurasi v5 memulihkan jarak render HP/desktop', core.defaultConfig(true).v === 6 && core.defaultConfig(true).renderDistance === 1000 && core.defaultConfig(false).renderDistance === 2000 && core.normalizeConfig({ v: 3, renderDistance: 500 }, false).renderDistance === 500);
t('jarak render divalidasi 100–4800 dan dibulatkan kelipatan 20', core.clampRenderDistance(99) === 100 && core.clampRenderDistance(4801) === 4800 && core.clampRenderDistance('437') === 440 && core.clampRenderDistance('x', 320) === 320);
t('konfigurasi F11.32 v4 tanpa jarak render dimigrasikan ke default perangkat', core.normalizeConfig({ v: 4, preset: 'medium', fps: 45 }, true).v === 6 && core.normalizeConfig({ v: 4, preset: 'medium', fps: 45 }, true).renderDistance === 1000);
t('normalize custom sebagian rusak', eq(core.normalizeConfig({ preset: 'custom', custom: { resolution: 99, shadowQuality: 'x', bloom: 2, junk: 1 } }, false).custom, Object.assign({}, core.PRESETS.high, { resolution: 2.5, bloom: 2 })));

// 4. migrasi
let m = core.migrate(mk({}), false); t('migrasi kosong desktop -> high, source default', m.cfg.preset === 'high' && m.source === 'default');
m = core.migrate(mk({}), true); t('migrasi kosong HP -> medium', m.cfg.preset === 'medium' && m.source === 'default');
core.PRESET_IDS.forEach((id, i) => { const r = core.migrate(mk({ rakit_gfx: String(i) }), false); t('rakit_gfx=' + i + ' -> ' + id, r.cfg.preset === id && r.source === 'legacy'); });
for (const v of ['9', '-1', 'abc', '', '2.5', ' ']) t('rakit_gfx tak valid ' + J(v) + ' -> default', core.migrate(mk({ rakit_gfx: v }), false).cfg.preset === 'high' && core.migrate(mk({ rakit_gfx: v }), false).source === 'default');
const K = { pr: 2, sh: 3072, ex: 1.2, rf: 1, bl: 1, mb: 1, lf: 0, px: 0 };
m = core.migrate(mk({ rakit_gfx: '5', rakit_k2: J(K) }), false);
t('Kustom lama penuh dipetakan', m.cfg.preset === 'custom' && eq(m.cfg.custom, { resolution: 2, adaptiveResolution: 1, shadowQuality: 3, exposure: 1.2, colorGrade: 1, reflection: 1, bloom: 1, motionBlur: 1, lensFlare: 0, surfaceRelief: 0 }), J(m.cfg.custom));
t('grade Kustom lama: pr 1.0 -> 0, pr 1.5 -> 1', core.migrate(mk({ rakit_k2: J({ pr: 1 }) }), false).cfg.custom.colorGrade === 0 && core.migrate(mk({ rakit_k2: J({ pr: 1.5 }) }), false).cfg.custom.colorGrade === 1);
[[0, 0], [1024, 2], [2048, 3], [4096, 4], [500, 1], [5000, 4], [3072, 3], [1536, 2]].forEach(([sh, q]) => t('sh lama ' + sh + ' -> tingkat ' + q, core.migrate(mk({ rakit_k2: J({ sh }) }), false).cfg.custom.shadowQuality === q));
t('sh lama tak valid -> default 3', core.migrate(mk({ rakit_k2: J({ sh: 'abc' }) }), false).cfg.custom.shadowQuality === 3);
m = core.migrate(mk({ rakit_gfx: '3', rakit_k2: '{rusak' }), false); t('rakit_k2 rusak diabaikan, preset lama tetap', m.cfg.preset === 'high' && m.source === 'legacy' && eq(m.cfg.custom, core.defaultCustom()));
m = core.migrate(mk({ rakit_gfx: '3', rakit_k2: J(K) }), false); t('preset High + data Kustom lama: preset high, custom tetap dipetakan', m.cfg.preset === 'high' && m.cfg.custom.resolution === 2);
t('rakit_k2 bukan objek (array/angka) diabaikan', core.migrate(mk({ rakit_k2: '[1,2]' }), false).source === 'default' && core.migrate(mk({ rakit_k2: '5' }), false).source === 'default');
const v2 = { v: 2, preset: 'low', fps: 30, custom: Object.assign({}, core.PRESETS.high, { bloom: 2 }) };
m = core.migrate(mk({ rakit_gfx2: J(v2), rakit_gfx: '4', rakit_k2: J(K) }), false); t('v2 menang atas kunci lama', m.source === 'v2' && m.cfg.preset === 'low' && m.cfg.fps === 30 && m.cfg.custom.bloom === 2);
m = core.migrate(mk({ rakit_gfx2: '{rusak', rakit_gfx: '4' }), false); t('v2 rusak -> jatuh ke kunci lama', m.source === 'legacy' && m.cfg.preset === 'extreme');
m = core.migrate(mk({ rakit_gfx2: J({ v: 1, preset: 'low' }), rakit_gfx: '1' }), false); t('v bukan 2 -> dianggap bukan v2', m.source === 'legacy' && m.cfg.preset === 'low');
m = core.migrate(() => { throw new Error('storage ditolak'); }, true); t('storage melempar -> default, tidak crash', m.cfg.preset === 'medium' && m.source === 'default');
const again = core.migrate(mk({ rakit_gfx2: J(core.migrate(mk({ rakit_gfx: '5', rakit_k2: J(K) }), false).cfg) }), false);
t('migrasi idempoten (hasil disimpan lalu dibaca = sama)', again.source === 'v6' && eq(again.cfg, core.migrate(mk({ rakit_gfx: '5', rakit_k2: J(K) }), false).cfg));

// 5. resolve + pixel ratio
const cfg = p => ({ v: 2, preset: p, fps: 0, custom: core.defaultCustom() });
t('PR High: 150% dari DPR native', core.pixelRatioCap(core.resolve(cfg('high')), 3) === 4.5 && core.pixelRatioCap(core.resolve(cfg('high')), 1) === 1.5);
t('resolusi persen: 100% = native, 50% = setengah, 250% = 2.5x', core.resolutionScale(100) === 1 && core.resolutionScale('50') === .5 && core.resolutionScale(250) === 2.5 && core.resolutionPercent(1) === 100);
t('PR 100% selalu sama dengan DPR native di HP dan desktop', core.pixelRatioCap(Object.assign(core.resolve(cfg('custom')), { resolution: core.resolutionScale(100) }), 2.75) === 2.75 && core.pixelRatioCap(Object.assign(core.resolve(cfg('custom')), { resolution: core.resolutionScale(100) }), 1) === 1);
t('PR Extreme: supersampling 2.25x dengan DPR perangkat', core.pixelRatioCap(core.resolve(cfg('extreme')), 1) === 2.8125 && core.pixelRatioCap(core.resolve(cfg('extreme')), 2) === 5.625 && core.pixelRatioCap(core.resolve(cfg('extreme')), 3) === 8.4375);
t('PR Very Low 50% native; Kustom 250% DPR 2 -> 5', core.pixelRatioCap(core.resolve(cfg('verylow')), 3) === 1.5 && core.pixelRatioCap(Object.assign(core.resolve(cfg('custom')), { resolution: 2.5 }), 2) === 5);
t('dpr tak valid -> dianggap 1 sebelum dikalikan skala preset', core.pixelRatioCap(core.resolve(cfg('high')), 0) === 1.5 && core.pixelRatioCap(core.resolve(cfg('high')), NaN) === 1.5);
t('mobile dan desktop membatasi supersampling relatif ke DPR', core.devicePixelRatioCap(core.resolve(cfg('extreme')), 3, true) === 5.25 && core.devicePixelRatioCap(core.resolve(cfg('extreme')), 3, false) === 6.75);
t('adaptive floor dihitung relatif native DPR', core.adaptiveFloor(3, true, 2) === 1.7 && core.adaptiveFloor(1, true, 2) === 1);
t('adaptive mobile menjaga resolusi minimum .85x', core.adaptiveFloor(1.5, true) === .85 && core.adaptiveFloor(.7, true) === .7);
{ const a = core.snapShadowCenter(1.234, -2.345, 512, 24), step = 48 / 512; t('shadow center snap ke texel yang stabil', Math.abs(a.x / step - Math.round(a.x / step)) < 1e-9 && Math.abs(a.z / step - Math.round(a.z / step)) < 1e-9); }
{ const mobile = core.reflectionTargetDimensions(720, 1600, 1, true), desktop = core.reflectionTargetDimensions(1920, 1080, 2, false), off = core.reflectionTargetDimensions(720, 1600, 0, true); t('refleksi planar mengikuti rasio layar dengan resolusi lebih tinggi', mobile.width === 230 && mobile.height === 512 && desktop.width === 768 && desktop.height === 432 && off.width === 0 && off.height === 0); }
{ const p = core.reflectPointY({ x: 2, y: 3, z: -4 }, 0), d = core.reflectDirectionY({ x: .2, y: -.6, z: .7 }); t('transformasi refleksi planar memantulkan titik dan arah pada sumbu air', p.x === 2 && p.y === -3 && p.z === -4 && d.x === .2 && d.y === .6 && d.z === .7); }
t('capture refleksi berhenti saat belum mulai atau gameplay sedang jeda/menu', !core.shouldCaptureReflection(false, () => true) && !core.shouldCaptureReflection(true, () => false));
t('capture refleksi tetap jalan saat gameplay aktif dan kompatibel tanpa callback active', core.shouldCaptureReflection(true, () => true) && core.shouldCaptureReflection(true));
{ const graphics = fs.readFileSync('game/raft/js/graphics.js', 'utf8'), raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
  t('level refleksi mengikuti konfigurasi preset dan tidak dipaksa mati', /FX\.rf = cur\.reflection \| 0/.test(graphics) && !/cur = Core\.resolve\(resolvedConfig\(\)\); cur\.reflection = 0/.test(graphics));
  t('Raft menyediakan active callback yang berhenti saat pause/menu', /active:\(\)=>started&&!paused&&!menu/.test(raft));
  t('refleksi planar memakai render target dan tidak membuat cubemap enam sisi', /new T\.WebGLRenderTarget/.test(graphics) && /capturePlanarReflection/.test(graphics) && /FX\.rf = cur\.reflection \| 0/.test(graphics) && !/new T\.CubeCamera/.test(graphics));
  t('shader air memproyeksikan refleksi dan permukaan prosedural', /Core\.patchWaterReflectionShader\(shader, reflectionUniforms\)/.test(graphics) && /Core\.patchWaterSurfaceShader\(shader, waterUniforms\)/.test(graphics) && typeof core.patchWaterSurfaceShader === 'function');
  t('refleksi tidak memantulkan mesh air sendiri dan memulihkan target/viewport', /water\.visible = false/.test(graphics) && /R\.setRenderTarget\(previousTarget \|\| null\)/.test(graphics) && /R\.setViewport\(previousViewport\)/.test(graphics));
  t('scheduler refleksi berjalan berkala dan hanya saat gameplay aktif', /if \(FX\.rf \|\| pending\) fxTick\(\)/.test(graphics) && /coarse\(\) \? gpuBudget\.reflectionIntervalMs : 1500/.test(graphics) && !/setInterval\(fxTick/.test(graphics));
  t('F11.53 menaikkan batas jarak render tanpa menimpa nilai manual lama', core.clampRenderDistance(4800) === 4800 && core.normalizeConfig({ v: 5, renderDistance: 900 }, false).renderDistance === 2000 && core.normalizeConfig({ v: 5, renderDistance: 520 }, true).renderDistance === 1000 && core.normalizeConfig({ v: 5, renderDistance: 640 }, true).renderDistance === 640);
t('UI grafis menyediakan resolusi persen dan slider jarak render', /Resolusi render/.test(graphics) && /Core\.resolutionPercent/.test(graphics) && /Core\.resolutionScale\(t\.value\)/.test(graphics) && /Jarak render dunia/.test(graphics) && /setRenderDistance/.test(graphics) && /RNG\('renderDistance'/.test(graphics));
}

// 6. pembatas FPS (simulasi rAF)
function sim(limit, hz, secs, jit) {
  const L = core.createLimiter(); L.set(limit); let now = 1000, n = 0; const end = now + secs * 1000, step = 1000 / hz;
  for (let k = 0; now < end; k++) { now = 1000 + k * step + (jit ? (Math.sin(k * 12.9898) * jit) : 0); if (L.pass(now)) n++; }
  return n / secs;
}
[[0, 60, 60], [30, 60, 30], [45, 60, 45], [60, 60, 60], [90, 60, 60], [120, 60, 60], [30, 120, 30], [60, 120, 60], [60, 144, 60], [90, 144, 90], [30, 90, 30], [120, 120, 120]].forEach(([lim, hz, want]) => {
  const got = sim(lim, hz, 20, 0), gotJ = sim(lim, hz, 20, 1.5);
  t('limiter ' + lim + ' @' + hz + 'Hz ~' + want + ' fps', Math.abs(got - want) <= want * .04 + 0.5, got.toFixed(2));
  t('limiter ' + lim + ' @' + hz + 'Hz dengan jitter ~' + want, Math.abs(gotJ - want) <= want * .06 + 0.5, gotJ.toFixed(2));
});
{ const L = core.createLimiter(); L.set(30); let burst = 0, now = 0; L.pass(now); for (const x of [16.7, 33.4, 50]) L.pass(x); now = 800; const a = L.pass(now), b = L.pass(now + 16.7), c2 = L.pass(now + 33.4);
  t('setelah stall 750ms: tidak ada ledakan frame (maks 1 lolos beruntun)', a === true && b === false && c2 === true); }
{ const L = core.createLimiter(); L.set(30); L.pass(0); L.set(0); t('set(0) mematikan batas', L.pass(1) && L.pass(2) && L.stats().limit === 0); }

// 7. resolusi adaptif
function runA({ fpsAt, limit = 0, cap = 1.5, start = 1.5, secs = 40 }) {
  const a = core.createAdaptive(); let pr = start, now = 0; a.reset(0, 4000); const floor = Math.min(cap, .6), target = core.adaptiveTarget(limit), ch = [];
  while (now < secs * 1000) { const fps = fpsAt(now); now += 1000 / fps; const r = a.sample(now, { pr, cap, floor, target }); if (r) { pr = r.pr; ch.push([Math.round(now), pr]); } }
  return { pr, ch };
}
let r = runA({ fpsAt: () => 30 });
t('adaptif: FPS 30 -> turun bertahap sampai lantai .6', r.pr === .6 && r.ch.length >= 6, J(r.ch));
t('adaptif: perubahan pertama setelah masa tahan 4 dtk', r.ch[0][0] >= 4000, r.ch[0][0]);
t('adaptif: jeda antar perubahan >= 3 dtk', r.ch.every((x, i) => i === 0 || x[0] - r.ch[i - 1][0] >= 3000));
t('adaptif: tak pernah di bawah lantai / di atas batas', r.ch.every(x => x[1] >= .6 && x[1] <= 1.5));
r = runA({ fpsAt: now => now < 30000 ? 30 : 70, secs: 80 }); t('adaptif: FPS pulih -> kembali ke batas 1.5', r.pr === 1.5, r.pr);
r = runA({ fpsAt: () => 52 }); t('adaptif: FPS 52 (pita 48-57) -> tak berubah', r.ch.length === 0);
r = runA({ fpsAt: () => 30, limit: 30 }); t('adaptif: limit 30 & FPS 30 -> tak turun', r.ch.length === 0);
r = runA({ fpsAt: () => 20, limit: 30 }); t('adaptif: limit 30 & FPS 20 -> turun', r.pr < 1.5);
r = runA({ fpsAt: () => 100, limit: 120 }); t('adaptif: target dibatasi 60 (limit 120, FPS 100) -> tak turun', r.ch.length === 0);
r = runA({ fpsAt: () => 20, cap: .5, start: .5 }); t('adaptif: Very Low (batas .5 < lantai) tak berubah', r.ch.length === 0 && r.pr === .5);
r = runA({ fpsAt: () => 30, secs: 3.5 }); t('adaptif: tak ada perubahan dalam 4 dtk pertama', r.ch.length === 0);
{ const a = core.createAdaptive(); a.reset(0, 4000); let hit = null; let now = 0; for (let i = 0; i < 400; i++) { now += 33.3; if (i === 100) a.idle(); const x = a.sample(now, { pr: 1.5, cap: 1.5, floor: .6, target: 60 }); if (x && !hit) hit = now; } t('adaptif: idle() mereset jendela (perubahan baru setelah jendela penuh 1,5 dtk sejak idle)', hit !== null && hit >= 3330 + 1500 - 40, hit); }
t('adaptiveTarget', core.adaptiveTarget(0) === 60 && core.adaptiveTarget(30) === 30 && core.adaptiveTarget(120) === 60 && core.adaptiveTarget(45) === 45);

{ const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8'); t('raft tidak lagi memanggil capability anisotropy mentah dan material terrain tidak shadow renderer', !/\.capabilities\.getMaxAnisotropy\(/.test(raft) && /function islandTerrainMaterial\(index,islandRadius,biome\)/.test(raft) && /maxTextureAnisotropy\(4\)/.test(raft)); }

console.log('graphics-core: lulus ' + pass + ', gagal ' + fail); bad.forEach(b => console.log('  GAGAL: ' + b)); process.exit(fail ? 1 : 0);
