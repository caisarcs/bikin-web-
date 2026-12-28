/* Early Raft multiplayer bootstrap.
 * Opens the server connection and exposes the player-name prompt before the
 * synchronous 3D scene construction in raft.js begins. Incoming messages are
 * buffered until the gameplay controller attaches its handler.
 */
(function (root) {
  'use strict';
  const params = new URLSearchParams(root.location.search || '');
  const qaMode = params.get('qa') === '1';
  const diagnostics = root.RAFT_STARTUP_DIAGNOSTICS;
  if (root.RAFT_REQUIRE_ONLINE && (!root.MP && !params.has('mp'))) {
    diagnostics?.fail('MULTIPLAYER_INITIALIZATION', new Error('Server tidak menyuntikkan konfigurasi multiplayer (window.MP) dan URL tidak memiliki parameter mp.'), 'game/raft/js/raft-multiplayer-boot.js');
    return;
  }
  if (!root.MP && !params.has('mp')) { diagnostics?.skip('MULTIPLAYER_INITIALIZATION', 'Mode multiplayer tidak diminta.', 'raft-multiplayer-boot.js'); return; }
  diagnostics?.begin('MULTIPLAYER_INITIALIZATION', 'game/raft/js/raft-multiplayer-boot.js', 45000);

  const overlay = document.createElement('div');
  overlay.id = 'raftMultiplayerBoot';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#06202e;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:20px';
  overlay.innerHTML = '<div style="max-width:340px;width:100%"><div style="font-size:54px">🛶</div><h2 style="margin:6px 0">Rakit Bersama</h2><p id="mpm" style="opacity:.85;font-size:15px">Menyambung ke server…</p><input id="mpi" maxlength="16" placeholder="Nama pemain" autocomplete="off" style="display:none;width:100%;box-sizing:border-box;padding:12px;font-size:18px;border-radius:10px;border:0;margin:8px 0;text-align:center"><button id="mpb" style="display:none;width:100%;padding:12px;font-size:18px;border:0;border-radius:10px;background:#2fb4d6;color:#fff;font-weight:700">Masuk ke Dunia</button></div>';
  document.body.appendChild(overlay);

  const state = {
    socket: null,
    overlay,
    queue: [],
    consumer: null,
    enterRequested: false,
    qaAttempts: 0,
    qaManualFallback: false,
    joinAccepted: false,
    ready: false,
    connected: false,
    bound: new WeakSet()
  };
  const byId = id => document.getElementById(id);
  const status = text => { const node = byId('mpm'); if (node) node.textContent = String(text); };
  const cookie = key => {
    const item = document.cookie.split('; ').find(part => part.startsWith(key + '='));
    if (!item) return '';
    try { return decodeURIComponent(item.slice(key.length + 1)); } catch (_) { return ''; }
  };
  const send = message => {
    const socket = state.socket;
    if (!socket || socket.readyState !== 1) return false;
    try { socket.send(JSON.stringify(message)); return true; } catch (_) { return false; }
  };

  function createQaName() {
    const bytes = new Uint8Array(4);
    try {
      if (root.crypto && typeof root.crypto.getRandomValues === 'function') root.crypto.getRandomValues(bytes);
      else throw new Error('secure random unavailable');
    } catch (_) {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    const suffix = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('').toUpperCase();
    return 'QA-' + state.qaAttempts + '-' + suffix;
  }

  function showNameForm(note) {
    diagnostics?.complete('MULTIPLAYER_INITIALIZATION', 'raft-multiplayer-boot.js:server-handshake');
    const input = byId('mpi'), button = byId('mpb');
    if (!input || !button) return;
    const firstQaChallenge = qaMode && !state.qaManualFallback && !note && state.qaAttempts === 0;
    const duplicateQaName = qaMode && !state.qaManualFallback && !!note && /nama.*sudah dipakai/i.test(String(note));
    if ((firstQaChallenge || duplicateQaName) && state.qaAttempts < 3) {
      state.qaAttempts += 1;
      const qaName = createQaName();
      input.style.display = button.style.display = 'none';
      if (send({ t: 'j', n: qaName })) {
        status('Mode QA aktif. Nama QA dikirim (percobaan ' + state.qaAttempts + '/3)…');
      } else {
        state.qaManualFallback = true;
        input.style.display = button.style.display = 'block';
        button.disabled = false;
        status('Koneksi server belum siap. Masukkan nama pemain secara manual.');
      }
      return;
    }
    if (qaMode) state.qaManualFallback = true;
    input.style.display = button.style.display = 'block';
    button.disabled = false;
    button.textContent = 'Masuk ke Dunia';
    status(note || 'Buat nama pemainmu, lalu kamu langsung masuk ke rakit bersama.');
    if (!input.value) input.value = cookie('rname');
    const submit = () => {
      const name = input.value.trim();
      if (name.length < 2) { status('Nama minimal 2 karakter.'); return; }
      if (name.length > 16 || !/^[\p{L}\p{N} _.-]+$/u.test(name)) { status('Nama hanya huruf/angka, spasi, titik, garis, atau strip (2–16 karakter).'); return; }
      document.cookie = 'rname=' + encodeURIComponent(name) + ';path=/;max-age=31536000;samesite=lax';
      if (!send({ t: 'j', n: name })) { status('Server belum siap. Periksa koneksi lalu coba lagi.'); return; }
      button.disabled = true;
      status('Nama dikirim. Menunggu data dunia dari server…');
    };
    button.onclick = submit;
    input.onkeydown = event => { if (event.key === 'Enter') submit(); };
  }

  function showWelcome(message) {
    state.joinAccepted = true;
    diagnostics?.complete('MULTIPLAYER_INITIALIZATION', 'raft-multiplayer-boot.js:server-handshake');
    const input = byId('mpi'), button = byId('mpb');
    if (!input || !button) return;
    input.style.display = 'none';
    button.style.display = 'block';
    button.disabled = false;
    button.textContent = 'Masuk ke Dunia';
    if (qaMode) state.enterRequested = true;
    status(qaMode
      ? 'Mode QA aktif. Sesi diterima; masuk ke dunia otomatis…'
      : 'Selamat datang kembali, ' + String(message.n || 'Pemain').slice(0, 16) + '!');
    button.onclick = () => {
      state.enterRequested = true;
      status('Menyiapkan dunia…');
    };
  }

  function capture(event) {
    let message;
    try { message = JSON.parse(event.data); } catch (_) { return; }
    const qaHandshake = qaMode && !state.joinAccepted && !state.ready;
    if (qaHandshake && message && message.t === 'w') {
      if (message.need) {
        showNameForm();
        return;
      }
      showWelcome(message);
    } else if (qaHandshake && message && message.t === 'e') {
      showNameForm(String(message.m || 'Nama tidak dapat digunakan.'));
      return;
    }

    const consumer = state.consumer;
    if (!consumer) {
      state.queue.push(event);
      if (!qaHandshake && message && message.t === 'w') {
        if (message.need) showNameForm();
        else showWelcome(message);
      } else if (!qaHandshake && message && message.t === 'e') {
        showNameForm(String(message.m || 'Nama tidak dapat digunakan.'));
      }
      return;
    }
    // Once gameplay is ready, its established form/welcome/entry handlers own the UI.
    consumer(event);
  }

  function attachConsumer(handler) {
    if (typeof handler !== 'function') return;
    state.consumer = handler;
    const pending = state.queue.splice(0);
    pending.forEach(event => handler(event));
  }

  function attachSocket(socket, sendJoin) {
    if (!socket) return;
    state.socket = socket;
    if (state.bound.has(socket)) return;
    state.bound.add(socket);
    socket.addEventListener('message', capture);
    socket.addEventListener('open', () => {
      state.connected = true;
      if (sendJoin) send({ t: 'j' });
      else status('Terhubung. Menunggu respons server…');
    }, { once: true });
    socket.addEventListener('error', () => {
      const error = new Error('WebSocket error sebelum bootstrap multiplayer selesai.');
      diagnostics?.recordError(error, 'raft-multiplayer-boot.js:WebSocket');
      if (!state.connected) status('Gagal menyambung ke server Raft. Periksa alamat dan status server.');
    });
    socket.addEventListener('close', () => {
      state.connected = false;
      if (state.socket === socket) state.socket = null;
      status('Koneksi terputus. Mencoba menyambung kembali…');
    }, { once: true });
    if (sendJoin && socket.readyState === 1) send({ t: 'j' });
  }

  const endpoint = params.get('mp');
  const socketUrl = endpoint && /^wss?:/i.test(endpoint)
    ? endpoint
    : (root.location.protocol === 'https:' ? 'wss://' : 'ws://') + root.location.host + '/game/raft/';

  root.RAFT_MP_BOOT = {
    get socket() { return state.socket; },
    overlay,
    get enterRequested() { return state.enterRequested; },
    set enterRequested(value) { state.enterRequested = !!value; },
    send,
    attachSocket,
    attachConsumer,
    setStatus: status,
    markGameReady() { state.ready = true; },
    get ready() { return state.ready; },
    get queuedMessages() { return state.queue.length; }
  };

  try {
    const socket = new WebSocket(socketUrl);
    attachSocket(socket, true);
  } catch (error) {
    diagnostics?.fail('MULTIPLAYER_INITIALIZATION', error, 'raft-multiplayer-boot.js:WebSocket constructor');
    status('WebSocket tidak dapat dibuat: ' + String(error && error.message || error));
  }

  root.addEventListener('error', event => {
    const message = event && event.message;
    if (message) status('Gagal memuat game: ' + String(message).slice(0, 180));
    else if (event && event.target && event.target.src) status('Gagal memuat file: ' + event.target.src.split('/').slice(-2).join('/'));
  }, true);
  root.addEventListener('unhandledrejection', event => {
    status('Proses startup gagal: ' + String(event && event.reason && event.reason.message || event && event.reason || 'Promise error').slice(0, 180));
  });
})(window);
