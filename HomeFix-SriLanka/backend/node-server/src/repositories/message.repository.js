import { idOf } from '../utils/validators.js';

export function createMessageRepository(messages) {
  return {
    async insert(doc) {
      const result = await messages.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    findByIdForBooking(bookingId, messageId) {
      const _id = idOf(messageId);
      if (!_id) return Promise.resolve(null);
      return messages.findOne({ _id, bookingId: String(bookingId) });
    },
    listByBooking(bookingId, { before = null, limit }) {
      const filter = { bookingId: String(bookingId) };
      if (before) {
        filter.$or = [
          { createdAt: { $lt: before.createdAt } },
          { createdAt: before.createdAt, _id: { $lt: before._id } },
        ];
      }
      return messages
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .toArray();
    },
  };
}
