/* Server-authoritative approval flow and immutable placement snapshots. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.RAFT_BUILD_APPROVAL_CORE = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const EDGE = new Set([2, 3, 4, 5]);
  const finite = Number.isFinite;
  const clone = value => JSON.parse(JSON.stringify(value));

  function addPlacement(world, target, type) {
    if (!world || typeof world !== 'object' || !target || !Array.isArray(target.pos)
      || !target.pos.every(finite) || !Number.isInteger(type) || type < 0 || type > 21
      || typeof target.k !== 'string' || !Number.isInteger(target.level) || target.level < 0 || target.level > 2) return null;
    const next = clone({
      cells: Array.isArray(world.cells) ? world.cells : [],
      floors: Array.isArray(world.floors) ? world.floors : [],
      decks: Array.isArray(world.decks) ? world.decks : [],
      fences: Array.isArray(world.fences) ? world.fences : [],
      props: Array.isArray(world.props) ? world.props : [],
      rg: world.rg && typeof world.rg === 'object' ? world.rg : {}
    });
    const [x, , z] = target.pos;
    if (type === 0) {
      const key = `${target.i},${target.j}`;
      if (!Number.isInteger(target.i) || !Number.isInteger(target.j) || next.cells.includes(key)) return null;
      next.cells.push(key);
    } else if (EDGE.has(type)) {
      if (typeof target.key !== 'string' || next.fences.some(row => row.k === target.key && (row.level || 0) === target.level)) return null;
      next.fences.push({ k: target.key, ax: target.ax, p: target.ax ? x : z,
        c: target.ax ? target.j * 3 : target.i * 3, t: type, open: 0, x, z, level: target.level });
    } else if (type === 8) {
      if (target.level === 0) {
        if (next.floors.includes(target.k)) return null;
        next.floors.push(target.k);
      } else {
        if (next.decks.some(row => (typeof row === 'string' ? row : row.k) === target.k)) return null;
        next.decks.push({ k: target.k, level: 2 });
      }
    } else if (type === 6) {
      if (next.props.some(row => row.key === target.key && (row.level || 0) === target.level)) return null;
      next.props.push({ k: target.k, key: target.key, x, z, r: .35, t: 6, level: target.level,
        hx: .22, hz: .22, rot: target.rot });
    } else {
      const prop = { k: target.k, x, z, r: type === 7 ? 0 : 1, t: type, level: target.level, cell: 1, dx: target.dx, dz: target.dz };
      if (type !== 7) {
        if (!target.o || !finite(target.o.hx) || !finite(target.o.hz)) return null;
        prop.hx = target.o.hx; prop.hz = target.o.hz; prop.rot = target.rot;
      }
      if (type === 13) prop.storage = {};
      if (type === 16) prop.crop = null;
      if (type === 14) prop.job = null;
      if (type === 21) prop.dryJob = null;
      next.props.push(prop);
    }
    return next;
  }

  function createProposal({ token, requesterId, voters, snapshot, base, createdAt, ttl = 30000 }) {
    if (!Number.isSafeInteger(token) || token < 1 || !Number.isSafeInteger(requesterId)
      || !Array.isArray(voters) || !snapshot || !Number.isSafeInteger(base)
      || !finite(createdAt) || !finite(ttl) || ttl <= 0) return null;
    const unique = [...new Set(voters.filter(id => Number.isSafeInteger(id) && id !== requesterId))];
    return { token, requesterId, voters: unique, votes: Object.create(null), snapshot: clone(snapshot), base,
      createdAt, expiresAt: createdAt + ttl, status: unique.length ? 'pending' : 'ready' };
  }

  function recordVote(proposal, voterId, approve, now = Date.now()) {
    if (!proposal || proposal.status !== 'pending') return { ok: false, status: proposal?.status || 'missing', reason: 'proposal-not-pending' };
    if (!finite(now) || now >= proposal.expiresAt) return { ok: false, status: 'expired', reason: 'proposal-expired' };
    if (!proposal.voters.includes(voterId)) return { ok: false, status: 'invalid', reason: 'not-a-voter' };
    if (Object.prototype.hasOwnProperty.call(proposal.votes, voterId)) return { ok: false, status: 'duplicate', reason: 'vote-already-recorded' };
    if (typeof approve !== 'boolean') return { ok: false, status: 'invalid', reason: 'vote-must-be-boolean' };
    const votes = Object.assign(Object.create(null), proposal.votes, { [voterId]: approve });
    const rejected = approve === false;
    const approvedCount = Object.values(votes).filter(Boolean).length;
    const next = { ...proposal, votes, status: rejected ? 'rejected' : approvedCount === proposal.voters.length ? 'approved' : 'pending' };
    return { ok: true, proposal: next, status: next.status, approvedCount, total: proposal.voters.length };
  }

  function cancelForDisconnect(proposal, clientId) {
    if (!proposal || proposal.status !== 'pending') return false;
    return proposal.requesterId === clientId || proposal.voters.includes(clientId);
  }

  function isExpired(proposal, now = Date.now()) {
    return !!proposal && proposal.status === 'pending' && finite(now) && now >= proposal.expiresAt;
  }

  return Object.freeze({ addPlacement, createProposal, recordVote, cancelForDisconnect, isExpired });
});
