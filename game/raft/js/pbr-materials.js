/* Raft PBR material library — procedural, shared maps for Three.js r128. */
(function (root, factory) {
  'use strict';
  const api = factory(root.THREE, root);
  root.RaftPBR = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function (T, root) {
  'use strict';

  const STORAGE_KEY = 'raft_pbr_materials_v1';
  const PRESETS = Object.freeze({
    wood:   Object.freeze({ label: 'Kayu', roughness: 0.90, metalness: 0.00, normalStrength: 1.55 }),
    rough:  Object.freeze({ label: 'Batu / kain / tali', roughness: 0.95, metalness: 0.00, normalStrength: 1.05 }),
    plastic:Object.freeze({ label: 'Plastik / cat', roughness: 0.45, metalness: 0.02, normalStrength: 0.38 }),
    metal:  Object.freeze({ label: 'Besi / baja', roughness: 0.28, metalness: 0.90, normalStrength: 0.62 }),
    glass:  Object.freeze({ label: 'Kaca', roughness: 0.08, metalness: 0.00, normalStrength: 0.00 })
  });
  const clamp = (n, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(n)) ? Number(n) : min));
  const canDraw = !!(T && root.document && T.CanvasTexture && T.MeshStandardMaterial);
  const coarse = !!(root.matchMedia && root.matchMedia('(pointer:coarse)').matches);
  const SIZE = coarse ? 128 : 256;
  const MATERIALS = Object.create(null);
  Object.keys(PRESETS).forEach(kind => { MATERIALS[kind] = new Set(); });
  const MAPS = Object.create(null);
  const settings = Object.create(null);
  Object.keys(PRESETS).forEach(kind => {
    settings[kind] = { roughness: PRESETS[kind].roughness, metalness: PRESETS[kind].metalness };
  });

  function seededNoise(x, y, seed) {
    let n = (Math.imul(x + seed * 17, 374761393) + Math.imul(y + seed * 31, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function profileHeight(kind, x, y, noise) {
    if (kind === 'wood') {
      const grain = Math.sin(x * 0.115 + Math.sin(y * 0.021) * 2.2) * 0.060;
      const pores = Math.sin(x * 0.49 + Math.sin(y * 0.06) * 1.7) * 0.012;
      return 0.5 + grain + pores + (noise - 0.5) * 0.025;
    }
    if (kind === 'metal') {
      const brush = Math.sin(x * 0.72 + Math.sin(y * 0.014) * 0.45) * 0.018;
      const scratches = Math.sin(x * 1.9 + y * 0.035) * 0.005;
      return 0.5 + brush + scratches + (noise - 0.5) * 0.018;
    }
    if (kind === 'rough') {
      const weave = (Math.sin(x * 0.62) + Math.sin(y * 0.57)) * 0.018;
      return 0.5 + weave + (noise - 0.5) * 0.09;
    }
    const fine = Math.sin(x * 0.31 + y * 0.19) * 0.008;
    return 0.5 + fine + (noise - 0.5) * 0.024;
  }

  function canvasFromPixels(data, size) {
    const canvas = root.document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context || typeof context.createImageData !== 'function') return null;
    const image = context.createImageData(size, size);
    image.data.set(data);
    context.putImageData(image, 0, 0);
    return canvas;
  }

  function makeTexture(data, encoding, repeat) {
    const canvas = canvasFromPixels(data, SIZE);
    if (!canvas) return null;
    const texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(repeat || 1, repeat || 1);
    texture.encoding = encoding;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }

  function createMaps(kind) {
    const count = SIZE * SIZE;
    const heights = new Float32Array(count);
    const rough = new Uint8ClampedArray(count * 4);
    const normal = new Uint8ClampedArray(count * 4);
    const albedo = new Uint8ClampedArray(count * 4);
    const metallic = kind === 'metal' ? new Uint8ClampedArray(count * 4) : null;

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        heights[i] = profileHeight(kind, x, y, seededNoise(x, y, kind.length + 3));
        const n = seededNoise(x, y, kind.length + 11);
        let rv = 240, av = 246;
        if (kind === 'wood') { rv = 232 + n * 20; av = 226 + n * 24 - Math.abs(Math.sin(x * 0.115 + Math.sin(y * 0.021) * 2.2)) * 9; }
        else if (kind === 'metal') { rv = 72 + n * 78; av = 226 + n * 25; }
        else if (kind === 'rough') { rv = 225 + n * 29; av = 216 + n * 35; }
        else { rv = 105 + n * 65; av = 238 + n * 17; }
        rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = clamp(rv, 0, 255);
        rough[i * 4 + 3] = 255;
        albedo[i * 4] = albedo[i * 4 + 1] = albedo[i * 4 + 2] = clamp(av, 0, 255);
        albedo[i * 4 + 3] = 255;
        if (metallic) {
          const mv = 218 + n * 37;
          metallic[i * 4] = metallic[i * 4 + 1] = metallic[i * 4 + 2] = mv;
          metallic[i * 4 + 3] = 255;
        }
      }
    }

    const strength = PRESETS[kind].normalStrength * 8;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        const left = heights[y * SIZE + ((x + SIZE - 1) % SIZE)];
        const right = heights[y * SIZE + ((x + 1) % SIZE)];
        const up = heights[((y + SIZE - 1) % SIZE) * SIZE + x];
        const down = heights[((y + 1) % SIZE) * SIZE + x];
        let nx = -(right - left) * strength;
        let ny = -(down - up) * strength;
        let nz = 1;
        const length = Math.hypot(nx, ny, nz) || 1;
        nx /= length; ny /= length; nz /= length;
        normal[i * 4] = (nx * 0.5 + 0.5) * 255;
        normal[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
        normal[i * 4 + 2] = (nz * 0.5 + 0.5) * 255;
        normal[i * 4 + 3] = 255;
      }
    }

    return {
      albedo: makeTexture(albedo, T.sRGBEncoding, 1),
      normal: makeTexture(normal, T.LinearEncoding, 1),
      roughness: makeTexture(rough, T.LinearEncoding, 1),
      metalness: metallic ? makeTexture(metallic, T.LinearEncoding, 1) : null
    };
  }

  function loadSettings() {
    try {
      const raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || typeof parsed !== 'object') return;
      Object.keys(PRESETS).forEach(kind => {
        const row = parsed[kind];
        if (!row || typeof row !== 'object') return;
        settings[kind].roughness = clamp(row.roughness, 0.04, 1);
        settings[kind].metalness = clamp(row.metalness, 0, 1);
      });
    } catch (_) { /* Storage may be disabled or contain invalid JSON. */ }
  }
  function saveSettings() {
    try { if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); }
    catch (_) { /* Storage failure must not affect rendering. */ }
  }

  loadSettings();
  if (canDraw) Object.keys(PRESETS).filter(k => k !== 'glass').forEach(kind => { MAPS[kind] = createMaps(kind); });

  function apply(material, kind) {
    if (!material || !material.isMeshStandardMaterial) return material;
    const selected = Object.prototype.hasOwnProperty.call(PRESETS, kind) ? kind : 'plastic';
    const preset = PRESETS[selected];
    const values = settings[selected];
    material.userData = material.userData || {};
    material.userData.raftPbr = { kind: selected, label: preset.label };
    material.roughness = values.roughness;
    material.metalness = values.metalness;

    const maps = MAPS[selected];
    if (selected !== 'glass' && maps) {
      if (!material.map && maps.albedo) material.map = maps.albedo;
      if (!material.normalMap) material.normalMap = maps.normal;
      material.roughnessMap = maps.roughness;
      material.metalnessMap = selected === 'metal' ? maps.metalness : null;
      if (material.normalScale && typeof material.normalScale.set === 'function') {
        const scale = preset.normalStrength;
        material.normalScale.set(scale, scale);
      }
      if (typeof material.needsUpdate !== 'undefined') material.needsUpdate = true;
    } else {
      material.normalMap = null;
      material.roughnessMap = null;
      material.metalnessMap = null;
    }
    MATERIALS[selected].add(material);
    return material;
  }

  function inferKind(parameters) {
    const p = parameters && typeof parameters === 'object' ? parameters : {};
    if (Number(p.metalness) >= 0.55) return 'metal';
    if (p.transparent && Number(p.opacity == null ? 1 : p.opacity) < 0.96) return 'glass';
    if (p.map && Number(p.roughness == null ? 1 : p.roughness) >= 0.78) return 'wood';
    if (Number(p.roughness == null ? 1 : p.roughness) >= 0.78) return 'rough';
    return 'plastic';
  }

  function createMaterial(parameters, kind) {
    if (!T || !T.MeshStandardMaterial) throw new Error('Three.js MeshStandardMaterial tidak tersedia');
    const material = new T.MeshStandardMaterial(parameters || {});
    return apply(material, kind || inferKind(parameters));
  }

  function setCategory(kind, patch) {
    if (!Object.prototype.hasOwnProperty.call(settings, kind) || !patch || typeof patch !== 'object') return false;
    if (Object.prototype.hasOwnProperty.call(patch, 'roughness')) settings[kind].roughness = clamp(patch.roughness, 0.04, 1);
    if (Object.prototype.hasOwnProperty.call(patch, 'metalness')) settings[kind].metalness = clamp(patch.metalness, 0, 1);
    MATERIALS[kind].forEach(material => {
      material.roughness = settings[kind].roughness;
      material.metalness = settings[kind].metalness;
      material.needsUpdate = true;
    });
    saveSettings();
    return true;
  }

  function getSettings() {
    const out = {};
    Object.keys(settings).forEach(kind => { out[kind] = Object.assign({}, settings[kind], { label: PRESETS[kind].label }); });
    return out;
  }

  function forget(material) {
    const kind = material && material.userData && material.userData.raftPbr && material.userData.raftPbr.kind;
    if (kind && MATERIALS[kind]) MATERIALS[kind].delete(material);
  }

  function getStats() {
    const textures = [];
    Object.keys(MAPS).forEach(kind => Object.keys(MAPS[kind] || {}).forEach(mapType => {
      if (MAPS[kind][mapType]) textures.push({ kind, mapType, width: SIZE, height: SIZE });
    }));
    const materialCount = Object.keys(MATERIALS).reduce((total, kind) => total + MATERIALS[kind].size, 0);
    return { enabled: canDraw, size: SIZE, materialCount, textures };
  }

  return Object.freeze({ PRESETS, apply, createMaterial, inferKind, setCategory, getSettings, getStats, forget, storageKey: STORAGE_KEY });
});
