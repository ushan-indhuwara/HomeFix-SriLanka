import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';

const TYPES = new Set([
  'QUOTE_RECEIVED',
  'QUOTE_ACCEPTED',
  'BOOKING_STATUS_CHANGED',
  'PROVIDER_VERIFICATION_DECIDED',
  'COMPLAINT_OUTCOME',
]);
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

function errorName(error) {
  return /^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(error?.name || '') ? error.name : 'Error';
}

export function createNotificationService({ notificationRepository, logError }) {
  function reportFailure(error, type) {
    const entry = {
      event: 'IN_APP_NOTIFICATION_FAILED',
      timestamp: new Date().toISOString(),
      type: TYPES.has(type) ? type : 'UNKNOWN',
      error: errorName(error),
    };
    try {
      if (logError) logError(entry);
      else console.error(JSON.stringify(entry));
    } catch {
      console.error(JSON.stringify(entry));
    }
  }

  async function notify({ userId, type, title, message, referenceType, referenceId }) {
    try {
      if (!userId || !TYPES.has(type)) throw new TypeError('Invalid notification event');
      await notificationRepository.insert({
        userId: String(userId),
        type,
        title,
        message,
        referenceType,
        referenceId: String(referenceId),
        createdAt: new Date(),
        readAt: null,
      });
      return true;
    } catch (error) {
      reportFailure(error, type);
      return false;
    }
  }

  function parsePageSize(value) {
    if (value == null || value === '') return DEFAULT_PAGE_SIZE;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
      throw fail(400, 'limit must be an integer from 1 to 100');
    }
    const limit = Number(value);
    if (limit < 1 || limit > MAX_PAGE_SIZE) {
      throw fail(400, 'limit must be an integer from 1 to 100');
    }
    return limit;
  }

  async function listMine(userId, query = {}) {
    const limit = parsePageSize(query.limit);
    let before = null;
    if (query.before != null) {
      if (typeof query.before !== 'string' || !query.before.trim()) {
        throw fail(400, 'before must be a notification id');
      }
      before = await notificationRepository.findByIdForUser(query.before, userId);
      if (!before) throw fail(400, 'before must identify your notification');
    }

    const page = await notificationRepository.listForUser(userId, { before, limit: limit + 1 });
    const hasMore = page.length > limit;
    const notifications = page.slice(0, limit);
    const nextCursor = hasMore ? String(notifications[notifications.length - 1]._id) : null;
    return { notifications: notifications.reverse().map(sid), nextCursor };
  }

  async function markRead(userId, id) {
    const updated = await notificationRepository.markReadForUser(id, userId, new Date());
    if (updated) return sid(updated);
    const existing = await notificationRepository.findByIdForUser(id, userId);
    if (!existing) throw fail(404, 'Notification not found');
    return sid(existing);
  }

  return { notify, reportFailure, listMine, markRead };
}
