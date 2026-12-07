import { SRI_LANKA_DISTRICTS } from '../constants/sri-lanka-locations.js';
import { PROVIDER_REQUEST_RADIUS_KM } from '../constants/marketplace.js';
import { fail } from '../utils/errors.js';
import { requireText } from '../utils/validators.js';

const SRI_LANKA_BOUNDS = {
  minLatitude: 5.8,
  maxLatitude: 9.9,
  minLongitude: 79.5,
  maxLongitude: 82.0,
};

export { PROVIDER_REQUEST_RADIUS_KM };

export function distanceBetweenCoordinatesKm(from, to) {
  if (!from || !to) return Infinity;
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const fromLatitude = radians(from.latitude);
  const toLatitude = radians(to.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function isWithinProviderRequestRadius(requestLocation, providerLocation) {
  return distanceBetweenCoordinatesKm(
    requestLocation?.coordinates,
    providerLocation?.coordinates,
  ) <= PROVIDER_REQUEST_RADIUS_KM;
}

function districtName(value) {
  const input = typeof value === 'string' ? value : value?.district;
  if (typeof input !== 'string' || !input.trim()) return '';
  const normalized = input.trim().toLocaleLowerCase('en');
  const exactDistrict = SRI_LANKA_DISTRICTS.find((item) => item.name.toLocaleLowerCase('en') === normalized);
  if (exactDistrict) return exactDistrict.name.toLocaleLowerCase('en');
  const cityDistrict = SRI_LANKA_DISTRICTS.find((item) => item.cities.some((city) => city.toLocaleLowerCase('en') === normalized));
  return cityDistrict?.name.toLocaleLowerCase('en') || normalized;
}

export function isSameDistrict(requestLocation, providerLocation) {
  const requestDistrict = districtName(requestLocation);
  const providerDistrict = districtName(providerLocation);
  return Boolean(requestDistrict && providerDistrict && requestDistrict === providerDistrict);
}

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

  function validateDistrict(value) {
    const districtInput = requireText(value, 100, 'district');
    const district = SRI_LANKA_DISTRICTS.find(
      (item) => item.name.toLowerCase() === districtInput.toLowerCase(),
    ) || SRI_LANKA_DISTRICTS.find((item) => item.cities.some((city) => city.toLowerCase() === districtInput.toLowerCase()));
    if (!district) throw fail(400, 'Choose a district from the supported Sri Lanka districts');
    return district.name;
  }

  function validateLocation(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw fail(400, 'A location body is required');
    }

    return {
      district: validateDistrict(body.district),
      city: requireText(body.city, 100, 'city'),
      coordinates: parseCoordinates(body.coordinates),
      source: 'MANUAL',
    };
  }

  return { listDistricts, validateDistrict, validateLocation };
}
