(function (root) {
  'use strict';

  function sampleWave(x, z, time, scale = 1) {
    const a1 = x * 0.08 + z * 0.05 + time * 0.6;
    const a2 = x * 0.21 + time * 1.1;
    const a3 = z * 0.17 + time * 0.9 + 1;
    const a4 = (x + z) * 0.45 + time * 1.9;
    const a5 = (x - z * 0.7) * 0.9 + time * 2.6;
    return scale * (
      Math.sin(a1) * 0.4 +
      Math.sin(a2) * 0.3 +
      Math.sin(a3) * 0.25 +
      Math.sin(a4) * 0.1 +
      Math.sin(a5) * 0.045
    );
  }

  function sampleGradient(x, z, time, scale = 1) {
    const a1 = x * 0.08 + z * 0.05 + time * 0.6;
    const a2 = x * 0.21 + time * 1.1;
    const a3 = z * 0.17 + time * 0.9 + 1;
    const a4 = (x + z) * 0.45 + time * 1.9;
    const a5 = (x - z * 0.7) * 0.9 + time * 2.6;
    return {
      x: scale * (Math.cos(a1) * 0.032 + Math.cos(a2) * 0.063 + Math.cos(a4) * 0.045 + Math.cos(a5) * 0.0405),
      z: scale * (Math.cos(a1) * 0.02 + Math.cos(a3) * 0.0425 + Math.cos(a4) * 0.045 - Math.cos(a5) * 0.02835)
    };
  }

  function sampleNormal(x, z, time, scale = 1) {
    const g = sampleGradient(x, z, time, scale);
    const invLength = 1 / Math.sqrt(g.x * g.x + g.z * g.z + 1);
    return { x: -g.x * invLength, y: invLength, z: -g.z * invLength };
  }

  function sampleColor(height, nightGlow = 0) {
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const k = clamp((height + 0.8) / 1.6, 0, 1);
    const f = clamp((height - 0.75) * 1.5, 0, 0.6);
    return {
      r: 0.004 + k * 0.012 + f * 0.1,
      g: 0.02 + k * 0.05 + f * 0.13 + nightGlow * 0.012,
      b: 0.1 + k * 0.17 + f * 0.16 + nightGlow * 0.006,
      a: 1
    };
  }

  function createGrid(segments = 32, extent = 180) {
    segments = Math.max(2, Math.floor(segments));
    extent = Math.max(1, Number(extent) || 180);
    const side = segments + 1;
    const count = side * side;
    const positions = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const indices = new (count > 65535 ? Uint32Array : Uint16Array)(segments * segments * 6);
    let cursor = 0;
    for (let z = 0; z < segments; z++) {
      for (let x = 0; x < segments; x++) {
        const a = z * side + x;
        const b = a + 1;
        const c = a + side;
        const d = c + 1;
        // Clockwise order viewed from above: upward-facing normals in Babylon's +Y world.
        indices[cursor++] = a; indices[cursor++] = c; indices[cursor++] = b;
        indices[cursor++] = b; indices[cursor++] = c; indices[cursor++] = d;
      }
    }
    return { segments, extent, positions, normals, colors, indices };
  }

  function fillGrid(grid, options = {}) {
    if (!grid || !grid.positions || !grid.normals || !grid.colors) throw new TypeError('Grid air tidak valid');
    const time = Number.isFinite(options.time) ? options.time : 0;
    const scale = Number.isFinite(options.scale) ? options.scale : 1;
    const originX = Number.isFinite(options.originX) ? options.originX : 0;
    const originZ = Number.isFinite(options.originZ) ? options.originZ : 0;
    const nightGlow = Number.isFinite(options.nightGlow) ? options.nightGlow : 0;
    const side = grid.segments + 1;
    const step = grid.extent / grid.segments;
    const half = grid.extent / 2;
    for (let row = 0; row < side; row++) {
      const z = -half + row * step;
      for (let col = 0; col < side; col++) {
        const x = -half + col * step;
        const wx = x + originX;
        const wz = z + originZ;
        const index = row * side + col;
        const p = index * 3;
        const c = index * 4;
        const y = sampleWave(wx, wz, time, scale);
        const n = sampleNormal(wx, wz, time, scale);
        const color = sampleColor(y, nightGlow);
        grid.positions[p] = x;
        grid.positions[p + 1] = y;
        grid.positions[p + 2] = z;
        grid.normals[p] = n.x;
        grid.normals[p + 1] = n.y;
        grid.normals[p + 2] = n.z;
        grid.colors[c] = color.r;
        grid.colors[c + 1] = color.g;
        grid.colors[c + 2] = color.b;
        grid.colors[c + 3] = color.a;
      }
    }
    return grid;
  }

  const api = Object.freeze({ sampleWave, sampleGradient, sampleNormal, sampleColor, createGrid, fillGrid });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RAFT_WATER_CORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
