/* F8 islands: deterministic 8-island side archipelago and biome/cache data. */
(function () {
  if (!window.RAFT) return;
  const core = window.RAFT_ISLAND_WORLD;
  RAFT.register("islands", {
    version: 2,
    status: core ? "active" : "planned",
    desc: "Delapan pulau eksplorasi deterministik, bioma, dan peti sumber daya",
    core
  });
})();
