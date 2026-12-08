const chromium = require('@sparticuz/chromium'), puppeteer = require('puppeteer-core'), sleep = ms => new Promise(r => setTimeout(r, ms));
const ST = 'http://127.0.0.1:3997/game/raft/', MP = 'http://127.0.0.1:3998/game/raft/';
const SC = [['sentuh 740x360 lokal', ST, { width: 740, height: 360, isMobile: true, hasTouch: true }, 'hudA'], ['sentuh 640x320 lokal', ST, { width: 640, height: 320, isMobile: true, hasTouch: true }], ['desktop 1280x720 lokal', ST, { width: 1280, height: 720 }, 'hudD'], ['sentuh 740x360 MP (ada tombol voice)', MP, { width: 740, height: 360, isMobile: true, hasTouch: true }], ['desktop 1280x720 MP (ada tombol voice)', MP, { width: 1280, height: 720 }]];
const PAGE = () => {
  started = true; menu = false; tod = .5; const h = document.getElementById('hud'); if (h) h.style.display = 'block';
  for (const id of ['ms', 'st', 'menu', 'start', 'ov', 'mm']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  const vw = innerWidth, vh = innerHeight, els = [...document.querySelectorAll('button, .ib')].filter(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !e.closest('#pn') && !e.closest('#gfxsec'); });
  const nm = e => (e.id || e.title || e.textContent.trim().slice(0, 6) || e.className).toString().slice(0, 14), R = e => { const r = e.getBoundingClientRect(); return { n: nm(e), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
  const rs = els.map(R), ov = [], clip = [];
  for (let i = 0; i < rs.length; i++) { const a = rs[i]; if (a.l < 0 || a.t < 0 || a.r > vw || a.b > vh) clip.push(a.n); for (let j = i + 1; j < rs.length; j++) { const b = rs[j]; const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (w > 3 && hh > 3 && !els[i].contains(els[j]) && !els[j].contains(els[i])) ov.push(a.n + '×' + b.n); } }
  return { vw, vh, n: rs.length, ov, clip, gear: rs.find(x => /Pengaturan/.test(x.n)) || null, mic: rs.find(x => /Voice/.test(x.n)) || null };
};
const PANEL = () => { document.querySelector('button[title="Pengaturan (O)"]').click(); document.querySelector('#gfxsec [data-p="custom"]').click(); const g = document.getElementById('gfxsec').parentElement, r = g.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), vw: innerWidth, vh: innerHeight, hscroll: g.scrollWidth > g.clientWidth + 1 }; };
(async () => {
  const b = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell' }); let bad = 0;
  for (const [lab, url, vp, shot] of SC) {
    const p = await b.newPage(); await p.setViewport(Object.assign({ deviceScaleFactor: 1 }, vp)); await p.evaluateOnNewDocument(() => { if (!sessionStorage.__s) { localStorage.clear(); localStorage.setItem('rakit_pro', '1'); sessionStorage.__s = 1; } window.requestAnimationFrame = () => 0; });
    await p.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(2500);
    const r = await p.evaluate(PAGE); const hit = r.ov.filter(x => /Pengaturan|Voice/.test(x)), ok = hit.length === 0 && r.clip.length === 0 && !!r.gear; if (!ok) bad++;
    console.log((ok ? 'PASS ' : 'FAIL ') + lab + ' | elemen HUD tampak: ' + r.n + ' | overlap dgn gear/voice: ' + (hit.join(', ') || 'tidak ada') + ' | terpotong: ' + (r.clip.join(',') || 'tidak ada') + ' | gear=' + JSON.stringify(r.gear) + (r.mic ? ' voice=' + JSON.stringify(r.mic) : ''));
    const others = r.ov.filter(x => !/Pengaturan|Voice/.test(x)); if (others.length) console.log('     (info) overlap antar-elemen lain, bukan gear/voice: ' + others.join(', '));
    if (shot) { await sleep(300); await p.screenshot({ path: '/tmp/shots/' + shot + '.png' }); }
    const pn = await p.evaluate(PANEL); await sleep(300); const okp = pn.l >= 0 && pn.t >= 0 && pn.r <= pn.vw && pn.b <= pn.vh && !pn.hscroll; if (!okp) bad++;
    console.log((okp ? 'PASS ' : 'FAIL ') + '  panel Kustom di dalam layar & tanpa scroll horizontal: ' + JSON.stringify(pn)); await p.close();
  }
  console.log('\nTOTAL gagal: ' + bad); try { b.process().kill('SIGKILL'); } catch (_) { } process.exit(bad ? 1 : 0);
})().catch(e => { console.log('GAGAL ' + String(e.message).slice(0, 300)); process.exit(1); });
