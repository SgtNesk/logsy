'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateParcelTransition: check } = require('../services/parcelWorkflow');

test('driver can advance an assigned parcel only through valid transitions', () => {
  assert.deepEqual(check({ from: 'ASSIGNED', to: 'PICKED_UP', role: 'Driver', actorId: 12, assignedDriverId: 12 }), { ok: true });
  assert.equal(check({ from: 'ASSIGNED', to: 'DELIVERED', role: 'driver', actorId: 12, assignedDriverId: 12 }).code, 'FORBIDDEN_TRANSITION');
});

test('driver cannot change deliveries assigned to another driver or no driver', () => {
  for (const assignedDriverId of [13, null, undefined]) {
    const result = check({ from: 'IN_TRANSIT', to: 'DELIVERED', role: 'driver', actorId: 12, assignedDriverId });
    assert.equal(result.httpStatus, 403);
    assert.equal(result.code, 'NOT_ASSIGNED');
  }
});

test('delivered and returned packages are terminal for drivers', () => {
  assert.equal(check({ from: 'DELIVERED', to: 'IN_TRANSIT', role: 'driver', actorId: 12, assignedDriverId: 12 }).ok, false);
  assert.equal(check({ from: 'RETURNED', to: 'ASSIGNED', role: 'driver', actorId: 12, assignedDriverId: 12 }).ok, false);
});

test('duplicate status updates are reported as conflicts', () => {
  assert.equal(check({ from: 'DELIVERED', to: 'DELIVERED', role: 'admin' }).httpStatus, 409);
});

test('dispatcher is restricted to operational states; unknown roles denied', () => {
  assert.deepEqual(check({ from: 'ASSIGNED', to: 'IN_TRANSIT', role: 'dispatcher' }), { ok: true });
  assert.equal(check({ from: 'IN_TRANSIT', to: 'DELIVERED', role: 'dispatcher' }).httpStatus, 403);
  assert.equal(check({ from: 'PENDING', to: 'ASSIGNED', role: 'guest' }).httpStatus, 403);
  assert.equal(check({ from: 'PENDING', to: 'INVALID', role: 'admin' }).httpStatus, 400);
});
