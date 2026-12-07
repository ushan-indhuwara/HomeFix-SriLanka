import test from 'node:test';
import assert from 'node:assert/strict';
import { queryBoolean, queryEnum, queryRating, queryText, searchPattern } from '../src/utils/admin-query.js';

test('admin search treats regex characters as literal text', () => {
  const pattern = searchPattern('A+B (test).');
  assert.equal(pattern.test('a+b (TEST).'), true);
  assert.equal(pattern.test('AAAB testX'), false);
  assert.equal(searchPattern('.*').test('ordinary text'), false);
});

test('optional filters preserve false and normalize supported status values', () => {
  assert.equal(queryBoolean({}, 'active'), undefined);
  assert.equal(queryBoolean({ active: 'FALSE' }, 'active'), false);
  assert.equal(queryEnum({ status: ' open ' }, 'status', ['OPEN', 'CLOSED']), 'OPEN');
  assert.equal(queryRating({ rating: '1' }, 'rating'), 1);
  assert.equal(queryRating({ rating: '5' }, 'rating'), 5);
  assert.throws(() => queryRating({ rating: '0' }, 'rating'), /integer from 1 to 5/);
  assert.throws(() => queryText({ search: ['a', 'b'] }, 'search'), /must be a string/);
  assert.throws(() => queryText({ search: 'abcd' }, 'search', 3), /1-3 characters/);
});
