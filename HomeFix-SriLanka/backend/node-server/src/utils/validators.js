import { ObjectId } from 'mongodb';
import { fail } from './errors.js';

export function idOf(value) {
  const str = String(value ?? '');
  return ObjectId.isValid(str) ? new ObjectId(str) : null;
}

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function requireValidEmail(value) {
  const email = normalizeEmail(value);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw fail(400, 'A valid email address is required');
  }
  return email;
}

export function requireText(value, max, field) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw fail(400, `${field} is required and must be at most ${max} characters`);
  }
  return value.trim();
}

export function requireFutureDate(value, field, now = new Date()) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.valueOf()) || date < now) {
    throw fail(400, `${field} must be a valid current or future date`);
  }
  return date;
}

export function parseUrls(value, max = 5) {
  if (value == null) return [];
  const isAllowedUrl = (item) =>
    typeof item === 'string' &&
    (/^https?:\/\//i.test(item) || /^\/api\/uploads\/[a-f\d]{24}$/i.test(item));
  if (
    !Array.isArray(value) ||
    value.length > max ||
    value.some((item) => !isAllowedUrl(item))
  ) {
    throw fail(400, `URLs must be an array of up to ${max} HTTP(S) links or managed upload paths`);
  }
  return value;
}

export function parseStringArray(value, field) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw fail(400, `${field} must be a list`);
  }
  return value.map((item) => item.trim());
}

export function parseSavedLocations(value, max = 10) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > max) {
    throw fail(400, `savedLocations must be an array of at most ${max} locations`);
  }
  return value.map((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw fail(400, `savedLocations[${idx}] must be an object`);
    }
    return {
      label: requireText(item.label, 40, `savedLocations[${idx}].label`),
      area: requireText(item.area, 100, `savedLocations[${idx}].area`),
      address: requireText(item.address, 300, `savedLocations[${idx}].address`),
    };
  });
}
