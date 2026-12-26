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
  // A stair connects the current support surface to the next level. It may be
  // installed before the upper floor; the floor can be placed afterwards.
  function canPlaceStair(level, hasSupport, alreadyBuilt, obstructed = false) {
    return (level === 0 || level === 1) && hasSupport === true && alreadyBuilt === false && obstructed === false;
  }
  // Floor/deck placement must not be locked by a stair occupying the same cell.
  function canPlaceFloor(level, hasSupport, alreadyBuilt) {
    return (level === 0 || level === 1) && hasSupport === true && alreadyBuilt === false;
  }
  function stairDirection(rotation, dx, dz) {
    const angle = Number.isFinite(rotation) ? rotation : 0;
    return Object.freeze({
      dx: Number.isFinite(dx) ? dx : Math.cos(angle),
      dz: Number.isFinite(dz) ? dz : -Math.sin(angle)
    });
  }
  const api = Object.freeze({ DECK_HEIGHT, MAX_LEVEL, heightForLevel, levelFromHeight, canPlaceUpperDeck, canPlaceStair, canPlaceFloor, stairDirection });
  root.RAFT_BUILDING = api;
  if (root.RAFT) root.RAFT.register('building', { version: 2, status: 'active', desc: 'Aturan dek bertingkat dan penempatan bangunan.', api });
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
