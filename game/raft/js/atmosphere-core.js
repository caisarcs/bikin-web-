/* RAFT atmosphere-core: fungsi matematis atmosfer yang murni dan dapat diuji tanpa WebGL/DOM.
   Model dipakai oleh shader langit untuk Rayleigh, Mie, optical depth, twilight, dan aerial fog. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.RAFT = root.RAFT || {}; root.RAFT.atmosphereCore = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const QUALITY = Object.freeze({ basic: 0, low: 1, high: 2, ultra: 3 });
  const QUALITY_LABEL = Object.freeze(['Basic', 'Low', 'High', 'Ultra']);
  const PI = Math.PI;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / Math.max(1e-8, b - a), 0, 1); return t * t * (3 - 2 * t); };

  // Fit Kasten-Young yang halus di dekat horizon; cosZenith=0 menghasilkan batas 18.26.
  function airMass(cosZenith) {
    const c = clamp(cosZenith, 0, 1);
    return Math.min(18.3, 2 / (c + Math.sqrt(c * c + 0.012)));
  }
  // Normalisasi fase Rayleigh: 3/(16π) (1 + cos²θ).
  function rayleighPhase(cosTheta) {
    const mu = clamp(cosTheta, -1, 1);
    return (3 / (16 * PI)) * (1 + mu * mu);
  }
  // Fungsi fase Henyey–Greenstein untuk aerosol; g positif memberi forward-scattering.
  function miePhase(cosTheta, anisotropy) {
    const mu = clamp(cosTheta, -1, 1), g = clamp(anisotropy == null ? 0.78 : anisotropy, 0, 0.94);
    const d = Math.max(0.0001, 1 + g * g - 2 * g * mu);
    return (1 - g * g) / (4 * PI * Math.pow(d, 1.5));
  }
  function evaluate(input) {
    const p = input && typeof input === 'object' ? input : {};
    const quality = Math.round(clamp(p.quality == null ? QUALITY.high : p.quality, 0, 3));
    const sunElevation = clamp(p.sunElevation, -1, 1);
    const cloudCover = clamp(p.cloudCover, 0, 1);
    const rain = clamp(p.rain, 0, 1);
    const fog = clamp(p.fog, 0, 0.05);
    const wind = clamp(p.wind, 0, 3);
    const aerosolTurbidity = clamp(0.85 + cloudCover * 0.72 + rain * 0.30 + fog * 20 + Math.max(0, wind - 1) * 0.08, 0.7, 3.4);
    const haze = clamp((aerosolTurbidity - 0.85) / 2.55, 0, 1);
    const sunAirMass = airMass(Math.max(0, sunElevation));
    const sunlight = smoothstep(-0.16, 0.08, sunElevation);
    const twilight = Math.exp(-Math.pow((sunElevation + 0.012) / 0.155, 2));
    const sunTransmission = Math.exp(-Math.max(0, sunAirMass - 1) * (0.018 + 0.0075 * aerosolTurbidity));
    const mieAnisotropy = quality >= 3 ? 0.82 : quality >= 2 ? 0.78 : 0.74;
    const scatteringScale = [0, 0.58, 0.9, 1.08][quality];
    // Pertahankan baseline fog yang sudah digunakan gameplay, tambah kontribusi aerosol/cuaca secara terbatas.
    const fogDensity = clamp(0.0105 + fog + cloudCover * 0.0012 + rain * 0.0009 + haze * 0.0007, 0.005, 0.05);
    return {
      quality, qualityLabel: QUALITY_LABEL[quality], sunElevation, sunAirMass,
      sunlight, twilight, sunTransmission, aerosolTurbidity, haze,
      mieAnisotropy, scatteringScale, fogDensity,
      rayleighEnabled: quality > 0, mieEnabled: quality > 0,
      multipleScatterApproximation: quality >= 3
    };
  }

  return { QUALITY, QUALITY_LABEL, clamp, smoothstep, airMass, rayleighPhase, miePhase, evaluate };
});
