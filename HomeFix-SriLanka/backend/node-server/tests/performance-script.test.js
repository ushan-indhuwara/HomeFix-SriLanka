import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

function runPerformanceScript(overrides = {}) {
  return spawnSync(process.execPath, ['src/scripts/performance-test.js'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      MONGODB_URI: 'mongodb://127.0.0.1:27018',
      MONGODB_DB_NAME: 'homefix_performance_test',
      HOMEFIX_PERFORMANCE_CONFIRM: 'YES',
      HOMEFIX_PERFORMANCE_API_URL: 'http://127.0.0.1:8081',
      ...overrides,
    },
  });
}

test('performance script refuses non-isolated databases and non-local targets', () => {
  const unsafeTargets = [
    { MONGODB_DB_NAME: 'homefix' },
    { MONGODB_URI: 'mongodb://remote.example:27017' },
    { HOMEFIX_PERFORMANCE_API_URL: 'https://api.example.com' },
  ];

  for (const target of unsafeTargets) {
    const result = runPerformanceScript(target);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /PERFORMANCE_TEST_FAILED/);
  }
});
