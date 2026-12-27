/* RAFT graphics: penghubung sistem grafis ke renderer Three.js + panel pengaturan.
   Logika murni (skema, preset, migrasi, pembatas FPS, adaptif) ada di graphics-core.js.
   raft.js memasangnya lewat RAFT.graphics.attach({T,R,S,C,sun,started}).
   Efek lama (refleksi, bloom, motion blur, lens flare, relief) dipindah dari "patch 2" di raft.js yang
   sebelumnya tidak pernah berjalan (ReferenceError). Implementasinya masih versi lama; diganti bertahap di F4. */
(function () {
  'use strict';
  const Core = window.RAFT && window.RAFT.graphicsCore;
  if (!Core) { console.error('[RAFT] graphics-core.js belum dimuat; sistem grafis tidak aktif.'); return; }

  const coarse = () => { try { return matchMedia('(pointer:coarse)').matches; } catch (_) { return false; } };
  const store = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { } } };
  const limiter = Core.createLimiter(), adaptive = Core.createAdaptive();

  const mig = Core.migrate(store.get, coarse());
  let cfg = mig.cfg, ctx = null, PR = 1, cap = 1, ver = 0, pending = false, uiRoot = null;
  let recommendation = Core.recommendPreset({}, coarse()), autoPreset = recommendation.preset;
  const activePreset = () => Core.resolveProfile(cfg.profile, autoPreset, cfg.preset);
  const resolvedConfig = () => Object.assign({}, cfg, { preset: activePreset() });
  let cur = Core.resolve(resolvedConfig());
  const save = () => store.set(Core.KEY, JSON.stringify(cfg));
  limiter.set(cfg.fps);
  if (mig.source === 'legacy' || mig.source === 'v2') save(); // v2/legacy -> v3; kunci lama dibiarkan
  function readCapabilities() {
    const n = window.navigator || {};
    let gl = null, maxTextureSize, maxRenderbufferSize;
    try { gl = ctx && ctx.R && ctx.R.getContext ? ctx.R.getContext() : null; } catch (_) { gl = null; }
    if (gl && gl.getParameter) {
      try { maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE); } catch (_) { }
      try { maxRenderbufferSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE); } catch (_) { }
    }
    return { deviceMemory: n.deviceMemory, hardwareConcurrency: n.hardwareConcurrency, maxTextureSize, maxRenderbufferSize };
  }
  function detectRecommendation() {
    recommendation = Core.recommendPreset(readCapabilities(), coarse());
    autoPreset = recommendation.preset;
    return recommendation;
  }

  // ---------- efek (port dari patch lama) ----------
  const GRADE = ['', 'contrast(1.04) saturate(1.1)', 'contrast(1.08) saturate(1.18)'];
  const FX = { rf: 0, bl: 0, mb: 0, lf: 0, px: 0 };
  const FLARES = [[.4, .07, '120,200,255', .5], [.7, .05, '255,180,120', .45], [1.2, .1, '160,255,200', .35], [1.7, .06, '255,140,200', .3]];
  let vg = null, cb = null, cm = null, pc = null, cc = null, ca = null, rs = 0, inCube = 0, bump = null, v3 = null, wrapped = false, tickTimer = 0;

  const mkCanvas = blend => { const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;display:none;mix-blend-mode:' + blend; document.body.appendChild(c); return c; };
  function orb(g, x, y, r, c, a, fd) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(' + c + ',' + a * fd + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function flare(g, w, h) {
    const sun = ctx.sun; if (sun.intensity < .25) return;
    v3.copy(sun.position).project(ctx.C);
    if (v3.z > 1 || Math.abs(v3.x) > 1.25 || Math.abs(v3.y) > 1.25) return;
    const sx = (v3.x * .5 + .5) * w, sy = (.5 - v3.y * .5) * h, dx = w / 2 - sx, dy = h / 2 - sy;
    const fd = Math.max(0, 1 - Math.hypot(v3.x, v3.y) / 1.4) * Math.min(1, sun.intensity / 1.2);
    g.globalCompositeOperation = 'lighter'; orb(g, sx, sy, h * .3, '255,240,200', .9, fd);
    for (let i = 0; i < FLARES.length; i++) { const a = FLARES[i]; orb(g, sx + dx * a[0], sy + dy * a[0], h * a[1], a[2], a[3], fd); }
  }
  function post() {
    if (!(FX.bl || FX.lf || FX.mb)) return;
    const W = innerWidth, H = innerHeight, cv = ctx.R.domElement;
    if ((FX.bl || FX.lf) && cb) {
      const w = W >> 2, h = H >> 2; if (cb.width !== w || cb.height !== h) { cb.width = w; cb.height = h; }
      const g = cb.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
      if (FX.bl) g.drawImage(cv, 0, 0, w, h); if (FX.lf) flare(g, w, h);
    }
    if (FX.mb && cm) {
      const w = W >> 1, h = H >> 1;
      if (cm.width !== w || cm.height !== h) { cm.width = w; cm.height = h; pc = document.createElement('canvas'); pc.width = w; pc.height = h; }
      const g = cm.getContext('2d'), p = pc.getContext('2d'); g.clearRect(0, 0, w, h); g.globalAlpha = .3; g.drawImage(pc, 0, 0); p.drawImage(cv, 0, 0, w, h);
    }
  }
  function wrapRender() {
    if (wrapped) return; wrapped = true;
    const R = ctx.R, S = ctx.S, r0 = R.render.bind(R);
    R.render = function (a, b) { r0(a, b); if (!inCube && a === S) post(); };
  }
  function makeBump() {
    const T = ctx.T, c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), d = g.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) { const x = i % 256, y = i >> 8, v = Math.min(255, ((Math.sin(x * .21) * Math.sin(y * .17) * .5 + .5) * .5 + Math.random() * .5) * 255) | 0; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 2); return t;
  }
  function fixMat(m) {                                   // tanpa alokasi; hanya sekali per versi pengaturan
    if (!m.isMeshStandardMaterial) return;
    const u = m.userData; if (u.gfxV === ver) return; u.gfxV = ver;
    if (FX.rf) { const intensity = ctx.water && m === ctx.water.material ? (FX.rf === 2 ? 1.6 : 1.25) : .8; if (m.envMapIntensity !== intensity) m.envMapIntensity = intensity; }
    if (FX.px) { if (!m.normalMap && !m.bumpMap && !u.rb) { m.bumpMap = bump || (bump = makeBump()); m.bumpScale = .9; u.rb = 1; m.needsUpdate = true; } }
    else if (u.rb) { m.bumpMap = null; u.rb = 0; m.needsUpdate = true; }
  }
  function visit(o) { const m = o.material; if (!m) return; if (Array.isArray(m)) { for (let i = 0; i < m.length; i++) fixMat(m[i]); } else fixMat(m); }
  function fxTick() {
    if (!ctx || !ctx.started()) return;
    const T = ctx.T, R = ctx.R, S = ctx.S, C = ctx.C;
    if (FX.rf) {
      const sz = Core.reflectionTargetSize(FX.rf, coarse());
      if (!cc || rs !== sz) { rs = sz; if (cc) cc.dispose(); cc = new T.WebGLCubeRenderTarget(sz, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); ca = new T.CubeCamera(.1, 900, cc); }
      const previousEnvironment = S.environment;
      const previousTarget = R.getRenderTarget ? R.getRenderTarget() : null;
      const previousWaterVisible = ctx.water ? ctx.water.visible : null;
      const previousAutoUpdate = R.shadowMap.autoUpdate;
      const previousShadowEnabled = R.shadowMap.enabled;
      let captured = false;
      try {
        // Capture dari permukaan air, bukan dari kepala pemain. Air disembunyikan agar tidak memantulkan dirinya sendiri.
        if (ctx.water) ctx.water.visible = false;
        S.environment = null; R.shadowMap.autoUpdate = false; R.shadowMap.enabled = false; inCube = 1;
        ca.position.set(C.position.x, ctx.water ? ctx.water.position.y + .22 : .35, C.position.z);
        ca.update(R, S); captured = true;
      } catch (err) {
        console.warn('[RAFT] Reflection capture gagal; renderer dipulihkan.', err);
        S.environment = previousEnvironment || null;
      } finally {
        inCube = 0; R.shadowMap.autoUpdate = previousAutoUpdate; R.shadowMap.enabled = previousShadowEnabled;
        if (ctx.water && previousWaterVisible !== null) ctx.water.visible = previousWaterVisible;
        // CubeCamera dapat meninggalkan render target aktif saat WebGL gagal; selalu kembalikan layar utama.
        try { R.setRenderTarget(previousTarget || null); } catch (_) { try { R.setRenderTarget(null); } catch (_) { } }
      }
      if (captured) {
        S.environment = cc.texture;
        if (ctx.water && ctx.water.material) { ctx.water.material.envMap = cc.texture; ctx.water.material.envMapIntensity = FX.rf === 2 ? 1.6 : 1.25; ctx.water.material.needsUpdate = true; }
      }
    } else {
      if (S.environment) S.environment = null;
      if (ctx.water && ctx.water.material && ctx.water.material.envMap) { ctx.water.material.envMap = null; ctx.water.material.needsUpdate = true; }
    }
    if (FX.rf || FX.px || pending) { S.traverse(visit); pending = false; }
  }
  function fxApply() {
    const R = ctx.R;
    FX.rf = cur.reflection | 0; FX.bl = cur.bloom | 0; FX.mb = cur.motionBlur | 0; FX.lf = cur.lensFlare | 0; FX.px = cur.surfaceRelief | 0;
    if (FX.bl || FX.lf || FX.mb) wrapRender();
    if (!v3) v3 = new ctx.T.Vector3();
    if (FX.bl || FX.lf) { cb = cb || mkCanvas('screen'); cb.style.display = 'block'; cb.style.filter = FX.bl ? 'blur(5px) brightness(.75) contrast(2.6)' : 'blur(1px)'; cb.style.opacity = FX.bl === 2 ? .6 : FX.bl ? .45 : 1; }
    else if (cb) cb.style.display = 'none';
    if (FX.mb) { cm = cm || mkCanvas('normal'); cm.style.display = 'block'; cm.style.filter = R.domElement.style.filter || ''; }
    else if (cm) cm.style.display = 'none';
    if (!FX.rf && ctx.S.environment) ctx.S.environment = null;
    if (!FX.rf && ctx.water && ctx.water.material && ctx.water.material.envMap) { ctx.water.material.envMap = null; ctx.water.material.needsUpdate = true; }
    pending = true;
    clearTimeout(tickTimer); tickTimer = setTimeout(fxTick, 40);  // terapkan segera bila game sedang berjalan
  }

  // ---------- penerapan pengaturan ----------
  function recompileAll() {
    ctx.S.traverse(o => { const m = o.material; if (!m) return; if (Array.isArray(m)) { for (let i = 0; i < m.length; i++) m[i].needsUpdate = true; } else m.needsUpdate = true; });
  }
  function apply() {
    if (!ctx) return;
    const T = ctx.T, R = ctx.R, sun = ctx.sun;
    cur = Core.resolve(resolvedConfig()); ver++;
    cap = Core.devicePixelRatioCap(cur, window.devicePixelRatio || 1, coarse()); PR = cap;
    R.setPixelRatio(PR); R.setSize(innerWidth, innerHeight);
    adaptive.reset(performance.now(), 4000);
    const sh = coarse() ? Core.SHADOW[Math.min(cur.shadowQuality, 2)] : cur.shadow; // perangkat sentuh maksimal shadow map 1024
    if (sh.size > 0) { R.shadowMap.enabled = true; sun.castShadow = true; sun.shadow.mapSize.set(sh.size, sh.size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.shadow.bias = -.00012; sun.shadow.normalBias = .035; }
    else { sun.castShadow = false; R.shadowMap.enabled = false; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    const type = sh.soft ? T.PCFSoftShadowMap : T.PCFShadowMap;
    if (R.shadowMap.type !== type) { R.shadowMap.type = type; recompileAll(); }
    R.shadowMap.needsUpdate = true;
    R.toneMappingExposure = cur.exposure;
    // Atmosfer adalah ShaderMaterial terpisah dari material objek; update uniform tanpa compile ulang shader.
    if (ctx.sky && ctx.sky.material && ctx.sky.material.uniforms && ctx.sky.material.uniforms.aq) ctx.sky.material.uniforms.aq.value = cur.atmosphereQuality | 0;
    R.domElement.style.filter = GRADE[cur.colorGrade] || ''; vg.style.display = cur.colorGrade ? 'block' : 'none';
    fxApply();
  }
  function attach(c) {
    if (ctx) return; ctx = c; detectRecommendation();
    vg = document.createElement('div'); vg.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;display:none;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,rgba(0,0,0,.34) 100%)';
    document.body.appendChild(vg);
    setInterval(fxTick, coarse() ? 6000 : 4000);
    apply();
  }
  const gate = now => limiter.pass(now);
  function frame(now) {
    if (!ctx || !cur.adaptiveResolution) { adaptive.idle(); return; }
    const r = adaptive.sample(now, { pr: PR, cap, floor: Core.adaptiveFloor(cap, coarse()), target: Core.adaptiveTarget(cfg.fps) });
    if (r) { PR = r.pr; ctx.R.setPixelRatio(PR); ctx.R.setSize(innerWidth, innerHeight); }
  }
  const idle = () => adaptive.idle();
  const shadowsOn = () => cur.shadow.size > 0;

  // ---------- API pengaturan ----------
  function refresh() { if (uiRoot && uiRoot.isConnected) renderUI(); }
  function setPreset(id) {
    if (Core.PRESET_IDS.indexOf(id) < 0) return false;
    cfg.profile = 'manual'; cfg.preset = id; save(); apply(); refresh(); return true;
  }
  function setProfile(id) {
    if (Core.PROFILE_IDS.indexOf(id) < 0) return false;
    if (id === 'manual' && cfg.profile !== 'manual') cfg.preset = activePreset();
    cfg.profile = id;
    if (id === 'auto') detectRecommendation();
    save(); apply(); refresh(); return true;
  }
  function setCustom(key, val) { const v = Core.clampSetting(key, val); if (v === undefined) return false; cfg.custom[key] = v; save(); if (activePreset() === 'custom') apply(); refresh(); return true; }
  function setFps(f) { f = Number(f); if (Core.FPS_OPTIONS.indexOf(f) < 0) return false; cfg.fps = f; limiter.set(f); save(); refresh(); return true; }
  function reset() { cfg = Core.defaultConfig(coarse()); detectRecommendation(); limiter.set(cfg.fps); save(); apply(); refresh(); }
  const state = () => ({ profile: cfg.profile, profileLabel: Core.PROFILE_LABEL[cfg.profile], preset: activePreset(), manualPreset: cfg.preset, autoPreset, recommendation: Object.assign({}, recommendation), fps: cfg.fps, custom: Object.assign({}, cfg.custom), effective: Object.assign({}, cur), pixelRatio: PR, cap, source: mig.source, attached: !!ctx, fx: Object.assign({}, FX), version: ver });
  const stats = () => Object.assign({ pixelRatio: PR, cap }, limiter.stats());

  // ---------- dispose (pemain lain keluar, dll.) ----------
  function disposeTree(root) {
    if (!root) return;
    root.traverse(o => {
      if (o.geometry && !o.isSprite && o.geometry.dispose) o.geometry.dispose();   // geometri Sprite dipakai bersama
      const m = o.material; if (!m) return;
      const list = Array.isArray(m) ? m : [m];
      for (let i = 0; i < list.length; i++) { const x = list[i]; if (window.RaftPBR && window.RaftPBR.forget) window.RaftPBR.forget(x); if (x.isSpriteMaterial && x.map && x.map.dispose) x.map.dispose(); if (x.dispose) x.dispose(); }
    });
  }

  // ---------- UI panel ----------
  const BS = 'padding:10px 12px;margin:3px;border:0;border-radius:9px;font-size:15px;color:#fff;background:', ON = '#2fb4d6', OFF = 'rgba(255,255,255,.14)';
  const SEL = 'min-height:38px;font-size:14px;padding:4px 6px;border-radius:8px;background:#123;color:#fff;border:1px solid rgba(255,255,255,.25)';
  const ROW = (l, c) => '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:7px 0;font-size:14px"><span>' + l + '</span>' + c + '</div>';
  const OPT = (k, list, v) => '<select data-k="' + k + '" style="' + SEL + '">' + list.map((n, i) => '<option value="' + i + '"' + (i === v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>';
  const CHK = (k, v) => '<input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + ' style="width:26px;height:26px">';
  const RNG = (k, s, v) => '<span style="flex:1;display:flex;align-items:center;gap:8px;max-width:58%"><input type="range" data-k="' + k + '" min="' + s.min + '" max="' + s.max + '" step="' + s.step + '" value="' + v + '" style="flex:1;min-height:30px"><b id="gv_' + k + '" style="min-width:42px;text-align:right">' + v + '</b></span>';
  function renderUI() {
    const sc = {}; Core.SCHEMA.forEach(s => { sc[s.key] = s; });
    const current = activePreset();
    const profileHelp = cfg.profile === 'auto' ? 'Auto memilih preset dari kemampuan perangkat.' : cfg.profile === 'performance' ? 'Performance menurunkan satu tingkat dari Auto.' : cfg.profile === 'quality' ? 'Quality menaikkan satu tingkat dari Auto (maksimum High).' : 'Manual memakai preset yang kamu pilih.';
    let h = '<div style="opacity:.8;font-size:13px">Profil perangkat</div>' + Core.PROFILE_IDS.map(id => '<button data-profile="' + id + '" style="' + BS + (cfg.profile === id ? ON : OFF) + '">' + Core.PROFILE_LABEL[id] + '</button>').join('');
    h += '<div style="opacity:.65;font-size:12px;margin:2px 4px">' + profileHelp + ' Rekomendasi Auto: ' + Core.PRESET_LABEL[autoPreset] + (recommendation.fallback ? ' (fallback)' : '') + '.</div>';
    h += '<div style="opacity:.8;font-size:13px;margin-top:8px">Preset grafis</div>' + Core.PRESET_IDS.map(id => '<button data-p="' + id + '" style="' + BS + (current === id ? ON : OFF) + '">' + Core.PRESET_LABEL[id] + '</button>').join('');
    h += '<div style="opacity:.65;font-size:12px;margin:2px 4px">Memilih preset grafis akan mengaktifkan Manual.</div>';
    h += '<div style="opacity:.65;font-size:12px;margin:2px 4px">Resolusi aktif ' + PR.toFixed(2) + '× (batas ' + cap.toFixed(2) + '×)</div>';
    h += '<div style="opacity:.8;font-size:13px;margin-top:8px">Batas FPS</div>' + Core.FPS_OPTIONS.map(f => '<button data-f="' + f + '" style="' + BS + (cfg.fps === f ? ON : OFF) + ';padding:9px 11px">' + (f || 'Bebas') + '</button>').join('');
    if (current === 'custom') {
      const c = cfg.custom;
      h += '<div style="margin:10px 3px 4px;padding-top:6px;border-top:1px solid rgba(255,255,255,.15)">' +
        ROW('Resolusi', RNG('resolution', sc.resolution, c.resolution)) + ROW('Resolusi adaptif', CHK('adaptiveResolution', c.adaptiveResolution)) +
        ROW('Shadow', OPT('shadowQuality', ['Mati', 'Rendah (512)', 'Sedang (1024)', 'Tinggi (2048)', 'Ultra (4096)'], c.shadowQuality)) +
        ROW('Eksposur', RNG('exposure', sc.exposure, c.exposure)) + ROW('Warna sinematik', OPT('colorGrade', ['Mati', 'Ringan', 'Kuat'], c.colorGrade)) +
        ROW('Refleksi', OPT('reflection', ['Mati', 'Rendah', 'Tinggi'], c.reflection)) + ROW('Bloom', OPT('bloom', ['Mati', 'Normal', 'Kuat'], c.bloom)) +
        ROW('Motion blur', CHK('motionBlur', c.motionBlur)) + ROW('Lens flare', CHK('lensFlare', c.lensFlare)) + ROW('Relief permukaan', CHK('surfaceRelief', c.surfaceRelief)) +
        ROW('Atmosfer (Rayleigh + Mie)', OPT('atmosphereQuality', ['Basic', 'Low', 'High', 'Ultra'], c.atmosphereQuality)) +
        '<div style="font-size:11px;opacity:.62;margin:2px 4px 8px">Ultra menambah haze, extinction, halo matahari, dan pendekatan multiple scattering. Basic mempertahankan langit ringan.</div></div>';
    }
    h += '<div><button data-reset="1" style="' + BS + OFF + '">↺ Reset grafik</button></div>';
    uiRoot.innerHTML = h;
  }
  function ui(root) {
    if (!root) return; uiRoot = root;
    root.onclick = e => {
      const b = e.target.closest && e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.dataset.profile) setProfile(b.dataset.profile); else if (b.dataset.p) setPreset(b.dataset.p); else if (b.dataset.f !== undefined) setFps(b.dataset.f); else if (b.dataset.reset) reset();
    };
    root.oninput = e => { const t = e.target; if (t.type === 'range') { const s = document.getElementById('gv_' + t.dataset.k); if (s) s.textContent = t.value; } };
    root.onchange = e => { const t = e.target; if (!t.dataset || !t.dataset.k) return; setCustom(t.dataset.k, t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value); };
    renderUI();
  }

  const API = { attach, apply, gate, frame, idle, shadowsOn, ui, setProfile, setPreset, setCustom, setFps, reset, state, stats, disposeTree, core: Core };
  window.RAFT.graphics = API;
  if (window.RAFT.register) window.RAFT.register('graphics', { version: 1, status: 'active' });
})();
