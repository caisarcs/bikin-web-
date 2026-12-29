/* RAFT graphics-core: logika murni sistem grafis (tanpa DOM dan tanpa ketergantungan renderer eksternal) agar bisa diuji di Node.
   Isi: skema pengaturan, preset sebagai data, validasi, migrasi konfigurasi lama,
   pembatas FPS, dan pengendali resolusi adaptif. Dipakai oleh js/graphics.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.RAFT = root.RAFT || {}; root.RAFT.graphicsCore = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KEY = 'rakit_gfx2', KEY_OLD = 'rakit_gfx', KEY_OLD_CUSTOM = 'rakit_k2';
  const PRESET_IDS = ['verylow', 'low', 'medium', 'high', 'extreme', 'custom'];
  const PRESET_LABEL = { verylow: 'Very Low', low: 'Low', medium: 'Medium', high: 'High', extreme: 'Extreme', custom: 'Kustom' };
  const PROFILE_IDS = ['auto', 'manual', 'performance', 'quality'];
  const PROFILE_LABEL = { auto: 'Auto', manual: 'Manual', performance: 'Performance', quality: 'Quality' };
  const COLOR_SCHEMES = Object.freeze(['realistic', 'tropical', 'sunset', 'storm']);
  const SHADOW_DISTANCE = Object.freeze([36, 64, 120]);
  const AUTO_PRESETS = ['verylow', 'low', 'medium', 'high', 'high'];
  const FPS_OPTIONS = [0, 30, 45, 60, 90, 120];                  // 0 = tanpa batas
  // tingkat shadow: 0 mati, 1 = 512 PCF, 2 = 1024 PCF, 3 = 2048 PCFSoft, 4 = 4096 PCFSoft
  const SHADOW = [{ size: 0, soft: false }, { size: 512, soft: false }, { size: 1024, soft: false }, { size: 2048, soft: true }, { size: 4096, soft: true }];
  const SCHEMA = [
    { key: 'resolution', type: 'range', min: .5, max: 2.5, step: .25, def: 1.5 },   // batas pixel ratio
    { key: 'adaptiveResolution', type: 'bool', def: 1 },
    { key: 'shadowQuality', type: 'enum', options: [0, 1, 2, 3, 4], def: 3 },
    { key: 'exposure', type: 'range', min: .8, max: 1.4, step: .02, def: 1.04 },
    { key: 'colorGrade', type: 'enum', options: [0, 1, 2], def: 1 }, // kekuatan color curves (dipertahankan untuk kompatibilitas)
    { key: 'colorScheme', type: 'enum', options: [0, 1, 2, 3], def: 1 },
    { key: 'fogQuality', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'cloudQuality', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'shadowDistance', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'reflection', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'bloom', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'motionBlur', type: 'bool', def: 0 },
    { key: 'lensFlare', type: 'bool', def: 1 },
    { key: 'surfaceRelief', type: 'bool', def: 1 },
    { key: 'waterStyle', type: 'enum', options: [0, 1, 2], def: 2 },
    { key: 'waterQuality', type: 'enum', options: [0, 1, 2, 3], def: 2 },
    { key: 'renderDistance', type: 'range', min: 100, max: 260, step: 20, def: 180 }
  ];
  const BY_KEY = {}; SCHEMA.forEach(s => { BY_KEY[s.key] = s; });
  // Belum diimplementasikan (tidak ada di UI, tidak disimpan): peta jalan F3-F5.
  const PLANNED = ['textureQuality', 'antiAliasing', 'ambientOcclusion', 'volumetricLighting', 'particleQuality', 'foliageQuality', 'postProcessing'];
  const PRESETS = {
    verylow: { resolution: .5,   adaptiveResolution: 1, shadowQuality: 0, exposure: 1,    colorGrade: 0, colorScheme: 1, fogQuality: 0, cloudQuality: 0, shadowDistance: 0, reflection: 0, bloom: 0, motionBlur: 0, lensFlare: 0, surfaceRelief: 0, waterStyle: 2, waterQuality: 0, renderDistance: 100 },
    low:     { resolution: .75,  adaptiveResolution: 1, shadowQuality: 1, exposure: 1,    colorGrade: 0, colorScheme: 1, fogQuality: 0, cloudQuality: 1, shadowDistance: 0, reflection: 0, bloom: 0, motionBlur: 0, lensFlare: 0, surfaceRelief: 0, waterStyle: 2, waterQuality: 1, renderDistance: 120 },
    medium:  { resolution: 1,    adaptiveResolution: 1, shadowQuality: 1, exposure: 1,    colorGrade: 0, colorScheme: 1, fogQuality: 1, cloudQuality: 1, shadowDistance: 0, reflection: 0, bloom: 0, motionBlur: 0, lensFlare: 0, surfaceRelief: 0, waterStyle: 2, waterQuality: 1, renderDistance: 160 },
    high:    { resolution: 1.5,  adaptiveResolution: 1, shadowQuality: 2, exposure: 1.04, colorGrade: 1, colorScheme: 1, fogQuality: 1, cloudQuality: 1, shadowDistance: 1, reflection: 1, bloom: 1, motionBlur: 0, lensFlare: 1, surfaceRelief: 1, waterStyle: 2, waterQuality: 2, renderDistance: 200 },
    extreme: { resolution: 2.25, adaptiveResolution: 1, shadowQuality: 3, exposure: 1.1,  colorGrade: 2, colorScheme: 2, fogQuality: 2, cloudQuality: 2, shadowDistance: 2, reflection: 2, bloom: 2, motionBlur: 1, lensFlare: 1, surfaceRelief: 1, waterStyle: 2, waterQuality: 3, renderDistance: 260 }
  };
  const SUPERSAMPLE = { extreme: 1.25 };                           // hanya Extreme boleh melebihi DPR perangkat

  const isNum = v => typeof v === 'number' && isFinite(v);
  function clampSetting(key, raw) {
    const s = BY_KEY[key]; if (!s) return undefined;
    if (s.type === 'bool') return (raw === true || raw === 1 || raw === '1') ? 1 : (raw === false || raw === 0 || raw === '0') ? 0 : s.def;
    const n = (typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : raw;
    if (!isNum(n)) return s.def;
    if (s.type === 'range') return Math.round(Math.min(s.max, Math.max(s.min, n)) * 100) / 100;
    const r = Math.round(n); return s.options.indexOf(r) >= 0 ? r : s.def;
  }
  function sanitizeValues(obj) {
    const src = obj && typeof obj === 'object' ? obj : {}, out = {};
    SCHEMA.forEach(s => { out[s.key] = clampSetting(s.key, src[s.key]); });
    return out;
  }
  const defaultPreset = coarse => coarse ? 'medium' : 'high';
  const defaultCustom = () => sanitizeValues(PRESETS.high);
  const defaultConfig = coarse => ({ v: 4, profile: 'auto', preset: defaultPreset(coarse), fps: coarse ? 60 : 0, custom: defaultCustom() });
  function legacyColorScheme(grade) {
    const strength = clampSetting('colorGrade', grade);
    // Legacy strength was an intensity control, not a named palette. Map it to
    // the closest conservative palette while retaining colorGrade separately.
    return strength === 0 ? 0 : strength === 1 ? 1 : 2;
  }
  function normalizeConfig(raw, coarse) {
    const d = defaultConfig(coarse);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
    const preset = PRESET_IDS.indexOf(raw.preset) >= 0 ? raw.preset : d.preset;
    const f = Number(raw.fps); let fps = FPS_OPTIONS.indexOf(f) >= 0 ? f : 0;
    // v2 records contain explicit user values and remain manual; v3 already
    // had the profile system. Both are upgraded in-place to the v4 schema.
    const profile = raw.v === 2 ? 'manual' : (PROFILE_IDS.indexOf(raw.profile) >= 0 ? raw.profile : 'manual');
    const sourceCustom = raw.custom && typeof raw.custom === 'object' && !Array.isArray(raw.custom) ? Object.assign({}, raw.custom) : {};
    if ((raw.v == null || Number(raw.v) < 4) && !Object.prototype.hasOwnProperty.call(sourceCustom, 'colorScheme')) {
      sourceCustom.colorScheme = legacyColorScheme(sourceCustom.colorGrade);
    }
    const custom = sanitizeValues(sourceCustom);
    // F11.6 mobile default was 45 FPS; lift that exact untouched default to 60 FPS in F11.7.
    if (coarse && (raw.v === 3 || raw.v === 4) && profile === 'auto' && preset === 'medium' && f === 45 && JSON.stringify(custom) === JSON.stringify(defaultCustom())) fps = 60;
    return { v: 4, profile, preset, fps, custom };
  }
  const isPositive = v => isNum(v) && v > 0;
  function tierFor(n, limits) {
    if (!isPositive(n)) return null;
    for (let i = 0; i < limits.length; i++) if (n <= limits[i]) return i;
    return limits.length;
  }
  function recommendPreset(capabilities, coarse) {
    const c = capabilities && typeof capabilities === 'object' ? capabilities : {};
    const tiers = [];
    const ram = tierFor(c.deviceMemory, [2, 4, 8, 16]);
    const cpu = tierFor(c.hardwareConcurrency, [2, 4, 6, 8]);
    const tex = tierFor(c.maxTextureSize, [2048, 4096, 8192, 16384]);
    const rb = tierFor(c.maxRenderbufferSize, [2048, 4096, 8192, 16384]);
    [ram, cpu, tex, rb].forEach(v => { if (v !== null) tiers.push(v); });
    if (!tiers.length) {
      const tier = coarse ? 2 : 3; // Auto touch defaults to Medium when GPU capability APIs are unavailable
      return { tier, preset: AUTO_PRESETS[tier], fallback: true };
    }
    const average = Math.floor(tiers.reduce((a, b) => a + b, 0) / tiers.length + .5);
    const weakest = Math.min.apply(null, tiers);
    const measuredTier = Math.max(0, Math.min(4, average, weakest + 2)); // satu sinyal lemah membatasi optimisme skor
    const tier = coarse ? Math.min(2, measuredTier) : measuredTier; // perangkat sentuh dibatasi maksimum Medium di Auto
    return { tier, preset: AUTO_PRESETS[tier], fallback: false };
  }
  function resolveProfile(profile, autoPreset, manualPreset) {
    const autoIndex = PRESET_IDS.indexOf(autoPreset);
    const base = autoIndex < 0 ? 'medium' : PRESET_IDS[Math.min(autoIndex, 3)];
    const i = PRESET_IDS.indexOf(base);
    if (profile === 'manual') return PRESET_IDS.indexOf(manualPreset) >= 0 ? manualPreset : base;
    if (profile === 'performance') return PRESET_IDS[Math.max(0, i - 1)];
    if (profile === 'quality') return PRESET_IDS[Math.min(3, i + 1)];
    return base;
  }
  // sh lama = ukuran shadow map (0..4096) -> tingkat baru
  function shadowFromBytes(n) { if (n <= 0) return 0; if (n <= 768) return 1; if (n <= 1536) return 2; if (n <= 3072) return 3; return 4; }
  // read(key) -> string | null. Tidak pernah melempar; tidak menghapus kunci lama.
  function migrate(read, coarse) {
    const get = k => { try { return read(k); } catch (_) { return null; } };
    const cur = get(KEY);
    if (cur != null) {
      try {
        const o = JSON.parse(cur);
        if (o && typeof o === 'object' && o.v === 4) return { cfg: normalizeConfig(o, coarse), source: 'v4' };
        if (o && typeof o === 'object' && o.v === 3) return { cfg: normalizeConfig(o, coarse), source: 'v3' };
        if (o && typeof o === 'object' && o.v === 2) return { cfg: normalizeConfig(o, coarse), source: 'v2' };
      } catch (_) { }
    }
    const cfg = defaultConfig(coarse); let legacy = false;
    const op = get(KEY_OLD);
    if (op != null && String(op).trim() !== '') { const i = Number(op); if (isNum(i) && Number.isInteger(i) && i >= 0 && i < PRESET_IDS.length) { cfg.preset = PRESET_IDS[i]; legacy = true; } }
    const ok = get(KEY_OLD_CUSTOM);
    if (ok != null) {
      try {
        const k = JSON.parse(ok);
        if (k && typeof k === 'object' && !Array.isArray(k)) {
          const c = {}, num = v => (typeof v === 'string' && v.trim() !== '') ? Number(v) : v;
          if ('pr' in k) c.resolution = k.pr;
          if ('sh' in k && isNum(num(k.sh))) c.shadowQuality = shadowFromBytes(num(k.sh));
          if ('ex' in k) c.exposure = k.ex;
          if ('rf' in k) c.reflection = k.rf; if ('bl' in k) c.bloom = k.bl; if ('mb' in k) c.motionBlur = k.mb;
          if ('lf' in k) c.lensFlare = k.lf; if ('px' in k) c.surfaceRelief = k.px;
          const base = Object.assign({}, cfg.custom, c);
          base.colorGrade = clampSetting('resolution', base.resolution) >= 1.5 ? 1 : 0;
          base.colorScheme = legacyColorScheme(base.colorGrade);
          cfg.custom = sanitizeValues(base); legacy = true;
        }
      } catch (_) { }
    }
    if (legacy) cfg.profile = 'manual';
    return { cfg, source: legacy ? 'legacy' : 'default' };
  }
  function shadowDistanceWorld(level, coarse) { const index = clampSetting('shadowDistance', level); const requested = SHADOW_DISTANCE[index]; return coarse ? Math.min(requested, 42) : requested; }
  function effectiveAtmosphereSettings(settings, coarse) {
    const s = settings && typeof settings === 'object' ? settings : {};
    const colorIndex = clampSetting('colorScheme', s.colorScheme);
    return { colorScheme: COLOR_SCHEMES[colorIndex] || 'tropical', fog: Math.min(clampSetting('fogQuality', s.fogQuality), coarse ? 1 : 2), clouds: Math.min(clampSetting('cloudQuality', s.cloudQuality), coarse ? 1 : 2), grading: Math.min(clampSetting('colorGrade', s.colorGrade), coarse ? 1 : 2), shadows: Number(s.shadowQuality) > 0 ? (coarse ? 1 : (Number(s.shadowQuality) >= 3 ? 2 : 1)) : 0, shadowDistance: shadowDistanceWorld(s.shadowDistance, coarse) };
  }
  function resolve(cfg) {
    const vals = cfg.preset === 'custom' ? cfg.custom : PRESETS[cfg.preset];
    const out = Object.assign({}, vals); out.ss = SUPERSAMPLE[cfg.preset] || 1; out.shadow = SHADOW[out.shadowQuality]; out.colorSchemeName = COLOR_SCHEMES[out.colorScheme] || 'tropical'; out.shadowDistanceWorld = shadowDistanceWorld(out.shadowDistance, false); return out;
  }
  function pixelRatioCap(s, dpr) { const d = isNum(dpr) && dpr > 0 ? dpr : 1; return Math.min(s.resolution, d * (s.ss || 1)); }
  // Touch devices start slightly sharper at Medium+, but adaptive scaling can trade detail for frame time.
  function devicePixelRatioCap(s, dpr, coarse) { const raw=pixelRatioCap(s,dpr);if(!coarse)return Math.min(raw,2.25);const d=isNum(dpr)&&dpr>0?dpr:1,cap=Math.min(d*1.25,1.25),wanted=s.resolution>=1?Math.max(raw,Math.min(1.15,cap)):raw;return Math.min(wanted,cap); }
  function adaptiveFloor(cap, coarse) { return Math.min(cap, coarse ? .8 : .6); }
  // Snap pusat shadow ke texel agar peta bayangan tidak bergetar saat kamera bergerak.
  function snapShadowCenter(x, z, mapSize, halfExtent) {
    const size = isPositive(mapSize) ? mapSize : 512, extent = isPositive(halfExtent) ? halfExtent : 20;
    const texel = (extent * 2) / size;
    return { x: Math.round((isNum(x) ? x : 0) / texel) * texel, z: Math.round((isNum(z) ? z : 0) / texel) * texel, texel };
  }
  function reflectionTargetSize(level, coarse) { if (!(level > 0)) return 0; return coarse ? (level >= 2 ? 128 : 96) : (level >= 2 ? 256 : 128); }
  function effectiveWaterQuality(level, coarse) { const n = Number(level); return Number.isFinite(n) ? Math.max(0, Math.min(coarse ? 2 : 3, Math.round(n))) : 0; }
  const adaptiveTarget = fpsLimit => Math.min(fpsLimit > 0 ? fpsLimit : 60, 60);

  // Pembatas FPS (accumulator). pass(now) true = jalankan frame. Frame yang dilewati tidak mengubah waktu game.
  function createLimiter() {
    let limit = 0, interval = 0, next = 0, passed = 0, skipped = 0;
    return {
      set(fps) { limit = fps > 0 ? fps : 0; interval = limit ? 1000 / limit : 0; next = 0; },
      pass(now) {
        if (!interval) { passed++; return true; }
        if (next && now + 1 < next) { skipped++; return false; }                 // toleransi jitter 1 ms
        next = (next && now - next < interval) ? next + interval : now + interval; // jaga ritme; mulai ulang bila tertinggal > 1 interval
        passed++; return true;
      },
      stats() { return { limit, passed, skipped }; }
    };
  }
  // Resolusi adaptif: sample(now, {pr, cap, floor, target}) dipanggil tiap frame yang DIRENDER.
  function createAdaptive() {
    let t0 = 0, frames = 0, last = -1e9, hold = 0;
    return {
      reset(now, holdMs) { t0 = 0; frames = 0; hold = now + (holdMs == null ? 4000 : holdMs); },
      idle() { t0 = 0; frames = 0; },
      sample(now, st) {
        if (!t0) { t0 = now; frames = 0; return null; }
        frames++;
        const el = now - t0; if (el < 1500) return null;
        const fps = frames * 1000 / el; t0 = now; frames = 0;
        if (now < hold || now - last < 3000) return null;
        let q = st.pr;
        if (fps < st.target * .8 && st.pr > st.floor) q = Math.max(st.floor, Math.round((st.pr - .15) * 1000) / 1000);
        else if (fps > st.target * .95 && st.pr < st.cap) q = Math.min(st.cap, Math.round((st.pr + .1) * 1000) / 1000);
        if (q === st.pr) return null;
        last = now; return { pr: q, fps };
      }
    };
  }
  return { KEY, KEY_OLD, KEY_OLD_CUSTOM, COLOR_SCHEMES, SHADOW_DISTANCE, PRESET_IDS, PRESET_LABEL, PROFILE_IDS, PROFILE_LABEL, AUTO_PRESETS, FPS_OPTIONS, SHADOW, SCHEMA, PLANNED, PRESETS, SUPERSAMPLE,
    clampSetting, sanitizeValues, defaultConfig, defaultCustom, normalizeConfig, migrate, recommendPreset, resolveProfile, legacyColorScheme, resolve, shadowDistanceWorld, effectiveAtmosphereSettings, pixelRatioCap, devicePixelRatioCap, adaptiveFloor, snapShadowCenter, reflectionTargetSize, effectiveWaterQuality, adaptiveTarget, createLimiter, createAdaptive };
});
