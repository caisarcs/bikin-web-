# Raft Gameplay Upgrade — F9 Gameplay Systems

## Included

- Hostile island mobs have differentiated behavior: crab retreats at low health, boar accelerates for a charge, scorpion inflicts a short poison effect, and bear attacks briefly slow movement.
- Mob defeats award server-generated loot to the player who made the final hit. Loot tables vary by mob and include meat, hide, shells, fangs, venom sacs, wool, and rare trader coins.
- Traders are available on islands 0, 3, 6, 9, 12, and 15. Barter offers are checked on the server for the reported island, proximity, offer ID, and item costs.
- Aloe and ramie can be grown in the plot. Aloe supports herbal bandages; ramie makes strong rope; compost accelerates crop growth. New seeds can be found in suitable island supply caches or traded.
- Herbal bandages restore health and clear the scorpion poison effect. Strong rope is used in the reinforced-armor upgrade.
- Raised deck placement is saved locally and included in multiplayer world signatures/snapshots. Building pieces and fences store their level; stairs connect an existing raised floor to the next deck. Removing a support floor/deck is blocked while structures remain above it.
- Old local saves are still accepted. Missing `decks` and `level` fields default to the original ground-level state.
- Previous multiplayer connection and UI gear/icon patch files are included in the deployment patch.

## Deployment

1. Stop the KiosPanel process.
2. Make a backup of the whole app, especially `/home/container/data/`.
3. Extract `patch-F9-gameplay-kiospanel.zip` into `/home/container/` and allow files in the patch to overwrite matching source files.
4. Do not replace, clear, or delete `/home/container/data/`.
5. Start the server and check that the Console reports `KiosPanel + Raft multiplayer berjalan ...`.
6. Refresh `/game/raft/` and test a trader, a mob drop, a crop plot, and a raised floor with stairs.

The complete project archive intentionally excludes the contents of `data/`; extracting it will not overwrite existing world/player JSON saves.

## Verification and known limits

- `npm test` passes, including the new building-level, trader, loot, crop catalogue, mob behavior, and server snapshot validation tests.
- All JavaScript files are syntax-checked as part of the build verification.
- The multiplayer barter endpoint validates trade costs and proximity, but player inventory snapshots are still client-originated in the existing architecture. This is not a complete anti-cheat inventory authority rewrite.
- Mob loot is granted directly to the killer's inventory; it is not a physical pickup bag rendered on the ground.
- A live Android browser/GPU session and a live KiosPanel deployment were not available for this build, so those final in-game checks remain necessary.
