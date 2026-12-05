import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';

export function createReviewService({ reviewRepository, requestRepository, providerRepository }) {
  async function createReview(userId, body) {
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw fail(400, 'rating must be an integer from 1 to 5');
    }

    const request = await requestRepository.findCompletedBookingForCustomer(body.bookingId, userId);
    if (!request) throw fail(409, 'Only completed bookings can be reviewed');

    const doc = {
      bookingId: request.booking.id,
      providerId: request.booking.providerId,
      customerId: String(userId),
      rating,
      comment: String(body.comment || '').slice(0, 2000),
      visible: true,
      createdAt: new Date(),
    };

    let created;
    try {
      created = await reviewRepository.insert(doc);
    } catch (error) {
      if (error.code === 11000) throw fail(409, 'This booking already has a review');
      throw error;
    }

    const visibleReviews = await reviewRepository.listVisibleByProvider(created.providerId);
    const avg =
      visibleReviews.length > 0
        ? visibleReviews.reduce((sum, item) => sum + item.rating, 0) / visibleReviews.length
        : 0;
    await providerRepository.updateRatingSummary(created.providerId, avg, visibleReviews.length);

    return sid(created);
  }

  async function listForProvider(providerId) {
    const provider = await providerRepository.findApprovedById(providerId);
    if (!provider) throw fail(404, 'Provider not found');
    const list = await reviewRepository.listVisibleByProvider(provider._id);
    return list.map(sid);
  }

  return { createReview, listForProvider };
}
