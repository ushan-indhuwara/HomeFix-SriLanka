import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { requireText } from '../utils/validators.js';

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;
const MAX_MESSAGE_LENGTH = 2000;

export function createMessageService({
  messageRepository,
  requestRepository,
  providerRepository,
}) {
  async function getParticipantBooking(user, bookingId) {
    const request = await requestRepository.findByBookingId(String(bookingId));
    if (!request?.booking) throw fail(404, 'Booking not found');

    const booking = request.booking;
    if (user.role === 'CUSTOMER') {
      if (booking.customerId !== String(user._id)) {
        throw fail(403, 'You are not a participant in this booking');
      }
      return booking;
    }

    if (user.role === 'PROVIDER') {
      const provider = await providerRepository.findByUserId(user._id);
      if (!provider || booking.providerId !== String(provider._id)) {
        throw fail(403, 'You are not a participant in this booking');
      }
      return booking;
    }

    throw fail(403, 'Only the customer and provider can access booking messages');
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

  async function list(user, bookingId, query = {}) {
    await getParticipantBooking(user, bookingId);
    const limit = parsePageSize(query.limit);
    let before = null;
    if (query.before != null) {
      if (typeof query.before !== 'string' || !query.before.trim()) {
        throw fail(400, 'before must be a message id');
      }
      before = await messageRepository.findByIdForBooking(bookingId, query.before);
      if (!before) throw fail(400, 'before must identify a message in this booking');
    }

    const page = await messageRepository.listByBooking(bookingId, { before, limit: limit + 1 });
    const hasMore = page.length > limit;
    const messages = page.slice(0, limit);
    const nextCursor = hasMore ? String(messages[messages.length - 1]._id) : null;
    return {
      messages: messages.reverse().map(sid),
      nextCursor,
    };
  }

  async function send(user, bookingId, body) {
    await getParticipantBooking(user, bookingId);
    const content = requireText(body?.content, MAX_MESSAGE_LENGTH, 'content');
    const message = await messageRepository.insert({
      bookingId: String(bookingId),
      senderId: String(user._id),
      senderRole: user.role,
      content,
      createdAt: new Date(),
    });
    return sid(message);
  }

  return { list, send };
}
