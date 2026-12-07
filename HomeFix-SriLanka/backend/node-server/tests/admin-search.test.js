import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminService } from '../src/services/admin.service.js';
import { createComplaintService } from '../src/services/complaint.service.js';
import { createProviderService } from '../src/services/provider.service.js';

test('Admin request, booking, review, audit, complaint, and provider searches build safe filters', async () => {
  const filters = {};
  const adminService = createAdminService({
    userRepository: {},
    providerRepository: {
      async searchForAdmin(filter) {
        filters.providers = filter;
        return [];
      },
    },
    requestRepository: {
      async searchForAdmin(filter) {
        filters.requests = filter;
        return [];
      },
      async searchBookingsForAdmin(filter) {
        filters.bookings = filter;
        return [];
      },
    },
    complaintRepository: {
      async searchForAdmin(filter) {
        filters.complaints = filter;
        return [];
      },
    },
    reviewRepository: {
      async searchForAdmin(filter) {
        filters.reviews = filter;
        return [];
      },
    },
    auditRepository: {
      async searchForAdmin(filter) {
        filters.audit = filter;
        return [];
      },
    },
  });
  const providerService = createProviderService({
    providerRepository: {
      async searchForAdmin(filter) {
        filters.providers = filter;
        return [];
      },
    },
  });
  const complaintService = createComplaintService({
    complaintRepository: {
      async searchForAdmin(filter) {
        filters.complaints = filter;
        return [];
      },
    },
  });

  await providerService.listForAdmin({
    status: 'pending',
    search: 'Nimal.*',
    area: 'Colombo.*',
    categoryId: 'category-1',
  });
  assert.equal(filters.providers.verificationStatus, 'PENDING');
  assert.equal(filters.providers.serviceAreas.test('Colombo.*'), true);
  assert.equal(filters.providers.serviceAreas.test('Colombo 05'), false);
  assert.equal(filters.providers.$or[0].businessName.test('Nimal.*'), true);
  assert.equal(filters.providers.$or[0].businessName.test('Nimal Services'), false);

  await adminService.listRequests({
    status: 'open',
    categoryId: 'category-1',
    area: 'Colombo',
    search: 'leak',
  });
  assert.equal(filters.requests.status, 'OPEN');
  assert.equal(filters.requests.categoryId, 'category-1');
  assert.equal(filters.requests.area.test('Colombo 05'), true);
  assert.equal(filters.requests.$or[0].description.test('leak in the tap'), true);

  await adminService.listBookings({ status: 'completed', search: 'booking-1' });
  assert.equal(filters.bookings['booking.status'], 'COMPLETED');
  assert.equal(filters.bookings.$or[0]['booking.id'].test('booking-1'), true);

  await complaintService.listAll({ status: 'investigating', targetType: 'booking', search: 'unfair' });
  assert.equal(filters.complaints.status, 'INVESTIGATING');
  assert.equal(filters.complaints.targetType, 'BOOKING');
  assert.equal(filters.complaints.$or[0].reason.test('unfair charge'), true);

  await adminService.listReviews({ visible: 'false', rating: '2', providerId: 'provider-1' });
  assert.equal(filters.reviews.visible, false);
  assert.equal(filters.reviews.rating, 2);
  assert.equal(filters.reviews.providerId, 'provider-1');

  await adminService.listAuditEvents({
    action: 'USER_',
    actorId: 'admin-1',
    targetType: 'USER',
    from: '2026-01-01T00:00:00Z',
    to: '2026-01-31T23:59:59Z',
  });
  assert.equal(filters.audit.actorId, 'admin-1');
  assert.equal(filters.audit.targetType, 'USER');
  assert.equal(filters.audit.action.test('USER_UPDATED'), true);
  assert.ok(filters.audit.occurredAt.$gte instanceof Date);
  assert.ok(filters.audit.occurredAt.$lte instanceof Date);
});

test('Admin search rejects invalid statuses, booleans, ratings, and date ranges', async () => {
  const adminService = createAdminService({
    userRepository: {},
    providerRepository: {},
    requestRepository: {},
    complaintRepository: {},
    reviewRepository: {},
    auditRepository: {},
  });

  await assert.rejects(() => adminService.listRequests({ status: 'UNKNOWN' }), (error) => error.status === 400);
  await assert.rejects(() => adminService.listReviews({ visible: 'yes' }), (error) => error.status === 400);
  await assert.rejects(() => adminService.listReviews({ rating: '6' }), (error) => error.status === 400);
  await assert.rejects(
    () => adminService.listAuditEvents({ from: '2026-02-01', to: '2026-01-01' }),
    (error) => error.status === 400,
  );
});
