/* Pure validation/refund rules for the opt-in raft demolition mode. */
(function (root) {
  'use strict';

  const FIRST_REMOVABLE_TYPE = 1;
  const LAST_REMOVABLE_TYPE = 31;

  function isRemovableType(type) {
    return Number.isInteger(type) && type >= FIRST_REMOVABLE_TYPE && type <= LAST_REMOVABLE_TYPE;
  }

  function refundFor(type, catalog) {
    if (!isRemovableType(type) || !Array.isArray(catalog)) return null;
    const cost = catalog[type] && catalog[type].c;
    if (!cost || typeof cost !== 'object' || Array.isArray(cost)) return null;
    const refund = {};
    for (const [item, amount] of Object.entries(cost)) {
      if (typeof item !== 'string' || !item || !Number.isSafeInteger(amount) || amount <= 0) continue;
      refund[item] = amount;
    }
    return refund;
  }

  function disposeObjectResources(rootObject, sharedMaterials) {
    if (!rootObject || typeof rootObject.traverse !== 'function') return false;
    const shared = new Set(Array.isArray(sharedMaterials) ? sharedMaterials : []);
    const disposedGeometry = new Set();
    const disposedMaterials = new Set();
    rootObject.traverse((object) => {
      const geometry = object && (object.geometry || object.__raftGeometry);
      if (geometry && !disposedGeometry.has(geometry) && typeof geometry.dispose === 'function') {
        disposedGeometry.add(geometry);
        geometry.dispose();
      }
      const material = object && object.material;
      const materials = Array.isArray(material) ? material : material ? [material] : [];
      for (const entry of materials) {
        if (!entry || shared.has(entry) || disposedMaterials.has(entry)) continue;
        if (typeof entry.dispose === 'function') {
          disposedMaterials.add(entry);
          entry.dispose();
        }
      }
    });
    return true;
  }

  const api = Object.freeze({ isRemovableType, refundFor, disposeObjectResources });
  root.RAFT_DEMOLITION = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
