'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const bootSource = fs.readFileSync(path.join(rootDir, 'game/raft/js/raft-multiplayer-boot.js'), 'utf8');
const raftSource = fs.readFileSync(path.join(rootDir, 'game/raft/js/raft.js'), 'utf8');

class Element {
  constructor(id = '') {
    this.id = id;
    this.style = { display: 'none' };
    this.value = '';
    this.textContent = '';
    this.disabled = false;
    this.isConnected = false;
    this.onclick = null;
    this.onkeydown = null;
  }
  click() { if (typeof this.onclick === 'function') this.onclick(); }
}

function createHarness(search = '') {
  const elements = {
    mpm: new Element('mpm'),
    mpi: new Element('mpi'),
    mpb: new Element('mpb')
  };
  const document = {
    cookie: '',
    body: { appendChild(element) { element.isConnected = true; } },
    createElement() { return new Element('raftMultiplayerBoot'); },
    getElementById(id) { return elements[id] || null; }
  };

  class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    constructor(url) {
      this.url = url;
      this.readyState = FakeWebSocket.CONNECTING;
      this.listeners = new Map();
      this.sent = [];
      FakeWebSocket.instance = this;
    }
    addEventListener(type, callback) {
      const list = this.listeners.get(type) || [];
      list.push(callback);
      this.listeners.set(type, list);
    }
    emit(type, event = {}) {
      for (const callback of this.listeners.get(type) || []) callback(event);
    }
    open() {
      this.readyState = FakeWebSocket.OPEN;
      this.emit('open');
    }
    send(raw) { this.sent.push(JSON.parse(raw)); }
    receive(message) { this.emit('message', { data: JSON.stringify(message) }); }
  }

  const window = {
    MP: {},
    location: { search, protocol: 'https:', host: 'raft.test' },
    addEventListener() {},
    crypto: {
      getRandomValues(bytes) {
        for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 37 + 19) & 255;
        return bytes;
      }
    }
  };
  const context = { window, document, URLSearchParams, WebSocket: FakeWebSocket, Uint8Array, Date, Math };
  vm.runInNewContext(bootSource, context, { filename: 'raft-multiplayer-boot.js' });
  return { window, document, elements, socket: FakeWebSocket.instance, boot: window.RAFT_MP_BOOT };
}

// Ordinary release URL keeps the explicit name form.
{
  const h = createHarness('');
  h.socket.open();
  assert.deepEqual(h.socket.sent, [{ t: 'j' }], 'bootstrap still requests the existing session first');
  h.socket.receive({ t: 'w', need: 1 });
  assert.equal(h.elements.mpi.style.display, 'block', 'normal mode shows the player-name input');
  assert.equal(h.elements.mpb.style.display, 'block', 'normal mode shows the manual join button');
  assert.equal(h.socket.sent.length, 1, 'normal mode does not invent a player name');
  assert.equal(h.boot.enterRequested, false, 'normal mode does not auto-enter the world');
}
{
  const h = createHarness('');
  h.socket.open();
  h.socket.receive({ t: 'w', id: 7, n: 'SavedPlayer' });
  assert.equal(h.boot.enterRequested, false, 'normal mode keeps the explicit world-entry confirmation for returning players');
}

