(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.BlockBlastEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SIZE = 8;
  const SHAPES = Object.freeze([
    { id: 'dot', name: 'Titik', cells: [[0, 0]] },
    { id: 'domino-h', name: 'Dua mendatar', cells: [[0, 0], [1, 0]] },
    { id: 'domino-v', name: 'Dua tegak', cells: [[0, 0], [0, 1]] },
    { id: 'tri-h', name: 'Tiga mendatar', cells: [[0, 0], [1, 0], [2, 0]] },
    { id: 'tri-v', name: 'Tiga tegak', cells: [[0, 0], [0, 1], [0, 2]] },
    { id: 'tri-corner', name: 'Sudut tiga', cells: [[0, 0], [0, 1], [1, 1]] },
    { id: 'tri-corner-r', name: 'Sudut tiga kanan', cells: [[1, 0], [0, 1], [1, 1]] },
    { id: 'square-2', name: 'Kotak kecil', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    { id: 'line-4-h', name: 'Empat mendatar', cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    { id: 'line-4-v', name: 'Empat tegak', cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
    { id: 'line-5-h', name: 'Lima mendatar', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
    { id: 'line-5-v', name: 'Lima tegak', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
    { id: 'l-3', name: 'L tiga', cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
    { id: 'l-3-r', name: 'L tiga kanan', cells: [[1, 0], [1, 1], [0, 2], [1, 2]] },
    { id: 'l-3-down', name: 'L terbalik', cells: [[0, 0], [1, 0], [0, 1], [0, 2]] },
    { id: 'l-3-down-r', name: 'L terbalik kanan', cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
    { id: 't-4', name: 'T empat', cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
    { id: 't-4-down', name: 'T bawah', cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
    { id: 'z-4', name: 'Z empat', cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    { id: 's-4', name: 'S empat', cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    { id: 'plus-5', name: 'Plus lima', cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
    { id: 'square-3', name: 'Kotak besar', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] },
    { id: 'u-5', name: 'U lima', cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
    { id: 'zig-5', name: 'Z lima', cells: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]] }
  ]);
  const SHAPE_BY_ID = new Map(SHAPES.map(shape => [shape.id, shape]));

  function randomStep(state) {
    // Mulberry32-style seeded generator; all randomness stays deterministic on the server.
    let t = (state.rng + 0x6D2B79F5) >>> 0;
    state.rng = t;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function drawRack(state) {
    return Array.from({ length: 3 }, () => SHAPES[Math.floor(randomStep(state) * SHAPES.length)].id);
  }

  function createGame(seed) {
    const normalizedSeed = (Number(seed) >>> 0) || 1;
    const state = {
      seed: normalizedSeed,
      rng: normalizedSeed,
      board: Array(SIZE * SIZE).fill(0),
      rack: [],
      score: 0,
      totalLines: 0,
      moves: 0,
      combo: 0,
      lastClear: 0,
      gameOver: false,
      finished: false
    };
    state.rack = drawRack(state);
    state.gameOver = isGameOver(state);
    return state;
  }

  function shapeById(id) {
    return SHAPE_BY_ID.get(id) || null;
  }

  function canPlace(state, slot, x, y) {
    if (!state || state.gameOver || !Number.isInteger(slot) || slot < 0 || slot > 2 || !Number.isInteger(x) || !Number.isInteger(y)) return false;
    const id = state.rack[slot];
    const shape = shapeById(id);
    if (!shape) return false;
    return shape.cells.every(([dx, dy]) => {
      const px = x + dx, py = y + dy;
      return px >= 0 && px < SIZE && py >= 0 && py < SIZE && state.board[py * SIZE + px] === 0;
    });
  }

  function getPlacementCells(state, slot, x, y) {
    const shape = state && shapeById(state.rack[slot]);
    if (!shape) return [];
    return shape.cells.map(([dx, dy]) => ({ x: x + dx, y: y + dy, index: (y + dy) * SIZE + x + dx }));
  }

  function hasAnyMove(state) {
    if (!state || !Array.isArray(state.rack)) return false;
    for (let slot = 0; slot < state.rack.length; slot++) {
      if (!state.rack[slot]) continue;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (canPlace(state, slot, x, y)) return true;
    }
    return false;
  }

  function isGameOver(state) {
    return !hasAnyMove(state);
  }

  function placePiece(state, slot, x, y) {
    if (!canPlace(state, slot, x, y)) return { ok: false, error: 'Balok tidak muat di posisi itu.' };
    const next = {
      ...state,
      board: state.board.slice(),
      rack: state.rack.slice()
    };
    const shape = shapeById(next.rack[slot]);
    const blockCount = shape.cells.length;
    for (const [dx, dy] of shape.cells) next.board[(y + dy) * SIZE + x + dx] = 1;
    next.rack[slot] = null;
    next.moves += 1;

    const fullRows = [];
    const fullCols = [];
    for (let row = 0; row < SIZE; row++) {
      let full = true;
      for (let col = 0; col < SIZE; col++) if (!next.board[row * SIZE + col]) { full = false; break; }
      if (full) fullRows.push(row);
    }
    for (let col = 0; col < SIZE; col++) {
      let full = true;
      for (let row = 0; row < SIZE; row++) if (!next.board[row * SIZE + col]) { full = false; break; }
      if (full) fullCols.push(col);
    }
    const clearSet = new Set();
    for (const row of fullRows) for (let col = 0; col < SIZE; col++) clearSet.add(row * SIZE + col);
    for (const col of fullCols) for (let row = 0; row < SIZE; row++) clearSet.add(row * SIZE + col);
    for (const index of clearSet) next.board[index] = 0;

    const lines = fullRows.length + fullCols.length;
    next.combo = lines ? next.combo + 1 : 0;
    const comboBonus = lines > 0 ? Math.max(0, next.combo - 1) * 50 : 0;
    const clearBonus = lines * 100 + comboBonus;
    next.score += blockCount * 10 + clearBonus;
    next.totalLines += lines;
    next.lastClear = lines;

    if (next.rack.every(piece => piece === null)) next.rack = drawRack(next);
    next.gameOver = isGameOver(next);
    next.finished = next.gameOver;
    return {
      ok: true,
      state: next,
      result: {
        blocksPlaced: blockCount,
        rowsCleared: fullRows.length,
        columnsCleared: fullCols.length,
        linesCleared: lines,
        combo: next.combo,
        pointsEarned: blockCount * 10 + clearBonus
      }
    };
  }

  function publicState(state) {
    return {
      size: SIZE,
      board: state.board.slice(),
      rack: state.rack.slice(),
      score: state.score,
      totalLines: state.totalLines,
      moves: state.moves,
      combo: state.combo,
      lastClear: state.lastClear,
      gameOver: !!state.gameOver
    };
  }

  return Object.freeze({ SIZE, SHAPES, createGame, shapeById, canPlace, getPlacementCells, hasAnyMove, isGameOver, placePiece, publicState });
});
