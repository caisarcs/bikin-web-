(() => {
  'use strict';
  const Engine = window.BlockBlastEngine;
  if (!Engine) throw new Error('Block Blast engine tidak termuat.');
  const $ = id => document.getElementById(id);
  const boardEl = $('board'), rackEl = $('rack');
  const state = { runId: null, game: null, selectedSlot: null, name: '', totalScore: 0, busy: false, toastTimer: 0, preview: null, drag: null, dragGhost: null };
  const number = value => new Intl.NumberFormat('id-ID').format(Math.max(0, Number(value) || 0));
  const toast = message => {
    const el = $('toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  };
  const validName = value => /^[\p{L}\p{N} _.-]{2,16}$/u.test(String(value || '').trim());
  async function api(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
    let body;
    try { body = await response.json(); } catch (_) { body = {}; }
    if (!response.ok) throw new Error(body.error || `Server error (${response.status})`);
    return body;
  }
  function shapeFor(id) { return Engine.shapeById(id); }
  function renderBoard(effects = null) {
    if (!state.game) return;
    const placedIndices = new Set(effects && effects.placedIndices || []);
    const clearedIndices = new Set(effects && effects.clearedIndices || []);
    boardEl.replaceChildren();
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < Engine.SIZE * Engine.SIZE; index++) {
      const cell = document.createElement('button');
      const animationClass = clearedIndices.has(index) ? ' cell-clear' : placedIndices.has(index) ? ' cell-place' : '';
      cell.type = 'button'; cell.className = `cell${state.game.board[index] ? ' filled' : ''}${animationClass}`;
      cell.dataset.index = String(index); cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `Baris ${Math.floor(index / Engine.SIZE) + 1}, kolom ${index % Engine.SIZE + 1}${state.game.board[index] ? ', terisi' : ', kosong'}`);
      fragment.append(cell);
    }
    boardEl.append(fragment);
    $('runScore').textContent = number(state.game.score);
    $('lineScore').textContent = number(state.game.totalLines);
    $('totalScore').textContent = number(state.totalScore);
    $('boardHint').textContent = state.selectedSlot === null ? 'Angkat balok untuk dipindahkan' : 'Seret balok ke kotak papan';
    $('newGameButton').hidden = !state.game.gameOver;
    renderRack(effects && effects.rackEnterSlots || []);
  }
  function renderRack(rackEnterSlots = []) {
    if (!state.game) return;
    rackEl.replaceChildren();
    state.game.rack.forEach((id, slot) => {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'piece-card'; card.dataset.slot = String(slot); card.disabled = !id || state.busy;
      if (rackEnterSlots.includes(slot) && id) card.classList.add('piece-enter');
      if (state.selectedSlot === slot) card.classList.add('selected');
      card.setAttribute('aria-pressed', String(state.selectedSlot === slot));
      if (!id) {
        const used = document.createElement('span'); used.className = 'piece-label'; used.textContent = 'Terpakai'; card.append(used);
      } else {
        const shape = shapeFor(id);
        const width = Math.max(...shape.cells.map(c => c[0])) + 1;
        const height = Math.max(...shape.cells.map(c => c[1])) + 1;
        const grid = document.createElement('span'); grid.className = 'piece-grid';
        grid.style.gridTemplateColumns = `repeat(${width}, auto)`;
        const points = new Set(shape.cells.map(([x, y]) => `${x},${y}`));
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const tile = document.createElement('i');
          if (points.has(`${x},${y}`)) tile.className = 'piece-cell';
          else tile.style.visibility = 'hidden';
          grid.append(tile);
        }
        card.append(grid);
        const label = document.createElement('span'); label.className = 'piece-label'; label.textContent = `${shape.cells.length} kotak`; card.append(label);
      }
      card.addEventListener('click', event => { if (event.detail === 0) selectPiece(slot); });
      rackEl.append(card);
    });
  }

  function makeDragGhost(slot, x, y) {
    const shape = shapeFor(state.game.rack[slot]);
    if (!shape) return null;
    const width = Math.max(...shape.cells.map(c => c[0])) + 1;
    const height = Math.max(...shape.cells.map(c => c[1])) + 1;
    const boardCell = boardEl.querySelector('.cell');
    const boardStyle = getComputedStyle(boardEl);
    // The floating piece must use the exact cell size and spacing of the 8x8 board,
    // not the intentionally smaller decorative preview tiles in the bottom rack.
    const cellSize = boardCell ? boardCell.getBoundingClientRect().width : 32;
    const columnGap = boardStyle.columnGap || '3px';
    const rowGap = boardStyle.rowGap || columnGap;
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.style.gridTemplateColumns = `repeat(${width}, ${cellSize}px)`;
    ghost.style.gridAutoRows = `${cellSize}px`;
    ghost.style.columnGap = columnGap;
    ghost.style.rowGap = rowGap;
    ghost.style.left = `${x - cellSize / 2}px`; ghost.style.top = `${y - cellSize / 2}px`;
    const points = new Set(shape.cells.map(([cx, cy]) => `${cx},${cy}`));
    for (let cy = 0; cy < height; cy++) for (let cx = 0; cx < width; cx++) {
      const tile = document.createElement('i');
      tile.style.width = `${cellSize}px`;
      tile.style.height = `${cellSize}px`;
      if (points.has(`${cx},${cy}`)) {
        tile.className = 'drag-ghost-cell';
      } else tile.style.visibility = 'hidden';
      ghost.append(tile);
    }
    document.body.append(ghost);
    return ghost;
  }
  function moveDragGhost(x, y) {
    if (!state.dragGhost) return;
    const firstCell = state.dragGhost.querySelector('.drag-ghost-cell');
    const cellSize = firstCell ? firstCell.getBoundingClientRect().width : 0;
    state.dragGhost.style.left = `${x - cellSize / 2}px`;
    state.dragGhost.style.top = `${y - cellSize / 2}px`;
  }
  function boardCellAt(x, y) {
    const hit = document.elementFromPoint(x, y);
    const cell = hit && hit.closest ? hit.closest('.cell') : null;
    return cell && boardEl.contains(cell) ? Number(cell.dataset.index) : null;
  }
  function startDrag(event, card) {
    const slot = Number(card.dataset.slot);
    if (!Number.isInteger(slot) || !state.game || !state.game.rack[slot] || state.busy) return;
    state.drag = { slot, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false };
  }
  function updateDrag(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const distance = Math.hypot(event.clientX - state.drag.startX, event.clientY - state.drag.startY);
    if (!state.drag.moved && distance < 7) return;
    if (!state.drag.moved) {
      state.drag.moved = true;
      state.selectedSlot = state.drag.slot;
      const card = rackEl.querySelector(`[data-slot="${state.drag.slot}"]`);
      if (card) card.classList.add('dragging');
      state.dragGhost = makeDragGhost(state.drag.slot, event.clientX, event.clientY);
      renderRack();
    }
    moveDragGhost(event.clientX, event.clientY);
    const index = boardCellAt(event.clientX, event.clientY);
    if (index !== null) previewAt(index);
    else clearPreview();
  }
  async function endDrag(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const drag = state.drag;
    state.drag = null;
    if (state.dragGhost) { state.dragGhost.remove(); state.dragGhost = null; }
    clearPreview();
    if (drag.moved) {
      const index = boardCellAt(event.clientX, event.clientY);
      if (index !== null) {
        state.selectedSlot = drag.slot;
        await placeAt(index);
      } else {
        state.selectedSlot = null;
        renderRack();
        toast('Lepaskan balok di dalam papan.');
      }
    } else {
      selectPiece(drag.slot);
    }
  }

  function clearPreview() {
    state.preview = null;
    boardEl.querySelectorAll('.preview-valid,.preview-invalid').forEach(cell => cell.classList.remove('preview-valid', 'preview-invalid'));
  }
  function previewAt(index) {
    clearPreview();
    if (state.selectedSlot === null || !state.game || state.busy) return;
    const x = index % Engine.SIZE, y = Math.floor(index / Engine.SIZE);
    const valid = Engine.canPlace(state.game, state.selectedSlot, x, y);
    const points = Engine.getPlacementCells(state.game, state.selectedSlot, x, y);
    state.preview = { index, valid };
    for (const point of points) {
      if (point.x < 0 || point.x >= Engine.SIZE || point.y < 0 || point.y >= Engine.SIZE) continue;
      const el = boardEl.querySelector(`[data-index="${point.index}"]`);
      if (el) el.classList.add(valid ? 'preview-valid' : 'preview-invalid');
    }
  }
  function getMoveEffects(previousGame, slot, x, y, nextGame) {
    if (!previousGame || !nextGame) return null;
    const placements = Engine.getPlacementCells(previousGame, slot, x, y)
      .filter(point => point.x >= 0 && point.x < Engine.SIZE && point.y >= 0 && point.y < Engine.SIZE);
    const simulated = previousGame.board.slice();
    for (const point of placements) simulated[point.index] = 1;

    const cleared = new Set();
    for (let row = 0; row < Engine.SIZE; row++) {
      let full = true;
      for (let col = 0; col < Engine.SIZE; col++) {
        if (!simulated[row * Engine.SIZE + col]) { full = false; break; }
      }
      if (full) for (let col = 0; col < Engine.SIZE; col++) cleared.add(row * Engine.SIZE + col);
    }
    for (let col = 0; col < Engine.SIZE; col++) {
      let full = true;
      for (let row = 0; row < Engine.SIZE; row++) {
        if (!simulated[row * Engine.SIZE + col]) { full = false; break; }
      }
      if (full) for (let row = 0; row < Engine.SIZE; row++) cleared.add(row * Engine.SIZE + col);
    }

    return {
      placedIndices: placements.filter(point => !cleared.has(point.index) && nextGame.board[point.index]).map(point => point.index),
      clearedIndices: Array.from(cleared),
      rackEnterSlots: nextGame.rack.map((piece, index) => !previousGame.rack[index] && !!piece ? index : -1).filter(index => index >= 0)
    };
  }

  function pulseScore() {
    const score = $('runScore');
    score.classList.remove('score-pop');
    void score.offsetWidth;
    score.classList.add('score-pop');
  }

  function showClearBanner(result) {
    const wrap = boardEl.parentElement;
    const previous = wrap.querySelector('.clear-banner');
    if (previous) previous.remove();
    const banner = document.createElement('div');
    banner.className = 'clear-banner';
    banner.setAttribute('aria-live', 'polite');
    const title = document.createElement('strong');
    title.textContent = result.combo > 1 ? `COMBO ×${result.combo}` : 'LINE CLEAR!';
    const detail = document.createElement('span');
    detail.textContent = `${result.linesCleared} garis dibersihkan · +${number(result.pointsEarned)} poin`;
    banner.append(title, detail);
    wrap.append(banner);
    requestAnimationFrame(() => banner.classList.add('show'));
    window.setTimeout(() => banner.remove(), 1250);
  }

  function shakeInvalidBoard() {
    boardEl.classList.remove('invalid-drop');
    void boardEl.offsetWidth;
    boardEl.classList.add('invalid-drop');
    window.setTimeout(() => boardEl.classList.remove('invalid-drop'), 380);
  }

  function selectPiece(slot) {
    if (!state.game || state.busy || !state.game.rack[slot]) return;
    state.selectedSlot = state.selectedSlot === slot ? null : slot;
    clearPreview(); renderRack();
    $('boardHint').textContent = state.selectedSlot === null ? 'Angkat balok untuk dipindahkan' : 'Seret balok ke kotak papan';
  }
  async function placeAt(index) {
    if (state.selectedSlot === null || !state.game || state.busy) return;
    const x = index % Engine.SIZE, y = Math.floor(index / Engine.SIZE), slot = state.selectedSlot;
    if (!Engine.canPlace(state.game, slot, x, y)) { shakeInvalidBoard(); toast('Balok tidak muat di posisi itu.'); return; }
    state.busy = true; clearPreview(); renderRack();
    try {
      const previousGame = state.game;
      const response = await api('/api/block-blast/move', { method: 'POST', body: JSON.stringify({ runId: state.runId, slot, x, y }) });
      const effects = getMoveEffects(previousGame, slot, x, y, response.state);
      state.game = response.state; state.totalScore = response.totalScore;
      state.selectedSlot = null; state.busy = false;
      renderBoard(effects);
      pulseScore();
      if (response.result && response.result.linesCleared) {
        showClearBanner(response.result);
        toast(`+${number(response.result.pointsEarned)} poin · ${response.result.linesCleared} garis bersih`);
      }
      // Leaderboard dan total skor diperbarui setiap balok berhasil dipasang.
      refreshLeaderboard();
      if (response.state.gameOver) finishGame(response);
    } catch (error) {
      state.busy = false; renderRack(); toast(error.message || 'Gagal menyimpan langkah.');
      if (/run|permainan/i.test(error.message)) await startRun();
    }
  }
  function finishGame(response) {
    $('finalScore').textContent = number(response.state.score);
    $('finalTotal').textContent = number(response.totalScore);
    $('totalScore').textContent = number(response.totalScore);
    $('gameOverOverlay').classList.remove('hidden');
    refreshLeaderboard();
  }
  async function refreshLeaderboard() {
    const list = $('leaderboard');
    try {
      const data = await api('/api/block-blast/leaderboard');
      if (!data.entries.length) { list.innerHTML = '<li class="leaderboard-empty">Belum ada skor. Jadilah yang pertama!</li>'; return; }
      list.replaceChildren();
      data.entries.forEach((entry, index) => {
        const li = document.createElement('li');
        const rank = document.createElement('span'); rank.className = `rank${index === 0 ? ' gold' : index === 1 ? ' silver' : index === 2 ? ' bronze' : ''}`; rank.textContent = String(index + 1).padStart(2, '0');
        const name = document.createElement('span'); name.className = 'rank-name'; name.textContent = entry.name;
        const games = document.createElement('small'); games.className = 'rank-games'; games.textContent = `${number(entry.gamesPlayed)} permainan`;
        name.append(games);
        const score = document.createElement('strong'); score.className = 'rank-score'; score.textContent = number(entry.totalScore);
        li.append(rank, name, score); list.append(li);
      });
      if (data.me) { state.totalScore = data.me.totalScore; $('totalScore').textContent = number(state.totalScore); }
    } catch (error) {
      list.innerHTML = '<li class="leaderboard-empty">Leaderboard belum bisa dimuat.</li>';
    }
  }
  async function startRun(name) {
    if (state.busy) return;
    state.busy = true;
    try {
      const response = await api('/api/block-blast/start', { method: 'POST', body: JSON.stringify({ name: name || state.name }) });
      state.runId = response.runId; state.game = response.state; state.totalScore = response.totalScore;
      state.name = response.name; state.selectedSlot = null; state.busy = false;
      $('playerName').value = state.name; $('totalScore').textContent = number(state.totalScore);
      $('startOverlay').classList.add('hidden'); $('gameOverOverlay').classList.add('hidden');
      renderBoard({ rackEnterSlots: [0, 1, 2] }); refreshLeaderboard();
    } catch (error) {
      state.busy = false; $('startError').textContent = error.message || 'Tidak bisa memulai permainan.';
      toast(error.message || 'Tidak bisa memulai permainan.');
    }
  }
  async function startFromDialog() {
    const name = $('startName').value.trim();
    if (!validName(name)) { $('startError').textContent = 'Nama harus 2–16 karakter dan tidak boleh memakai simbol aneh.'; return; }
    $('startError').textContent = ''; await startRun(name);
  }
  async function saveName() {
    const name = $('playerName').value.trim();
    if (!validName(name)) { toast('Nama harus 2–16 karakter.'); return; }
    try {
      const response = await api('/api/block-blast/name', { method: 'POST', body: JSON.stringify({ name }) });
      state.name = response.name; toast('Nama leaderboard disimpan.'); refreshLeaderboard();
    } catch (error) { toast(error.message); }
  }
  boardEl.addEventListener('click', event => {
    const cell = event.target.closest('.cell'); if (cell) placeAt(Number(cell.dataset.index));
  });
  boardEl.addEventListener('pointerover', event => {
    const cell = event.target.closest('.cell'); if (cell) previewAt(Number(cell.dataset.index));
  });
  boardEl.addEventListener('pointerleave', clearPreview);

  rackEl.addEventListener('pointerdown', event => {
    const card = event.target.closest('.piece-card');
    if (!card || card.disabled) return;
    event.preventDefault();
    startDrag(event, card);
  });
  document.addEventListener('pointermove', updateDrag, { passive: true });
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', event => {
    if (state.drag && event.pointerId === state.drag.pointerId) {
      state.drag = null;
      if (state.dragGhost) { state.dragGhost.remove(); state.dragGhost = null; }
      clearPreview(); renderRack();
    }
  });

  boardEl.addEventListener('focusin', event => {
    const cell = event.target.closest('.cell'); if (cell) previewAt(Number(cell.dataset.index));
  });
  $('startButton').addEventListener('click', startFromDialog);
  $('startName').addEventListener('keydown', event => { if (event.key === 'Enter') startFromDialog(); });
  $('saveNameButton').addEventListener('click', saveName);
  $('newGameButton').addEventListener('click', () => state.name ? startRun() : $('startOverlay').classList.remove('hidden'));
  $('playAgainButton').addEventListener('click', () => startRun());
  $('closeResultButton').addEventListener('click', () => $('gameOverOverlay').classList.add('hidden'));
  $('refreshLeaderboard').addEventListener('click', refreshLeaderboard);

  (async () => {
    try {
      const data = await api('/api/block-blast/leaderboard');
      if (data.me) {
        state.name = data.me.name; state.totalScore = data.me.totalScore;
        $('playerName').value = state.name; $('totalScore').textContent = number(state.totalScore);
        $('startName').value = state.name;
      }
      $('leaderboard').innerHTML = '<li class="leaderboard-empty">Leaderboard siap.</li>';
      refreshLeaderboard();
    } catch (_) { /* The start dialog will display any API error. */ }
    $('startOverlay').classList.remove('hidden');
  })();
})();