// QA opt-in creates a name accepted by the current server validator and retries name collisions.
{
  const h = createHarness('?qa=1');
  h.socket.open();
  h.socket.receive({ t: 'w', need: 1 });
  assert.equal(h.socket.sent.length, 2, 'QA mode immediately sends a named join after the initial session probe');
  const firstName = h.socket.sent[1].n;
  assert.match(firstName, /^[A-Za-z0-9_-]{2,16}$/, 'generated QA name satisfies the server name validator');
  assert.match(firstName, /^QA-/, 'generated identity is clearly marked as a QA player');
  assert.equal(h.document.cookie, '', 'generated QA name does not overwrite the manual-name cookie');
  assert.equal(h.elements.mpi.style.display, 'none', 'QA mode does not expose manual name input on the happy path');

  h.socket.receive({ t: 'e', m: 'Nama itu sudah dipakai pemain lain.' });
  assert.equal(h.socket.sent.length, 3, 'duplicate name triggers one bounded retry');
  assert.notEqual(h.socket.sent[2].n, firstName, 'retry uses a new temporary name');

  h.socket.receive({ t: 'w', id: 4, n: h.socket.sent[2].n });
  assert.equal(h.boot.enterRequested, true, 'QA mode requests automatic world entry after server welcome');
  assert.equal(h.elements.mpi.style.display, 'none', 'successful QA welcome does not reveal the name form');
  const delivered = [];
  h.boot.attachConsumer(event => delivered.push(JSON.parse(event.data)));
  assert.equal(delivered.length, 1, 'QA-only name prompt and collision are handled by bootstrap; the welcome reaches gameplay');
  assert.equal(delivered[0].t, 'w', 'the queued welcome payload reaches the gameplay consumer');
  assert.equal(h.boot.queuedMessages, 0, 'consumer handoff drains the early welcome queue');
  assert.match(raftSource, /if\(window\.RAFT_MP_BOOT\?\.enterRequested\)queueMicrotask\(\(\)=>\{[\s\S]*?b\.click\(\)/,
    'gameplay welcome handler consumes enterRequested through its existing button/entry path');
}

// Returning players who already have a server-side name skip the form and auto-enter too.
{
  const h = createHarness('?qa=1');
  h.socket.open();
  h.socket.receive({ t: 'w', id: 9, n: 'ReturningPlayer' });
  assert.equal(h.socket.sent.length, 1, 'returning QA session does not create or change the player name');
  assert.equal(h.boot.enterRequested, true, 'returning QA session requests automatic world entry');
}

// Responses that arrive after the gameplay consumer attaches must still use the QA handshake.
{
  const h = createHarness('?qa=1');
  const delivered = [];
  h.boot.attachConsumer(event => delivered.push(JSON.parse(event.data)));
  h.socket.open();
  h.socket.receive({ t: 'w', need: 1 });
  assert.equal(h.socket.sent.length, 2, 'late QA name challenge still sends an automatic named join');
  assert.equal(delivered.length, 0, 'QA-only name challenge is handled before the gameplay consumer can reveal the manual form');
  h.socket.receive({ t: 'e', m: 'Nama itu sudah dipakai pemain lain.' });
  assert.equal(h.socket.sent.length, 3, 'late duplicate-name error still retries before reaching the gameplay consumer');
  assert.equal(delivered.length, 0, 'late duplicate-name error does not expose the normal manual form');
  h.socket.receive({ t: 'w', id: 8, n: h.socket.sent[2].n });
  assert.equal(h.boot.enterRequested, true, 'late welcome still requests automatic world entry');
  assert.equal(delivered.length, 1, 'the successful welcome payload is still delivered to gameplay');
  assert.equal(delivered[0].id, 8);
  h.socket.receive({ t: 'e', m: 'post-join message' });
  assert.equal(delivered.length, 2, 'messages after a successful join are delivered even before world entry completes');
  assert.equal(delivered[1].m, 'post-join message');
}

// Duplicate retries are capped; unrelated server errors fall back to manual entry immediately.
{
  const h = createHarness('?qa=1');
  h.socket.open();
  h.socket.receive({ t: 'w', need: 1 });
  h.socket.receive({ t: 'e', m: 'Nama itu sudah dipakai pemain lain.' });
  h.socket.receive({ t: 'e', m: 'Nama itu sudah dipakai pemain lain.' });
  h.socket.receive({ t: 'e', m: 'Nama itu sudah dipakai pemain lain.' });
  assert.equal(h.socket.sent.length, 4, 'three automatic named join attempts are the hard limit');
  assert.equal(h.elements.mpi.style.display, 'block', 'exhausted duplicate retries return to manual name entry');
  assert.equal(h.elements.mpb.style.display, 'block', 'manual join action is available after retry exhaustion');
}
{
  const h = createHarness('?qa=1');
  h.socket.open();
  h.socket.receive({ t: 'w', need: 1 });
  h.socket.receive({ t: 'e', m: 'Server penuh.' });
  assert.equal(h.socket.sent.length, 2, 'non-duplicate server error does not trigger another automatic attempt');
  assert.equal(h.elements.mpi.style.display, 'block', 'non-duplicate server error returns to the manual form');
  assert.equal(h.elements.mpm.textContent, 'Server penuh.', 'server error is retained for the player');
  h.elements.mpi.value = 'ManualQA';
  h.elements.mpb.click();
  assert.equal(h.socket.sent.length, 3, 'manual fallback can submit a chosen display name');
  assert.equal(h.socket.sent[2].n, 'ManualQA');
  h.socket.receive({ t: 'e', m: 'Nama itu sudah dipakai pemain lain.' });
  assert.equal(h.socket.sent.length, 3, 'a duplicate manual name must not restart automatic QA naming after fallback');
  assert.equal(h.elements.mpi.style.display, 'block', 'a duplicate manual name keeps the manual correction form visible');
  assert.equal(h.elements.mpm.textContent, 'Nama itu sudah dipakai pemain lain.');
}

// Exact opt-in only: malformed QA flags must not alter the release flow.
{
  for (const search of ['?qa=true', '?qa=01', '?notqa=1']) {
    const h = createHarness(search);
    h.socket.open();
    h.socket.receive({ t: 'w', need: 1 });
    assert.equal(h.socket.sent.length, 1, `${search} must not send a generated player name`);
    assert.equal(h.elements.mpi.style.display, 'block', `${search} must keep the normal name form`);
  }
}

console.log('raft-multiplayer-qa-mode: opt-in generated name, bounded retries, fallback and automatic world-entry handoff PASS');
