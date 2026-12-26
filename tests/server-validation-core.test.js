'use strict';
const assert = require('node:assert/strict');
const V = require('../game/raft/js/server-validation-core.js');

const validRaft = {
  cells: ['0,0', '1,0'], floors: ['0,0'], decks: [{ k: '0,0', level: 2 }],
  fences: [{ k: 'x1.5,0', ax: 1, p: 1.5, c: 0, t: 2, x: 1.5, z: 0, cell: '0,0' }],
  props: [
    { k: '0,0', t: 13, x: 0, z: 0, storage: { kayu: 3 } },
    { k: '1,0', t: 14, x: 3, z: 0, job: { out: 'ingotbesi', remaining: 12, name: 'Ingot Logam' } },
    { k: '1,0', t: 22, x: 3, z: 1, rot: 0 }
  ], rg: { antena: 1 }
};
assert.equal(V.isRaft(validRaft), true, 'snapshot bangunan F4 yang valid harus diterima');
assert.equal(V.isRaft({ ...validRaft, admin: true }), false, 'field asing di akar snapshot ditolak');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], injected: 'ignored-by-game' }] }), false, 'field asing di data bangunan ditolak');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], t: 999 }] }), false, 'tipe bangunan yang tidak dikenal ditolak');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], t: 2 }] }), false, 'pagar harus dikirim melalui daftar fences');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], x: 'bukan angka' }] }), false, 'koordinat prop tidak valid ditolak');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], k: '9,9' }] }), false, 'prop di luar sel rakit ditolak');
assert.equal(V.isRaft({ ...validRaft, cells: ['0,0', '0,0'] }), false, 'sel duplikat ditolak');
assert.equal(V.isRaft({ ...validRaft, floors: ['9,9'] }), false, 'lantai di sel yang tidak ada ditolak');
assert.equal(V.isRaft({ ...validRaft, decks: [{ k: '1,0', level: 2 }] }), false, 'dek tingkat dua harus punya lantai penyangga');
assert.equal(V.isRaft({ ...validRaft, decks: [{ k: '0,0', level: 1 }] }), false, 'level dek tidak valid ditolak');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], level: 3 }] }), false, 'bangunan di atas batas level ditolak');
assert.equal(V.isRaft({ ...validRaft, fences: [{ ...validRaft.fences[0], t: 22 }] }), false, 'tipe prop tidak boleh dipakai sebagai pagar');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], storage: { kayu: -5 } }] }), false, 'jumlah item peti negatif ditolak');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], storage: { itemTidakTerdaftar: 2 } }] }), false, 'ID item peti yang tidak terdaftar ditolak');
const overfilledStorage = Object.fromEntries(['kayu','plastik','besi','daun','tali','kelapa','ikan','kaleng','kerang','paku','botol','cangkir','airAsin','air','ikanmatang','batu','pasir','tanahliat','rumputlaut','bijihbesi','bijihtembaga'].map(id => [id, 1]));
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[0], storage: overfilledStorage }] }), false, 'peti menolak lebih dari 20 jenis item aktif');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[1], job: { out: 'itemTidakTerdaftar', remaining: 12, name: 'Loot Palsu' } }] }), false, 'hasil proses dengan ID item yang tidak dikenal ditolak');
assert.equal(V.isRaft({ ...validRaft, props: [{ ...validRaft.props[1], job: { out: 'ingotbesi', remaining: -1 } }] }), false, 'durasi pekerjaan negatif ditolak');

const player = {
  inventory: { kayu: 12, obor: 1, daging: 2 },
  gear: { kapak: 1, antena: 1 },
  researched: { kayu: true, plastik: true },
  status: { hp: 100, f: 80, w: 65 },
  hotbar: ['hook', 'kapak', null, null, null], selected: 1, difficulty: 'Normal'
};
assert.equal(V.isPlayerState(player), true, 'snapshot profil lama tanpa stamina tetap diterima');
assert.equal(V.isPlayerState({ ...player, status: { hp: 100, f: 80, w: 65, s: 72 } }), true, 'snapshot profil baru dengan stamina diterima');
assert.equal(V.isPlayerState({ ...player, status: { hp: 100, f: 80, w: 65, s: -1 } }), false, 'stamina negatif ditolak');
assert.equal(V.isPlayerState({ ...player, status: { hp: 100, f: 80, w: 65, s: 101 } }), false, 'stamina di atas 100 ditolak');
assert.equal(V.isPlayerState({ ...player, admin: true }), false, 'field ekstra/privilege escalation ditolak');
assert.equal(V.isPlayerState({ ...player, inventory: { kayu: '999999999' } }), false, 'jumlah item string ditolak');
assert.equal(V.isPlayerState({ ...player, inventory: { kayu: -1 } }), false, 'jumlah item negatif ditolak');
assert.equal(V.isPlayerState({ ...player, inventory: { itemTidakTerdaftar: 1 } }), false, 'ID item inventaris yang tidak dikenal ditolak');
assert.equal(V.isPlayerState({ ...player, gear: { itemTidakTerdaftar: true } }), false, 'ID perlengkapan yang tidak dikenal ditolak');
assert.equal(V.isPlayerState({ ...player, hotbar: ['hook', 'itemTidakTerdaftar', null, null, null] }), false, 'hotbar hanya menerima ID item katalog');
assert.equal(V.isPlayerState({ ...player, durability: { kapak: 80 } }), true, 'profil baru menerima durability opsional');
assert.equal(V.isPlayerState({ ...player, durability: { kayu: 10 } }), false, 'durability tidak berlaku untuk material');
assert.equal(V.isPlayerState({ ...player, durability: { kapak: 9999 } }), false, 'durability di luar nilai maksimum ditolak');
assert.equal(V.isPlayerState({ ...player, status: { hp: 999, f: 80, w: 65 } }), false, 'status di luar batas ditolak');
assert.equal(V.isPlayerState({ ...player, hotbar: Array(9).fill('kapak') }), false, 'hotbar terlalu panjang ditolak');
assert.equal(V.isPlayerState({ ...player, selected: 9 }), false, 'slot aktif di luar batas ditolak');
assert.equal(V.isPlayerState({ ...player, difficulty: 'GodMode' }), false, 'kesulitan tidak dikenal ditolak');
assert.equal(V.isPlayerState({ ...player, gear: { ['__proto__']: { admin: 1 } } }), false, 'key khusus ditolak');

console.log('server-validation-core: 36 pemeriksaan lulus');
