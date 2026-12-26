'use strict';
const assert = require('node:assert/strict');
const Engine = require('../game/block-blast/engine.js');

const first = Engine.createGame(123456);
const same = Engine.createGame(123456);
assert.deepEqual(first.rack, same.rack, 'seed yang sama menghasilkan susunan balok awal yang sama');
assert.equal(first.board.length, 64);
assert.equal(first.rack.length, 3);
assert.ok(Engine.hasAnyMove(first));
assert.equal(Engine.publicState(first).seed, undefined, 'seed dan generator internal tidak dikirim ke browser');

assert.equal(Engine.canPlace(first, 0, -1, 0), false);
assert.equal(Engine.canPlace(first, 0, 10, 10), false);
assert.equal(Engine.canPlace(first, 9, 0, 0), false);

const rowState = Engine.createGame(8);
rowState.board = Array(64).fill(0);
rowState.rack = ['dot', 'dot', 'dot'];
for (let x = 1; x < 8; x++) rowState.board[x] = 1;
const rowResult = Engine.placePiece(rowState, 0, 0, 0);
assert.equal(rowResult.ok, true);
assert.equal(rowResult.result.rowsCleared, 1);
assert.equal(rowResult.result.columnsCleared, 0);
assert.equal(rowResult.result.pointsEarned, 110);
assert.equal(rowResult.state.score, 110);
assert.ok(rowResult.state.board.slice(0, 8).every(v => v === 0));
assert.equal(rowState.board[0], 0, 'state input tidak dimutasi');

const crossState = Engine.createGame(9);
crossState.board = Array(64).fill(0);
crossState.rack = ['dot', 'dot', 'dot'];
for (let x = 1; x < 8; x++) crossState.board[x] = 1;
for (let y = 1; y < 8; y++) crossState.board[y * 8] = 1;
const cross = Engine.placePiece(crossState, 0, 0, 0);
assert.equal(cross.result.linesCleared, 2, 'baris dan kolom dibersihkan pada langkah yang sama');
assert.equal(cross.result.pointsEarned, 210);
assert.ok(cross.state.board.every((v, index) => (index % 10 === 0 || index < 8) ? v === 0 : v === 0));

const refresh = Engine.createGame(123);
refresh.rack = ['dot', 'dot', 'dot'];
let next = refresh;
for (const [slot, x] of [[0, 0], [1, 2], [2, 4]]) {
  const placed = Engine.placePiece(next, slot, x, 0);
  assert.equal(placed.ok, true);
  next = placed.state;
}
assert.equal(next.rack.length, 3);
assert.ok(next.rack.every(Boolean), 'tiga slot diisi ulang setelah semua balok terpakai');

const blocked = Engine.createGame(5);
blocked.board = Array(64).fill(1);
blocked.board[55] = 0;
blocked.rack = ['square-3', null, null];
assert.equal(Engine.isGameOver(blocked), true, 'run berakhir jika tidak ada satu pun balok yang bisa dipasang');
assert.equal(Engine.placePiece(blocked, 0, 5, 5).ok, false);

console.log('Block Blast engine tests passed.');
