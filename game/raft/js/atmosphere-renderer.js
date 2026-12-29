/* RAFT atmosphere-renderer: one controller for scene fog, sky uniforms and image grading. */
(function (root, factory) {
  const core = root.RAFT && root.RAFT.atmosphereCore
    ? root.RAFT.atmosphereCore
    : (typeof require === 'function' ? require('./atmosphere-core.js') : null);
  const api = factory(core);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.RAFT = root.RAFT || {}; root.RAFT.atmosphere = api; root.RAFT_ATMOSPHERE = api; }
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  const clamp = (value, min, max, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };
  const rgb = value => Array.isArray(value) && value.length >= 3
    ? value.slice(0, 3).map(n => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0)))
    : [0.5, 0.65, 0.75];

  function writeColor(target, value) {
    if (!target) return false;
    const c = rgb(value);
    if (typeof target.copyFromFloats === 'function') target.copyFromFloats(c[0], c[1], c[2]);
    else if (typeof target.set === 'function') target.set(c[0], c[1], c[2]);
    else { target.r = c[0]; target.g = c[1]; target.b = c[2]; }
    return true;
  }

  function create(B, scene, options = {}) {
    if (!B || !scene) throw new TypeError('Babylon and scene are required for RAFT atmosphere');
    const coarse = !!options.coarse;
    const skyMaterial = options.skyMaterial || null;
    const hemi = options.hemi || null;
    const sun = options.sun || null;
    const renderEffects = options.renderEffects || null;
    const imageProcessing = scene.imageProcessingConfiguration || null;
    const previousImageProcessing = imageProcessing ? {
      colorCurvesEnabled: imageProcessing.colorCurvesEnabled,
      colorCurves: imageProcessing.colorCurves,
      contrast: imageProcessing.contrast
    } : null;

    let environment = null;
    let colorScheme = 'realistic';
    let quality = { fog: 1, clouds: coarse ? 1 : 2, grading: coarse ? 1 : 2, shadows: coarse ? 1 : 2 };
    let cloudQuality = quality.clouds;
    let lastUpdate = -Infinity;
    let disposed = false;
    let ownedCurves = null;
    let imageProcessingSupported = !!(imageProcessing && 'colorCurvesEnabled' in imageProcessing);

    function applyScheme(name) {
      colorScheme = Core && Core.resolveColorScheme ? Core.resolveColorScheme(name).name : (['realistic','tropical','sunset','storm'].includes(name) ? name : 'realistic');
      const scheme = Core && Core.resolveColorScheme ? Core.resolveColorScheme(colorScheme) : null;
      if (imageProcessing) {
        if (!imageProcessing.colorCurves && typeof B.ColorCurves === 'function') {
          ownedCurves = new B.ColorCurves();
          imageProcessing.colorCurves = ownedCurves;
        }
        const curves = imageProcessing.colorCurves;
        if (curves) {
          const values = {
            globalHue: colorScheme === 'storm' ? 215 : colorScheme === 'sunset' ? 28 : 30,
            globalSaturation: quality.grading === 0 ? 0 : Math.round(((scheme && scheme.saturation) || 1) * 100 - 100) * (quality.grading === 1 ? 0.65 : 1),
            globalDensity: colorScheme === 'tropical' ? 7 : colorScheme === 'sunset' ? 9 : colorScheme === 'storm' ? -5 : 0,
            highlightsHue: colorScheme === 'sunset' ? 25 : colorScheme === 'storm' ? 205 : 35,
            highlightsSaturation: colorScheme === 'sunset' ? 14 : colorScheme === 'tropical' ? 8 : 0,
            midtonesHue: colorScheme === 'storm' ? 210 : 30,
            midtonesSaturation: colorScheme === 'storm' ? -8 : colorScheme === 'tropical' ? 10 : 0,
            shadowsHue: colorScheme === 'storm' ? 220 : 215,
            shadowsSaturation: colorScheme === 'storm' ? 10 : 5
          };
          for (const [key, value] of Object.entries(values)) if (key in curves) curves[key] = value;
        }
        if ('contrast' in imageProcessing) {
          const base = (scheme && scheme.contrast) || 1.015;
          imageProcessing.contrast = quality.grading === 0 ? 1 : 1 + (base - 1) * (quality.grading === 1 ? 0.72 : 1);
        }
        imageProcessing.colorCurvesEnabled = quality.grading > 0 && !!(imageProcessing.colorCurves || ownedCurves);
      }
      if (environment) applyEnvironment();
      return colorScheme;
    }

    function applyEnvironment() {
      if (!environment) return;
      const state = environment;
      const underwater = !!state.underwater;
      const fogDensity = underwater
        ? Math.max(0.02, Math.min(0.09, Number.isFinite(state.underwaterFogDensity) ? state.underwaterFogDensity : 0.055))
        : quality.fog === 0
          ? Math.min(0.0028, state.fogDensity * 0.34)
          : quality.fog === 1
            ? Math.min(0.016, state.fogDensity)
            : Math.min(0.02, state.fogDensity * 1.12);
      const fogColor = rgb(underwater && state.underwaterFogColor ? state.underwaterFogColor : state.fogColor);
      const fog = scene.fog;
      if (fog && fog.color) writeColor(fog.color, fogColor);
      if (fog) fog.density = fogDensity;
      if (scene.fogColor && scene.fogColor !== (fog && fog.color)) writeColor(scene.fogColor, fogColor);
      scene.fogDensity = fogDensity;
      if (typeof B.Scene?.FOGMODE_EXP === 'number') scene.fogMode = B.Scene.FOGMODE_EXP;

      const sky = skyMaterial && skyMaterial.uniforms;
      if (sky) {
        const horizon = rgb(state.horizon), zenith = rgb(state.skyTop);
        const h = sky.hz && sky.hz.value, z = sky.zn && sky.zn.value;
        if (h) writeColor(h, horizon);
        if (z) writeColor(z, zenith);
      }
      if (hemi) {
        if (Number.isFinite(state.hemiIntensity)) hemi.intensity = Math.max(0.1, Math.min(1.8, state.hemiIntensity));
        if (hemi.diffuse) writeColor(hemi.diffuse, state.horizon);
        if (hemi.groundColor) writeColor(hemi.groundColor, state.shadowTint);
      }
      if (sun && Number.isFinite(state.sunIntensity)) sun.intensity = Math.max(0, Math.min(1.8, state.sunIntensity));
    }

    function setEnvironment(state) {
      if (!state || typeof state !== 'object') return false;
      const normalized = Core && Core.resolveEnvironment && !Array.isArray(state.skyTop)
        ? Core.resolveEnvironment(state)
        : state;
      environment = {
        ...normalized,
        skyTop: rgb(normalized.skyTop),
        horizon: rgb(normalized.horizon),
        fogColor: rgb(normalized.fogColor),
        shadowTint: rgb(normalized.shadowTint),
        fogDensity: Number.isFinite(normalized.fogDensity) ? Math.max(0.003, Math.min(0.022, normalized.fogDensity)) : 0.006,
        sunIntensity: Number.isFinite(normalized.sunIntensity) ? normalized.sunIntensity : 0,
        hemiIntensity: Number.isFinite(normalized.hemiIntensity) ? normalized.hemiIntensity : 0.2,
        cloudCoverage: Number.isFinite(normalized.cloudCoverage) ? Math.max(0, Math.min(1, normalized.cloudCoverage)) : 0.15
      };
      return true;
    }

    function setQuality(next = {}) {
      const max = coarse ? 1 : 2;
      quality = {
        fog: clamp(next.fog, 0, max, quality.fog),
        clouds: clamp(next.clouds, 0, max, quality.clouds),
        grading: clamp(next.grading, 0, max, quality.grading),
        shadows: clamp(next.shadows, 0, max, quality.shadows)
      };
      cloudQuality = quality.clouds;
      if (renderEffects && typeof renderEffects.setCloudQuality === 'function') renderEffects.setCloudQuality(cloudQuality);
      if (typeof options.setShadowQuality === 'function') options.setShadowQuality(quality.shadows);
      if (imageProcessing) imageProcessing.colorCurvesEnabled = quality.grading > 0 && !!(imageProcessing.colorCurves || ownedCurves);
      applyScheme(colorScheme);
      if (environment) applyEnvironment();
      return { ...quality };
    }

    function update(frame = {}) {
      if (disposed || !environment) return false;
      const now = Number.isFinite(frame.time) ? frame.time : 0;
      if (now - lastUpdate < (coarse ? 0.5 : 0.25)) return false;
      applyEnvironment();
      if (renderEffects && typeof renderEffects.setCloudQuality === 'function') renderEffects.setCloudQuality(cloudQuality);
      lastUpdate = now;
      return true;
    }

    function stats() {
      const effectStats = renderEffects && typeof renderEffects.stats === 'function' ? renderEffects.stats() : {};
      return {
        quality: { ...quality },
        colorScheme,
        fogDensity: environment ? environment.fogDensity : null,
        cloudQuality,
        cloudSteps: effectStats.cloudSteps || (cloudQuality === 2 ? 6 : cloudQuality === 1 ? 3 : 0),
        imageProcessingSupported,
        cloudShellsCreated: 0,
        ready: !disposed
      };
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (imageProcessing && previousImageProcessing) {
        imageProcessing.colorCurvesEnabled = previousImageProcessing.colorCurvesEnabled;
        imageProcessing.colorCurves = previousImageProcessing.colorCurves;
        imageProcessing.contrast = previousImageProcessing.contrast;
      }
      if (ownedCurves && typeof ownedCurves.dispose === 'function') ownedCurves.dispose();
      environment = null;
    }

    applyScheme('realistic');
    setQuality(quality);
    return Object.freeze({ setEnvironment, setQuality, setColorScheme: applyScheme, update, stats, dispose });
  }

  return Object.freeze({ create });
});
