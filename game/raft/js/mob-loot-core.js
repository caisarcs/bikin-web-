/* Server-side loot adapter. Drop definitions live beside species in fauna-database.js. */
'use strict';
const ItemSystem = require('./item-system-core.js');
const Fauna = require('./fauna-database.js');
const TABLES = Object.freeze(Object.fromEntries(Object.entries(Fauna.SPECIES).map(([id, species]) => [
  id, Object.freeze(species.loot.map(entry => Object.freeze({ ...entry })))
])));
function isValidTable(table) {
  return Array.isArray(table) && table.every(entry => entry && ItemSystem.isItemId(entry.id)
    && Number.isInteger(entry.min) && Number.isInteger(entry.max) && entry.min > 0 && entry.max >= entry.min && entry.max <= 100
    && (entry.chance === undefined || (Number.isFinite(entry.chance) && entry.chance >= 0 && entry.chance <= 1)));
}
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
module.exports = Object.freeze({ TABLES, roll, isValidTable });
