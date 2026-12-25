/* RAFT survival module registration. Gameplay is integrated by raft.js. */
(function () {
  if (!window.RAFT) return;
  const core = window.RAFT_SURVIVAL_CORE || null;
  RAFT.register("survival", {
    version: 2,
    status: core ? "active" : "planned",
    desc: "Lapar, hidrasi, kesehatan, stamina, makanan dan sistem lari.",
    core
  });
})();
