import { idOf } from '../utils/validators.js';

export function createPaymentRepository(payments) {
  return {
    async insert(doc) {
      const result = await payments.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    findByBookingId(bookingId) {
      return payments.findOne({ bookingId: String(bookingId) });
    },
    findById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return payments.findOne({ _id });
    },
    replaceById(id, doc) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      const replacement = { ...doc };
      delete replacement._id;
      return payments.findOneAndReplace({ _id }, replacement, { returnDocument: 'after' });
    },
    listByCustomer(customerId) {
      return payments.find({ customerId: String(customerId) }).sort({ createdAt: -1 }).toArray();
    },
    listByProvider(providerId) {
      return payments.find({ providerId: String(providerId) }).sort({ createdAt: -1 }).toArray();
    },
  };
}
