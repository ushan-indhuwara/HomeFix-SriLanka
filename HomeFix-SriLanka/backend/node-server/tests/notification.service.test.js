import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { createNotificationRepository } from '../src/repositories/notification.repository.js';
import { createNotificationService } from '../src/services/notification.service.js';
import { createBookingService } from '../src/services/booking.service.js';
import { createQuotationService } from '../src/services/quotation.service.js';
import { createProviderService } from '../src/services/provider.service.js';
import { createComplaintService } from '../src/services/complaint.service.js';

function createNotificationHarness() {
  const records = [];
  const repository = {
    async insert(doc) {
      const notification = { ...doc, _id: new ObjectId() };
      records.push(notification);
      return notification;
    },
    async findByIdForUser(id, userId) {
      return records.find(
        (notification) =>
          String(notification._id) === String(id) && notification.userId === String(userId),
      ) || null;
    },
    async markReadForUser(id, userId, now) {
      const notification = await this.findByIdForUser(id, userId);
      if (!notification || notification.readAt !== null) return null;
      notification.readAt = now;
      return notification;
    },
    async listForUser(userId, { before, limit }) {
      let list = records.filter((notification) => notification.userId === String(userId));
      if (before) {
        list = list.filter((notification) =>
          notification.createdAt < before.createdAt ||
          (
            notification.createdAt.getTime() === before.createdAt.getTime() &&
            String(notification._id) < String(before._id)
          ),
        );
      }
      return list
        .sort((a, b) => b.createdAt - a.createdAt || String(b._id).localeCompare(String(a._id)))
        .slice(0, limit);
    },
  };
  const service = createNotificationService({ notificationRepository: repository });
  return { service, records, repository };
}

test('notifications are private to each user and read marking is idempotent', async () => {
  const { service, records } = createNotificationHarness();
  await service.notify({
    userId: 'user-1',
    type: 'QUOTE_RECEIVED',
    title: 'New quotation',
    message: 'A quotation arrived.',
    referenceType: 'REQUEST',
    referenceId: 'request-1',
  });
  await service.notify({
    userId: 'user-1',
    type: 'BOOKING_STATUS_CHANGED',
    title: 'Booking updated',
    message: 'Booking is scheduled.',
    referenceType: 'BOOKING',
    referenceId: 'booking-1',
  });
  await service.notify({
    userId: 'user-2',
    type: 'COMPLAINT_OUTCOME',
    title: 'Complaint decision',
    message: 'Your complaint was resolved.',
    referenceType: 'COMPLAINT',
    referenceId: 'complaint-1',
  });

  const page = await service.listMine('user-1', { limit: '1' });
  assert.equal(page.notifications.length, 1);
  assert.equal(page.nextCursor, String(records[1]._id));
  assert.equal(page.notifications[0].userId, 'user-1');

  const read = await service.markRead('user-1', records[0]._id.toString());
  const readAt = read.readAt;
  assert.ok(readAt instanceof Date);
  assert.equal((await service.markRead('user-1', records[0]._id.toString())).readAt, readAt);
  await assert.rejects(
    service.markRead('user-2', records[0]._id.toString()),
    (error) => error.status === 404,
  );
});

test('notification persistence failures are logged without propagating to callers', async () => {
  const logs = [];
  const service = createNotificationService({
    notificationRepository: {
      async insert() { throw new Error('database connection includes private details'); },
    },
    logError: (entry) => logs.push(entry),
  });

  const result = await service.notify({
    userId: 'customer-private-id',
    type: 'BOOKING_STATUS_CHANGED',
    title: 'Booking updated',
    message: 'Booking is scheduled.',
    referenceType: 'BOOKING',
    referenceId: 'booking-private-id',
  });
  assert.equal(result, false);
  assert.equal(logs.length, 1);
  assert.deepEqual(Object.keys(logs[0]).sort(), ['error', 'event', 'timestamp', 'type']);
  assert.equal(JSON.stringify(logs).includes('private'), false);
});

