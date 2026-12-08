const http = require('http'), crypto = require('crypto'), WebSocket = require('ws');
const chromium = require('@sparticuz/chromium'), puppeteer = require('puppeteer-core');
const BASE = 'http://127.0.0.1:3998';
let pass = 0, fail = 0; const fails = [];
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; fails.push(name + (extra ? ' -> ' + extra : '')); } };
const req = (p, base = BASE) => new Promise((res, rej) => { http.get(base + p, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: b })); }).on('error', rej); });
const sec = {};
async function routes() {
  const R = async (p, st, loc) => { const r = await req(p); ok(`GET ${p} = ${st}`, r.status === st, 'dapat ' + r.status); if (loc !== undefined) ok(`GET ${p} -> ${loc}`, r.headers.location === loc, 'dapat ' + r.headers.location); return r; };
  await R('/', 200); await R('/games.html', 200);
  await R('/raft.html', 302, '/game/raft/');
  await R('/raft.html?mp=ws://x:1', 302, '/game/raft/?mp=ws://x:1');
  await R('/game/raft/raft.html', 302, '/game/raft/');
  await R('/game/raft/raft.html?mp=wss://h/p', 302, '/game/raft/?mp=wss://h/p');
  await R('/game/raft', 302, '/game/raft/');
  const a = await R('/game/raft/', 200), b = await R('/game/raft/index.html', 200);
  for (const [n, r] of [['/game/raft/', a], ['/game/raft/index.html', b]]) {
    ok(n + ' menyuntik window.MP=1 di <head>', /<head[^>]*><script>window\.MP=1<\/script>/i.test(r.body));
    ok(n + ' memuat ./css/raft.css', r.body.includes('href="./css/raft.css"'));
    ok(n + ' no-cache + html', /no-cache/.test(r.headers['cache-control'] || '') && /text\/html/.test(r.headers['content-type'] || ''));
  }
  await R('/catur.html', 302, '/game/catur/catur.html'); await R('/game/catur/catur.html', 200);
  for (const p of ['/data/players.json', '/data/world.json', '/index.js', '/package.json', '/server.js', '/game/raft/raft.css']) await R(p, 404);
  const urls = [...a.body.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map(m => m[1]);
  ok('index.html: jumlah aset relatif = 15 (13 lama + graphics-core.js + graphics.js)', urls.length === 15, 'jumlah ' + urls.length);
  for (const u of urls) { const r = await req('/game/raft/' + u.slice(2)); ok(`aset ${u} = 200`, r.status === 200, '' + r.status); }
  const c = await req('/game/catur/catur.html');
  for (const u of [...c.body.matchAll(/(?:href|src)="((?:\.\/|\/assets\/)[^"]+)"/g)].map(m => m[1])) { const r = await req(u.startsWith('./') ? '/game/catur/' + u.slice(2) : u); ok(`catur aset ${u} = 200`, r.status === 200, '' + r.status); }
  sec.routes = urls.length;
}
const hex = () => crypto.randomBytes(12).toString('hex');
function client(rid) { return new Promise((res, rej) => {
  const ws = new WebSocket('ws://127.0.0.1:3998/', { headers: { Cookie: 'rid=' + rid } }), c = { ws, got: [], wl: [] };
  ws.on('message', d => { const m = JSON.parse(d.toString()); c.got.push(m); c.wl = c.wl.filter(w => { if (w.f(m)) { w.r(m); return false; } return true; }); });
  c.wait = (f, ms = 2500) => new Promise((rs, rj) => { const ex = c.got.find(f); if (ex) return rs(ex); const t = setTimeout(() => rj(new Error('timeout')), ms); c.wl.push({ f, r: m => { clearTimeout(t); rs(m); } }); });
  c.send = o => ws.send(JSON.stringify(o)); ws.on('open', () => res(c)); ws.on('error', rej); }); }
async function mp() {
  const ck = (await req('/game/raft/')).headers['set-cookie'];
  const ridA = ((ck || []).join(';').match(/rid=([0-9a-f]{24})/) || [])[1];
  ok('MP: cookie rid dikirim dari rute baru /game/raft/', !!ridA);
  const A = await client(ridA || hex()), B = await client(hex());
  try {
    A.send({ t: 'j' }); const need = await A.wait(m => m.t === 'w'); ok('MP: pemain baru tanpa nama -> w.need', need.need === 1);
    A.send({ t: 'j', n: 'UjiA' }); const wA = await A.wait(m => m.t === 'w' && m.id !== undefined); ok('MP: A join -> w (id, nama)', wA.n === 'UjiA' && typeof wA.id === 'number');
    ok('MP: A menerima hi', Array.isArray((await A.wait(m => m.t === 'hi')).o));
    B.send({ t: 'j', n: 'UjiB' }); await B.wait(m => m.t === 'w' && m.id !== undefined); const hiB = await B.wait(m => m.t === 'hi');
    ok('MP: B melihat A di daftar pemain', hiB.o.some(p => p.id === wA.id && p.n === 'UjiA'));
    ok('MP: A diberi tahu B bergabung', !!(await A.wait(m => m.t === 'c' && /UjiB bergabung/.test(m.m))));
    A.send({ t: 's', x: 1.5, y: 2, z: -3, r: .5 }); const p = await B.wait(m => m.t === 'p' && m.id === wA.id); ok('MP: posisi A sampai ke B', p.x === 1.5 && p.z === -3);
    B.send({ t: 'c', m: 'halo dari B' }); const ch = await A.wait(m => m.t === 'c' && m.m === 'halo dari B'); ok('MP: chat B sampai ke A', ch.n === 'UjiB');
    A.send({ t: 'S', s: { D: 123, i: 2, r: [1, 0, 1] } }); const sS = await B.wait(m => m.t === 'S'); ok('MP: state pelayaran (host) sampai ke B', sS.s.D === 123 && sS.s.i === 2);
    A.send({ t: 'P', me: { tag: 'uji-persist' } }); A.send({ t: 'm', i: 0, x: 0, z: 0 });
    ok('MP: simulasi monster mengirim paket M', !!(await A.wait(m => m.t === 'M', 3000).catch(() => null)));
    A.ws.close(); ok('MP: B menerima q saat A keluar', !!(await B.wait(m => m.t === 'q' && m.id === wA.id)));
    const A2 = await client(ridA || hex()); A2.send({ t: 'j' }); const w2 = await A2.wait(m => m.t === 'w' && m.id !== undefined);
    ok('MP: sambung ulang -> data pribadi & state kembali', w2.me && w2.me.tag === 'uji-persist' && w2.s && w2.s.D === 123); A2.ws.close();
  } catch (e) { ok('MP: alur berhenti (' + e.message + ')', false); }
  B.ws.close();
}
async function scenario(browser, label, url, opts = {}) {
  const page = await browser.newPage(), out = { label, errors: [], failed: [], info: {} };
  await page.evaluateOnNewDocument(() => {
    window.__ws = []; const W = window.WebSocket;
    window.WebSocket = function (u, p) { const s = p ? new W(u, p) : new W(u), rec = { url: String(u), opened: false, msgs: [] }; window.__ws.push(rec); s.addEventListener('open', () => rec.opened = true); s.addEventListener('message', e => { try { rec.msgs.push(JSON.parse(e.data).t); } catch (_) { } }); return s; };
    window.WebSocket.prototype = W.prototype; ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach((k, i) => window.WebSocket[k] = i);
  });
  const ext = u => /fonts\.(googleapis|gstatic)/.test(u || ''), strip = u => (u || '').replace(/^https?:\/\/[^/]+/, '');
  page.on('console', m => { if (['error', 'warn', 'warning'].includes(m.type())) { const l = m.location() || {}; if (!ext(l.url)) out.errors.push(m.type() + ': ' + m.text().slice(0, 160) + (l.url ? ' @' + strip(l.url) : '')); } });
  page.on('pageerror', e => out.errors.push('pageerror: ' + String(e.message || e).slice(0, 120) + ' @' + String(((e.stack || '').split('\n')[1]) || '').trim().slice(-60)));
  page.on('requestfailed', r => { if (!ext(r.url())) out.failed.push(strip(r.url()) + ' ' + ((r.failure() || {}).errorText || '')); });
  page.on('response', r => { if (r.status() >= 400 && !ext(r.url())) out.failed.push(r.status() + ' ' + strip(r.url())); });
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await new Promise(r => setTimeout(r, opts.wait || 6000));
    out.info = await page.evaluate(() => ({
      url: location.pathname + location.search + location.hash, MP: window.MP === undefined ? 'undefined' : window.MP,
      three: typeof THREE !== 'undefined' ? THREE.REVISION : 'tidak ada',
      renderer: (typeof R !== 'undefined' && R.domElement) ? R.domElement.width + 'x' + R.domElement.height + ' pr=' + R.getPixelRatio() : 'tidak ada',
      css: [...document.styleSheets].map(s => (s.href ? s.href.replace(/^https?:\/\/[^/]+/, '') : 'inline') + ':' + (() => { try { return s.cssRules.length; } catch (e) { return 'x'; } })()).filter(x => !/fonts/.test(x)).join(' | '),
      ws: (window.__ws || []).map(w => w.url.replace(/^wss?:\/\/[^/]+/, '') + ' open=' + w.opened + ' msgs=' + w.msgs.slice(0, 3).join(',')).join(' ; ') || 'tidak ada',
      title: document.title, canvases: document.querySelectorAll('canvas').length, renderWrapped: (typeof R !== 'undefined') && /inCube/.test(R.render.toString()), envMap: (typeof S !== 'undefined') && !!S.environment, k2: localStorage.getItem('rakit_k2'), gfxKey: localStorage.getItem('rakit_gfx')
    }));
    if (opts.start) { out.info.start = await page.evaluate(() => { try { if (typeof startGame === 'function') { startGame(); return 'startGame() dipanggil'; } return 'startGame tidak ada'; } catch (e) { return 'ERR ' + e.message; } }); await new Promise(r => setTimeout(r, 4000)); out.info.started = await page.evaluate(() => typeof started !== 'undefined' ? started : 'n/a'); }
  } catch (e) { out.errors.push('NAVIGASI GAGAL: ' + e.message); }
  await page.close(); return out;
  function strip2(u) { return (u || 'inline').replace(/^https?:\/\/[^/]+/, ''); }
}
(async () => {
  await routes(); await mp();
  console.log(`HTTP+MP: lulus ${pass}, gagal ${fail}`); fails.forEach(f => console.log('  GAGAL: ' + f));
  if (process.env.HTTP_ONLY) process.exit(fail ? 1 : 0);
  const browser = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell' });
  const S = [];
  S.push(await scenario(browser, 'BASELINE (ZIP asli) /game/raft/raft.html', 'http://127.0.0.1:3996/game/raft/raft.html'));
  S.push(await scenario(browser, 'BARU /game/raft/', 'http://127.0.0.1:3998/game/raft/'));
  S.push(await scenario(browser, 'BARU lewat URL lama /raft.html?mp=', 'http://127.0.0.1:3998/raft.html?q=1'));
  S.push(await scenario(browser, 'STATIS stub /game/raft/raft.html?x=1#h + startGame', 'http://127.0.0.1:3997/game/raft/raft.html?x=1#h', { start: 1 }));
  S.push(await scenario(browser, 'BASELINE STATIS /game/raft/raft.html + startGame', 'http://127.0.0.1:3995/game/raft/raft.html?x=1', { start: 1 }));
  await browser.close();
  for (const s of S) { console.log('\n## ' + s.label); console.log(JSON.stringify(s.info)); console.log('error/warn: ' + s.errors.length + ' | request gagal: ' + s.failed.length); [...new Set(s.errors)].slice(0, 6).forEach(e => console.log('   ! ' + e)); [...new Set(s.failed)].slice(0, 4).forEach(e => console.log('   x ' + e)); }
  const eb = new Set(S[0].errors), en = new Set(S[1].errors);
  { const e4 = new Set(S[4].errors), e3 = new Set(S[3].errors); console.log('Beda STATIS (start): hanya di baru ' + [...e3].filter(x => !e4.has(x)).length + ', hanya di baseline ' + [...e4].filter(x => !e3.has(x)).length); }
  console.log('\nBeda error BARU vs BASELINE -> hanya di baru: ' + [...en].filter(x => !eb.has(x)).length + ', hanya di baseline: ' + [...eb].filter(x => !en.has(x)).length);
  [...en].filter(x => !eb.has(x)).slice(0, 5).forEach(x => console.log('   baru-saja: ' + x));
})().catch(e => { console.log('TES CRASH: ' + (e.stack || e).toString().slice(0, 500)); process.exit(1); });
