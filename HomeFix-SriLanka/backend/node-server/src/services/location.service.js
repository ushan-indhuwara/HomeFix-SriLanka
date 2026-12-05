import { SRI_LANKA_DISTRICTS } from '../constants/sri-lanka-locations.js';
import { fail } from '../utils/errors.js';
import { requireText } from '../utils/validators.js';

const SRI_LANKA_BOUNDS = {
  minLatitude: 5.8,
  maxLatitude: 9.9,
  minLongitude: 79.5,
  maxLongitude: 82.0,
};

function parseCoordinates(value) {
  if (value == null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw fail(400, 'coordinates must include numeric latitude and longitude');
  }

  const { latitude, longitude } = value;
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < SRI_LANKA_BOUNDS.minLatitude ||
    latitude > SRI_LANKA_BOUNDS.maxLatitude ||
    longitude < SRI_LANKA_BOUNDS.minLongitude ||
    longitude > SRI_LANKA_BOUNDS.maxLongitude
  ) {
    throw fail(400, 'coordinates must be within Sri Lanka');
  }
  return { latitude, longitude };
}

export function createLocationService() {
  function listDistricts() {
    return SRI_LANKA_DISTRICTS.map(({ name, cities }) => ({ name, cities: [...cities] }));
  }

  function validateLocation(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw fail(400, 'A location body is required');
    }

    const districtInput = requireText(body.district, 100, 'district');
    const district = SRI_LANKA_DISTRICTS.find(
      (item) => item.name.toLowerCase() === districtInput.toLowerCase(),
    );
    if (!district) throw fail(400, 'Choose a district from the supported Sri Lanka districts');

    return {
      district: district.name,
      city: requireText(body.city, 100, 'city'),
      coordinates: parseCoordinates(body.coordinates),
      source: 'MANUAL',
    };
  }

  return { listDistricts, validateLocation };
}
