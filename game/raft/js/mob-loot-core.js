/* Server-side mob loot tables with injectable RNG for deterministic tests. */
'use strict';
const ItemSystem = require('./item-system-core.js');
const TABLES = Object.freeze({
  crab: Object.freeze([
    Object.freeze({ id: 'daging', min: 1, max: 1 }),
    Object.freeze({ id: 'cangkang', min: 1, max: 2 }),
    Object.freeze({ id: 'koin', min: 1, max: 1, chance: 0.16 })
  ]),
  boar: Object.freeze([
    Object.freeze({ id: 'daging', min: 2, max: 3 }),
    Object.freeze({ id: 'kulit', min: 1, max: 1 }),
    Object.freeze({ id: 'taring', min: 1, max: 1, chance: 0.48 }),
    Object.freeze({ id: 'koin', min: 1, max: 2, chance: 0.28 })
  ]),
  scorp: Object.freeze([
    Object.freeze({ id: 'daging', min: 1, max: 2 }),
    Object.freeze({ id: 'kulit', min: 1, max: 1, chance: 0.55 }),
    Object.freeze({ id: 'racun', min: 1, max: 2, chance: 0.62 }),
    Object.freeze({ id: 'koin', min: 1, max: 2, chance: 0.4 })
  ]),
  bear: Object.freeze([
    Object.freeze({ id: 'daging', min: 4, max: 6 }),
    Object.freeze({ id: 'kulit', min: 2, max: 3 }),
    Object.freeze({ id: 'wol', min: 1, max: 2, chance: 0.45 }),
    Object.freeze({ id: 'taring', min: 1, max: 2, chance: 0.65 }),
    Object.freeze({ id: 'koin', min: 2, max: 3, chance: 0.7 })
  ]),
  goat: Object.freeze([
    Object.freeze({ id: 'daging', min: 1, max: 2 }),
    Object.freeze({ id: 'kulit', min: 1, max: 1 }),
    Object.freeze({ id: 'wol', min: 1, max: 2, chance: 0.55 })
  ]),
  deer: Object.freeze([
    Object.freeze({ id: 'daging', min: 2, max: 3 }),
    Object.freeze({ id: 'kulit', min: 1, max: 2 }),
    Object.freeze({ id: 'taring', min: 1, max: 1, chance: 0.12 })
  ]),
  turtle: Object.freeze([
    Object.freeze({ id: 'daging', min: 1, max: 2 }),
    Object.freeze({ id: 'cangkang', min: 1, max: 2 })
  ]),
  parrot: Object.freeze([
    Object.freeze({ id: 'bulu', min: 2, max: 4 }),
    Object.freeze({ id: 'daging', min: 1, max: 1 })
  ]),
  snake: Object.freeze([
    Object.freeze({ id: 'daging', min: 1, max: 1 }),
    Object.freeze({ id: 'racun', min: 1, max: 2, chance: 0.72 }),
    Object.freeze({ id: 'kulit', min: 1, max: 1, chance: 0.4 })
  ])
});
function roll(type, rng = Math.random) {
  const table = TABLES[type];
  if (!table || typeof rng !== 'function') return {};
  const loot = {};
  for (const entry of table) {
    if (!ItemSystem.isItemId(entry.id)) continue;
    if (entry.chance !== undefined && rng() >= entry.chance) continue;
    const span = entry.max - entry.min + 1;
    const amount = entry.min + Math.floor(rng() * span);
    if (amount > 0) loot[entry.id] = (loot[entry.id] || 0) + amount;
  }
  return loot;
}
module.exports = Object.freeze({ TABLES, roll, isValidTable: table => Array.isArray(table) && table.every(e => e && ItemSystem.isItemId(e.id) && Number.isInteger(e.min) && Number.isInteger(e.max) && e.min > 0 && e.max >= e.min && e.max <= 100) });
