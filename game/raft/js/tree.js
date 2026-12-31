/* Raft tree renderer helpers: reusable GPU wind deformation for instanced forests. */
(function (root) {
  'use strict';
  const materials = [];
  const uniforms = [];
  function windMaterial(THREE, source, options = {}) {
    if (!THREE || !source || typeof source.clone !== 'function') return source;
    const material = source.clone();
    const amplitude = Number.isFinite(options.amplitude) ? Math.max(0, Math.min(.22, options.amplitude)) : .055;
    const frequency = Number.isFinite(options.frequency) ? Math.max(.1, Math.min(4, options.frequency)) : 1;
    const state = {
      time: { value: 0 }, strength: { value: .35 }, gust: { value: .35 },
      amplitude: { value: amplitude }, frequency: { value: frequency }
    };
    const previousCompile = material.onBeforeCompile;
    const previousKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey.bind(material) : null;
    material.onBeforeCompile = function (shader, renderer) {
      if (typeof previousCompile === 'function') previousCompile.call(this, shader, renderer);
      shader.uniforms.raftTreeWindTime = state.time;
      shader.uniforms.raftTreeWindStrength = state.strength;
      shader.uniforms.raftTreeWindGust = state.gust;
      shader.uniforms.raftTreeWindAmplitude = state.amplitude;
      shader.uniforms.raftTreeWindFrequency = state.frequency;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        '#include <common>\nuniform float raftTreeWindTime;\nuniform float raftTreeWindStrength;\nuniform float raftTreeWindGust;\nuniform float raftTreeWindAmplitude;\nuniform float raftTreeWindFrequency;'
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
        '#ifdef USE_INSTANCING\nvec3 raftTreeAnchor = instanceMatrix[3].xyz;\n#else\nvec3 raftTreeAnchor = vec3(0.0);\n#endif\n' +
        'float raftTreeHeight = clamp(position.y / 9.0, 0.0, 1.0);\n' +
        'float raftTreePhase = raftTreeWindTime * raftTreeWindFrequency + dot(raftTreeAnchor.xz, vec2(0.071, 0.053)) + position.y * 0.61;\n' +
        'float raftTreeWave = sin(raftTreePhase) * 0.68 + sin(raftTreePhase * 0.57 + 1.7) * 0.32;\n' +
        'float raftTreeBend = raftTreeWave * raftTreeWindStrength * raftTreeWindGust * raftTreeWindAmplitude * raftTreeHeight * raftTreeHeight;\n' +
        'transformed.x += raftTreeBend; transformed.z += raftTreeBend * 0.42;\n' 
      );
    };
    material.customProgramCacheKey = () => 'raft-tree-wind-v2:' + amplitude.toFixed(4) + ':' + frequency.toFixed(3) + (previousKey ? ':' + previousKey() : '');
    material.userData = material.userData || {};
    material.userData.raftTreeWind = true;
    material.userData.raftTreeWindAmplitude = amplitude;
    materials.push(material);
    uniforms.push(state);
    return material;
  }
  function disposeWindMaterial(material) {
    const index = materials.indexOf(material);
    if (index < 0) return false;
    materials.splice(index, 1);
    uniforms.splice(index, 1);
    if (material && typeof material.dispose === 'function') material.dispose();
    return true;
  }
  function updateWind(time, windStrength, weatherCoverage) {
    const strength = Number.isFinite(windStrength) ? Math.max(.15, Math.min(2.5, windStrength)) : .35;
    const gust = 1 + (Number.isFinite(weatherCoverage) ? Math.max(0, Math.min(1, weatherCoverage)) : 0) * .65;
    for (const state of uniforms) {
      state.time.value = Number.isFinite(time) ? time : 0;
      state.strength.value = strength;
      state.gust.value = gust;
    }
    return uniforms.length;
  }
  root.RAFT_TREE_RENDERER = Object.freeze({ windMaterial, disposeWindMaterial, updateWind, getMaterialCount: () => materials.length });
  if (typeof module === 'object' && module.exports) module.exports = root.RAFT_TREE_RENDERER;
})(typeof window !== 'undefined' ? window : globalThis);
