/* RAFT graphics-core: logika murni sistem grafis (tanpa DOM dan tanpa THREE) agar bisa diuji di Node.
   Isi: skema pengaturan, preset sebagai data, validasi, migrasi konfigurasi lama,
   pembatas FPS, refleksi planar, dan pengendali resolusi adaptif. Dipakai oleh js/graphics.js. */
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
  const AUTO_PRESETS = ['verylow', 'low', 'medium', 'high', 'high'];
  const FPS_OPTIONS = [0, 30, 45, 60, 90, 120];                  // 0 = tanpa batas
  // tingkat shadow: 0 mati, 1 = 512 PCF, 2 = 1024 PCF, 3 = 2048 PCFSoft, 4 = 4096 PCFSoft
  const SHADOW = [{ size: 0, soft: false }, { size: 512, soft: false }, { size: 1024, soft: false }, { size: 2048, soft: true }, { size: 4096, soft: true }];
  const SCHEMA = [
    { key: 'resolution', type: 'range', min: .5, max: 2.5, step: .25, def: 1.5 },   // batas pixel ratio
    { key: 'adaptiveResolution', type: 'bool', def: 1 },
    { key: 'shadowQuality', type: 'enum', options: [0, 1, 2, 3, 4], def: 3 },
    { key: 'exposure', type: 'range', min: .8, max: 1.4, step: .02, def: 1.04 },
    { key: 'colorGrade', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'reflection', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'bloom', type: 'enum', options: [0, 1, 2], def: 1 },
    { key: 'motionBlur', type: 'bool', def: 0 },
    { key: 'lensFlare', type: 'bool', def: 1 },
    { key: 'surfaceRelief', type: 'bool', def: 1 }
  ];
  const BY_KEY = {}; SCHEMA.forEach(s => { BY_KEY[s.key] = s; });
  // Belum diimplementasikan (tidak ada di UI, tidak disimpan): peta jalan F3-F5.
  const PLANNED = ['shadowDistance', 'waterQuality', 'textureQuality', 'antiAliasing', 'ambientOcclusion', 'volumetricLighting', 'particleQuality', 'foliageQuality', 'postProcessing'];
  const PRESETS = {
    verylow: { resolution: .5,   adaptiveResolution: 1, shadowQuality: 0, exposure: 1,    colorGrade: 0, reflection: 0, bloom: 0, motionBlur: 0, lensFlare: 0, surfaceRelief: 0 },
    low:     { resolution: .75,  adaptiveResolution: 1, shadowQuality: 1, exposure: 1,    colorGrade: 0, reflection: 0, bloom: 0, motionBlur: 0, lensFlare: 0, surfaceRelief: 0 },
    medium:  { resolution: 1,    adaptiveResolution: 1, shadowQuality: 2, exposure: 1,    colorGrade: 1, reflection: 1, bloom: 0, motionBlur: 0, lensFlare: 1, surfaceRelief: 0 },
    high:    { resolution: 1.5,  adaptiveResolution: 1, shadowQuality: 3, exposure: 1.04, colorGrade: 1, reflection: 1, bloom: 1, motionBlur: 0, lensFlare: 1, surfaceRelief: 1 },
    extreme: { resolution: 2.25, adaptiveResolution: 1, shadowQuality: 4, exposure: 1.1,  colorGrade: 2, reflection: 2, bloom: 2, motionBlur: 1, lensFlare: 1, surfaceRelief: 1 }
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
  const clampRenderDistance = (raw, fallback = 360) => { const n = (typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : raw; return isNum(n) ? Math.round(Math.min(4800, Math.max(100, n)) / 20) * 20 : fallback; };
  const defaultConfig = coarse => ({ v: 6, profile: 'auto', preset: defaultPreset(coarse), fps: coarse ? 60 : 0, renderDistance: coarse ? 1000 : 2000, custom: defaultCustom() });
  function normalizeConfig(raw, coarse) {
    const d = defaultConfig(coarse);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
    const preset = PRESET_IDS.indexOf(raw.preset) >= 0 ? raw.preset : d.preset;
    const f = Number(raw.fps); let fps = FPS_OPTIONS.indexOf(f) >= 0 ? f : 0;
    // A v2 record already contains explicit user settings, so migrate it to Manual.
    const profile = raw.v === 2 ? 'manual' : (PROFILE_IDS.indexOf(raw.profile) >= 0 ? raw.profile : 'manual');
    const custom = sanitizeValues(raw.custom);
    let renderDistance = clampRenderDistance(raw.renderDistance, d.renderDistance);
    // F11.51 raises the untouched F11.50 defaults; preserve custom values and migrate only the old defaults.
    if (raw.v === 5 && raw.renderDistance === (coarse ? 520 : 900)) renderDistance = d.renderDistance;
    // F11.6 mobile default was 45 FPS; lift that exact untouched default to 60 FPS in F11.7.
    if (coarse && raw.v === 3 && profile === 'auto' && preset === 'medium' && f === 45 && JSON.stringify(custom) === JSON.stringify(defaultCustom())) fps = 60;
    return { v: 6, profile, preset, fps, renderDistance, custom };
  }
  const isPositive = v => isNum(v) && v > 0;
  // Capability probe aman untuk renderer yang belum siap / konteks WebGL terbatas.
  function maxAnisotropy(renderer, ceiling = 4) {
    const limit = isPositive(ceiling) ? Math.max(1, Math.floor(ceiling)) : 1;
    try {
      const capabilities = renderer && renderer.capabilities;
      const probe = capabilities && capabilities.getMaxAnisotropy;
      const value = typeof probe === 'function' ? probe.call(capabilities) : 1;
      return isPositive(value) ? Math.max(1, Math.min(limit, Math.floor(value))) : 1;
    } catch (_) { return 1; }
  }
  // Renderer strings are an optional local hint only. Capability limits remain
  // the primary signal because browsers may mask WEBGL_debug_renderer_info.
  function detectGpuFamily(renderer) {
    const value = typeof renderer === 'string' ? renderer.toLowerCase().replace(/\s+/g, ' ').trim() : '';
    if (/mali[- ]?g615(?:\s|$|-)/.test(value)) return 'mali-g615';
    if (/mali[- ]?/.test(value)) return 'mali-other';
    if (/adreno/.test(value)) return 'adreno';
    if (/powervr/.test(value)) return 'powervr';
    if (/apple gpu|apple m[0-9]/.test(value)) return 'apple-gpu';
    return 'unknown';
  }
  // Conservative capability budget for touch GPUs. Vendor hints can only
  // lower the budget; they never upgrade a device beyond measured limits.
  function mobileGpuBudget(capabilities, coarse) {
    const c = capabilities && typeof capabilities === 'object' ? capabilities : {};
    const family = detectGpuFamily(c.gpuRenderer || c.renderer);
    if (!coarse) return Object.freeze({ coarse: false, tier: 3, label: 'Desktop', gpuFamily: family, fallback: false,
      maxNativeScale: 2.25, adaptiveFloorRatio: .6, maxShadowQuality: 4,
      maxReflectionLevel: 2, reflectionBaseSize: 512, reflectionMaxSide: 768,
      reflectionIntervalMs: 1500, maxAnisotropy: 4, pbrTextureSize: 128 });
    const valid = v => isPositive(v) ? v : null;
    const texture = valid(c.maxTextureSize), buffer = valid(c.maxRenderbufferSize);
    const units = valid(c.maxTextureImageUnits), memory = valid(c.deviceMemory), cores = valid(c.hardwareConcurrency);
    const explicitWebgl1 = c.webgl2 === false;
    const lowFragment = c.fragmentHighp === false;
    let tier = 1, fallback = false;
    const capacityEvidence = [texture, buffer, units, memory, cores].some(v => v !== null);
    fallback = !capacityEvidence;
    if (explicitWebgl1 || lowFragment || (texture !== null && texture < 4096) ||
        (buffer !== null && buffer < 2048) || (units !== null && units < 8)) tier = 0;
    else if (c.webgl2 === true && texture >= 8192 && buffer >= 4096 && units >= 8 &&
        c.fragmentHighp !== false && (memory >= 6 || cores >= 6)) tier = 2;
    if (c.webgl2 === true && texture >= 16384 && buffer >= 8192 && units >= 16 &&
        c.fragmentHighp === true && memory >= 8 && cores >= 8) tier = 3;
    if (memory !== null && memory <= 2 || cores !== null && cores <= 2) tier = Math.min(tier, 0);
    else if (memory !== null && memory <= 4 || cores !== null && cores <= 4) tier = Math.min(tier, 1);
    const tiers = [
      { label: 'Conservative', adaptiveFloorRatio: .62, maxShadowQuality: 1, maxReflectionLevel: 0, reflectionBaseSize: 0, reflectionMaxSide: 0, reflectionIntervalMs: 6000, maxAnisotropy: 1, pbrTextureSize: 32 },
      { label: 'Balanced', adaptiveFloorRatio: .70, maxShadowQuality: 1, maxReflectionLevel: 1, reflectionBaseSize: 320, reflectionMaxSide: 384, reflectionIntervalMs: 4200, maxAnisotropy: 2, pbrTextureSize: 64 },
      { label: 'Enhanced', adaptiveFloorRatio: .78, maxShadowQuality: 2, maxReflectionLevel: 2, reflectionBaseSize: 448, reflectionMaxSide: 512, reflectionIntervalMs: 3000, maxAnisotropy: 2, pbrTextureSize: 64 },
      { label: 'High capability', adaptiveFloorRatio: .82, maxShadowQuality: 2, maxReflectionLevel: 2, reflectionBaseSize: 512, reflectionMaxSide: 640, reflectionIntervalMs: 2400, maxAnisotropy: 4, pbrTextureSize: 128 }
    ];
    let selected = Object.assign({}, tiers[tier]);
    // Mali-G615 is treated as a bandwidth-sensitive mobile GPU even when the
    // CPU/RAM and maximum GL limits look high. Keep native DPR, smaller planar
    // reflections, 512 shadow maps and slower reflection refreshes by default.
    if (family === 'mali-g615') {
      tier = Math.min(tier, 2);
      selected = Object.assign({}, tiers[tier], {
        label: 'Mali G615 Balanced', adaptiveFloorRatio: Math.min(selected.adaptiveFloorRatio, .68),
        maxShadowQuality: Math.min(selected.maxShadowQuality, 1),
        maxReflectionLevel: Math.min(selected.maxReflectionLevel, 1),
        reflectionBaseSize: selected.maxReflectionLevel > 0 ? Math.min(selected.reflectionBaseSize, 320) : 0,
        reflectionMaxSide: selected.maxReflectionLevel > 0 ? Math.min(selected.reflectionMaxSide, 384) : 0,
        reflectionIntervalMs: Math.max(selected.reflectionIntervalMs, 4800),
        maxAnisotropy: Math.min(selected.maxAnisotropy, 2),
        pbrTextureSize: Math.min(selected.pbrTextureSize, 64)
      });
    }
    const reportedAnisotropy = valid(c.maxAnisotropy);
    return Object.freeze(Object.assign({ coarse: true, tier, gpuFamily: family, fallback, maxNativeScale: 1 }, selected, {
      maxAnisotropy: Math.max(1, Math.min(selected.maxAnisotropy, reportedAnisotropy || 1))
    }));
  }
  // Manual settings remain stored exactly as selected; this produces the
  // effective safe settings applied to a touch GPU at runtime.
  function applyMobileBudget(settings, budget, coarse) {
    const out = Object.assign({}, settings || {});
    if (!coarse || !budget || !budget.coarse) return out;
    out.resolution = Math.min(isPositive(out.resolution) ? out.resolution : 1, budget.maxNativeScale || 1);
    out.ss = 1;
    out.shadowQuality = Math.min(Number.isFinite(out.shadowQuality) ? out.shadowQuality : 0, budget.maxShadowQuality);
    out.shadow = SHADOW[out.shadowQuality] || SHADOW[0];
    out.reflection = Math.min(Number.isFinite(out.reflection) ? out.reflection : 0, budget.maxReflectionLevel);
    out.motionBlur = 0;
    if (budget.tier <= 1) out.surfaceRelief = 0;
    if (budget.tier === 0) { out.bloom = 0; out.lensFlare = 0; }
    else if (budget.tier === 1) out.bloom = Math.min(out.bloom || 0, 1);
    return out;
  }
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
      const tier = coarse ? 1 : 3;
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
        if (o && typeof o === 'object' && (o.v === 3 || o.v === 4 || o.v === 5 || o.v === 6)) return { cfg: normalizeConfig(o, coarse), source: 'v' + o.v };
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
          cfg.custom = sanitizeValues(base); legacy = true;
        }
      } catch (_) { }
    }
    if (legacy) cfg.profile = 'manual';
    return { cfg, source: legacy ? 'legacy' : 'default' };
  }
  function resolve(cfg) {
    const vals = cfg.preset === 'custom' ? cfg.custom : PRESETS[cfg.preset];
    const out = Object.assign({}, vals); out.ss = SUPERSAMPLE[cfg.preset] || 1; out.shadow = SHADOW[out.shadowQuality]; return out;
  }
  function resolutionPercent(scale) { return Math.round(clampSetting('resolution', scale) * 100); }
  function resolutionScale(percent) { const n = (typeof percent === 'string' && percent.trim() !== '') ? Number(percent) : percent; return clampSetting('resolution', isNum(n) ? n / 100 : 1.5); }
  // Resolution is a percentage of the device's native DPR: 100% means native pixels.
  function pixelRatioCap(s, dpr) { const d = isNum(dpr) && dpr > 0 ? dpr : 1; return d * s.resolution * (s.ss || 1); }
  // Bound supersampling relative to the device DPR, while preserving native 100%.
  function devicePixelRatioCap(s, dpr, coarse, budget) { const d = isNum(dpr) && dpr > 0 ? dpr : 1; const ceiling = coarse ? (budget && isPositive(budget.maxNativeScale) ? budget.maxNativeScale : 1.75) : 2.25; return Math.min(pixelRatioCap(s, d), d * ceiling); }
  function adaptiveFloor(cap, coarse, dpr, budget) { const d = isNum(dpr) && dpr > 0 ? dpr : 1; const ratio = coarse ? (budget && isPositive(budget.adaptiveFloorRatio) ? budget.adaptiveFloorRatio : .85) : .6; return Math.min(cap, d * ratio); }
  // Snap pusat shadow ke texel agar peta bayangan tidak bergetar saat kamera bergerak.
  function snapShadowCenter(x, z, mapSize, halfExtent) {
    const size = isPositive(mapSize) ? mapSize : 512, extent = isPositive(halfExtent) ? halfExtent : 20;
    const texel = (extent * 2) / size;
    return { x: Math.round((isNum(x) ? x : 0) / texel) * texel, z: Math.round((isNum(z) ? z : 0) / texel) * texel, texel };
  }
  // Refleksi planar memakai satu render pass; ukuran mengikuti rasio layar, bukan cubemap enam sisi.
  function reflectionTargetDimensions(width, height, level, coarse, budget) {
    if (!(level > 0)) return { width: 0, height: 0 };
    const w = isPositive(width) ? width : 16, h = isPositive(height) ? height : 9;
    const base = coarse ? (budget && budget.coarse ? budget.reflectionBaseSize : (level >= 2 ? 448 : 320)) : (level >= 2 ? 768 : 512);
    if (!(base > 0)) return { width: 0, height: 0 };
    let rw = base, rh = Math.max(1, Math.round(base * h / w));
    const maxSide = coarse ? (budget && budget.coarse ? budget.reflectionMaxSide : (level >= 2 ? 640 : 512)) : 768;
    if (!(maxSide > 0)) return { width: 0, height: 0 };
    if (rh > maxSide) { const scale = maxSide / rh; rw = Math.max(96, Math.round(rw * scale)); rh = maxSide; }
    if (rw > maxSide) { const scale = maxSide / rw; rh = Math.max(96, Math.round(rh * scale)); rw = maxSide; }
    return { width: rw, height: rh };
  }
  function reflectPointY(point, planeY) {
    const p = point || {}, y = isNum(p.y) ? p.y : 0, py = isNum(planeY) ? planeY : 0;
    return { x: isNum(p.x) ? p.x : 0, y: py * 2 - y, z: isNum(p.z) ? p.z : 0 };
  }
  function reflectDirectionY(direction) {
    const d = direction || {};
    return { x: isNum(d.x) ? d.x : 0, y: -(isNum(d.y) ? d.y : 0), z: isNum(d.z) ? d.z : 0 };
  }
  // Kamera refleksi melihat sisi belakang objek; DoubleSide tetap tidak berubah.
  function reflectionMaterialSide(side, frontSide, backSide) {
    if (side === frontSide) return backSide;
    if (side === backSide) return frontSide;
    return side;
  }
  function patchWaterReflectionShader(shader, uniforms) {
    if (!shader || typeof shader.vertexShader !== 'string' || typeof shader.fragmentShader !== 'string') return false;
    if (!shader.vertexShader.includes('#include <common>') || !shader.vertexShader.includes('#include <project_vertex>') ||
        !shader.fragmentShader.includes('#include <common>') || !shader.fragmentShader.includes('#include <normal_fragment_maps>')) return false;
    shader.uniforms = shader.uniforms || {};
    Object.assign(shader.uniforms, uniforms || {});
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 raftReflectionMatrix;\nvarying vec4 vRaftReflectionCoord;');
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvRaftReflectionCoord = raftReflectionMatrix * modelMatrix * vec4(transformed, 1.0);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D raftReflectionMap;\nuniform float raftReflectionStrength;\nuniform vec2 raftReflectionTexelSize;\nuniform float raftReflectionDistortion;\nvarying vec4 vRaftReflectionCoord;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat raftReflectionValid = step(0.0001, vRaftReflectionCoord.w);\nvec2 raftReflectionUv = vRaftReflectionCoord.xy / max(vRaftReflectionCoord.w, 0.0001);\nvec2 raftReflectionWarpedUv = raftReflectionUv + normal.xy * raftReflectionTexelSize * raftReflectionDistortion;\nfloat raftReflectionBorder = min(min(raftReflectionWarpedUv.x, raftReflectionWarpedUv.y), min(1.0 - raftReflectionWarpedUv.x, 1.0 - raftReflectionWarpedUv.y));\nfloat raftReflectionEdge = smoothstep(0.0, 0.045, raftReflectionBorder) * raftReflectionValid;\nvec3 raftReflectionColor = texture2D(raftReflectionMap, clamp(raftReflectionWarpedUv, vec2(0.001), vec2(0.999))).rgb;\nfloat raftViewCosine = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\nfloat raftViewFresnel = 0.02 + 0.98 * pow(1.0 - raftViewCosine, 5.0);\nfloat raftReflectionMix = clamp(raftReflectionStrength * raftViewFresnel * raftReflectionEdge, 0.0, 0.92);\ndiffuseColor.rgb = mix(diffuseColor.rgb, raftReflectionColor, raftReflectionMix);');
    return true;
  }
  // Lightweight procedural surface shading; no extra texture fetches or render pass.
  // F11.74 adds wind-aware whitecaps and sun response while retaining the r128 shader chunks.
  function patchWaterSurfaceShader(shader, uniforms) {
    if (!shader || typeof shader.vertexShader !== 'string' || typeof shader.fragmentShader !== 'string') return false;
    if (!shader.vertexShader.includes('#include <common>') || !shader.vertexShader.includes('#include <project_vertex>') ||
        !shader.fragmentShader.includes('#include <common>') || !shader.fragmentShader.includes('#include <normal_fragment_maps>')) return false;
    shader.uniforms = shader.uniforms || {};
    Object.assign(shader.uniforms, uniforms || {});
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float raftWaterTime;\nvarying vec3 vRaftWaterWorldPosition;');
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvRaftWaterWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float raftWaterTime;\nuniform float raftWaterFoamStrength;\nuniform float raftWaterWindStrength;\nuniform vec3 raftWaterSunColor;\nuniform float raftWaterSunEnergy;\nvarying vec3 vRaftWaterWorldPosition;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat raftWaterWind = clamp(raftWaterWindStrength, 0.65, 2.0);\nvec3 raftWaterViewDir = normalize(vViewPosition);\nfloat raftWaterFacing = clamp(dot(normalize(normal), raftWaterViewDir), 0.0, 1.0);\nfloat raftWaterFresnel = pow(1.0 - raftWaterFacing, 5.0);\nfloat raftWaterDistance = smoothstep(18.0, 145.0, length(vViewPosition));\nvec3 raftWaterShallow = vec3(0.012, 0.205, 0.245);\nvec3 raftWaterDeep = vec3(0.004, 0.052, 0.125);\nvec3 raftWaterBase = mix(raftWaterShallow, raftWaterDeep, raftWaterDistance * 0.84);\nfloat raftWaterWaveA = sin(vRaftWaterWorldPosition.x * 0.11 + vRaftWaterWorldPosition.z * 0.07 + raftWaterTime * (0.64 + raftWaterWind * 0.12));\nfloat raftWaterWaveB = sin(vRaftWaterWorldPosition.z * 0.17 - vRaftWaterWorldPosition.x * 0.09 - raftWaterTime * (0.52 + raftWaterWind * 0.10));\nfloat raftWaterWaveSignal = raftWaterWaveA * 0.56 + raftWaterWaveB * 0.44;\nfloat raftWaterCrest = clamp(0.18 + vRaftWaterWorldPosition.y * 0.30 + raftWaterWaveSignal * 0.38, 0.0, 1.0);\nfloat raftWaterFoamEdge = smoothstep(0.52, 0.86, raftWaterCrest);\nfloat raftWaterFoamPattern = smoothstep(0.16, 0.78, 0.5 + 0.5 * raftWaterWaveA * raftWaterWaveB);\nfloat raftWaterFoam = raftWaterFoamEdge * mix(0.62, 1.0, raftWaterFoamPattern) * raftWaterFoamStrength * clamp((raftWaterWind - 0.72) * 1.35, 0.25, 1.25) * (1.0 - raftWaterDistance * 0.58);\ndiffuseColor.rgb = mix(diffuseColor.rgb, raftWaterBase, 0.20 + raftWaterDistance * 0.24);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.86, 0.88), clamp(raftWaterFoam, 0.0, 0.9) * 0.34);\ndiffuseColor.rgb += vec3(0.025, 0.082, 0.105) * raftWaterFresnel * (0.22 + raftWaterDistance * 0.32);\n#if NUM_DIR_LIGHTS > 0\nvec3 raftWaterHalfDir = normalize(directionalLights[0].direction + raftWaterViewDir);\nfloat raftWaterGlint = pow(max(dot(normalize(normal), raftWaterHalfDir), 0.0), 76.0) * 0.18 * clamp(raftWaterSunEnergy, 0.0, 1.25);\ndiffuseColor.rgb += raftWaterSunColor * raftWaterGlint;\n#endif');
    return true;
  }
  function shouldCaptureReflection(started, active) { return !!started && (typeof active !== 'function' || !!active()); }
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
      reset(now, holdMs) { t0 = 0; frames = 0; hold = now + (holdMs == null ? 4000 : holdMs); last = -1e9; },
      idle() { t0 = 0; frames = 0; },
      sample(now, st) {
        if (!t0) { t0 = now; frames = 0; return null; }
        frames++;
        const el = now - t0; if (el < 1500) return null;
        const fps = frames * 1000 / el; t0 = now; frames = 0;
        if (now < hold || now - last < 3000) return null;
        let q = st.pr;
        const gpuReliable = st.gpuTimerAvailable === true && Number.isFinite(st.gpuP95) &&
          st.gpuSamples >= 8 && st.gpuP95 >= 0;
        if (gpuReliable) {
          // Do not lower resolution for a CPU-bound frame. Only use GPU timings
          // when enough non-blocking timer-query samples have accumulated.
          if (st.gpuP95 > st.target * .92 && st.pr > st.floor) q = Math.max(st.floor, Math.round((st.pr - .12) * 1000) / 1000);
          else if (st.gpuP95 < st.target * .68 && fps > st.target * .92 && st.pr < st.cap) q = Math.min(st.cap, Math.round((st.pr + .08) * 1000) / 1000);
        } else {
          if (fps < st.target * .8 && st.pr > st.floor) q = Math.max(st.floor, Math.round((st.pr - .15) * 1000) / 1000);
          else if (fps > st.target * .95 && st.pr < st.cap) q = Math.min(st.cap, Math.round((st.pr + .1) * 1000) / 1000);
        }
        if (q === st.pr) return null;
        last = now; return { pr: q, fps, source: gpuReliable ? 'gpu-timer' : 'frame-rate', gpuP95: gpuReliable ? st.gpuP95 : null };
      }
    };
  }
  return { KEY, KEY_OLD, KEY_OLD_CUSTOM, PRESET_IDS, PRESET_LABEL, PROFILE_IDS, PROFILE_LABEL, AUTO_PRESETS, FPS_OPTIONS, SHADOW, SCHEMA, PLANNED, PRESETS, SUPERSAMPLE,
    clampSetting, clampRenderDistance, maxAnisotropy, detectGpuFamily, mobileGpuBudget, applyMobileBudget, sanitizeValues, defaultConfig, defaultCustom, normalizeConfig, migrate, recommendPreset, resolveProfile, resolve, resolutionPercent, resolutionScale, pixelRatioCap, devicePixelRatioCap, adaptiveFloor, snapShadowCenter, reflectionTargetDimensions, reflectPointY, reflectDirectionY, reflectionMaterialSide, patchWaterReflectionShader, patchWaterSurfaceShader, shouldCaptureReflection, adaptiveTarget, createLimiter, createAdaptive };
});
