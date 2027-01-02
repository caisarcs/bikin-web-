(function (root) {
  'use strict';
  const TYPES = ['laguna', 'karst', 'gunung', 'kawah', 'pantai'];
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // Hash bilangan bulat, supaya hasil server dan browser sama.
  function create(seed) {
    let state = seed >>> 0;
    const rand = (a = 0, b = 1) => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), state | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
    };
    const hash = (x, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ seed; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = step(0, 1, x - i), v = step(0, 1, z - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
    const fbm = (x, z) => noise(x, z) * .57 + noise(x * 2.1, z * 2.1) * .29 + noise(x * 4.3, z * 4.3) * .14;

    const type = TYPES[Math.floor(rand(0, TYPES.length))], radius = rand(135, 170), turn = rand(0, 6.283);
    const waves = [0, 1, 2].map(i => ({ f: 2 + i + Math.floor(rand(0, 2)), a: rand(.03, .13) / (1 + i * .4), p: rand(0, 6.283) }));
    const bays = Array.from({ length: 1 + Math.floor(rand(0, 3)) }, () => ({ at: rand(0, 6.283), w: rand(.2, .55), d: rand(.18, .42) }));
    const polar = (angle, r) => ({ x: Math.cos(angle) * r, z: Math.sin(angle) * r });
    const peak = (pos, r, h, sharp) => ({ ...pos, r, h, sharp });
    const peaks = [], falls = [];
    let pool = null;
    if (type === 'laguna' || type === 'kawah') pool = { ...polar(turn, radius * (type === 'kawah' ? 0 : .12)), r: radius * rand(.2, .3) };
    if (type === 'laguna' || type === 'kawah') {
      const count = type === 'kawah' ? 9 : 5;
      for (let i = 0; i < count; i++) {
        const angle = type === 'kawah' ? turn + i * 6.283 / count : turn - 1.5 + i * .75, at = polar(angle, pool.r + rand(9, 14));
        peaks.push(peak({ x: pool.x + at.x, z: pool.z + at.z }, rand(13, 19), rand(22, type === 'kawah' ? 38 : 46), rand(.55, .75)));
        if (type === 'laguna' && (i === 1 || (i === 3 && rand() < .7))) falls.push({ angle });
      }
    } else if (type === 'karst') {
      for (let i = 6 + Math.floor(rand(0, 6)); i > 0; i--) peaks.push(peak(polar(rand(0, 6.283), radius * rand(.15, .7)), rand(7, 13), rand(18, 42), .72));
    } else if (type === 'gunung') {
      peaks.push(peak(polar(turn, radius * .18), radius * .55, rand(38, 55), .08));
      for (let i = 0; i < 3; i++) peaks.push(peak(polar(turn + rand(-2, 2), radius * rand(.25, .55)), rand(12, 22), rand(16, 30), rand(.2, .6)));
    } else {
      for (let i = 0; i < 2; i++) peaks.push(peak(polar(rand(0, 6.283), radius * rand(0, .45)), rand(16, 30), rand(8, 17), .2));
    }
    const stacks = Array.from({ length: Math.floor(rand(0, 6)) }, () => peak(polar(rand(0, 6.283), radius * rand(1.12, 1.35)), rand(4, 9), rand(5, 18), .6));
    for (const p of peaks) { p.r *= 1.5; p.h *= 1.2; p.x *= type === 'laguna' || type === 'kawah' ? 1 : 1.05; }
    if (!pool) pool = { ...polar(turn, radius * .12), r: radius * .1 };
    if (type !== 'laguna') {
      const wall = polar(turn, pool.r + 17);
      peaks.push(peak({ x: pool.x + wall.x, z: pool.z + wall.z }, 24, 34, .72));
      falls.push({ angle: turn });
    }
    const channel = turn + 3.14159 + rand(-.5, .5);

    function height(x, z) {
      const angle = Math.atan2(z, x), dist = Math.hypot(x, z);
      let edge = 1;
      for (const w of waves) edge += w.a * Math.sin(w.f * angle + w.p);
      for (const b of bays) { const gap = Math.atan2(Math.sin(angle - b.at), Math.cos(angle - b.at)); edge -= b.d * Math.exp(-((gap / b.w) ** 2)); }
      const t = 1 - dist / (radius * edge + 14 * (fbm(x / 26, z / 26) - .5));
      let h = t < 0 ? Math.max(-14, t * 55) : step(0, .16, t) * 2.2 + step(.14, .45, t) * (1 + 9 * fbm(x / 24 + 9, z / 24));
      const rough = 6 * (fbm(x / 9, z / 9) - .5), crag = .72 + .55 * fbm(x / 11 + 4, z / 11 + 7);
      const land = step(0, .14, t);
      for (const p of peaks) h = Math.max(h, mix(h, p.h * crag, step(p.r, p.r * p.sharp, Math.hypot(x - p.x, z - p.z) + rough) * land));
      for (const s of stacks) h = Math.max(h, mix(h, s.h * crag, step(s.r, s.r * s.sharp, Math.hypot(x - s.x, z - s.z) + rough * .5)));
      if (pool) {
        h = mix(h, -4, step(pool.r + 3, pool.r - 5, Math.hypot(x - pool.x, z - pool.z) + rough * .6));
        if (channel !== null) {
          const dx = x - pool.x, dz = z - pool.z, along = dx * Math.cos(channel) + dz * Math.sin(channel);
          const side = Math.abs(dz * Math.cos(channel) - dx * Math.sin(channel) - 6 * Math.sin(along * .09));
          if (along > 0) h = mix(h, Math.min(h, -1.4), step(9, 4, side));
        }
      }
      return h;
    }
    // Desa: situs paling datar dipilih, lalu diratakan (ikut dihitung server).
    let village = null, rough = 7;
    for (let i = 0; i < 300; i++) {
      const c = polar(rand(0, 6.283), radius * rand(0, .65)), hs = [height(c.x, c.z)];
      for (let k = 0; k < 8; k++) hs.push(height(c.x + 17 * Math.cos(k * .785), c.z + 17 * Math.sin(k * .785)));
      const lo = Math.min(...hs), spread = Math.max(...hs) - lo;
      if (lo > .8 && spread < rough) { rough = spread; village = { x: c.x, z: c.z, y: Math.max(2.6, hs.reduce((a, b) => a + b) / 9) }; }
    }
    const ground = (x, z) => village ? mix(height(x, z), village.y, step(25, 18, Math.hypot(x - village.x, z - village.z))) : height(x, z);
    return Object.freeze({ seed, type, radius, pool, falls, village, height: ground });
  }
  const api = Object.freeze({ TYPES, create });
  root.RAFT_ISLAND_TERRAIN = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
