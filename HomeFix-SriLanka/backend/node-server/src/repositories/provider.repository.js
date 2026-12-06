import { idOf } from '../utils/validators.js';

export function createProviderRepository(providers) {
  return {
    searchApproved(filter, { sortBy = 'rating', direction = -1 } = {}) {
      if (sortBy === 'price') {
        return providers.aggregate([
          { $match: filter },
          {
            $addFields: {
              _sortPriceMissing: {
                $cond: [{ $isNumber: '$indicativePriceFromLkr' }, 0, 1],
              },
            },
          },
          {
            $sort: {
              _sortPriceMissing: 1,
              indicativePriceFromLkr: direction,
              ratingAverage: -1,
              reviewCount: -1,
              businessName: 1,
            },
          },
          { $limit: 100 },
          { $project: { _sortPriceMissing: 0 } },
        ]).toArray();
      }

      const sort = sortBy === 'experience'
        ? { yearsExperience: direction, ratingAverage: -1, reviewCount: -1, businessName: 1 }
        : { ratingAverage: direction, reviewCount: -1, businessName: 1 };
      return providers.find(filter).sort(sort).limit(100).toArray();
    },
    findApprovedById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return providers.findOne({ _id, verificationStatus: 'APPROVED' });
    },
    findById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return providers.findOne({ _id });
    },
    findApprovedByIds(ids) {
      const objectIds = ids.map(idOf).filter(Boolean);
      if (objectIds.length === 0) return Promise.resolve([]);
      return providers.find({ _id: { $in: objectIds }, verificationStatus: 'APPROVED' }).toArray();
    },
    findApprovedWithPortfolioUrl(url) {
      return providers.findOne({ verificationStatus: 'APPROVED', portfolioUrls: String(url) });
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
    searchForAdmin(filter) {
      return providers.find(filter).sort({ createdAt: -1 }).limit(100).toArray();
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
    countPendingVerifications() {
      return providers.countDocuments({ verificationStatus: 'PENDING' });
    },
  };
}
