import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequestLogger } from '../src/middleware/request-logger.js';

function recordRequest(incomingId) {
  const entries = [];
  const req = {
    get: () => incomingId,
    method: 'GET',
    originalUrl: '/api/requests?search=private',
  };
  const res = new EventEmitter();
  const headers = {};
  res.setHeader = (key, value) => { headers[key] = value; };
  res.statusCode = 200;
  let called = false;
  createRequestLogger((entry) => entries.push(entry))(req, res, () => { called = true; });
  assert.equal(called, true);
  assert.equal(entries.length, 0);
  res.emit('finish');
  assert.equal(entries.length, 1);
  return { req, headers, entry: entries[0] };
}

test('valid request IDs are forwarded and query strings are excluded from logs', () => {
  const { req, headers, entry } = recordRequest('request-123');
  assert.equal(req.requestId, 'request-123');
  assert.equal(headers['X-Request-Id'], 'request-123');
  assert.equal(entry.requestId, 'request-123');
  assert.equal(entry.path, '/api/requests');
  assert.equal(entry.status, 200);
  assert.equal(entry.userId, null);
  assert.ok(entry.durationMs >= 0);
});

test('unsafe request IDs are replaced before logging', () => {
  const { req, headers, entry } = recordRequest('bad request id');
  assert.match(req.requestId, /^[a-f0-9-]{36}$/);
  assert.equal(headers['X-Request-Id'], req.requestId);
  assert.equal(entry.requestId, req.requestId);
});
