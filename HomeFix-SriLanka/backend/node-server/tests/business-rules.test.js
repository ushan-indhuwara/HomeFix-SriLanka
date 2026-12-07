import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { createAuthService } from '../src/services/auth.service.js';
import { publicProvider } from '../src/services/provider.service.js';
import { createBookingService, publicBooking } from '../src/services/booking.service.js';
import { createReviewService } from '../src/services/review.service.js';

const JWT_KEY = Buffer.alloc(32, 9);

test('authService blocks public ADMIN registration and bootstraps admin idempotently', async () => {
  const store = [];
  const userRepository = {
    async findByEmail(email) {
      return store.find((u) => u.email === email) || null;
    },
    async findActiveByEmail(email) {
      return store.find((u) => u.email === email && u.active !== false) || null;
    },
    async insert(doc) {
      const created = { ...doc, _id: `user-${store.length + 1}` };
      store.push(created);
      return created;
    },
  };

  const authService = createAuthService({ userRepository, jwtKey: JWT_KEY, jwtTtlSeconds: 3600 });

  await assert.rejects(
    () => authService.register({ email: 'a@test.lk', password: 'Password123456', role: 'CUSTOMER' }),
    /terms and privacy notice/,
  );

  await assert.rejects(
    () =>
      authService.register({
        email: 'a@test.lk',
        password: 'Password123456',
        role: 'ADMIN',
        termsAccepted: true,
      }),
    /CUSTOMER or PROVIDER only/,
  );

  await assert.rejects(
    () =>
      authService.register({
        email: 'a@test.lk',
        password: 'Password123456',
        role: 'CUSTOMER',
        termsAccepted: true,
        termsVersion: 'v0.9',
      }),
    /termsVersion must be v1\.0/,
  );

  const registered = await authService.register({
    email: 'customer@test.lk',
    password: 'CustomerPassword123',
    role: 'CUSTOMER',
    termsAccepted: true,
    termsVersion: 'v1.0',
  });
  const storedCustomer = store.find((user) => user.email === 'customer@test.lk');
  assert.equal(registered.user.termsVersion, 'v1.0');
  assert.ok(storedCustomer.termsAcceptedAt instanceof Date);
  assert.equal(storedCustomer.termsVersion, 'v1.0');
  assert.equal(await bcrypt.compare('CustomerPassword123', storedCustomer.passwordHash), true);

  const first = await authService.bootstrapAdmin({
    email: 'admin@homefix.lk',
    password: 'AdminPassword1234',
  });
  assert.deepEqual(first, { created: true, email: 'admin@homefix.lk' });
  assert.equal(store.find((user) => user.email === first.email).role, 'ADMIN');

  const second = await authService.bootstrapAdmin({
    email: 'admin@homefix.lk',
    password: 'AdminPassword1234',
  });
  assert.deepEqual(second, { created: false, reason: 'already_exists' });
});

test('publicProvider hides private verification evidence and account ids (NFR-05)', () => {
  const result = publicProvider({
    _id: 'prov-1',
    userId: 'secret-user-id',
    businessName: 'Nimal Electricals',
    verificationStatus: 'APPROVED',
    verificationEvidenceUrls: ['https://private.example/nic.jpg'],
    verificationDecisionReason: 'Verified NIC',
    verifiedBy: 'admin-1',
  });

  assert.equal(result.id, 'prov-1');
  assert.equal(result.businessName, 'Nimal Electricals');
  assert.equal('userId' in result, false);
  assert.equal('verificationEvidenceUrls' in result, false);
  assert.equal('verificationDecisionReason' in result, false);
  assert.equal('verifiedBy' in result, false);
});

test('bookingService enforces valid provider/customer status transitions (BR-05)', async () => {
  const reqDoc = {
    _id: 'req-1',
    categoryId: 'cat-1',
    description: 'Fix breaker',
    area: 'Colombo',
    address: '123 Galle Rd',
    preferredDateTime: new Date('2026-12-10T10:00:00Z'),
    booking: {
      id: 'book-1',
      customerId: 'cust-1',
      providerId: 'prov-1',
      status: 'CONFIRMED',
      history: [],
      createdAt: new Date(),
      completedAt: null,
    },
  };

  const requestRepository = {
    async findByBookingId(id) {
      return id === 'book-1' ? reqDoc : null;
    },
    async findById() {
      return reqDoc;
    },
    async updateBookingOptimistic(_reqId, _bookId, expectedStatus, nextBooking) {
      if (reqDoc.booking.status !== expectedStatus) return { matchedCount: 0 };
      reqDoc.booking = nextBooking;
      return { matchedCount: 1 };
    },
  };
  const providerRepository = {
    async findByUserId(uid) {
      return uid === 'prov-user-1' ? { _id: 'prov-1' } : null;
    },
  };

  const bookingNotifications = [];
  const bookingService = createBookingService({
    requestRepository,
    providerRepository,
    notificationService: {
      async notify(notification) {
        bookingNotifications.push(notification);
        return true;
      },
      reportFailure() {},
    },
  });

  test('publicBooking preserves the nested booking ID', () => {
    const booking = publicBooking({
      _id: 'request-1',
      categoryId: 'plumbing',
      description: 'Repair a leaking pipe',
      area: 'Colombo',
      booking: {
        id: 'booking-uuid-1',
        customerId: 'customer-1',
        providerId: 'provider-1',
        status: 'CONFIRMED',
      },
    });

    assert.equal(booking.id, 'booking-uuid-1');
    assert.equal(booking.requestId, 'request-1');
    assert.equal('_id' in booking, false);
  });

  await assert.rejects(
    () =>
      bookingService.updateStatus(
        { _id: 'cust-1', role: 'CUSTOMER' },
        'book-1',
        { status: 'COMPLETED', reason: 'Skipping steps' },
      ),
    /status change is not allowed/,
  );

  const scheduled = await bookingService.updateStatus(
    { _id: 'prov-user-1', role: 'PROVIDER' },
    'book-1',
    { status: 'SCHEDULED', reason: 'Booked for 10am' },
  );
  assert.equal(scheduled.status, 'SCHEDULED');
  assert.equal(scheduled.history.length, 1);
  assert.equal(bookingNotifications[0].type, 'BOOKING_STATUS_CHANGED');
  assert.equal(bookingNotifications[0].userId, 'cust-1');
});

test('reviewService rejects reviews for incomplete bookings (BR-04)', async () => {
  const reviewService = createReviewService({
    reviewRepository: {},
    requestRepository: { async findCompletedBookingForCustomer() { return null; } },
    providerRepository: {},
  });

  await assert.rejects(
    () => reviewService.createReview('cust-1', { bookingId: 'book-1', rating: 5, comment: 'Great' }),
    /Only completed bookings/,
  );
});
