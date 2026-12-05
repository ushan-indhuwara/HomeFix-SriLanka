import { idOf } from '../utils/validators.js';

export function createRequestRepository(requests) {
  return {
    async insert(doc) {
      const result = await requests.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    findById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({ _id });
    },
    findOpenById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({ _id, status: 'OPEN' });
    },
    findOpenOwned(id, customerId) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({ _id, customerId: String(customerId), status: 'OPEN' });
    },
    findOwnedById(id, customerId) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({ _id, customerId: String(customerId) });
    },
    listByCustomer(customerId) {
      return requests.find({ customerId: String(customerId) }).sort({ createdAt: -1 }).toArray();
    },
    listOpenMatchingProvider(categoryIds, serviceAreas) {
      return requests
        .find({
          status: 'OPEN',
          categoryId: { $in: categoryIds },
          area: { $in: serviceAreas },
        })
        .sort({ createdAt: -1 })
        .toArray();
    },
    cancelOpen(id, reason) {
      return requests.updateOne(
        { _id: idOf(id) },
        { $set: { status: 'CLOSED', cancellationReason: reason, updatedAt: new Date() } },
      );
    },
    bookAtomically(requestId, customerId, quotationId, booking, now) {
      const _id = idOf(requestId);
      if (!_id) return Promise.resolve(null);
      return requests.findOneAndUpdate(
        { _id, customerId: String(customerId), status: 'OPEN', booking: null },
        { $set: { status: 'BOOKED', acceptedQuotationId: String(quotationId), booking, updatedAt: now } },
        { returnDocument: 'after' },
      );
    },
    listBookingsForCustomer(customerId) {
      return requests
        .find({ booking: { $ne: null }, 'booking.customerId': String(customerId) })
        .sort({ 'booking.createdAt': -1 })
        .toArray();
    },
    listBookingsForProvider(providerIds) {
      return requests
        .find({ booking: { $ne: null }, 'booking.providerId': { $in: providerIds } })
        .sort({ 'booking.createdAt': -1 })
        .toArray();
    },
    findByBookingId(bookingId) {
      return requests.findOne({ 'booking.id': bookingId });
    },
    findCompletedBookingForCustomer(bookingId, customerId) {
      return requests.findOne({
        'booking.id': String(bookingId),
        'booking.customerId': String(customerId),
        'booking.status': 'COMPLETED',
      });
    },
    updateBookingOptimistic(requestDocId, bookingId, expectedStatus, nextBooking, now) {
      return requests.updateOne(
        { _id: requestDocId, 'booking.id': bookingId, 'booking.status': expectedStatus },
        { $set: { booking: nextBooking, updatedAt: now } },
      );
    },
    countAll() {
      return requests.countDocuments();
    },
    countBooked() {
      return requests.countDocuments({ booking: { $ne: null } });
    },
  };
}
