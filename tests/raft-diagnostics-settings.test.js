'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('game/raft/index.html', 'utf8');
const css = fs.readFileSync('game/raft/css/raft.css', 'utf8');
const logger = fs.readFileSync('game/raft/js/error-logger.js', 'utf8');
const raft = fs.readFileSync('game/raft/js/raft.js', 'utf8');
const readme = fs.readFileSync('game/raft/README.md', 'utf8');

assert.doesNotMatch(html, /id=\"raftLogToggle\"/, 'tombol LOG di toolbar dihapus dari HUD');
assert.doesNotMatch(css, /#tp\s+#raftLogToggle/, 'style khusus tombol LOG di toolbar dihapus');
assert.doesNotMatch(logger, /raftLogToggle|key !== 'F9'/, 'logger tidak menambahkan tombol atau shortcut tersembunyi');
assert.match(raft, /Pengaturan<\/h3>/, 'panel diberi judul Pengaturan');
assert.match(raft, /id=\"gdiag\"[^>]*>LOG DIAGNOSTIK RAFT<\/button>/, 'tombol diagnostik ditampilkan di panel Pengaturan');
assert.ok(raft.includes("const dg=$$('gdiag');if(dg)dg.onclick=()=>{shut();if(window.RAFT_ERROR_LOGGER)window.RAFT_ERROR_LOGGER.open()}"),
  'tombol Pengaturan menutup modal lalu membuka panel diagnostik');
assert.match(logger, /open:\s*\(\)\s*=>\s*setOpen\(true\)/, 'API open logger tetap tersedia');
assert.ok(readme.includes('di dalam menu **Pengaturan**'), 'dokumentasi mengarahkan pengguna ke Pengaturan');
console.log('raft-diagnostics-settings: tombol dipindah ke Pengaturan, toolbar dan F9 dihapus, logger tetap bisa dibuka PASS');
