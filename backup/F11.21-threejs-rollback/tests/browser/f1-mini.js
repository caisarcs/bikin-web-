const chromium = require('@sparticuz/chromium'), puppeteer = require('puppeteer-core'), sleep = ms => new Promise(r => setTimeout(r, ms));
const race = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT>' + ms + 'ms')), ms))]);
(async () => {
  const b = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell' });
  const p = await b.newPage(), errs = []; p.on('console', m => { if (['error', 'warn', 'warning'].includes(m.type()) && !/fonts\./.test(m.location().url || '') && !/patch raft/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 200)); }); p.on('pageerror', e => { if (!/drw|IS is not/.test(String(e.message))) errs.push('pageerror: ' + String(e.message).slice(0, 150)); });
  await p.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; localStorage.clear(); localStorage.setItem('rakit_pro', '1'); });
  await p.goto('http://127.0.0.1:3997/game/raft/', { waitUntil: 'domcontentloaded' }); await sleep(2000);
  let out; try { out = await race(p.evaluate(() => {
    const T = THREE, o = { rev: T.REVISION }; const cv = document.createElement('canvas'); cv.width = cv.height = 64; document.body.appendChild(cv);
    const r = new T.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true }); r.setSize(64, 64, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping;
    const px = () => { const g = r.getContext(), a = new Uint8Array(4); g.readPixels(32, 32, 1, 1, g.RGBA, g.UNSIGNED_BYTE, a); return [a[0], a[1], a[2]]; };
    const scene = new T.Scene(); scene.background = new T.Color(0x203040); scene.fog = new T.FogExp2(0xbcd6e8, .0105);
    const sun = new T.DirectionalLight(0xffffff, 1); sun.position.set(2, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(256, 256); scene.add(sun); scene.add(new T.HemisphereLight(0xffffff, 0x445566, .3));
    const mat = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .15 }), sph = new T.Mesh(new T.SphereGeometry(1, 24, 16), mat); sph.castShadow = sph.receiveShadow = true; scene.add(sph);
    const cam = new T.PerspectiveCamera(50, 1, .1, 50); cam.position.set(0, 0, 3.2); cam.lookAt(0, 0, 0);
    let t = performance.now(); r.shadowMap.needsUpdate = true; r.render(scene, cam); o.p0 = px(); o.tBase = Math.round(performance.now() - t);
    const env = new T.Scene(); env.background = new T.Color(0xff2000); const rt = new T.WebGLCubeRenderTarget(64, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cc = new T.CubeCamera(.5, 100, rt);
    t = performance.now(); cc.update(r, env); o.tCube = Math.round(performance.now() - t);
    scene.environment = rt.texture; mat.envMapIntensity = .45; mat.needsUpdate = true; r.render(scene, cam); o.p1 = px();
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const v = (Math.random() * 255) | 0; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
    const bt = new T.CanvasTexture(c); bt.wrapS = bt.wrapT = T.RepeatWrapping; mat.bumpMap = bt; mat.bumpScale = .9; mat.needsUpdate = true; r.render(scene, cam); o.p2 = px();
    r.shadowMap.type = T.PCFShadowMap; mat.needsUpdate = true; r.shadowMap.needsUpdate = true; r.render(scene, cam); o.p3 = px();
    const grp = new T.Group(), bx = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x00ff00 })), cs = document.createElement('canvas'); cs.width = cs.height = 8; cs.getContext('2d').fillRect(0, 0, 8, 8);
    const spr = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cs) })); grp.add(bx, spr); grp.position.set(0, 0, -5); scene.add(grp); r.render(scene, cam);
    const m1 = { geo: r.info.memory.geometries, tex: r.info.memory.textures }; scene.remove(grp); RAFT.graphics.disposeTree(grp); o.mem = { m1, m2: { geo: r.info.memory.geometries, tex: r.info.memory.textures } }; o.programs = r.info.programs.length; return o; }), 100000); }
  catch (e) { out = { err: e.message }; }
  console.log('MINI-SCENE: ' + JSON.stringify(out)); console.log('error/warn konsol: ' + (errs.join(' | ') || 'tidak ada'));
  const O = out || {}; if (O.p0 && O.p1) { const ref = O.p1[0] > O.p0[0] + 20 && O.p1[0] > O.p1[2]; console.log((ref ? 'PASS' : 'FAIL') + ' refleksi cube r128: piksel tengah bola logam jadi dominan merah (' + O.p0 + ' -> ' + O.p1 + ')'); console.log((O.mem && O.mem.m2.geo === O.mem.m1.geo - 1 && O.mem.m2.tex === O.mem.m1.tex - 1 ? 'PASS' : 'FAIL') + ' dispose di level GPU: geometri ' + (O.mem && O.mem.m1.geo) + '->' + (O.mem && O.mem.m2.geo) + ', tekstur ' + (O.mem && O.mem.m1.tex) + '->' + (O.mem && O.mem.m2.tex)); console.log((errs.length === 0 ? 'PASS' : 'FAIL') + ' kompilasi shader bump+env+soft shadow+fog dan ganti tipe shadow: tanpa error WebGL/THREE'); }
  try { b.process().kill('SIGKILL'); } catch (_) { } process.exit(0);
})().catch(e => { console.log('GAGAL ' + String(e.message).slice(0, 300)); process.exit(1); });
