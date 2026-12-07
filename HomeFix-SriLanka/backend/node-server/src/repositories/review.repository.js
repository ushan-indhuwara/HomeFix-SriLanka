import { idOf } from '../utils/validators.js';

export function createReviewRepository(reviews) {
  return {
    async insert(doc) {
      const result = await reviews.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    listVisibleByProvider(providerId) {
      return reviews.find({ providerId: String(providerId), visible: true }).sort({ createdAt: -1 }).toArray();
    },
    searchForAdmin(filter) {
      return reviews.find(filter).sort({ createdAt: -1 }).limit(100).toArray();
    },
    updateVisibility(id, patch) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return reviews.findOneAndUpdate({ _id }, { $set: patch }, { returnDocument: 'after' });
    },
  };
}
