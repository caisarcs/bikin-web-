/* RAFT core: registri modul pendukung. Dimuat sebelum modul lain dan sebelum game utama.
   Modul mendaftar lewat RAFT.register(nama, { version, status, init(api) }).
   status: 'planned' (kerangka saja, belum ada fitur) | 'active' (sudah berfungsi).
   Game utama (raft.html) memanggil RAFT.init(api) setelah dunia siap; modul 'planned' dilewati. */
(function () {
  const mods = {};
  const RAFT = window.RAFT = {
    version: 1,
    mods,
    register(name, mod) {
      if (!name || !mod || mods[name]) return false;
      mods[name] = Object.assign({ version: 1, status: 'planned' }, mod);
      return true;
    },
    get(name) { return mods[name] || null; },
    init(api) {
      const done = [];
      for (const k in mods) {
        const m = mods[k];
        if (m.status !== 'active' || typeof m.init !== 'function') continue;
        try { m.init(api); done.push(k); } catch (e) { window.RAFT_STARTUP_DIAGNOSTICS?.recordError(e, 'core.js:RAFT.init/' + k); console.error('[RAFT] modul gagal init:', k, e); }
      }
      return done;
    },
    report() { return Object.keys(mods).map(k => k + ':' + mods[k].status); }
  };
})();
