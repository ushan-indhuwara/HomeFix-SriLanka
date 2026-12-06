import { idOf } from '../utils/validators.js';

export function createComplaintRepository(complaints) {
  return {
    async insert(doc) {
      const result = await complaints.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    listByReporter(reporterId) {
      return complaints.find({ reporterId: String(reporterId) }).sort({ createdAt: -1 }).toArray();
    },
    searchForAdmin(filter) {
      return complaints.find(filter).sort({ createdAt: -1 }).limit(100).toArray();
    },
    findById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return complaints.findOne({ _id });
    },
    updateById(id, patch) {
      return complaints.findOneAndUpdate({ _id: id }, { $set: patch }, { returnDocument: 'after' });
    },
    countAll() {
      return complaints.countDocuments();
    },
  };
}
