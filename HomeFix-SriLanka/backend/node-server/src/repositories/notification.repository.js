import { idOf } from '../utils/validators.js';

export function createNotificationRepository(notifications) {
  return {
    async insert(doc) {
      const result = await notifications.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    findByIdForUser(id, userId) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return notifications.findOne({ _id, userId: String(userId) });
    },
    markReadForUser(id, userId, now) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return notifications.findOneAndUpdate(
        { _id, userId: String(userId), readAt: null },
        { $set: { readAt: now } },
        { returnDocument: 'after' },
      );
    },
    listForUser(userId, { before = null, limit }) {
      const filter = { userId: String(userId) };
      if (before) {
        filter.$or = [
          { createdAt: { $lt: before.createdAt } },
          { createdAt: before.createdAt, _id: { $lt: before._id } },
        ];
      }
      return notifications
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .toArray();
    },
  };
}
