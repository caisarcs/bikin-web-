/* RAFT graphics: penghubung sistem grafis ke renderer Three.js + panel pengaturan.
   Logika murni (skema, preset, migrasi, pembatas FPS, adaptif) ada di graphics-core.js.
   raft.js memasangnya lewat RAFT.graphics.attach({T,R,S,C,sun,started}).
   Efek lama (refleksi, bloom, motion blur, lens flare, relief) dipindah dari "patch 2" di raft.js yang
   sebelumnya tidak pernah berjalan (ReferenceError). Implementasinya masih versi lama; diganti bertahap di F4. */
(function () {
  'use strict';
  const Core = window.RAFT && window.RAFT.graphicsCore;
  const PBR = window.RAFT && window.RAFT.pbrCore;
  if (!Core) { console.error('[RAFT] graphics-core.js belum dimuat; sistem grafis tidak aktif.'); return; }

  const coarse = () => { try { return matchMedia('(pointer:coarse)').matches; } catch (_) { return false; } };
  const store = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { } } };
  const limiter = Core.createLimiter(), adaptive = Core.createAdaptive();

  const mig = Core.migrate(store.get, coarse());
  let cfg = mig.cfg, ctx = null, PR = 1, cap = 1, ver = 0, pending = false, uiRoot = null;
  let recommendation = Core.recommendPreset({}, coarse()), autoPreset = recommendation.preset;
  let gpuCapabilities = {}, gpuBudget = Core.mobileGpuBudget({}, coarse());
  const activePreset = () => Core.resolveProfile(cfg.profile, autoPreset, cfg.preset);
  const resolvedConfig = () => Object.assign({}, cfg, { preset: activePreset() });
  let cur = Core.resolve(resolvedConfig());
  const save = () => store.set(Core.KEY, JSON.stringify(cfg));
  limiter.set(cfg.fps);
  if (mig.source !== 'v5') save(); // Konfigurasi v3/v4 dimigrasikan; v4 mendapat jarak render bawaan perangkat
  function readCapabilities() {
    const n = window.navigator || {};
    let gl = null;
    try { gl = ctx && ctx.R && ctx.R.getContext ? ctx.R.getContext() : null; } catch (_) { gl = null; }
    const parameter = name => {
      try { const key = gl && gl[name]; const value = key !== undefined && gl.getParameter ? gl.getParameter(key) : null; return Number.isFinite(value) && value > 0 ? value : null; }
      catch (_) { return null; }
    };
    let fragmentHighp = null;
    try {
      const precision = gl && gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      if (precision) fragmentHighp = Number(precision.precision) > 0 && Number(precision.rangeMax) > 0;
    } catch (_) { fragmentHighp = null; }
    let webgl2 = null, gpuRenderer = '';
    try { webgl2 = !!(gl && typeof gl.texStorage2D === 'function' && typeof gl.createVertexArray === 'function'); } catch (_) { webgl2 = null; }
    // Optional local-only renderer hint; never transmitted or persisted. If the
    // browser masks this extension, capability-based mobile budgeting remains.
    try {
      const debugInfo = gl && gl.getExtension && gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo && gl.getParameter) gpuRenderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '').slice(0, 160);
    } catch (_) { gpuRenderer = ''; }
    return {
      gpuRenderer, deviceMemory: n.deviceMemory, hardwareConcurrency: n.hardwareConcurrency,
      maxTextureSize: parameter('MAX_TEXTURE_SIZE'), maxRenderbufferSize: parameter('MAX_RENDERBUFFER_SIZE'),
      maxTextureImageUnits: parameter('MAX_TEXTURE_IMAGE_UNITS'), maxCombinedTextureImageUnits: parameter('MAX_COMBINED_TEXTURE_IMAGE_UNITS'),
      maxVertexTextureImageUnits: parameter('MAX_VERTEX_TEXTURE_IMAGE_UNITS'), maxSamples: parameter('MAX_SAMPLES'),
      fragmentHighp, webgl2, maxAnisotropy: Core.maxAnisotropy(ctx && ctx.R, 8)
    };
  }
  function detectRecommendation() {
    gpuCapabilities = readCapabilities();
    gpuBudget = Core.mobileGpuBudget(gpuCapabilities, coarse());
    recommendation = Core.recommendPreset(gpuCapabilities, coarse());
    if (coarse()) {
      const gpuTierCap = gpuBudget.tier <= 0 ? 0 : gpuBudget.tier === 1 ? 1 : 2;
      const tier = Math.min(recommendation.tier, gpuTierCap);
      recommendation = Object.assign({}, recommendation, { tier, preset: Core.AUTO_PRESETS[tier], gpuLimited: tier < recommendation.tier });
    }
    autoPreset = recommendation.preset;
    return recommendation;
  }

  // ---------- efek visual dan refleksi planar air ----------
  const GRADE = ['', 'contrast(1.035) saturate(1.10) sepia(.025)', 'contrast(1.06) saturate(1.16) sepia(.04)'];
  const FX = { rf: 0, bl: 0, mb: 0, lf: 0, px: 0 };
  const FLARES = [[.4, .07, '120,200,255', .5], [.7, .05, '255,180,120', .45], [1.2, .1, '160,255,200', .35], [1.7, .06, '255,140,200', .3]];
  let vg = null, cb = null, cm = null, pc = null, reflectionTarget = null, reflectionCamera = null, reflectionSize = '', reflectionUniforms = null, reflectionTextureMatrix = null, waterUniforms = null, waterShaderInstalled = false, inReflection = 0, v3 = null, wrapped = false, tickTimer = 0, pbrTextureCache = Object.create(null), pbrAppliedCount = 0;
  let softboxRig = null;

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
    R.render = function (a, b) { r0(a, b); if (!inReflection && a === S) post(); };
  }
  function makePbrTexture(profile, channel) {
    const key = profile + ':' + channel;
    if (pbrTextureCache[key]) return pbrTextureCache[key];
    if (!PBR || !ctx || !ctx.T || !ctx.T.DataTexture) return null;
    const T = ctx.T, side = coarse() ? Math.min(128, gpuBudget.pbrTextureSize || 64) : 128;
    const data = PBR.textureData(profile, channel, side, 37);
    const texture = new T.DataTexture(data, side, side, T.RGBAFormat);
    texture.name = 'RAFT_PBR_' + profile.toUpperCase() + '_' + channel.toUpperCase();
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(PBR.PROFILES[profile].repeat, PBR.PROFILES[profile].repeat);
    texture.magFilter = T.LinearFilter;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = Math.min(RAFTMaxAnisotropy(), coarse() ? (gpuBudget.maxAnisotropy || 1) : 4);
    texture.encoding = channel === 'albedo' ? T.sRGBEncoding : T.LinearEncoding;
    texture.needsUpdate = true;
    pbrTextureCache[key] = texture;
    return texture;
  }
  function RAFTMaxAnisotropy() {
    try { return ctx.R.capabilities.getMaxAnisotropy(); } catch (_) { return 1; }
  }
  function bumpProfile(material) {
    const userData = material && material.userData || {};
    if (userData.raftPbrProfile === 'terrain') return 'terrain';
    if (userData.raftPbrProfile && PBR && PBR.PROFILES[userData.raftPbrProfile]) return userData.raftPbrProfile;
    const color = material && material.color || { getHSL: () => ({ h: 0, s: 0 }) };
    const hsl = color.getHSL ? color.getHSL({ h: 0, s: 0, l: 0 }) : { h: 0, s: 0 };
    return PBR ? PBR.classifyProfile({ name: material && material.name || '', hasWoodMap: !!(material && material.map && /wood|kayu/i.test(material.map.name || '')), metalness: material && material.metalness, roughness: material && material.roughness, hue: hsl.h, saturation: hsl.s }) : 'fabric';
  }
  function syncBumpMaterial(material, geometry) {
    if (!material || !material.isMeshStandardMaterial || !geometry || !geometry.attributes || !geometry.attributes.uv) return false;
    if (material.transparent && Number.isFinite(material.opacity) && material.opacity < .96) return false;
    const u = material.userData || (material.userData = {});
    if (!FX.px) {
      if (u.raftBumpActive) {
        material.bumpMap = u.raftBumpOriginalMap || null;
        material.bumpScale = Number.isFinite(u.raftBumpOriginalScale) ? u.raftBumpOriginalScale : 1;
        u.raftBumpActive = false;
        material.needsUpdate = true;
        return true;
      }
      return false;
    }
    const profile = bumpProfile(material);
    if (profile === 'water' && material === (ctx && ctx.water && ctx.water.material)) return false;
    if (!u.raftBumpSnapshot) {
      u.raftBumpOriginalMap = material.bumpMap || null;
      u.raftBumpOriginalScale = Number.isFinite(material.bumpScale) ? material.bumpScale : 1;
      u.raftBumpSnapshot = true;
    }
    let heightMap = u.raftGeneratedBumpMap || null;
    if (!heightMap && profile !== 'terrain') heightMap = makePbrTexture(PBR && PBR.PROFILES[profile] ? profile : 'fabric', 'height');
    if (!heightMap) return false;
    u.raftGeneratedBumpMap = heightMap;
    const baseScale = profile === 'terrain' ? (PBR && PBR.TERRAIN_BUMP_SCALE || .018) : (PBR && PBR.PROFILES[profile] && PBR.PROFILES[profile].bumpScale || .013);
    const quality = coarse() ? .82 : (activePreset() === 'extreme' ? 1.08 : 1);
    const nextScale = baseScale * quality;
    if (material.bumpMap !== heightMap || Math.abs((material.bumpScale || 0) - nextScale) > 1e-5 || !u.raftBumpActive) {
      material.bumpMap = heightMap;
      material.bumpScale = nextScale;
      u.raftBumpActive = true;
      u.raftBumpProfile = profile;
      material.needsUpdate = true;
      return true;
    }
    return false;
  }
  function syncBumpMapping() {
    if (!ctx || !ctx.S) return { updated: 0, enabled: !!FX.px };
    let updated = 0;
    ctx.S.traverse(object => {
      if (!object || !object.isMesh || !object.geometry || !object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (let i = 0; i < materials.length; i++) if (syncBumpMaterial(materials[i], object.geometry)) updated++;
    });
    return { updated, enabled: !!FX.px };
  }
  function applyPbrMaterials() {
    if (!PBR || !ctx || !ctx.S) return { applied: 0, profiles: {} };
    const profiles = Object.create(null), T = ctx.T;
    ctx.S.traverse(object => {
      if (!object || !object.isMesh || !object.material || object === ctx.water || !object.geometry || !object.geometry.attributes || !object.geometry.attributes.uv) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (let i = 0; i < list.length; i++) {
        const material = list[i];
        if (!material || !material.isMeshStandardMaterial) continue;
        material.userData = material.userData || {};
        let profile = material.userData.raftPbrProfile;
        if (!material.userData.raftPbrApplied) {
          if (material.transparent && Number.isFinite(material.opacity) && material.opacity < .96) continue;
          const color = material.color || { getHSL: () => ({ h: 0, s: 0, l: 0 }) };
          const hsl = color.getHSL ? color.getHSL({ h: 0, s: 0, l: 0 }) : { h: 0, s: 0 };
          profile = PBR.classifyProfile({ name: material.name || (material.map && material.map.name) || '', hasWoodMap: !!(material.map && /wood|kayu/i.test(material.map.name || '')), metalness: material.metalness, roughness: material.roughness, hue: hsl.h, saturation: hsl.s });
          const hadNormalMap = !!material.normalMap;
          const albedo = material.map || makePbrTexture(profile, 'albedo');
          const normal = material.normalMap || makePbrTexture(profile, 'normal');
          const roughness = material.roughnessMap || makePbrTexture(profile, 'roughness');
          const ao = material.aoMap || makePbrTexture(profile, 'ao');
          if (albedo && !material.map) material.map = albedo;
          if (normal && !material.normalMap) material.normalMap = normal;
          if (roughness && !material.roughnessMap) material.roughnessMap = roughness;
          if (profile === 'metal' && !material.metalnessMap) material.metalnessMap = makePbrTexture(profile, 'metalness');
          if (ao && !material.aoMap) {
            material.aoMap = ao;
            if (!object.geometry.attributes.uv2 && object.geometry.attributes.uv) object.geometry.setAttribute('uv2', object.geometry.attributes.uv.clone());
            material.aoMapIntensity = profile === 'foliage' ? .24 : .34;
          }
          if (normal && !hadNormalMap) material.normalScale = new T.Vector2(PBR.PROFILES[profile].normal, PBR.PROFILES[profile].normal);
          material.userData.raftPbrApplied = true;
          material.userData.raftPbrProfile = profile;
          material.needsUpdate = true;
          pbrAppliedCount++;
          profiles[profile] = (profiles[profile] || 0) + 1;
        }
        if (profile && PBR.PROFILES[profile] && !material.userData.raftGeneratedBumpMap) material.userData.raftGeneratedBumpMap = makePbrTexture(profile, 'height');
      }
    });
    const bump = syncBumpMapping();
    return { applied: pbrAppliedCount, profiles, bumpUpdated: bump.updated, bumpEnabled: bump.enabled };
  }

  function installWaterSurfaceShader() {
    if (!ctx || !ctx.water || !ctx.water.material) return false;
    const material = ctx.water.material;
    if (!material.isMeshStandardMaterial) return false;
    if (waterShaderInstalled) return !!waterUniforms;
    const T = ctx.T;
    waterUniforms = {
      raftWaterTime: { value: 0 },
      raftWaterFoamStrength: { value: coarse() ? .34 : .68 },
      raftWaterWindStrength: { value: 1 },
      raftWaterSunColor: { value: new T.Color(0xffe0ba) },
      raftWaterSunEnergy: { value: .55 }
    };
    const previousCompile = material.onBeforeCompile;
    const previousKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey.bind(material) : null;
    material.onBeforeCompile = function (shader, renderer) {
      if (typeof previousCompile === 'function') previousCompile.call(this, shader, renderer);
      if (!Core.patchWaterSurfaceShader(shader, waterUniforms) && window.console && console.warn) console.warn('[RAFT] Shader permukaan air tidak kompatibel; memakai material dasar.');
    };
    material.customProgramCacheKey = () => 'raft-water-surface-v2' + (previousKey ? previousKey() : '');
    material.userData.raftWaterSurfaceUniforms = waterUniforms;
    material.userData.raftWaterSurfaceInstalled = true;
    material.needsUpdate = true;
    waterShaderInstalled = true;
    return true;
  }

  function installPlanarReflection() {
    if (!ctx || !ctx.water || !ctx.water.material) return false;
    const material = ctx.water.material;
    if (!material.isMeshStandardMaterial || material.userData.raftPlanarReflectionInstalled) {
      reflectionUniforms = material.userData.raftPlanarReflectionUniforms || reflectionUniforms;
      return !!reflectionUniforms;
    }
    const T = ctx.T;
    reflectionUniforms = {
      raftReflectionMap: { value: null },
      raftReflectionMatrix: { value: new T.Matrix4() },
      raftReflectionStrength: { value: .48 },
      raftReflectionTexelSize: { value: new T.Vector2(1 / 320, 1 / 320) },
      raftReflectionDistortion: { value: 1.35 }
    };
    reflectionTextureMatrix = reflectionUniforms.raftReflectionMatrix.value;
    const previousCompile = material.onBeforeCompile;
    const previousKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey.bind(material) : null;
    material.onBeforeCompile = function (shader, renderer) {
      if (typeof previousCompile === 'function') previousCompile.call(this, shader, renderer);
      if (!Core.patchWaterReflectionShader(shader, reflectionUniforms) && window.console && console.warn) console.warn('[RAFT] Shader refleksi air tidak kompatibel; memakai air tanpa pantulan.');
    };
    material.customProgramCacheKey = () => 'raft-planar-reflection-v1' + (previousKey ? previousKey() : '');
    material.userData.raftPlanarReflectionUniforms = reflectionUniforms;
    material.userData.raftPlanarReflectionInstalled = true;
    material.needsUpdate = true;
    return true;
  }
  function ensureReflectionTarget() {
    const T = ctx.T, dims = Core.reflectionTargetDimensions(innerWidth, innerHeight, FX.rf, coarse(), gpuBudget);
    const key = dims.width + 'x' + dims.height;
    if (!reflectionTarget || reflectionSize !== key) {
      if (reflectionTarget) reflectionTarget.dispose();
      reflectionTarget = new T.WebGLRenderTarget(dims.width, dims.height, {
        minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat,
        depthBuffer: true, stencilBuffer: false
      });
      reflectionTarget.texture.generateMipmaps = false;
      reflectionSize = key;
    }
    if (!reflectionCamera) reflectionCamera = new T.PerspectiveCamera(ctx.C.fov, ctx.C.aspect, ctx.C.near, ctx.C.far);
    return dims;
  }
  function reflectCamera() {
    const T = ctx.T, camera = ctx.C, water = ctx.water;
    const waterWorld = water.getWorldPosition ? water.getWorldPosition(new T.Vector3()) : water.position;
    const planeY = waterWorld && Number.isFinite(waterWorld.y) ? waterWorld.y : 0;
    const reflected = Core.reflectPointY({ x: camera.position.x, y: camera.position.y, z: camera.position.z }, planeY);
    const direction = camera.getWorldDirection(new T.Vector3());
    const reflectedDirection = Core.reflectDirectionY(direction);
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    up.y *= -1;
    reflectionCamera.position.set(reflected.x, reflected.y, reflected.z);
    reflectionCamera.up.copy(up);
    reflectionCamera.lookAt(reflectionCamera.position.clone().add(new T.Vector3(reflectedDirection.x, reflectedDirection.y, reflectedDirection.z)));
    reflectionCamera.near = camera.near; reflectionCamera.far = camera.far;
    reflectionCamera.fov = camera.fov; reflectionCamera.aspect = camera.aspect;
    reflectionCamera.projectionMatrix.copy(camera.projectionMatrix);
    reflectionCamera.updateMatrixWorld(true);
    // Plane harus ditransformasikan dengan inverse-transpose (Plane.applyMatrix4),
    // bukan dikalikan langsung sebagai Vector4. Cara lama membuat kliping miring/bergeser.
    const clipPlaneWorld = new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0, 1, 0), new T.Vector3(0, planeY + .012, 0));
    const clipPlane = clipPlaneWorld.applyMatrix4(reflectionCamera.matrixWorldInverse);
    const clipVector = new T.Vector4(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);
    const pe = reflectionCamera.projectionMatrix.elements;
    const signNZ = value => value >= 0 ? 1 : -1;
    const clipQ = new T.Vector4(
      (signNZ(clipVector.x) + pe[8]) / pe[0],
      (signNZ(clipVector.y) + pe[9]) / pe[5],
      -1,
      (1 + pe[10]) / pe[14]
    );
    const denominator = clipVector.dot(clipQ);
    if (!Number.isFinite(denominator) || Math.abs(denominator) < 1e-6) throw new Error('Bidang kliping refleksi tidak stabil.');
    const clipScale = 2 / denominator;
    clipVector.multiplyScalar(clipScale);
    pe[2] = clipVector.x; pe[6] = clipVector.y; pe[10] = clipVector.z + 1; pe[14] = clipVector.w;
    if (reflectionCamera.projectionMatrixInverse && reflectionCamera.projectionMatrixInverse.copy) reflectionCamera.projectionMatrixInverse.copy(reflectionCamera.projectionMatrix).invert();
    const bias = new T.Matrix4().set(
      .5, 0, 0, .5,
      0, .5, 0, .5,
      0, 0, .5, .5,
      0, 0, 0, 1
    );
    reflectionTextureMatrix.copy(bias).multiply(reflectionCamera.projectionMatrix).multiply(reflectionCamera.matrixWorldInverse);
    return { planeY, cameraAboveWater: camera.position.y > planeY + .12 };
  }
  function disposeReflectionTarget() {
    if (reflectionTarget) reflectionTarget.dispose();
    reflectionTarget = null; reflectionSize = '';
  }
  function flipReflectionMaterialSides() {
    const changed = [], seen = new Set(), T = ctx.T;
    ctx.S.traverse(object => {
      if (object && object.userData && object.userData.raftReflectionKeepMaterialSide) return;
      const value = object && object.material;
      if (!value) return;
      const list = Array.isArray(value) ? value : [value];
      for (let i = 0; i < list.length; i++) {
        const material = list[i];
        if (!material || seen.has(material) || (material.side !== T.FrontSide && material.side !== T.BackSide)) continue;
        seen.add(material);
        changed.push({ material, side: material.side });
        material.side = Core.reflectionMaterialSide(material.side, T.FrontSide, T.BackSide);
      }
    });
    return function restoreReflectionMaterialSides() {
      for (let i = changed.length - 1; i >= 0; i--) changed[i].material.side = changed[i].side;
    };
  }
  function capturePlanarReflection() {
    if (!ctx || !ctx.water || !ctx.water.material || !reflectionUniforms || !FX.rf) return false;
    const T = ctx.T, R = ctx.R, S = ctx.S, water = ctx.water;
    const dims = ensureReflectionTarget();
    const cameraState = reflectCamera();
    if (!cameraState.cameraAboveWater) {
      reflectionUniforms.raftReflectionStrength.value = 0;
      return false;
    }
    const previousTarget = R.getRenderTarget ? R.getRenderTarget() : null;
    const previousViewport = R.getViewport ? R.getViewport(new T.Vector4()) : null;
    const previousScissor = R.getScissor ? R.getScissor(new T.Vector4()) : null;
    const previousScissorTest = R.getScissorTest ? R.getScissorTest() : false;
    const previousWaterVisible = water.visible;
    const previousShadowAuto = R.shadowMap.autoUpdate;
    const previousShadowNeedsUpdate = R.shadowMap.needsUpdate;
    const previousRainVisible = ctx.rain ? ctx.rain.visible : null;
    let captured = false, restoreMaterialSides = null;
    try {
      water.visible = false;
      if (ctx.rain) ctx.rain.visible = false;
      R.shadowMap.autoUpdate = false;
      inReflection = 1;
      // Renderer r128 mengatur ulang face culling per mesh, sehingga sisi material dibalik sementara.
      restoreMaterialSides = flipReflectionMaterialSides();
      R.setRenderTarget(reflectionTarget);
      R.setViewport(0, 0, dims.width, dims.height);
      R.setScissorTest(false);
      R.clear();
      R.render(S, reflectionCamera);
      captured = true;
      reflectionUniforms.raftReflectionMap.value = reflectionTarget.texture;
      reflectionUniforms.raftReflectionMatrix.value.copy(reflectionTextureMatrix);
      reflectionUniforms.raftReflectionTexelSize.value.set(1 / dims.width, 1 / dims.height);
      reflectionUniforms.raftReflectionStrength.value = FX.rf === 2 ? .78 : .62;
      water.material.userData.raftPlanarReflectionReady = true;
          } catch (error) {
      if (window.console && console.warn) console.warn('[RAFT] Refleksi planar gagal; air tetap dirender.', error);
    } finally {
      inReflection = 0;
      if (restoreMaterialSides) restoreMaterialSides();
      R.shadowMap.autoUpdate = previousShadowAuto;
      R.shadowMap.needsUpdate = previousShadowNeedsUpdate;
      water.visible = previousWaterVisible;
      if (ctx.rain && previousRainVisible !== null) ctx.rain.visible = previousRainVisible;
      try {
        R.setRenderTarget(previousTarget || null);
        if (previousViewport) R.setViewport(previousViewport);
        if (previousScissor) R.setScissor(previousScissor);
        R.setScissorTest(previousScissorTest);
      } catch (_) { try { R.setRenderTarget(null); } catch (__) { } }
    }
    return captured;
  }
  function fxTick(force = false) {
    if (!ctx || (!force && !Core.shouldCaptureReflection(ctx.started(), ctx.active))) return;
    const S = ctx.S;
    if (FX.rf) {
      if (installPlanarReflection()) capturePlanarReflection();
    } else {
      if (reflectionUniforms) {
        reflectionUniforms.raftReflectionMap.value = null;
        reflectionUniforms.raftReflectionStrength.value = 0;
      }
      disposeReflectionTarget();
      if (ctx.water && ctx.water.material) {
        ctx.water.material.userData.raftPlanarReflectionReady = false;
        if (ctx.water.material.envMap) { ctx.water.material.envMap = null; ctx.water.material.needsUpdate = true; }
      }
    }
    // Bump maps are synchronized on settings changes and PBR material refresh, never inside reflection capture.
    pending = false;
  }
  function fxApply() {
    const R = ctx.R;
    FX.rf = cur.reflection | 0; FX.bl = cur.bloom | 0; FX.mb = cur.motionBlur | 0; FX.lf = cur.lensFlare | 0; FX.px = cur.surfaceRelief | 0;
    syncBumpMapping();
    if (FX.bl || FX.lf || FX.mb) wrapRender();
    if (!v3) v3 = new ctx.T.Vector3();
    if (FX.bl || FX.lf) { cb = cb || mkCanvas('screen'); cb.style.display = 'block'; cb.style.filter = FX.bl ? 'blur(5px) brightness(.75) contrast(2.6)' : 'blur(1px)'; cb.style.opacity = FX.bl === 2 ? .6 : FX.bl ? .45 : 1; }
    else if (cb) cb.style.display = 'none';
    if (FX.mb) { cm = cm || mkCanvas('normal'); cm.style.display = 'block'; cm.style.filter = R.domElement.style.filter || ''; }
    else if (cm) cm.style.display = 'none';
    if (FX.rf) { installPlanarReflection(); if (reflectionUniforms) reflectionUniforms.raftReflectionStrength.value = FX.rf === 2 ? .78 : .62; }
    else {
      if (reflectionUniforms) { reflectionUniforms.raftReflectionMap.value = null; reflectionUniforms.raftReflectionStrength.value = 0; }
      disposeReflectionTarget();
      if (ctx.water && ctx.water.material) ctx.water.material.userData.raftPlanarReflectionReady = false;
    }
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
    cur = Core.applyMobileBudget(Core.resolve(resolvedConfig()), gpuBudget, coarse()); ver++;
    if (softboxRig) softboxRig.setQuality(cur.shadowQuality);
    if (ctx.C) { ctx.C.far = cfg.renderDistance; ctx.C.updateProjectionMatrix(); }
    if (ctx.S && ctx.S.fog && 'density' in ctx.S.fog) ctx.S.fog.density = Math.max(.000055, .30 / cfg.renderDistance);
    try { window.RAFT_OPTIMIZATION?.setRenderDistance(cfg.renderDistance); } catch (_) {}
    cap = Core.devicePixelRatioCap(cur, window.devicePixelRatio || 1, coarse(), gpuBudget); PR = cap;
    R.setPixelRatio(PR); R.setSize(innerWidth, innerHeight);
    adaptive.reset(performance.now(), 4000);
    const sh = coarse() ? Core.SHADOW[Math.min(cur.shadowQuality, gpuBudget.maxShadowQuality)] : cur.shadow; // batas shadow mengikuti budget GPU mobile
    if (sh.size > 0) { R.shadowMap.enabled = true; sun.castShadow = true; sun.shadow.mapSize.set(sh.size, sh.size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.shadow.bias = -.00012; sun.shadow.normalBias = .035; }
    else { sun.castShadow = false; R.shadowMap.enabled = false; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    const softTouch = coarse() && cur.shadowQuality >= 2 && sh.size > 0 && gpuBudget.tier >= 2;
    const type = (sh.soft || softTouch) ? T.PCFSoftShadowMap : T.PCFShadowMap;
    sun.shadow.radius = coarse() ? 1.35 : 2.15;
    sun.shadow.normalBias = coarse() ? .032 : .026;
    if (R.shadowMap.type !== type) { R.shadowMap.type = type; recompileAll(); }
    R.shadowMap.needsUpdate = true;
    R.toneMappingExposure = cur.exposure;
    vg.style.opacity = cur.colorGrade === 2 ? '.72' : cur.colorGrade ? '.42' : '0';
    R.domElement.style.filter = GRADE[cur.colorGrade] || ''; vg.style.display = cur.colorGrade ? 'block' : 'none';
    fxApply();
  }
  function prewarm() {
    // Shader air dikompilasi oleh preloader; capture pertama menunggu gameplay aktif.
    return { ok: true, reflection: !!FX.rf, captureDeferred: true, reason: 'capture-when-gameplay-active' };
  }

  function attach(c) {
    if (ctx) return; ctx = c; detectRecommendation();
    const softbox = window.RAFT_SOFTBOX_KEY_LIGHT;
    if (softbox && typeof softbox.create === 'function') {
      softboxRig = softbox.create(ctx.T, ctx.S, ctx.sun);
      if (softboxRig && window.console && console.info) console.info('[RAFT] Softbox key light ready:', softboxRig.state());
    }
    installWaterSurfaceShader();
    const pbrSummary = applyPbrMaterials();
    if (window.console && console.info) console.info('[RAFT] PBR material textures applied:', pbrSummary);
    vg = document.createElement('div'); vg.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;display:none;mix-blend-mode:soft-light;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,rgba(2,18,27,.24) 100%),linear-gradient(180deg,rgba(255,190,122,.075) 0%,rgba(20,82,100,.10) 56%,rgba(8,35,60,.13) 100%)';
    document.body.appendChild(vg);
    // Capture refleksi jarang dan hanya ketika gameplay aktif; profil HP memakai interval lebih longgar.
    setInterval(() => { if (FX.rf || pending) fxTick(); }, coarse() ? gpuBudget.reflectionIntervalMs : 1500);
    apply();
  }
  const gate = now => limiter.pass(now);
  function frame(now) {
    if (waterUniforms) {
      waterUniforms.raftWaterTime.value = now * .001;
      if (ctx && ctx.sun) {
        if (ctx.sun.color && waterUniforms.raftWaterSunColor.value.copy) waterUniforms.raftWaterSunColor.value.copy(ctx.sun.color);
        waterUniforms.raftWaterSunEnergy.value = Math.max(0, Math.min(1.25, (Number(ctx.sun.intensity) || 0) / 1.68));
      }
      if (ctx && typeof ctx.wind === 'function') {
        try { const wind = Number(ctx.wind()); waterUniforms.raftWaterWindStrength.value = Number.isFinite(wind) ? Math.max(.65, Math.min(2, wind)) : 1; } catch (_) { waterUniforms.raftWaterWindStrength.value = 1; }
      }
    }
    if (softboxRig && ctx && ctx.sun) softboxRig.update(ctx.sun);
    if (!ctx || !cur.adaptiveResolution) { adaptive.idle(); return; }
    const perf = window.RAFT_PERF_STATS || null, gpu = perf && perf.gpuMs;
    const r = adaptive.sample(now, {
      pr: PR, cap, floor: Core.adaptiveFloor(cap, coarse(), window.devicePixelRatio || 1, gpuBudget),
      target: Core.adaptiveTarget(cfg.fps), gpuTimerAvailable: !!(perf && perf.gpuTimerAvailable),
      gpuP95: gpu && gpu.p95, gpuSamples: gpu && gpu.samples
    });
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
  function setRenderDistance(value) { cfg.renderDistance = Core.clampRenderDistance(value, cfg.renderDistance); save(); if (ctx) apply(); refresh(); return cfg.renderDistance; }
  function setFps(f) { f = Number(f); if (Core.FPS_OPTIONS.indexOf(f) < 0) return false; cfg.fps = f; limiter.set(f); save(); refresh(); return true; }
  function reset() { cfg = Core.defaultConfig(coarse()); detectRecommendation(); limiter.set(cfg.fps); save(); apply(); refresh(); }
  const state = () => ({ profile: cfg.profile, profileLabel: Core.PROFILE_LABEL[cfg.profile], preset: activePreset(), manualPreset: cfg.preset, autoPreset, recommendation: Object.assign({}, recommendation), fps: cfg.fps, custom: Object.assign({}, cfg.custom), renderDistance: cfg.renderDistance, effective: Object.assign({}, cur), pixelRatio: PR, nativePixelRatio: window.devicePixelRatio || 1, resolutionPercent: Math.round(PR / (window.devicePixelRatio || 1) * 100), cap, source: mig.source, attached: !!ctx, fx: Object.assign({}, FX), gpuCapabilities: Object.assign({}, gpuCapabilities), mobileGpuBudget: Object.assign({}, gpuBudget), version: ver });
  const stats = () => Object.assign({ pixelRatio: PR, cap }, limiter.stats());

  // ---------- dispose (pemain lain keluar, dll.) ----------
  function disposeTree(root) {
    if (!root) return;
    root.traverse(o => {
      if (o.geometry && !o.isSprite && o.geometry.dispose) o.geometry.dispose();   // geometri Sprite dipakai bersama
      const m = o.material; if (!m) return;
      const list = Array.isArray(m) ? m : [m];
      for (let i = 0; i < list.length; i++) { const x = list[i]; if (x.isSpriteMaterial && x.map && x.map.dispose) x.map.dispose(); if (x.dispose) x.dispose(); }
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
    h += '<div style="opacity:.65;font-size:12px;margin:2px 4px">' + profileHelp + ' Rekomendasi Auto: ' + Core.PRESET_LABEL[autoPreset] + (recommendation.fallback ? ' (fallback)' : '') + (recommendation.gpuLimited ? ' (dibatasi kemampuan GPU)' : '') + '.</div>'; 
    h += '<div style="opacity:.8;font-size:13px;margin-top:8px">Preset grafis</div>' + Core.PRESET_IDS.map(id => '<button data-p="' + id + '" style="' + BS + (current === id ? ON : OFF) + '">' + Core.PRESET_LABEL[id] + '</button>').join('');
    h += '<div style="opacity:.65;font-size:12px;margin:2px 4px">Memilih preset grafis akan mengaktifkan Manual.</div>';
    const nativeDpr = window.devicePixelRatio || 1;
    h += '<div style="opacity:.65;font-size:12px;margin:2px 4px">Resolusi aktif ' + Math.round(PR / nativeDpr * 100) + '% dari native (' + PR.toFixed(2) + '× DPR).</div>' + (coarse() ? '<div style="opacity:.72;font-size:12px;margin:3px 4px">Proteksi GPU mobile: ' + gpuBudget.label + ' · refleksi maks ' + gpuBudget.maxReflectionLevel + ' · shadow maks ' + Core.SHADOW[gpuBudget.maxShadowQuality].size + ' · DPR tidak melebihi native · profil ' + (gpuBudget.gpuFamily || 'generic') + '.</div>' : '');
    h += '<div style="opacity:.8;font-size:13px;margin-top:8px">Jarak render dunia</div>' + ROW('Jarak maksimum', RNG('renderDistance', { min: 100, max: 4800, step: 20 }, cfg.renderDistance)) + '<div style="opacity:.65;font-size:11px;margin:2px 4px">100–4800 unit. Objek di luar jarak atau arah kamera tidak digambar; LOD, culling, dan animasi bertahap tetap aktif.</div>' + '<div style="opacity:.8;font-size:13px">Batas FPS</div>' + Core.FPS_OPTIONS.map(f => '<button data-f="' + f + '" style="' + BS + (cfg.fps === f ? ON : OFF) + ';padding:9px 11px">' + (f || 'Bebas') + '</button>').join('');
    if (current === 'custom') {
      const c = cfg.custom;
      h += '<div style="margin:10px 3px 4px;padding-top:6px;border-top:1px solid rgba(255,255,255,.15)">' +
        ROW('Resolusi render', RNG('resolution', { min: 50, max: 250, step: 25 }, Core.resolutionPercent(c.resolution))) + ROW('Resolusi adaptif', CHK('adaptiveResolution', c.adaptiveResolution)) +
        ROW('Shadow', OPT('shadowQuality', ['Mati', 'Rendah (512)', 'Sedang (1024)', 'Tinggi (2048)', 'Ultra (4096)'], c.shadowQuality)) +
        ROW('Eksposur', RNG('exposure', sc.exposure, c.exposure)) + ROW('Warna sinematik', OPT('colorGrade', ['Mati', 'Ringan', 'Kuat'], c.colorGrade)) +
        ROW('Refleksi air', OPT('reflection', ['Mati', 'Rendah', 'Tinggi'], c.reflection)) + ROW('Bloom', OPT('bloom', ['Mati', 'Normal', 'Kuat'], c.bloom)) +
        ROW('Motion blur', CHK('motionBlur', c.motionBlur)) + ROW('Lens flare', CHK('lensFlare', c.lensFlare)) + ROW('Bump Mapping', CHK('surfaceRelief', c.surfaceRelief)) + '</div>';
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
    root.onchange = e => { const t = e.target; if (!t.dataset || !t.dataset.k) return; if (t.dataset.k === 'renderDistance') { setRenderDistance(t.value); return; } setCustom(t.dataset.k, t.type === 'checkbox' ? (t.checked ? 1 : 0) : (t.dataset.k === 'resolution' ? Core.resolutionScale(t.value) : t.value)); };
    renderUI();
  }

  const API = { attach, apply, refreshPbr: applyPbrMaterials, prewarm, gate, frame, idle, shadowsOn, ui, setProfile, setPreset, setCustom, setFps, setRenderDistance, reset, state, stats, disposeTree, softbox: () => softboxRig && softboxRig.state(), gpu: () => ({ capabilities: Object.assign({}, gpuCapabilities), budget: Object.assign({}, gpuBudget) }), core: Core };
  window.RAFT.graphics = API;
  if (window.RAFT.register) window.RAFT.register('graphics', { version: 1, status: 'active' });
})();
