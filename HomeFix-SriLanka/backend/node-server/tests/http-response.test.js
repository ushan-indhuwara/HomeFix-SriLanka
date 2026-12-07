import test from 'node:test';
import assert from 'node:assert/strict';
import { ok, sid, safeUser } from '../src/utils/http.js';

test('successful responses preserve status and payload', () => {
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  assert.equal(ok(res, 'Created', { id: '123' }, 201), res);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(res.body, { success: true, message: 'Created', data: { id: '123' } });
});

test('public user responses exclude credentials and internal fields', () => {
  const user = safeUser({
    _id: 'abc',
    email: 'customer@example.test',
    role: 'CUSTOMER',
    active: false,
    passwordHash: 'private',
    resetToken: 'private',
    savedLocations: null,
  });
  assert.equal(user.id, 'abc');
  assert.equal(user.accountStatus, 'SUSPENDED');
  assert.deepEqual(user.savedLocations, []);
  assert.equal(Object.hasOwn(user, 'passwordHash'), false);
  assert.equal(Object.hasOwn(user, 'resetToken'), false);
  assert.equal(Object.hasOwn(user, '_id'), false);
});

test('document serialization preserves fields without exposing the internal ID key', () => {
  assert.deepEqual(sid({ _id: 'abc', title: 'Repair' }), { id: 'abc', title: 'Repair' });
  assert.equal(sid(null), null);
});
