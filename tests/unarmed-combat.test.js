'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const security = require('../game/raft/js/multiplayer-security-core.js');
const raft = fs.readFileSync(path.join(__dirname, '../game/raft/js/raft.js'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, '../index.js'), 'utf8');

const fist = security.getWeaponRule('tangan', {});
assert.ok(fist, 'tangan kosong diterima tanpa item senjata');
assert.equal(fist.damage, 8, 'pukulan tangan punya damage terbatas');
assert.equal(fist.range, 2.8, 'jangkauan pukulan sesuai jarak dekat');
assert.equal(security.getWeaponRule('pedangbesi', {}), null, 'senjata lain tetap butuh kepemilikan');
assert.equal(security.getWeaponRule('tangan', null), null, 'profil gear tetap harus berupa objek valid');
assert.match(raft, /const FIST=\['tangan',8,2\.8,\.6\]/, 'tangan kosong masuk rotasi serangan klien');
assert.match(raft, /owned=\(\)=>\[FIST,\.\.\.WP\.filter/, 'tangan tersedia sebelum senjata craft');
assert.match(server, /MPSEC\.getWeaponRule\(m\.weapon, profile && profile\.gear\)/, 'server tetap memvalidasi serangan tangan');
console.log('unarmed-combat: PASS — tangan kosong bisa menyerang tanpa membuka senjata lain');
