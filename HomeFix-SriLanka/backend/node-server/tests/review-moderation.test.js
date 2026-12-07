import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminService } from '../src/services/admin.service.js';

test('hiding and restoring a review recalculates the provider rating from visible reviews', async () => {
  const reviews = [
    { _id: 'review-1', providerId: 'provider-1', rating: 5, visible: true },
    { _id: 'review-2', providerId: 'provider-1', rating: 1, visible: true },
  ];
  const provider = { ratingAverage: 3, reviewCount: 2 };
  const adminService = createAdminService({
    userRepository: {},
    providerRepository: {
      async updateRatingSummary(_providerId, ratingAverage, reviewCount) {
        Object.assign(provider, { ratingAverage, reviewCount });
      },
    },
    requestRepository: {},
    complaintRepository: {},
    reviewRepository: {
      async updateVisibility(id, patch) {
        const review = reviews.find((item) => item._id === id);
        if (!review) return null;
        Object.assign(review, patch);
        return review;
      },
      async listVisibleByProvider(providerId) {
        return reviews.filter((review) => review.providerId === String(providerId) && review.visible);
      },
    },
    auditRepository: { async record() {} },
  });

  await adminService.setReviewVisibility('admin-1', 'review-1', {
    visible: false,
    reason: 'Inappropriate content',
  });
  assert.deepEqual(provider, { ratingAverage: 1, reviewCount: 1 });

  await adminService.setReviewVisibility('admin-1', 'review-1', {
    visible: true,
    reason: 'Appeal accepted',
  });
  assert.deepEqual(provider, { ratingAverage: 3, reviewCount: 2 });
});

test('hiding the final visible review resets the provider rating summary', async () => {
  const review = { _id: 'review-1', providerId: 'provider-1', rating: 4, visible: true };
  let summary = { ratingAverage: 4, reviewCount: 1 };
  const adminService = createAdminService({
    userRepository: {},
    providerRepository: {
      async updateRatingSummary(_providerId, ratingAverage, reviewCount) {
        summary = { ratingAverage, reviewCount };
      },
    },
    requestRepository: {},
    complaintRepository: {},
    reviewRepository: {
      async updateVisibility(_id, patch) {
        Object.assign(review, patch);
        return review;
      },
      async listVisibleByProvider() {
        return review.visible ? [review] : [];
      },
    },
    auditRepository: { async record() {} },
  });

  await adminService.setReviewVisibility('admin-1', 'review-1', {
    visible: false,
    reason: 'Policy violation',
  });
  assert.deepEqual(summary, { ratingAverage: 0, reviewCount: 0 });
});
