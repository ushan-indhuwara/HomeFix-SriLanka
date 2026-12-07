import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthRateLimit } from '../src/middleware/rate-limit.js';

test('authentication limits apply separately to each IP address', () => {
  const limit = createAuthRateLimit({ maxAttempts: 2, windowMs: 60000 });
  function attempt(ip) {
    const response = {
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    let allowed = false;
    limit({ ip }, response, () => { allowed = true; });
    return { allowed, response };
  }
  assert.equal(attempt('192.0.2.1').allowed, true);
  assert.equal(attempt('192.0.2.1').allowed, true);
  const blocked = attempt('192.0.2.1');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.response.statusCode, 429);
  assert.equal(blocked.response.body.success, false);
  assert.equal(attempt('192.0.2.2').allowed, true);
});

test('an expired authentication window permits a new attempt', (t) => {
  const clock = t.mock.method(Date, 'now', () => 1000);
  const limit = createAuthRateLimit({ maxAttempts: 1, windowMs: 100 });
  const res = { status() { return this; }, json() { return this; } };
  let allowed = 0;
  const next = () => { allowed += 1; };
  limit({ ip: '192.0.2.3' }, res, next);
  limit({ ip: '192.0.2.3' }, res, next);
  assert.equal(allowed, 1);
  clock.mock.mockImplementation(() => 1100);
  limit({ ip: '192.0.2.3' }, res, next);
  assert.equal(allowed, 2);
});
