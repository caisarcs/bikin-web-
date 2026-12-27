/*
 * Raft Survival — procedural geometry laboratory.
 * Deterministic low-poly terrain, biome-aware trees, rocks and flora.
 * Runtime target: Three.js r128 / WebGL1. No addon dependency.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  root.RAFT_PROCEDURAL_GEOMETRY = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / Math.max(1e-8, b - a), 0, 1); return t * t * (3 - 2 * t); };

  function hashSeed(seed) {
    let h = Number(seed) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function random(seed) {
    let a = hashSeed(seed) || 0x6d2b79f5;
    return function () {
      a += 0x6d2b79f5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function lattice(x, z, seed) {
    let n = Math.imul((x | 0) + (seed | 0) * 17, 374761393) ^ Math.imul((z | 0) + (seed | 0) * 31, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function valueNoise(x, z, seed) {
    const x0 = Math.floor(x), z0 = Math.floor(z), tx0 = x - x0, tz0 = z - z0;
    const tx = tx0 * tx0 * (3 - 2 * tx0), tz = tz0 * tz0 * (3 - 2 * tz0);
    const a = lerp(lattice(x0, z0, seed), lattice(x0 + 1, z0, seed), tx);
    const b = lerp(lattice(x0, z0 + 1, seed), lattice(x0 + 1, z0 + 1, seed), tx);
    return lerp(a, b, tz);
  }
  function fbm(x, z, seed, octaves = 4) {
    let sum = 0, amp = 0.55, norm = 0, freq = 1;
    for (let i = 0; i < octaves; i++) { sum += (valueNoise(x * freq, z * freq, seed + i * 1013) - 0.5) * amp; norm += amp; freq *= 2.03; amp *= 0.5; }
    return norm ? sum / norm : 0;
  }
  function terrainHeight(x, z, options = {}) {
    const radius = Math.max(1, Number(options.radius) || 40), baseY = Number.isFinite(options.baseY) ? options.baseY : 1.6;
    const seed = Number(options.seed) || 0, radial = Math.hypot(x, z) / radius;
    const interior = 1 - smooth(0.58, 1.04, radial);
    const broad = fbm(x * 0.055, z * 0.055, seed, 4) * 0.48;
    const detail = fbm(x * 0.22, z * 0.22, seed ^ 0x51ed270b, 3) * 0.12;
    const coast = -smooth(0.84, 1.02, radial) * 0.12;
    return baseY + (broad + detail) * interior + coast;
  }
  function biomeSpecies(biome) {
    return ({ tropical: 'palm', mangrove: 'mangrove', lush: 'broadleaf', cold: 'pine', oasis: 'palm', coral: 'broadleaf', rocky: 'dry', wreck: 'dry', urban: 'broadleaf' })[biome] || 'broadleaf';
  }
  function detailLayout(radius, count, seed, minRadius = 0.42, maxRadius = 0.92) {
    const rand = random(seed), out = [], n = Math.max(0, Math.min(512, count | 0));
    for (let i = 0; i < n; i++) {
      const angle = rand() * TAU;
      // Square-root sampling distributes instances evenly over a disc/annulus.
      const t = Math.sqrt(lerp(minRadius * minRadius, maxRadius * maxRadius, rand()));
      out.push(Object.freeze({ angle, radius: radius * t, scale: 0.62 + rand() * 0.78, rotation: rand() * TAU, variant: Math.floor(rand() * 4) }));
    }
    return out;
  }

  function colorTriplet(T, hex) {
    const c = new T.Color(hex == null ? 0xffffff : hex);
    return [c.r, c.g, c.b];
  }
  function makeGeometry(T, positions, colors, indices, uvs) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    if (colors && colors.length) g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    if (uvs && uvs.length) g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    if (indices && indices.length) g.setIndex(indices);
    g.computeVertexNormals();
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    return g;
  }
  function islandTerrain(T, options = {}) {
    if (!T || !T.BufferGeometry || !T.Mesh) throw new Error('Three.js r128 tidak tersedia untuk terrain generator');
    const radius = clamp(Number(options.radius) || 40, 8, 120), seed = Number(options.seed) || 1;
    const baseY = Number.isFinite(options.baseY) ? options.baseY : 1.6;
    const topRadius = radius * clamp(Number(options.topRadius) || 0.72, 0.55, 0.82);
    const depth = clamp(Number(options.depth) || 4, 1.5, 10);
    const segments = clamp(Number(options.segments) || 40, 16, 80) | 0;
    const rings = clamp(Number(options.rings) || 7, 3, 12) | 0;
    const land = colorTriplet(T, options.landColor == null ? 0xd9c18c : options.landColor);
    const grass = colorTriplet(T, options.grassColor == null ? 0x4c9b49 : options.grassColor);
    const cliff = colorTriplet(T, options.cliffColor == null ? 0x806a50 : options.cliffColor);
    const surfaceP = [0, baseY, 0], surfaceC = [grass[0], grass[1], grass[2]], surfaceUV = [0.5, 0.5], surfaceI = [];
    const vertex = (arr, col, uv, x, y, z, c, u, v) => { arr.push(x, y, z); col.push(c[0], c[1], c[2]); uv.push(u, v); };
    const ringStart = [];
    for (let ri = 1; ri <= rings; ri++) {
      ringStart.push(surfaceP.length / 3);
      const f = ri / rings;
      for (let si = 0; si < segments; si++) {
        const a = si / segments * TAU;
        const radialNoise = (valueNoise(Math.cos(a) * 3.7, Math.sin(a) * 3.7, seed) - 0.5) * 0.055;
        const rr = topRadius * f * (1 + radialNoise);
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        const y = terrainHeight(x, z, { radius: topRadius, baseY, seed });
        const blend = smooth(0.78, 0.99, f + radialNoise * 0.5);
        const c = [lerp(grass[0], land[0], blend), lerp(grass[1], land[1], blend), lerp(grass[2], land[2], blend)];
        const shade = 0.94 + valueNoise(x * 0.16, z * 0.16, seed + 59) * 0.12;
        vertex(surfaceP, surfaceC, surfaceUV, x, y, z, c.map(v => clamp(v * shade, 0, 1)), 0.5 + x / (radius * 2), 0.5 + z / (radius * 2));
      }
    }
    for (let s = 0; s < segments; s++) surfaceI.push(0, 1 + (s + 1) % segments, 1 + s);
    for (let r = 0; r < rings - 1; r++) {
      const inner = ringStart[r], outer = ringStart[r + 1];
      for (let s = 0; s < segments; s++) {
        const n = (s + 1) % segments, a = inner + s, b = inner + n, c = outer + s, d = outer + n;
        surfaceI.push(a, b, c, b, d, c);
      }
    }
    const surface = makeGeometry(T, surfaceP, surfaceC, surfaceI, surfaceUV);

    const cliffP = [], cliffC = [], cliffUV = [], cliffI = [], profiles = [
      { y: baseY - 0.015, r: topRadius },
      { y: baseY - depth * 0.22, r: radius * 0.79 },
      { y: baseY - depth * 0.58, r: radius * 0.94 },
      { y: baseY - depth, r: radius * 1.035 }
    ];
    profiles.forEach((profile, ri) => {
      for (let si = 0; si < segments; si++) {
        const a = si / segments * TAU;
        const n = valueNoise(Math.cos(a) * 4.2, Math.sin(a) * 4.2, seed + 97) - 0.5;
        const rr = profile.r * (1 + n * (ri === 0 ? 0.025 : 0.07));
        const y = profile.y + (ri > 0 ? n * 0.28 : 0);
        const shade = clamp(1.05 - ri * 0.12 + n * 0.16, 0.62, 1.12);
        vertex(cliffP, cliffC, cliffUV, Math.cos(a) * rr, y, Math.sin(a) * rr,
          (ri < 2 ? land : cliff).map(v => clamp(v * shade, 0, 1)), si / segments, ri / (profiles.length - 1));
      }
    });
    for (let r = 0; r < profiles.length - 1; r++) for (let s = 0; s < segments; s++) {
      const n = (s + 1) % segments, a = r * segments + s, b = r * segments + n, c = (r + 1) * segments + s, d = (r + 1) * segments + n;
      cliffI.push(a, b, c, b, d, c);
    }
    const side = makeGeometry(T, cliffP, cliffC, cliffI, cliffUV);
    const group = new T.Group();
    const surfaceMat = options.surfaceMaterial || new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.98, flatShading: false, side: T.DoubleSide });
    const cliffMat = options.cliffMaterial || new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.96, flatShading: true, side: T.DoubleSide });
    surfaceMat.vertexColors = true; cliffMat.vertexColors = true;
    const topMesh = new T.Mesh(surface, surfaceMat), sideMesh = new T.Mesh(side, cliffMat);
    topMesh.receiveShadow = true; topMesh.castShadow = false;
    sideMesh.castShadow = true; sideMesh.receiveShadow = true;
    group.add(sideMesh); group.add(topMesh);
    group.userData = group.userData || {};
    group.userData.procedural = { kind: 'island-terrain', seed, radius, segments, rings, topRadius };
    return group;
  }

  function flatGeometry(geometry) {
    if (!geometry || !geometry.index || typeof geometry.toNonIndexed !== 'function') return geometry;
    const flat = geometry.toNonIndexed();
    if (flat !== geometry && geometry.dispose) geometry.dispose();
    return flat;
  }
  function accumulator() {
    const positions = [], colors = [], uvs = [];
    return {
      positions, colors, uvs,
      triangle(a, b, c, color) { const col = color || [0.35, 0.5, 0.25]; [a, b, c].forEach(p => { positions.push(p[0], p[1], p[2]); colors.push(col[0], col[1], col[2]); uvs.push(0.5 + p[0] * 0.32, 0.5 + p[2] * 0.32); }); },
      append(T, source, position, quaternion, scale, color) {
        const geo = source.index && source.toNonIndexed ? source.toNonIndexed() : source;
        const attr = geo.attributes.position, matrix = new T.Matrix4();
        matrix.compose(position, quaternion, scale);
        const v = new T.Vector3(), col = color || [0.4, 0.4, 0.4];
        for (let i = 0; i < attr.count; i++) {
          v.fromBufferAttribute(attr, i).applyMatrix4(matrix);
          positions.push(v.x, v.y, v.z); colors.push(col[0], col[1], col[2]); uvs.push(0.5 + v.x * 0.32, 0.5 + v.z * 0.32);
        }
        if (geo !== source && geo.dispose) geo.dispose();
      },
      finish(T) { return makeGeometry(T, positions, colors, null, uvs); }
    };
  }
  function vec(T, x, y, z) { return new T.Vector3(x, y, z); }
  function appendSegment(T, acc, cylinder, a, b, radius, color, topScale = 0.72) {
    const start = vec(T, a[0], a[1], a[2]), end = vec(T, b[0], b[1], b[2]);
    const direction = end.clone().sub(start), length = direction.length();
    if (length < 1e-4) return;
    direction.normalize();
    const q = new T.Quaternion().setFromUnitVectors(vec(T, 0, 1, 0), direction);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    acc.append(T, cylinder, mid, q, vec(T, radius, length, radius), color);
  }
  function appendEllipsoid(T, acc, sphere, center, scale, rotation, color) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rotation && rotation[0] || 0, rotation && rotation[1] || 0, rotation && rotation[2] || 0));
    acc.append(T, sphere, vec(T, center[0], center[1], center[2]), q, vec(T, scale[0], scale[1], scale[2]), color);
  }
  function appendCone(T, acc, cone, center, scale, rotation, color) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rotation && rotation[0] || 0, rotation && rotation[1] || 0, rotation && rotation[2] || 0));
    acc.append(T, cone, vec(T, center[0], center[1], center[2]), q, vec(T, scale[0], scale[1], scale[2]), color);
  }
  function appendLeafBlade(acc, base, mid, tip, width, color) {
    const side = [-(tip[2] - base[2]), 0, tip[0] - base[0]], l = Math.hypot(side[0], side[2]) || 1;
    side[0] = side[0] / l * width; side[2] = side[2] / l * width;
    const left = [mid[0] + side[0], mid[1], mid[2] + side[2]], right = [mid[0] - side[0], mid[1], mid[2] - side[2]];
    acc.triangle(base, left, tip, color); acc.triangle(base, tip, right, color);
    acc.triangle(tip, left, base, color); acc.triangle(right, tip, base, color);
  }

  function createTree(T, options = {}) {
    if (!T || !T.Mesh || !T.CylinderGeometry || !T.IcosahedronGeometry) throw new Error('API geometry Three.js tidak lengkap');
    const biome = options.biome || 'tropical', species = options.species || biomeSpecies(biome);
    const height = clamp(Number(options.height) || 4.5, 1.8, 12), seed = Number(options.seed) || 1;
    const quality = options.quality === 0 ? 0 : 1, rand = random(seed), h = height;
    const bark = accumulator(), canopy = accumulator();
    const cylinder = flatGeometry(new T.CylinderGeometry(0.72, 1, 1, quality ? 7 : 5, 1, false));
    const twig = flatGeometry(new T.CylinderGeometry(0.58, 1, 1, 5, 1, false));
    const leafSphere = flatGeometry(new T.IcosahedronGeometry(1, quality ? 1 : 0));
    const trunk = colorTriplet(T, options.trunkColor == null ? 0x76502f : options.trunkColor);
    const trunkLight = colorTriplet(T, 0x997047);
    const leaf = colorTriplet(T, options.leafColor == null ? 0x318b45 : options.leafColor);
    const leafLight = colorTriplet(T, options.leafAccent == null ? 0x55a954 : options.leafAccent);
    const darkLeaf = colorTriplet(T, 0x236b39);
    const leanX = (rand() - 0.5) * h * 0.055, leanZ = (rand() - 0.5) * h * 0.055;
    const trunkTop = [leanX, h, leanZ];
    const segments = quality ? 5 : 3;
    let prev = [0, 0, 0];
    for (let i = 1; i <= segments; i++) {
      const t = i / segments, p = [leanX * t * t, h * t, leanZ * t * t];
      appendSegment(T, bark, cylinder, prev, p, lerp(0.19, 0.065, t) * (h / 4.5), i % 2 ? trunk : trunkLight);
      prev = p;
    }
    // Bark ridges and short root flares give trunks a less primitive silhouette.
    for (let i = 0; i < (quality ? 5 : 3); i++) {
      const y = h * (0.16 + i * 0.13), rr = 0.145 * (1 - i * 0.11) * (h / 4.5);
      appendSegment(T, bark, twig, [leanX * y / h, y, leanZ * y / h], [leanX * y / h + 0.018, y + 0.025, leanZ * y / h], rr * 1.03, trunkLight);
    }
    if (species === 'palm') {
      for (let j = 0; j < (quality ? 7 : 5); j++) {
        const a = j / (quality ? 7 : 5) * TAU + rand() * 0.2, length = h * (0.46 + rand() * 0.1);
        const dir = [Math.cos(a), 0, Math.sin(a)], base = trunkTop;
        const mid = [base[0] + dir[0] * length * 0.55, h + 0.15 - length * 0.08, base[2] + dir[2] * length * 0.55];
        const tip = [base[0] + dir[0] * length, h - length * 0.42, base[2] + dir[2] * length];
        appendSegment(T, canopy, twig, base, mid, 0.035 * h / 4.5, darkLeaf);
        appendSegment(T, canopy, twig, mid, tip, 0.018 * h / 4.5, leafLight);
        for (let n = 1; n <= (quality ? 9 : 6); n++) {
          const t = n / (quality ? 10 : 7), along = [lerp(base[0], tip[0], t), lerp(base[1], tip[1], t), lerp(base[2], tip[2], t)];
          const span = Math.sin(t * Math.PI) * length * 0.16;
          for (const side of [-1, 1]) {
            const lateral = [-dir[2] * span * side, -0.03 - t * 0.08, dir[0] * span * side];
            const end = [along[0] + dir[0] * length * 0.075 + lateral[0], along[1] - 0.12 - t * 0.12, along[2] + dir[2] * length * 0.075 + lateral[2]];
            appendLeafBlade(canopy, along, [along[0] + lateral[0] * 0.58, along[1] - 0.045, along[2] + lateral[2] * 0.58], end, 0.035 * Math.sin(t * Math.PI) + 0.008, n % 2 ? leaf : leafLight);
          }
        }
      }
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + rand(), x = trunkTop[0] + Math.cos(a) * 0.15, z = trunkTop[2] + Math.sin(a) * 0.15;
        appendEllipsoid(T, canopy, leafSphere, [x, h - 0.12, z], [0.16, 0.19, 0.16], [0, a, 0], colorTriplet(T, 0x997442));
      }
    } else if (species === 'pine') {
      const tiers = quality ? 5 : 3;
      for (let i = 0; i < tiers; i++) {
        const y = h * (0.30 + i * (0.61 / tiers)), r = h * (0.30 - i * 0.043);
        const tier = flatGeometry(new T.ConeGeometry(1, 1, quality ? 8 : 6, 1));
        appendCone(T, canopy, tier, [leanX * y / h, y + r * 0.18, leanZ * y / h], [r, r * 1.45, r], [0, rand() * TAU, 0], i % 2 ? leaf : darkLeaf);
        if (tier.dispose) tier.dispose();
        for (let j = 0; j < 3; j++) {
          const a = j * TAU / 3 + i * 0.56;
          appendEllipsoid(T, canopy, leafSphere, [Math.cos(a) * r * 0.42, y, Math.sin(a) * r * 0.42], [r * 0.52, r * 0.25, r * 0.5], [0, a, 0], leafLight);
        }
      }
    } else if (species === 'mangrove') {
      for (let j = 0; j < 6; j++) {
        const a = j / 6 * TAU, r = h * (0.28 + rand() * 0.06);
        appendSegment(T, bark, twig, [0, 0.08, 0], [Math.cos(a) * r, h * 0.34, Math.sin(a) * r], 0.075 * h / 4.5, trunkLight);
      }
      for (let j = 0; j < (quality ? 9 : 6); j++) {
        const a = j / (quality ? 9 : 6) * TAU, r = h * (0.23 + rand() * 0.12);
        appendSegment(T, bark, twig, trunkTop, [leanX + Math.cos(a) * r, h * 0.83, leanZ + Math.sin(a) * r], 0.045 * h / 4.5, trunk);
        appendEllipsoid(T, canopy, leafSphere, [leanX + Math.cos(a) * r, h * 0.86, leanZ + Math.sin(a) * r], [h * 0.16, h * 0.12, h * 0.16], [0, a, 0], j % 2 ? leaf : leafLight);
      }
    } else if (species === 'dry') {
      for (let j = 0; j < 4; j++) {
        const a = j * TAU / 4 + rand() * 0.4, y = h * (0.42 + rand() * 0.28), r = h * (0.22 + rand() * 0.08);
        const end = [leanX + Math.cos(a) * r, y, leanZ + Math.sin(a) * r];
        appendSegment(T, bark, twig, [leanX * y / h, y * 0.72, leanZ * y / h], end, 0.055 * h / 4.5, trunkLight);
        appendEllipsoid(T, canopy, leafSphere, [end[0], end[1] + 0.2, end[2]], [h * 0.18, h * 0.12, h * 0.18], [0, a, 0], leaf);
      }
    } else {
      const branchCount = quality ? 7 : 5;
      for (let j = 0; j < branchCount; j++) {
        const a = j / branchCount * TAU + rand() * 0.22, y = h * (0.47 + rand() * 0.31), r = h * (0.23 + rand() * 0.12);
        const start = [leanX * y / h, y, leanZ * y / h], end = [start[0] + Math.cos(a) * r, y + h * (0.1 + rand() * 0.08), start[2] + Math.sin(a) * r];
        appendSegment(T, bark, twig, start, end, 0.052 * h / 4.5, trunk);
      }
      const clumps = quality ? 11 : 7;
      for (let j = 0; j < clumps; j++) {
        const a = j / clumps * TAU + rand() * 0.3, r = h * (0.15 + rand() * 0.23), y = h * (0.65 + rand() * 0.26);
        const x = leanX + Math.cos(a) * r, z = leanZ + Math.sin(a) * r;
        const s = h * (0.15 + rand() * 0.045);
        appendEllipsoid(T, canopy, leafSphere, [x, y, z], [s * (0.9 + rand() * 0.3), s * 0.72, s], [rand() * 0.2, a, rand() * 0.18], j % 3 ? leaf : leafLight);
      }
      appendEllipsoid(T, canopy, leafSphere, [leanX, h * 0.94, leanZ], [h * 0.19, h * 0.18, h * 0.19], [0, rand() * TAU, 0], leafLight);
    }
    const group = new T.Group();
    const trunkMaterial = options.trunkMaterial || new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.94 });
    const leafMaterial = options.leafMaterial || new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.86, side: T.DoubleSide });
    if (trunkMaterial) trunkMaterial.vertexColors = true;
    if (leafMaterial) leafMaterial.vertexColors = true;
    const trunkMesh = new T.Mesh(bark.finish(T), trunkMaterial), leafMesh = new T.Mesh(canopy.finish(T), leafMaterial);
    trunkMesh.castShadow = true; trunkMesh.receiveShadow = true;
    leafMesh.castShadow = quality > 0; leafMesh.receiveShadow = true;
    group.add(trunkMesh); group.add(leafMesh);
    group.userData = group.userData || {};
    group.userData.procedural = { kind: 'tree', species, seed, height, quality };
    if (cylinder.dispose) cylinder.dispose(); if (twig.dispose) twig.dispose(); if (leafSphere.dispose) leafSphere.dispose();
    return group;
  }

  function createRockField(T, options = {}) {
    if (!T || !T.IcosahedronGeometry || !T.Mesh) throw new Error('Three.js r128 tidak tersedia untuk rock generator');
    const radius = clamp(Number(options.radius) || 40, 8, 120), count = clamp(Number(options.count) || 28, 1, 180) | 0;
    const details = detailLayout(radius, count, Number(options.seed) || 1, 0.48, 0.91), rand = random(Number(options.seed) || 1);
    const acc = accumulator(), base = new T.IcosahedronGeometry(1, options.quality === 0 ? 0 : 1);
    const sand = colorTriplet(T, options.color == null ? 0x8e887c : options.color);
    for (const item of details) {
      const x = Math.cos(item.angle) * item.radius, z = Math.sin(item.angle) * item.radius;
      const size = 0.18 + item.scale * 0.47, y = (Number.isFinite(options.y) ? options.y : 1.62) + size * 0.22;
      const scale = vec(T, size * (0.72 + rand() * 0.62), size * (0.38 + rand() * 0.46), size * (0.68 + rand() * 0.64));
      const q = new T.Quaternion().setFromEuler(new T.Euler(rand() * 0.25, item.rotation, rand() * 0.22));
      const shade = 0.78 + rand() * 0.32, col = sand.map(v => clamp(v * shade, 0, 1));
      acc.append(T, base, vec(T, x, y, z), q, scale, col);
    }
    if (base.dispose) base.dispose();
    const mat = options.material || new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.96, flatShading: true });
    mat.vertexColors = true;
    const mesh = new T.Mesh(acc.finish(T), mat);
    mesh.castShadow = options.castShadow !== false; mesh.receiveShadow = true;
    mesh.userData = mesh.userData || {};
    mesh.userData.procedural = { kind: 'rock-field', seed: Number(options.seed) || 1, count, radius };
    return mesh;
  }

  function createFlora(T, options = {}) {
    if (!T || !T.Mesh || !T.CylinderGeometry || !T.IcosahedronGeometry) throw new Error('Three.js r128 tidak tersedia untuk flora generator');
    const type = options.type || 'grass', seed = Number(options.seed) || 1, rand = random(seed), quality = options.quality === 0 ? 0 : 1;
    const leaves = accumulator(), stems = accumulator();
    const stemGeo = flatGeometry(new T.CylinderGeometry(0.72, 1, 1, 5, 1, false)), leafGeo = flatGeometry(new T.IcosahedronGeometry(1, quality ? 1 : 0));
    const green = colorTriplet(T, options.leafColor == null ? 0x4b9b42 : options.leafColor);
    const bright = colorTriplet(T, options.accentColor == null ? 0x73b85a : options.accentColor);
    const stem = colorTriplet(T, options.stemColor == null ? 0x47743a : options.stemColor);
    const petal = colorTriplet(T, options.petalColor == null ? (type === 'iceflower' ? 0xbde4ed : type === 'poison' ? 0x9a55b8 : 0xe6bf55) : options.petalColor);
    const berry = colorTriplet(T, 0x9e263f);
    const stemSeg = (a, b, r, c = stem) => appendSegment(T, stems, stemGeo, a, b, r, c);
    const ell = (x, y, z, sx, sy, sz, c = green) => appendEllipsoid(T, leaves, leafGeo, [x, y, z], [sx, sy, sz], [rand() * 0.2, rand() * TAU, rand() * 0.2], c);
    if (type === 'grass') {
      for (let i = 0; i < (quality ? 9 : 6); i++) {
        const a = i / (quality ? 9 : 6) * TAU + rand(), h = 0.38 + rand() * 0.42, r = 0.16 + rand() * 0.12;
        appendLeafBlade(leaves, [0, 0.05, 0], [Math.cos(a) * r, h * 0.55, Math.sin(a) * r], [Math.cos(a) * r * 2.1, h, Math.sin(a) * r * 2.1], 0.055, i % 2 ? green : bright);
      }
    } else if (type === 'flower' || type === 'iceflower') {
      stemSeg([0, 0, 0], [0.025, 0.68, 0], 0.026);
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16;
        ell(x, 0.73, z, 0.105, 0.055, 0.15, petal);
        ell(x * 0.8, 0.18, z * 0.8, 0.11, 0.035, 0.19, j % 2 ? green : bright);
      }
      ell(0, 0.77, 0, 0.075, 0.07, 0.075, colorTriplet(T, 0xe8b846));
    } else if (type === 'fern') {
      stemSeg([0, 0, 0], [0, 0.85, 0], 0.022);
      for (let j = 0; j < 7; j++) {
        const t = (j + 1) / 8, y = 0.1 + t * 0.7, side = j % 2 ? 1 : -1, len = Math.sin(t * Math.PI) * 0.34;
        for (const s of [-1, 1]) {
          const x = s * len, z = side * 0.04;
          ell(x * 0.55, y, z, 0.13 * (1 - t * 0.35), 0.035, 0.07, j % 2 ? green : bright);
        }
      }
    } else if (type === 'aloe') {
      for (let j = 0; j < 9; j++) {
        const a = j / 9 * TAU, h = 0.58 + rand() * 0.35, r = 0.18 + rand() * 0.12;
        appendLeafBlade(leaves, [0, 0.08, 0], [Math.cos(a) * r * 0.65, h * 0.6, Math.sin(a) * r * 0.65], [Math.cos(a) * r, h, Math.sin(a) * r], 0.06, j % 3 ? green : bright);
      }
    } else if (type === 'poison') {
      for (let j = 0; j < 4; j++) {
        const a = j * TAU / 4, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15;
        appendLeafBlade(leaves, [0, 0.12, 0], [x * 0.7, 0.42, z * 0.7], [x * 1.65, 0.76 + rand() * 0.12, z * 1.65], 0.12, petal);
      }
      for (let j = 0; j < 4; j++) ell((rand() - 0.5) * 0.28, 0.48 + rand() * 0.3, (rand() - 0.5) * 0.28, 0.055, 0.06, 0.055, berry);
    } else if (type === 'cactus') {
      stemSeg([0, 0, 0], [0.02, 1.0, 0], 0.13);
      for (const side of [-1, 1]) {
        stemSeg([0, 0.42, 0], [side * 0.22, 0.42, 0], 0.075);
        stemSeg([side * 0.22, 0.42, 0], [side * 0.22, 0.72, 0], 0.07);
      }
      for (let j = 0; j < 10; j++) {
        const a = j * TAU / 10, y = 0.16 + (j % 3) * 0.23;
        const p = [Math.cos(a) * 0.135, y, Math.sin(a) * 0.135];
        appendLeafBlade(leaves, p, [p[0] + Math.cos(a) * 0.045, y + 0.06, p[2] + Math.sin(a) * 0.045], [p[0] + Math.cos(a) * 0.1, y + 0.13, p[2] + Math.sin(a) * 0.1], 0.009, bright);
      }
    } else if (type === 'mangrove') {
      stemSeg([0, 0, 0], [0, 0.7, 0], 0.075);
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5, x = Math.cos(a), z = Math.sin(a);
        stemSeg([0, 0.15, 0], [x * 0.34, 0, z * 0.34], 0.045);
        ell(x * 0.12, 0.74 + rand() * 0.12, z * 0.12, 0.2, 0.14, 0.18, j % 2 ? green : bright);
      }
    } else if (type === 'coral') {
      stemSeg([0, 0, 0], [0, 0.72, 0], 0.075, petal);
      const dirs = [[-0.28, 0.48, 0.02], [0.25, 0.55, 0.08], [-0.08, 0.78, -0.22], [0.12, 0.92, 0.16]];
      dirs.forEach((end, i) => { stemSeg([0, 0.25 + i * 0.04, 0], end, 0.055 - i * 0.006, petal); ell(end[0], end[1], end[2], 0.075, 0.085, 0.075, bright); });
    } else if (type === 'rami') {
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * 0.075, h = 0.72 + rand() * 0.25;
        stemSeg([x, 0, 0], [x * 0.6, h, 0], 0.018);
        for (let k = 0; k < 3; k++) {
          const y = h * (0.35 + k * 0.18), side = k % 2 ? 1 : -1;
          appendLeafBlade(leaves, [x * 0.6, y, 0], [x + side * 0.11, y + 0.06, 0.015], [x + side * 0.2, y + 0.14, 0.02], 0.035, green);
        }
      }
    } else {
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5;
        appendLeafBlade(leaves, [0, 0.05, 0], [Math.cos(a) * 0.12, 0.45, Math.sin(a) * 0.12], [Math.cos(a) * 0.18, 0.82, Math.sin(a) * 0.18], 0.075, petal);
      }
      ell(0, 0.8, 0, 0.07, 0.07, 0.07, bright);
    }
    const group = new T.Group();
    const material = options.material || options.stemMaterial || new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92, side: T.DoubleSide });
    material.vertexColors = true;
    const merged = accumulator();
    merged.positions.push.apply(merged.positions, stems.positions); merged.colors.push.apply(merged.colors, stems.colors); merged.uvs.push.apply(merged.uvs, stems.uvs);
    merged.positions.push.apply(merged.positions, leaves.positions); merged.colors.push.apply(merged.colors, leaves.colors); merged.uvs.push.apply(merged.uvs, leaves.uvs);
    const plantMesh = new T.Mesh(merged.finish(T), material);
    plantMesh.castShadow = quality > 0; plantMesh.receiveShadow = true;
    group.add(plantMesh);
    group.userData = group.userData || {};
    group.userData.procedural = { kind: 'flora', type, seed, quality };
    if (stemGeo.dispose) stemGeo.dispose(); if (leafGeo.dispose) leafGeo.dispose();
    return group;
  }

  return Object.freeze({ hashSeed, random, valueNoise, fbm, terrainHeight, biomeSpecies, detailLayout, islandTerrain, createTree, createRockField, createFlora });
});
