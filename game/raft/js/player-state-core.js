/* Minimal, detached player-profile snapshot shared with the multiplayer server. */
(function (root) {
  'use strict';

  const FIELDS = Object.freeze(['inventory', 'gear', 'researched', 'status', 'hotbar', 'selected', 'difficulty']);

  function snapshot(saveData) {
    if (!saveData || typeof saveData !== 'object' || Array.isArray(saveData)) return null;
    for (const field of FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(saveData, field)) return null;
    }
    try {
      const profile = {};
      for (const field of FIELDS) profile[field] = saveData[field];
      return JSON.parse(JSON.stringify(profile));
    } catch (_) {
      return null;
    }
  }

  const api = Object.freeze({ snapshot, fields: FIELDS });
  root.RAFT_PLAYER_STATE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
