import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSavedLocations, parseUrls, requireFutureDate, requireText } from '../src/utils/validators.js';

test('managed upload paths must contain a valid identifier', () => {
  const managed = '/api/uploads/0123456789abcdef01234567';
  assert.deepEqual(parseUrls([managed]), [managed]);
  assert.deepEqual(parseUrls(null), []);
  assert.throws(() => parseUrls(['/api/uploads/not-an-id']), /managed upload paths/);
  assert.throws(() => parseUrls([managed, managed], 1), /up to 1/);
  assert.throws(() => parseUrls('https://example.test/photo'), /must be an array/);
});

test('text and saved location limits are enforced at their boundaries', () => {
  assert.equal(requireText(' abc ', 3, 'name'), 'abc');
  assert.throws(() => requireText('abcd', 3, 'name'), /at most 3/);
  assert.deepEqual(parseSavedLocations(null), []);
  const home = { label: 'Home', area: 'Colombo', address: 'Test address' };
  assert.deepEqual(parseSavedLocations([home], 1), [home]);
  assert.throws(() => parseSavedLocations([home, home], 1), /at most 1/);
  assert.throws(() => parseSavedLocations([null]), /must be an object/);
});

test('date validation accepts the current instant but rejects invalid dates', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  assert.equal(requireFutureDate(now.toISOString(), 'date', now).getTime(), now.getTime());
  assert.throws(() => requireFutureDate('invalid', 'date', now), /valid current or future date/);
});