test('booking state changes succeed when notification persistence fails', async () => {
  const logs = [];
  const notificationService = createNotificationService({
    notificationRepository: {
      async insert() { throw new Error('notification storage unavailable'); },
    },
    logError: (entry) => logs.push(entry),
  });
  const request = {
    _id: 'request-doc-1',
    booking: {
      id: 'booking-1',
      customerId: 'customer-1',
      providerId: 'provider-1',
      status: 'CONFIRMED',
      history: [],
    },
  };
  const requestRepository = {
    async findByBookingId() { return request; },
    async updateBookingOptimistic(_requestId, _bookingId, _expected, nextBooking) {
      request.booking = nextBooking;
      return { matchedCount: 1 };
    },
    async findById() { return request; },
  };
  const bookingService = createBookingService({
    requestRepository,
    providerRepository: {
      async findByUserId() { return null; },
      async findById() { return { userId: 'provider-user-1' }; },
    },
    notificationService,
  });

  const booking = await bookingService.updateStatus(
    { _id: 'customer-1', role: 'CUSTOMER' },
    'booking-1',
    { status: 'CANCELLED', reason: 'Customer cancelled' },
  );
  assert.equal(booking.status, 'CANCELLED');
  assert.equal(request.booking.status, 'CANCELLED');
  assert.equal(logs[0].event, 'IN_APP_NOTIFICATION_FAILED');
});

test('provider verification and complaint decisions notify affected users', async () => {
  const { service: notificationService } = createNotificationHarness();
  const providerService = createProviderService({
    providerRepository: {
      async updateVerification(_id, patch) {
        return { _id: 'provider-1', userId: 'provider-user-1', ...patch };
      },
    },
    auditRepository: { async record() {} },
    notificationService,
  });
  await providerService.verifyProvider('admin-1', 'provider-1', {
    status: 'APPROVED',
    reason: 'Documents verified',
  });

  const complaintService = createComplaintService({
    complaintRepository: {
      async findById() {
        return { _id: 'complaint-1', reporterId: 'customer-1', history: [] };
      },
      async updateById(_id, patch) {
        return { _id: 'complaint-1', reporterId: 'customer-1', ...patch };
      },
    },
    auditRepository: { async record() {} },
    notificationService,
  });
  await complaintService.updateByAdmin('admin-1', 'complaint-1', {
    status: 'RESOLVED',
    notes: 'Reviewed evidence',
    outcome: 'Resolved',
  });

  const page = await notificationService.listMine('provider-user-1');
  assert.equal(page.notifications[0].type, 'PROVIDER_VERIFICATION_DECIDED');
  const complaintPage = await notificationService.listMine('customer-1');
  assert.equal(complaintPage.notifications[0].type, 'COMPLAINT_OUTCOME');
});

test('accepting a quotation notifies the assigned provider', async () => {
  const { service: notificationService } = createNotificationHarness();
  const quotation = {
    _id: new ObjectId(),
    requestId: 'request-1',
    providerId: 'provider-1',
    customerId: 'customer-1',
  };
  const provider = {
    _id: 'provider-1',
    userId: 'provider-user-1',
  };
  const requestRepository = {
    async bookAtomically(_requestId, _customerId, _quotationId, booking) {
      return { _id: 'request-doc-1', booking };
    },
  };
  const quotationRepository = {
    async findValidActiveForCustomer() { return quotation; },
    async settleActiveAfterAccept() {},
  };
  const providerRepository = {
    async findApprovedById() { return provider; },
  };
  const service = createQuotationService({
    requestRepository,
    quotationRepository,
    providerRepository,
    notificationService,
  });

  await service.accept('customer-1', String(quotation._id));
  const page = await notificationService.listMine('provider-user-1');
  assert.equal(page.notifications[0].type, 'QUOTE_ACCEPTED');
  assert.equal(page.notifications[0].referenceType, 'BOOKING');
});

test('notification repository confines cursor and read queries to the owner', async () => {
  const calls = [];
  const repository = createNotificationRepository({
    findOne(filter) {
      calls.push(['findOne', filter]);
      return Promise.resolve(null);
    },
    findOneAndUpdate(filter, update, options) {
      calls.push(['findOneAndUpdate', filter, update, options]);
      return Promise.resolve(null);
    },
    find(filter) {
      calls.push(['find', filter]);
      return {
        sort(sort) { calls.push(['sort', sort]); return this; },
        limit(limit) { calls.push(['limit', limit]); return this; },
        async toArray() { return []; },
      };
    },
  });

  await repository.findByIdForUser(new ObjectId().toString(), 'user-1');
  await repository.markReadForUser(new ObjectId().toString(), 'user-1', new Date());
  await repository.listForUser('user-1', { limit: 10 });
  assert.equal(calls[0][1].userId, 'user-1');
  assert.equal(calls[1][1].userId, 'user-1');
  assert.deepEqual(calls[1][1].readAt, null);
  assert.equal(calls[2][1].userId, 'user-1');
});
