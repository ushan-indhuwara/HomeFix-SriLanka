import { fail } from './errors.js';

export function queryText(query, field, max = 120) {
  const value = query[field];
  if (value == null || value === '') return undefined;
  if (typeof value !== 'string') throw fail(400, `${field} must be a string`);
  const text = value.trim();
  if (!text || text.length > max) throw fail(400, `${field} must be 1-${max} characters`);
  return text;
}

export function queryEnum(query, field, values) {
  const text = queryText(query, field, 40);
  if (text == null) return undefined;
  const normalized = text.toUpperCase();
  if (!values.includes(normalized)) {
    throw fail(400, `${field} must be one of ${values.join(', ')}`);
  }
  return normalized;
}

export function queryBoolean(query, field) {
  const text = queryText(query, field, 5);
  if (text == null) return undefined;
  if (text.toLowerCase() === 'true') return true;
  if (text.toLowerCase() === 'false') return false;
  throw fail(400, `${field} must be true or false`);
}

export function queryRating(query, field) {
  const text = queryText(query, field, 1);
  if (text == null) return undefined;
  const rating = Number(text);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw fail(400, `${field} must be an integer from 1 to 5`);
  }
  return rating;
}

export function queryDate(query, field) {
  const text = queryText(query, field, 40);
  if (text == null) return undefined;
  const date = new Date(text);
  if (Number.isNaN(date.valueOf())) throw fail(400, `${field} must be a valid date`);
  return date;
}

export function searchPattern(value) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'i');
}
