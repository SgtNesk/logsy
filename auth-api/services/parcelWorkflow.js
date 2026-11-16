'use strict';

/**
 * Parcel status policy. Pure decision function: no database or network side-effects.
 * Authoritative checks must run again on the API, not only in the client.
 */
const VALID_STATES = Object.freeze([
  'PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED',
]);
const DRIVER_TRANSITIONS = Object.freeze({
  PENDING: [],
  ASSIGNED: ['PICKED_UP'],
  PICKED_UP: ['IN_TRANSIT'],
  IN_TRANSIT: ['DELIVERED', 'FAILED'],
  FAILED: ['RETURNED'],
  DELIVERED: [],
  RETURNED: [],
});
const DISPATCHER_TARGETS = Object.freeze(['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT']);

function validateParcelTransition({ from, to, role, actorId, assignedDriverId }) {
  if (!VALID_STATES.includes(to)) {
    return { ok: false, httpStatus: 400, code: 'INVALID_STATUS' };
  }
  if (from === to) {
    return { ok: false, httpStatus: 409, code: 'STATUS_UNCHANGED' };
  }
  const actor = String(role || '').toLowerCase();
  if (actor === 'admin') return { ok: true };
  if (actor === 'dispatcher') {
    return DISPATCHER_TARGETS.includes(to)
      ? { ok: true }
      : { ok: false, httpStatus: 403, code: 'FORBIDDEN_TRANSITION' };
  }
  if (actor === 'driver') {
    // Never allow an unassigned driver to mutate someone else's delivery.
    if (actorId == null || assignedDriverId == null || String(actorId) !== String(assignedDriverId)) {
      return { ok: false, httpStatus: 403, code: 'NOT_ASSIGNED' };
    }
    return (DRIVER_TRANSITIONS[from] || []).includes(to)
      ? { ok: true }
      : { ok: false, httpStatus: 403, code: 'FORBIDDEN_TRANSITION' };
  }
  return { ok: false, httpStatus: 403, code: 'FORBIDDEN_ROLE' };
}

module.exports = { VALID_STATES, DRIVER_TRANSITIONS, DISPATCHER_TARGETS, validateParcelTransition };
