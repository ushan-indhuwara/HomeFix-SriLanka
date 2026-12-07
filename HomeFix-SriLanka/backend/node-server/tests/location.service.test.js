import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocationService } from '../src/services/location.service.js';

test('manual location lookup lists Sri Lanka districts and common city options', () => {
  const service = createLocationService();
  const districts = service.listDistricts();

  assert.equal(districts.length, 25);
  assert.ok(districts.some((district) => (
    district.name === 'Colombo' &&
    district.cities.includes('Maharagama') &&
    district.cities.includes('Nugegoda')
  )));
});

test('location validation canonicalizes district names and checks optional coordinates', () => {
  const service = createLocationService();
  assert.deepEqual(
    service.validateLocation({
      district: ' colombo ',
      city: '  Kahathuduwa ',
      coordinates: { latitude: 6.78, longitude: 79.98 },
    }),
    {
      district: 'Colombo',
      city: 'Kahathuduwa',
      coordinates: { latitude: 6.78, longitude: 79.98 },
      source: 'MANUAL',
    },
  );
  assert.deepEqual(
    service.validateLocation({ district: 'Kandy', city: 'Peradeniya' }).coordinates,
    null,
  );
});

test('location validation rejects unknown districts, invalid coordinate pairs, and out-of-country points', () => {
  const service = createLocationService();

  assert.throws(
    () => service.validateLocation({ district: 'Unknown', city: 'Somewhere' }),
    (error) => error.status === 400,
  );
  assert.throws(
    () => service.validateLocation({
      district: 'Colombo',
      city: 'Colombo',
      coordinates: { latitude: 6.9 },
    }),
    (error) => error.status === 400,
  );
  assert.throws(
    () => service.validateLocation({
      district: 'Colombo',
      city: 'Colombo',
      coordinates: { latitude: 11, longitude: 79.9 },
    }),
    (error) => error.status === 400,
  );
});
