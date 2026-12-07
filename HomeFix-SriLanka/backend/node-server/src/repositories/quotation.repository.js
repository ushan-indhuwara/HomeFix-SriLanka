import { idOf } from '../utils/validators.js';

export function createQuotationRepository(quotations) {
  return {
    findById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return quotations.findOne({ _id });
    },
    findByRequestAndProvider(requestId, providerId) {
      return quotations.findOne({ requestId: String(requestId), providerId: String(providerId) });
    },
    async insert(doc) {
      const result = await quotations.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    replaceById(id, doc) {
      return quotations.replaceOne({ _id: id }, doc);
    },
    listByRequest(requestId) {
      return quotations.find({ requestId: String(requestId) }).sort({ createdAt: -1 }).toArray();
    },
    listByProvider(providerId) {
      return quotations.find({ providerId: String(providerId) }).sort({ createdAt: -1 }).toArray();
    },
    withdrawActive(quotationId, providerId) {
      const _id = idOf(quotationId);
      if (!_id) return Promise.resolve(null);
      return quotations.findOneAndUpdate(
        { _id, providerId: String(providerId), status: 'ACTIVE' },
        { $set: { status: 'WITHDRAWN', updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
    },
    withdrawActiveByRequest(requestId) {
      return quotations.updateMany(
        { requestId: String(requestId), status: 'ACTIVE' },
        { $set: { status: 'WITHDRAWN', updatedAt: new Date() } },
      );
    },
    expireDue(now = new Date()) {
      return quotations.updateMany(
        { status: 'ACTIVE', expiresAt: { $lte: now } },
        { $set: { status: 'EXPIRED', updatedAt: now } },
      );
    },
    expireActiveForRequests(requestIds, now = new Date()) {
      if (!requestIds.length) return Promise.resolve({ modifiedCount: 0 });
      return quotations.updateMany(
        { requestId: { $in: requestIds.map(String) }, status: 'ACTIVE' },
        { $set: { status: 'EXPIRED', updatedAt: now } },
      );
    },
    findValidActiveForCustomer(quotationId, customerId, now = new Date()) {
      const _id = idOf(quotationId);
      if (!_id) return Promise.resolve(null);
      return quotations.findOne({
        _id,
        customerId: String(customerId),
        status: 'ACTIVE',
        expiresAt: { $gt: now },
      });
    },
    settleActiveAfterAccept(requestId, acceptedObjectId, now = new Date()) {
      return quotations.updateMany(
        { requestId: String(requestId), status: 'ACTIVE' },
        [
          {
            $set: {
              status: { $cond: [{ $eq: ['$_id', acceptedObjectId] }, 'ACCEPTED', 'DECLINED'] },
              updatedAt: now,
            },
          },
        ],
      );
    },
  };
}
