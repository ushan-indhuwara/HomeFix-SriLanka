import { idOf } from '../utils/validators.js';

export function createProviderRepository(providers) {
  return {
    searchApproved(filter) {
      return providers.find(filter).sort({ ratingAverage: -1, reviewCount: -1 }).limit(100).toArray();
    },
    findApprovedById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return providers.findOne({ _id, verificationStatus: 'APPROVED' });
    },
    findApprovedByIds(ids) {
      const objectIds = ids.map(idOf).filter(Boolean);
      if (objectIds.length === 0) return Promise.resolve([]);
      return providers.find({ _id: { $in: objectIds }, verificationStatus: 'APPROVED' }).toArray();
    },
    deactivateByUserId(userId) {
      return providers.updateOne(
        { userId: String(userId) },
        {
          $set: {
            verificationStatus: 'DEACTIVATED',
            verificationEvidenceUrls: [],
            updatedAt: new Date(),
          },
        },
      );
    },
    findApprovedByUserId(userId) {
      return providers.findOne({ userId: String(userId), verificationStatus: 'APPROVED' });
    },
    findByUserId(userId) {
      return providers.findOne({ userId: String(userId) });
    },
    async insert(doc) {
      const result = await providers.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    replaceById(id, doc) {
      return providers.replaceOne({ _id: id }, doc);
    },
    listPendingForAdmin() {
      return providers.find({ verificationStatus: { $ne: 'APPROVED' } }).sort({ createdAt: -1 }).toArray();
    },
    updateVerification(id, patch) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return providers.findOneAndUpdate({ _id }, { $set: patch }, { returnDocument: 'after' });
    },
    updateRatingSummary(id, ratingAverage, reviewCount) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return providers.updateOne({ _id }, { $set: { ratingAverage, reviewCount } });
    },
    countAll() {
      return providers.countDocuments();
    },
  };
}
