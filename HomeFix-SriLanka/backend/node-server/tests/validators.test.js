import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config/env.js';
import { ensureUniqueIndex } from '../src/db/mongo.js';
import {
  parseSavedLocations,
  parseStringArray,
  parseUrls,
  requireFutureDate,
  requireText,
  requireValidEmail,
} from '../src/utils/validators.js';

const VALID_SECRET = Buffer.alloc(32, 7).toString('base64');

test('loadConfig validates required env vars and admin bootstrap pairing', () => {
  assert.throws(
    () => loadConfig({ MONGODB_URI: 'mongodb://localhost/homefix', HOMEFIX_JWT_SECRET: 'short' }),
    /at least 32 bytes/,
  );

  assert.throws(
    () =>
      loadConfig({
        MONGODB_URI: 'mongodb://localhost/homefix',
        HOMEFIX_JWT_SECRET: VALID_SECRET,
        HOMEFIX_ADMIN_EMAIL: 'admin@homefix.lk',
      }),
    /must be set together/,
  );

  const cfg = loadConfig({
    MONGODB_URI: 'mongodb://localhost/homefix',
    HOMEFIX_JWT_SECRET: VALID_SECRET,
    HOMEFIX_ADMIN_EMAIL: 'Admin@HomeFix.lk',
    HOMEFIX_ADMIN_PASSWORD: 'StrongAdminPassword123',
  });
  assert.equal(cfg.port, 8080);
  assert.deepEqual(cfg.adminBootstrap, {
    email: 'admin@homefix.lk',
    password: 'StrongAdminPassword123',
  });
});

test('validators enforce email, text length, future date, and HTTPS URLs', () => {
  assert.equal(requireValidEmail('  Test@Example.LK '), 'test@example.lk');
  assert.throws(() => requireValidEmail('invalid-email'), /valid email/);

  assert.equal(requireText('  Colombo 05 ', 50, 'area'), 'Colombo 05');
  assert.throws(() => requireText('   ', 50, 'area'), /area is required/);

  const now = new Date('2026-12-05T00:00:00Z');
  const future = requireFutureDate('2026-12-06T00:00:00Z', 'preferredDateTime', now);
  assert.equal(future.toISOString(), '2026-12-06T00:00:00.000Z');
  assert.throws(() => requireFutureDate('2026-12-04T00:00:00Z', 'preferredDateTime', now), /future date/);

  assert.deepEqual(parseUrls(['https://example.com/a.jpg']), ['https://example.com/a.jpg']);
  assert.throws(() => parseUrls(['ftp://example.com/a.jpg']), /HTTP\(S\) links/);
  assert.deepEqual(parseStringArray([' Colombo ', ' Kandy '], 'areas'), ['Colombo', 'Kandy']);

  assert.deepEqual(
    parseSavedLocations([{ label: 'Home', area: 'Colombo 05', address: '123 Havelock Rd' }]),
    [{ label: 'Home', area: 'Colombo 05', address: '123 Havelock Rd' }],
  );
  assert.throws(() => parseSavedLocations([{ label: '', area: 'Colombo', address: 'Addr' }]), /label is required/);
});

test('ensureUniqueIndex skips creating duplicate unique index with a different name', async () => {
  let createCalls = 0;
  const mockCollection = {
    async indexes() {
      return [{ v: 2, key: { email: 1 }, name: 'email', unique: true }];
    },
    async createIndex() {
      createCalls += 1;
    },
  };

  await ensureUniqueIndex(mockCollection, { email: 1 });
  assert.equal(createCalls, 0);

  await ensureUniqueIndex(mockCollection, { slug: 1 });
  assert.equal(createCalls, 1);
});

test('ensureUniqueIndex creates the collection index when MongoDB reports a missing namespace', async () => {
  let createCalls = 0;
  const mockCollection = {
    async indexes() {
      const error = new Error('Namespace not found');
      error.code = 26;
      throw error;
    },
    async createIndex(keys, options) {
      createCalls += 1;
      assert.deepEqual(keys, { tokenHash: 1 });
      assert.deepEqual(options, { unique: true });
    },
  };

  await ensureUniqueIndex(mockCollection, { tokenHash: 1 });
  assert.equal(createCalls, 1);
});
