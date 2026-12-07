import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeReviewRatings } from '../src/utils/review-rating.js';

test('rating summary retains fractional averages and the review count', () => {
  const reviews = [{ rating: 4 }, { rating: 5 }, { rating: 4 }];
  assert.deepEqual(summarizeReviewRatings(reviews), {
    ratingAverage: 13 / 3,
    reviewCount: 3,
  });
});

test('a provider with no visible reviews has a zero rating summary', () => {
  assert.deepEqual(summarizeReviewRatings([]), { ratingAverage: 0, reviewCount: 0 });
});
