import test from 'node:test';
import assert from 'node:assert/strict';
import { createProviderService } from '../src/services/provider.service.js';
import { createProviderRepository } from '../src/repositories/provider.repository.js';

function createSearchHarness() {
  const calls = [];
  const providerService = createProviderService({
    providerRepository: {
      async searchApproved(filter, sort) {
        calls.push({ filter, sort });
        return [];
      },
    },
    auditRepository: {},
  });
  return { providerService, calls };
}

test('provider search validates and combines category, area, rating, price, and experience filters', async () => {
  const { providerService, calls } = createSearchHarness();
  await providerService.searchApproved({
    categoryIds: 'electrical,plumbing',
    areas: 'Colombo.*,Gampaha',
    minRating: '4',
    maxRating: '5',
    minPriceLkr: '1000',
    maxPriceLkr: '25000',
    minExperience: '2',
    maxExperience: '20',
    availability: 'weekends+',
    sort: 'price',
  });

  const [{ filter, sort }] = calls;
  assert.equal(filter.verificationStatus, 'APPROVED');
  assert.deepEqual(filter.categoryIds, { $in: ['electrical', 'plumbing'] });
  assert.equal(filter.serviceAreas.$in.length, 2);
  assert.equal(filter.serviceAreas.$in[0].test('Colombo.*'), true);
  assert.equal(filter.serviceAreas.$in[0].test('Colombo 05'), false);
  assert.deepEqual(filter.ratingAverage, { $gte: 4, $lte: 5 });
  assert.deepEqual(filter.indicativePriceToLkr, { $gte: 1000 });
  assert.deepEqual(filter.indicativePriceFromLkr, { $lte: 25000 });
  assert.deepEqual(filter.yearsExperience, { $gte: 2, $lte: 20 });
  assert.deepEqual(filter.availabilityNote, { $regex: 'weekends\\+', $options: 'i' });
  assert.deepEqual(sort, { sortBy: 'price', direction: 1 });
});

test('provider search preserves rating sort by default and supports explicit experience ordering', async () => {
  const { providerService, calls } = createSearchHarness();
  await providerService.searchApproved({});
  await providerService.searchApproved({ sort: 'experience', order: 'asc' });

  assert.deepEqual(calls[0].sort, { sortBy: 'rating', direction: -1 });
  assert.deepEqual(calls[1].sort, { sortBy: 'experience', direction: 1 });
});

test('provider search rejects invalid sort values and inverted filter ranges', async () => {
  const { providerService } = createSearchHarness();
  await assert.rejects(
    providerService.searchApproved({ sort: 'random' }),
    (error) => error.status === 400,
  );
  await assert.rejects(
    providerService.searchApproved({ minRating: '4.5', maxRating: '3' }),
    (error) => error.status === 400,
  );
  await assert.rejects(
    providerService.searchApproved({ minPriceLkr: '3000', maxPriceLkr: '2000' }),
    (error) => error.status === 400,
  );
});

test('provider repository sorts unpriced providers last for price searches', async () => {
  let pipeline;
  const repository = createProviderRepository({
    aggregate(stages) {
      pipeline = stages;
      return { async toArray() { return []; } };
    },
  });

  await repository.searchApproved({ verificationStatus: 'APPROVED' }, { sortBy: 'price', direction: -1 });
  assert.deepEqual(pipeline[0], { $match: { verificationStatus: 'APPROVED' } });
  assert.deepEqual(pipeline[1].$addFields._sortPriceMissing, {
    $cond: [{ $isNumber: '$indicativePriceFromLkr' }, 0, 1],
  });
  assert.equal(pipeline[2].$sort._sortPriceMissing, 1);
  assert.equal(pipeline[2].$sort.indicativePriceFromLkr, -1);
  assert.deepEqual(pipeline[3], { $limit: 100 });
  assert.deepEqual(pipeline[4], { $project: { _sortPriceMissing: 0 } });
});
