/* F11.73 — deterministic welcome/reconnect reconciliation policy. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RAFT_SESSION_RECOVERY = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function plainObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }

  function validStory(story) {
    if (!plainObject(story)) return false;
    if (!Number.isFinite(story.D) || story.D < 0 || !Number.isFinite(story.X)
      || !Number.isFinite(story.H) || !Number.isInteger(story.i) || story.i < 0 || story.i > 8
      || !Array.isArray(story.r) || story.r.length > 16) return false;
    if (story.r.some(flag => ![0, 1, true, false].includes(flag))) return false;
    if (story.cut !== undefined && (!Array.isArray(story.cut) || story.cut.length > 65536
      || new Set(story.cut).size !== story.cut.length || story.cut.some(key => typeof key !== 'string' || !/^\d{1,16}:\d{1,5}$/.test(key)))) return false;
    if (story.H < -Math.PI * 4 || story.H > Math.PI * 4) return false;
    if (story.rd !== undefined && (!Number.isFinite(story.rd) || story.rd < -1 || story.rd > 1)) return false;
    if (story.tr !== undefined && (!Number.isFinite(story.tr) || story.tr < 0 || story.tr > 1)) return false;
    if (story.th !== undefined && (!Number.isFinite(story.th) || story.th < 0 || story.th > 1)) return false;
    return true;
  }

  function planWelcomeRecovery(message, localWorldRevision = 0) {
    if (!plainObject(message) || message.t !== 'w') return Object.freeze({ ok: false, reason: 'invalid-welcome' });
    if (!Number.isSafeInteger(message.rev) || message.rev < 0) return Object.freeze({ ok: false, reason: 'invalid-world-revision' });
    const restoreWorld = plainObject(message.w);
    const restoreStory = validStory(message.s);
    const previousRevision = Number.isSafeInteger(localWorldRevision) && localWorldRevision >= 0 ? localWorldRevision : 0;
    return Object.freeze({
      ok: true,
      worldRevision: message.rev,
      localWorldRevision: previousRevision,
      revisionChanged: message.rev !== previousRevision,
      restoreWorld,
      restoreStory,
      source: 'server-welcome'
    });
  }

  return Object.freeze({ plainObject, validStory, planWelcomeRecovery });
});
