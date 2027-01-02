(function (root) {
  'use strict';
  const STONE = { volcanic: 0x4a4542, cold: 0x8d99a3, oasis: 0xb79a6a, coral: 0xc9bfa6, rocky: 0x7f7a70 };
  const KINDS = { tropical:['kuil','jembatan','menara'], lush:['kuil','jembatan','monolit'], mangrove:['jembatan','runtuhan'], coral:['runtuhan','monolit'], cold:['menara','runtuhan'], rocky:['menara','monolit','jembatan'], oasis:['kuil','runtuhan'], volcanic:['monolit','runtuhan'], mysterious:['monolit','kuil','menara'], urban:['runtuhan','menara','jembatan'], wreck:['runtuhan','jembatan'] };
  function layout(island, index, height, seed = 0) {
    let s = (Math.imul((index + 1) ^ seed, 2654435761) >>> 0) || 1;
    const rand = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    const R = Number(island.radius) || 50, biome = island.biome;
    // Satu situs paling datar dipilih, lalu semua bangunan dikelompokkan di sana.
    let site = null;
    for (let i = 0; i < 32; i++) {
      const a = rand() * Math.PI * 2, d = R * (.18 + rand() * .38), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = [[0,0],[7,0],[-7,0],[0,7],[0,-7]].map(o => height(x + o[0], z + o[1]));
      const rough = Math.max(...h) - Math.min(...h);
      if (Math.min(...h) > 1 && (!site || rough < site.rough)) site = { x, z, rough };
    }
    if (!site) return { kinds: [], parts: [], site };
    const pool = KINDS[biome] || KINDS.tropical, count = R >= 90 ? 3 : R >= 55 ? 2 : 1;
    const stone = STONE[biome] || 0x8a877b, cover = biome === 'cold' ? 0xe8f0f4 : biome === 'volcanic' ? 0x2c2624 : 0x4f7a34;
    const parts = [], kinds = [], start = Math.floor(rand() * pool.length);
    for (let n = 0; n < count; n++) {
      const kind = pool[(start + n) % pool.length], a = n * 2.1 + rand(), off = n ? 10 : 0;
      const ox = site.x + Math.cos(a) * off, oz = site.z + Math.sin(a) * off, turn = Math.atan2(-ox, -oz);
      const base = Math.min(height(ox, oz), ...[[6,0],[-6,0],[0,6],[0,-6]].map(o => height(ox + o[0], oz + o[1]))); if (base <= 1) continue;
      kinds.push(kind);
      const put = (x, y, z, w, h, d, c = stone, tilt = 0, ry = 0) => {
        const px = ox + x * Math.cos(turn) + z * Math.sin(turn), pz = oz - x * Math.sin(turn) + z * Math.cos(turn);
        parts.push({ x: px, y: base + y, z: pz, w, h, d, ry: turn + ry, tilt, c });
      };
      const pillar = (x, z, max, y0 = 0, full = false) => {
        const blocks = full ? max : 1 + Math.floor(rand() * max);
        for (let k = 0; k < blocks; k++) put(x + (rand() - .5) * .2, y0 + .5 + k, z, 1 - rand() * .2, 1, 1 - rand() * .2, stone, (rand() - .5) * .08, rand() * .3);
        put(x, y0 + blocks + .08, z, 1.1, .18, 1.1, cover);
        if (rand() < .6) put(x + .52, y0 + blocks * .45, z, .14, blocks, .14, 0x4a3520, .14);
      };
      if (kind === 'kuil') {
        for (let t = 0; t < 3; t++) put(0, .3 + t * .6, 0, 10 - t * 1.6, .6, 8 - t * 1.4);
        for (const x of [-2.6, 0, 2.6]) for (const z of [-1.7, 1.7]) pillar(x, z, 4, 1.8);
        put(0, 2.3, 0, 1.8, 1, 1.2); put(0, 2.9, 0, 2, .16, 1.4, cover);
      } else if (kind === 'menara') {
        const floors = 4 + Math.floor(rand() * 5);
        for (let f = 0; f < floors; f++) for (let k = 0; k < 8; k++) {
          if (rand() < f / floors * .6) continue;
          const q = k * Math.PI / 4; put(Math.sin(q) * 2.2, .5 + f, Math.cos(q) * 2.2, 1.75, 1, .6, f < 2 && rand() < .35 ? cover : stone, 0, q);
        }
      } else if (kind === 'jembatan') {
        for (const x of [-6, -2, 2, 6]) pillar(x, 0, 3, 0, true);
        for (let x = -7; x <= 7; x += 2) if (Math.abs(x) > 1.5) put(x, 3.3, 0, 2, .45, 2.6, stone, (rand() - .5) * .1);
        put(.3, .5, .4, 2.4, .45, 2.4, stone, .5);
      } else if (kind === 'monolit') {
        for (let k = 0; k < 7; k++) { const q = k * Math.PI * 2 / 7, h = 2 + rand() * 3; put(Math.sin(q) * 5, h / 2, Math.cos(q) * 5, 1.1, h, .7, stone, (rand() - .5) * .2, q); put(Math.sin(q) * 5, h + .06, Math.cos(q) * 5, 1.2, .14, .8, cover); }
        put(0, .25, 0, 3, .5, 3);
      } else {
        for (let x = -4; x <= 4; x += 1.3) for (const z of [-3, 3]) pillar(x, z, 3);
        for (let z = -1.7; z <= 1.7; z += 1.3) pillar(-4, z, 4);
      }
      for (let k = 0; k < 14; k++) {
        const x = (rand() - .5) * 13, z = (rand() - .5) * 11, w = .25 + rand() * .8, px = ox + x, pz = oz + z;
        parts.push({ x: px, y: height(px, pz) + w * .2, z: pz, w, h: w * .55, d: w * .8, ry: rand() * 6, tilt: rand() - .5, c: rand() < .25 ? cover : stone });
      }
    }
    return { kinds, parts, site };
  }
  function build(T, world, index, island, group) {
    if (!T.InstancedMesh || !group) return null;
    const data = layout(island, index, (x, z) => world.terrainHeight(index, x, z), world.DEFAULT_SEED);
    if (!data.parts.length) return null;
    const geometry = new T.BoxGeometry(1, 1, 1);
    const mesh = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: .96 }), data.parts.length);
    const dummy = new T.Object3D(), color = new T.Color();
    data.parts.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.ry, p.tilt); dummy.scale.set(p.w, p.h, p.d); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, color.setHex(p.c).multiplyScalar(.5 + (i * 37 % 29) / 100));
    });
    geometry.boundingSphere = new T.Sphere(new T.Vector3(data.site.x, data.parts[0].y, data.site.z), 40);
    mesh.name = 'raft-ruins'; mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const api = Object.freeze({ layout, build, KINDS });
  root.RAFT_RUINS = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
