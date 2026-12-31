'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const Engine = require('../game/block-blast/engine.js');

function freePort() {
  return new Promise((resolve, reject) => {
    const socket = net.createServer();
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', () => {
      const port = socket.address().port;
      socket.close(error => error ? reject(error) : resolve(port));
    });
  });
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitForServer(child, getOutput, port) {
  const deadline = Date.now() + 6000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`server keluar: ${getOutput()}`);
    try { const response = await fetch(`http://127.0.0.1:${port}/api/block-blast/leaderboard`); if (response.ok) return response; } catch (_) {}
    await delay(50);
  }
  throw new Error(`server tidak siap: ${getOutput()}`);
}
async function stopServer(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(1800)]);
}

(async () => {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'block-blast-server-'));
  let output = '';
  const launch = () => {
    const proc = spawn(process.execPath, ['index.js'], {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, PORT: String(port), RAFT_DATA_DIR: dataDir },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    proc.stdout.on('data', chunk => { output += chunk; });
    proc.stderr.on('data', chunk => { output += chunk; });
    return proc;
  };
  let child = launch();
  try {
    const firstResponse = await waitForServer(child, () => output, port);
    const raftWorldPath = path.join(dataDir, 'world.json');
    assert.equal(fs.existsSync(raftWorldPath), true, 'server boot persists the Raft world identity before gameplay');
    const raftWorldAtBoot = fs.readFileSync(raftWorldPath, 'utf8');
    const raftIdentityAtBoot = JSON.parse(raftWorldAtBoot).worldIdentity;
    assert.equal(raftIdentityAtBoot?.version, 15, 'fresh server data receives F11.93 plant/ground-cover identity');
    assert.equal(raftIdentityAtBoot?.jungleVersion, 2, 'fresh server data retains dense jungle v2');
    assert.equal(raftIdentityAtBoot?.mountainVersion, 2, 'fresh server data retains mountain terrain v2');
    assert.equal(raftIdentityAtBoot?.swampVersion, 2, 'fresh server data opts into mangrove wetland v2');
    assert.equal(raftIdentityAtBoot?.shapeVersion, 2, 'fresh server data keeps island shape v2');
    assert.equal(raftIdentityAtBoot?.terrainVersion, 2, 'fresh server data opts into terrain heightfield v2');
    assert.equal(raftIdentityAtBoot?.coastVersion, 2, 'fresh server data keeps coastline/beach v2');
    assert.equal(raftIdentityAtBoot?.geologyVersion, 2, 'fresh server data retains geological strata v2');
    assert.equal(raftIdentityAtBoot?.biomeVersion, 2, 'fresh server data retains biome architecture v2');
    assert.equal(raftIdentityAtBoot?.tropicalVersion, 2, 'fresh server data opts into tropical biome v2');
    const setCookie = firstResponse.headers.get('set-cookie') || '';
    const cookie = setCookie.split(';')[0];
    assert.match(cookie, /^rid=[a-f0-9]{24}$/);
    const base = `http://127.0.0.1:${port}`;
    const request = (url, options = {}, useCookie = true) => fetch(`${base}${url}`, {
      ...options,
      headers: { ...(options.headers || {}), ...(useCookie ? { Cookie: cookie } : {}) }
    });
    const getJson = async response => { const body = await response.json(); return { response, body }; };
    const post = (url, body) => request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

    let result = await getJson(await post('/api/block-blast/name', { name: 'TestPlayer!' }));
    assert.equal(result.response.status, 400, 'nama yang tidak sesuai format ditolak');
    result = await getJson(await post('/api/block-blast/name', { name: 'BlockTester' }));
    assert.equal(result.response.status, 200);
    assert.equal(result.body.name, 'BlockTester');

    async function finishRun() {
      let started = await getJson(await post('/api/block-blast/start', { name: 'BlockTester' }));
      assert.equal(started.response.status, 201);
      const runId = started.body.runId;
      let game = started.body.state;
      assert.equal(game.board.length, 64);
      assert.equal(game.rack.length, 3);
      let moves = 0;
      while (!game.gameOver && moves < 1200) {
        let chosen = null;
        for (let slot = 0; slot < 3 && !chosen; slot++) {
          if (!game.rack[slot]) continue;
          for (let y = 0; y < 8 && !chosen; y++) for (let x = 0; x < 8; x++) {
            if (Engine.canPlace(game, slot, x, y)) { chosen = { slot, x, y }; break; }
          }
        }
        assert.ok(chosen, 'engine seharusnya menandai game over bila tidak ada langkah');
        const move = await getJson(await post('/api/block-blast/move', { runId, ...chosen, score: -1 }));
        assert.equal(move.response.status, 200, `langkah ${moves + 1} diterima: ${JSON.stringify(move.body)}`);
        game = move.body.state;
        moves++;
      }
      assert.equal(game.gameOver, true, 'run berakhir setelah tidak ada langkah legal');
      return { score: game.score, moves };
    }

    const firstStart = await getJson(await post('/api/block-blast/start', { name: 'BlockTester' }));
    assert.equal(firstStart.response.status, 201);
    const runId = firstStart.body.runId;
    const startState = firstStart.body.state;
    let firstMove = null;
    for (let slot = 0; slot < 3 && !firstMove; slot++) for (let y = 0; y < 8 && !firstMove; y++) for (let x = 0; x < 8; x++) {
      if (Engine.canPlace(startState, slot, x, y)) { firstMove = { slot, x, y }; break; }
    }
    assert.ok(firstMove);
    result = await getJson(await post('/api/block-blast/move', { runId, ...firstMove, score: 999999999 }));
    assert.equal(result.response.status, 200);
    let currentGame = result.body.state;
    assert.equal(currentGame.score, result.body.result.pointsEarned, 'skor dihitung server, bukan field score kiriman klien');
    let midRunLeaderboard = await getJson(await request('/api/block-blast/leaderboard'));
    assert.equal(midRunLeaderboard.body.me.totalScore, currentGame.score, 'skor langsung tersimpan sebelum game over');
    assert.equal(midRunLeaderboard.body.me.gamesPlayed, 0, 'permainan baru dihitung selesai saat game over');

    // Identitas browser lain tidak boleh melanjutkan run milik cookie pertama.
    const other = await fetch(`${base}/api/block-blast/leaderboard`);
    const otherCookie = (other.headers.get('set-cookie') || '').split(';')[0];
    const foreign = await fetch(`${base}/api/block-blast/move`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: otherCookie },
      body: JSON.stringify({ runId, ...firstMove })
    });
    assert.equal(foreign.status, 404, 'run tidak dapat dimainkan dari identitas perangkat lain');

    let moves = 1;
    while (!currentGame.gameOver && moves < 1200) {
      let chosen = null;
      for (let slot = 0; slot < 3 && !chosen; slot++) {
        if (!currentGame.rack[slot]) continue;
        for (let y = 0; y < 8 && !chosen; y++) for (let x = 0; x < 8; x++) {
          if (Engine.canPlace(currentGame, slot, x, y)) { chosen = { slot, x, y }; break; }
        }
      }
      assert.ok(chosen);
      result = await getJson(await post('/api/block-blast/move', { runId, ...chosen, score: 123456789 }));
      assert.equal(result.response.status, 200);
      currentGame = result.body.state;
      moves++;
    }
    assert.equal(currentGame.gameOver, true);
    let leaderboard = await getJson(await request('/api/block-blast/leaderboard'));
    assert.equal(leaderboard.response.status, 200);
    assert.equal(leaderboard.body.me.name, 'BlockTester');
    assert.equal(leaderboard.body.me.totalScore, currentGame.score, 'total skor cocok dengan skor run yang disahkan server');
    assert.equal(leaderboard.body.me.bestScore, currentGame.score);
    assert.equal(leaderboard.body.me.gamesPlayed, 1);
    assert.equal(leaderboard.body.entries[0].name, 'BlockTester');

    // Run kedua membuktikan leaderboard menyimpan AKUMULASI, bukan hanya skor terbaik.
    const second = await finishRun();
    leaderboard = await getJson(await request('/api/block-blast/leaderboard'));
    assert.equal(leaderboard.body.me.totalScore, currentGame.score + second.score);
    assert.equal(leaderboard.body.me.bestScore, Math.max(currentGame.score, second.score));
    assert.equal(leaderboard.body.me.gamesPlayed, 2);

    assert.equal(fs.existsSync(path.join(dataDir, 'block-blast-leaderboard.json')), true, 'leaderboard tersimpan di file khusus');
    assert.equal(fs.existsSync(path.join(dataDir, 'players.json')), false, 'uji leaderboard tidak membuat atau mengubah save pemain Raft');
    assert.equal(fs.readFileSync(raftWorldPath, 'utf8'), raftWorldAtBoot, 'uji leaderboard tidak mengubah save dunia Raft setelah identitas awal dibuat');
    const page = await request('/game/block-blast/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /BLOCK BLAST/);

    // Restart server lalu cek skor masih ada di file data yang sama.
    await stopServer(child);
    child = launch();
    await waitForServer(child, () => output, port);
    leaderboard = await getJson(await request('/api/block-blast/leaderboard'));
    assert.equal(leaderboard.body.me.totalScore, currentGame.score + second.score, 'total skor bertahan setelah restart server');
    assert.equal(leaderboard.body.me.gamesPlayed, 2);

    console.log(`Block Blast server tests passed (${moves + second.moves} langkah tervalidasi, akumulasi 2 run, persistensi restart).`);
  } finally {
    await stopServer(child);
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (_) {}
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
