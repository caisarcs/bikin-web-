/* Shared rules for the raft base, first raised deck and second raised deck. */
(function (root) {
  'use strict';
  const DECK_HEIGHT = 3;
  const MAX_LEVEL = 2;
  function heightForLevel(level) {
    return Number.isInteger(level) && level >= 0 && level <= MAX_LEVEL ? level * DECK_HEIGHT : null;
  }
  function levelFromHeight(height, tolerance = 0.72) {
    if (!Number.isFinite(height) || height < -tolerance) return -1;
    const level = Math.round(height / DECK_HEIGHT);
    if (level < 0 || level > MAX_LEVEL || Math.abs(height - heightForLevel(level)) > tolerance) return -1;
    return level;
  }
  function canPlaceUpperDeck(level, hasSupport, alreadyBuilt) {
    return level === 1 && hasSupport === true && alreadyBuilt === false;
  }
  const api = Object.freeze({ DECK_HEIGHT, MAX_LEVEL, heightForLevel, levelFromHeight, canPlaceUpperDeck });
  root.RAFT_BUILDING = api;
  if (root.RAFT) root.RAFT.register('building', { version: 2, status: 'active', desc: 'Aturan dek bertingkat dan penempatan bangunan.', api });
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
