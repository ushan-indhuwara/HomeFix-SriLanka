import { idOf } from '../utils/validators.js';
import { OPEN_REQUEST_TTL_MS, PROVIDER_REQUEST_RADIUS_KM } from '../constants/marketplace.js';

const QUOTABLE_STATUSES = ['OPEN', 'QUOTED'];

function availableExpiryFilter(now) {
  const legacyCutoff = new Date(now.getTime() - OPEN_REQUEST_TTL_MS);
  return {
    $or: [
      { expiresAt: { $gt: now } },
      { expiresAt: { $exists: false }, createdAt: { $gt: legacyCutoff } },
      { expiresAt: null, createdAt: { $gt: legacyCutoff } },
    ],
  };
}

function dueExpiryFilter(now) {
  const legacyCutoff = new Date(now.getTime() - OPEN_REQUEST_TTL_MS);
  return {
    $or: [
      { expiresAt: { $type: 'date', $lte: now } },
      { expiresAt: { $exists: false }, createdAt: { $lte: legacyCutoff } },
      { expiresAt: null, createdAt: { $lte: legacyCutoff } },
    ],
  };
}

export function createRequestRepository(requests) {
  return {
    async insert(doc) {
      const result = await requests.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    findDraftOwned(id, customerId) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({ _id, customerId: String(customerId), status: 'DRAFT' });
    },
    updateDraftOwned(id, customerId, patch, now) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOneAndUpdate(
        { _id, customerId: String(customerId), status: 'DRAFT' },
        { $set: { ...patch, updatedAt: now } },
        { returnDocument: 'after' },
      );
    },
    publishDraftOwned(id, customerId, fields) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOneAndUpdate(
        { _id, customerId: String(customerId), status: 'DRAFT' },
        { $set: fields },
        { returnDocument: 'after' },
      );
    },
    findById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({ _id });
    },
    findByPhotoUrl(url) {
      return requests.findOne({ photoUrls: String(url) });
    },
    findAvailableForQuotation(id, now = new Date()) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({
        _id,
        status: { $in: QUOTABLE_STATUSES },
        ...availableExpiryFilter(now),
      });
    },
    cancelAvailableOwned(id, customerId, reason, now) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOneAndUpdate(
        {
          _id,
          customerId: String(customerId),
          status: { $in: QUOTABLE_STATUSES },
          booking: null,
          ...availableExpiryFilter(now),
        },
        { $set: { status: 'CANCELLED', cancellationReason: reason, updatedAt: now } },
        { returnDocument: 'after' },
      );
    },
    findOwnedById(id, customerId) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOne({ _id, customerId: String(customerId) });
    },
    listByCustomer(customerId) {
      return requests.find({ customerId: String(customerId) }).sort({ createdAt: -1 }).toArray();
    },
    listOpenMatchingProvider(categoryIds, providerCoordinates, now = new Date()) {
      const latitudeDelta = PROVIDER_REQUEST_RADIUS_KM / 110.574;
      const maxAbsoluteLatitude = Math.min(89, Math.abs(providerCoordinates.latitude) + latitudeDelta);
      const longitudeDelta = PROVIDER_REQUEST_RADIUS_KM / (
        111.32 * Math.max(0.01, Math.cos((maxAbsoluteLatitude * Math.PI) / 180))
      );
      return requests
        .find({
          status: { $in: QUOTABLE_STATUSES },
          categoryId: { $in: categoryIds },
          'location.coordinates.latitude': {
            $gte: providerCoordinates.latitude - latitudeDelta,
            $lte: providerCoordinates.latitude + latitudeDelta,
          },
          'location.coordinates.longitude': {
            $gte: providerCoordinates.longitude - longitudeDelta,
            $lte: providerCoordinates.longitude + longitudeDelta,
          },
          ...availableExpiryFilter(now),
        })
        .sort({ createdAt: -1 })
        .toArray();
    },
    markQuoted(id, now = new Date()) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return requests.findOneAndUpdate(
        { _id, status: { $in: QUOTABLE_STATUSES }, ...availableExpiryFilter(now) },
        { $set: { status: 'QUOTED', updatedAt: now } },
        { returnDocument: 'after' },
      );
    },
    bookAtomically(requestId, customerId, quotationId, booking, now) {
      const _id = idOf(requestId);
      if (!_id) return Promise.resolve(null);
      return requests.findOneAndUpdate(
        {
          _id,
          customerId: String(customerId),
          status: { $in: QUOTABLE_STATUSES },
          booking: null,
          ...availableExpiryFilter(now),
        },
        { $set: { status: 'BOOKED', acceptedQuotationId: String(quotationId), booking, updatedAt: now } },
        { returnDocument: 'after' },
      );
    },
    async expireDue(now = new Date()) {
      const filter = {
        status: { $in: QUOTABLE_STATUSES },
        ...dueExpiryFilter(now),
      };
      const due = await requests.find(filter, { projection: { _id: 1 } }).toArray();
      const result = await requests.updateMany(
        filter,
        { $set: { status: 'EXPIRED', updatedAt: now } },
      );
      return { requestIds: due.map((request) => String(request._id)), modifiedCount: result.modifiedCount };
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
    countCompletedBookings() {
      return requests.countDocuments({ 'booking.status': 'COMPLETED' });
    },
    searchForAdmin(filter) {
      return requests.find(filter).sort({ createdAt: -1 }).limit(100).toArray();
    },
    searchBookingsForAdmin(filter) {
      return requests
        .find({ booking: { $ne: null }, ...filter })
        .sort({ 'booking.createdAt': -1 })
        .limit(100)
        .toArray();
    },
  };
}
