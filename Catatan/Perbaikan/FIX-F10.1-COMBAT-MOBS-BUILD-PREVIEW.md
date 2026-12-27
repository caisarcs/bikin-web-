# F10.1 — Combat, Monster Visuals, and Building Preview Fix

## Fixes

- Unarmed combat is now always available as **Tangan Kosong** in the weapon cycle. It deals 8 damage, has a 2.8 m server-validated reach, and a 600 ms server cooldown. Other weapons still require ownership.
- Crab, boar, scorpion, and bear now have separate procedural 3D silhouettes. Crabs have a shell, side legs, claws, and eyestalks; they no longer use the generic humanoid-like placeholder model.
- The building catalog lists missing materials and marks the selected build item with a red border/background when supplies are insufficient.
- The 3D placement ghost is red when materials are missing, green when the placement is valid, and amber when materials are available but the placement/research condition is invalid.

## Verification

- All JavaScript files passed `node --check`.
- Every test suite except `tests/server-integration.test.js` passed, including the new `tests/unarmed-combat.test.js` and existing multiplayer-security, mob-AI, building-level, NPC-trade, loot, demolition, and F10 system suites.
- The server integration suite could not be run in this build container because `express` was not installed. An attempt to install dependencies timed out; no successful live-server integration result is claimed.
- No live browser/Android 3D session, public KiosPanel deployment, or multiplayer device-to-device test was performed.

## Deployment

1. Stop the KiosPanel server.
2. Back up the app and especially `/home/container/data/`.
3. Extract the patch archive into `/home/container/` and allow matching source files to be overwritten.
4. Do not delete or overwrite `/home/container/data/`.
5. Start the server and refresh `/game/raft/` (a hard refresh may be needed to clear cached JavaScript).
6. Test an unarmed punch against a crab, confirm each monster has its own animal model, and choose a building with insufficient materials to check the red preview and missing-material label.

The full project archive also excludes actual player/world save JSON contents; keep the live `data/` directory untouched during updates.
