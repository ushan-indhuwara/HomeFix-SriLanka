import test from 'node:test';
import assert from 'node:assert/strict';
import { createErrorHandler, notFoundHandler } from '../src/middleware/error-handler.js';
import { fail } from '../src/utils/errors.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('known client errors preserve their status, message and validation details', () => {
  const logs = [];
  const res = response();
  const handler = createErrorHandler((entry) => logs.push(entry));
  handler(fail(422, 'Invalid request', { field: 'area' }), {}, res);
  assert.equal(res.statusCode, 422);
  assert.deepEqual(res.body, {
    success: false,
    message: 'Invalid request',
    data: { field: 'area' },
  });
  assert.deepEqual(logs, []);
});

test('unknown API routes return a consistent JSON error', () => {
  const res = response();
  notFoundHandler({}, res);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { success: false, message: 'API route not found', data: null });
});
