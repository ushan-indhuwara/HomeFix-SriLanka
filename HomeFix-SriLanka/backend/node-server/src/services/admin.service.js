import { fail } from '../utils/errors.js';
import { safeUser, sid } from '../utils/http.js';
import { requireText } from '../utils/validators.js';
import { summarizeReviewRatings } from '../utils/review-rating.js';
import {
  queryBoolean,
  queryDate,
  queryEnum,
  queryRating,
  queryText,
  searchPattern,
} from '../utils/admin-query.js';

export function createAdminService({
  userRepository,
  providerRepository,
  requestRepository,
  complaintRepository,
  reviewRepository,
  auditRepository,
}) {
  function adminUser(user) {
    return {
      ...safeUser(user),
      active: user.active !== false,
      moderationHistory: Array.isArray(user.moderationHistory) ? user.moderationHistory : [],
    };
  }

  async function getDashboard() {
    const [
      userCount,
      customerCount,
      providerCount,
      requestCount,
      complaintCount,
      bookingCount,
      completedJobs,
      pendingVerifications,
    ] = await Promise.all([
      userRepository.countAll(),
      userRepository.countByRole('CUSTOMER'),
      providerRepository.countAll(),
      requestRepository.countAll(),
      complaintRepository.countAll(),
      requestRepository.countBooked(),
      requestRepository.countCompletedBookings(),
      providerRepository.countPendingVerifications(),
    ]);
    return {
      userCount,
      customerCount,
      providerCount,
      requestCount,
      bookingCount,
      completedJobs,
      pendingVerifications,
      complaintCount,
    };
  }

  async function listUsers(search) {
    const list = await userRepository.findForAdmin(search);
    return list.map(adminUser);
  }

  async function listBookings() {
    const list = await requestRepository.listAllBookings();
    return list.map((request) => ({ ...sid(request.booking), requestId: String(request._id), description: request.description, area: request.area, preferredDateTime: request.preferredDateTime }));
  }

  async function updateUser(actorId, id, body) {
    const patch = {};
    const hasStatus = 'accountStatus' in body || 'active' in body;
    if ('accountStatus' in body && 'active' in body) {
      throw fail(400, 'Use accountStatus instead of active');
    }

    let status;
    if ('accountStatus' in body) {
      status = String(body.accountStatus).toUpperCase();
    } else if ('active' in body) {
      if (typeof body.active !== 'boolean') throw fail(400, 'active must be boolean');
      status = body.active ? 'ACTIVE' : 'SUSPENDED';
    }
    if (status) {
      if (!['ACTIVE', 'WARNED', 'SUSPENDED'].includes(status)) {
        throw fail(400, 'accountStatus must be ACTIVE, WARNED, or SUSPENDED');
      }
      patch.accountStatus = status;
      patch.active = status !== 'SUSPENDED';
    }
    if ('role' in body) {
      if (!['CUSTOMER', 'PROVIDER', 'ADMIN'].includes(body.role)) throw fail(400, 'Invalid role');
      patch.role = body.role;
    }
    if (!Object.keys(patch).length) throw fail(400, 'No supported fields provided');

    const reason = requireText(body.reason, 500, 'reason');
    let updated;
    if (hasStatus) {
      const existing = await userRepository.findByIdForAdmin(id);
      if (!existing) throw fail(404, 'User not found');
      const existingStatus = existing.accountStatus ||
        (existing.deletedAt ? 'DEACTIVATED' : existing.active === false ? 'SUSPENDED' : 'ACTIVE');
      if (existingStatus === 'DEACTIVATED' || existing.deletedAt) {
        throw fail(409, 'Deactivated accounts cannot be reactivated or moderated');
      }

      const now = new Date();
      updated = await userRepository.moderateByAdmin(id, patch, {
        status,
        reason,
        adminId: String(actorId),
        createdAt: now,
      });
      if (!updated) throw fail(409, 'Account is no longer available for moderation');
    } else {
      updated = await userRepository.updateByAdmin(id, patch);
      if (!updated) throw fail(404, 'User not found');
    }

    await auditRepository.record(
      actorId,
      hasStatus ? 'USER_ACCOUNT_STATUS_CHANGED' : 'USER_UPDATED',
      'USER',
      updated._id,
      reason,
    );
    return adminUser(updated);
  }

  async function listRequests(query = {}) {
    const filter = {};
    const status = queryEnum(query, 'status', ['DRAFT', 'OPEN', 'QUOTED', 'BOOKED', 'CANCELLED', 'EXPIRED']);
    const categoryId = queryText(query, 'categoryId', 100);
    const area = queryText(query, 'area', 100);
    const search = queryText(query, 'search');
    if (status) filter.status = status;
    if (categoryId) filter.categoryId = categoryId;
    if (area) filter.area = searchPattern(area);
    if (search) filter.$or = [
      { description: searchPattern(search) },
      { area: searchPattern(search) },
      { address: searchPattern(search) },
      { customerId: searchPattern(search) },
    ];
    return (await requestRepository.searchForAdmin(filter)).map(sid);
  }

  async function listBookings(query = {}) {
    const filter = {};
    const status = queryEnum(query, 'status', [
      'CONFIRMED',
      'SCHEDULED',
      'IN_PROGRESS',
      'AWAITING_CUSTOMER_CONFIRMATION',
      'COMPLETED',
      'CANCELLED',
      'DISPUTED',
    ]);
    const search = queryText(query, 'search');
    if (status) filter['booking.status'] = status;
    if (search) filter.$or = [
      { 'booking.id': searchPattern(search) },
      { 'booking.customerId': searchPattern(search) },
      { 'booking.providerId': searchPattern(search) },
      { description: searchPattern(search) },
      { area: searchPattern(search) },
    ];
    return (await requestRepository.searchBookingsForAdmin(filter)).map(sid);
  }

  async function listReviews(query = {}) {
    const filter = {};
    const visible = queryBoolean(query, 'visible');
    const rating = queryRating(query, 'rating');
    const providerId = queryText(query, 'providerId', 100);
    const search = queryText(query, 'search');
    if (visible !== undefined) filter.visible = visible;
    if (rating !== undefined) filter.rating = rating;
    if (providerId) filter.providerId = providerId;
    if (search) filter.$or = [
      { comment: searchPattern(search) },
      { customerId: searchPattern(search) },
      { providerId: searchPattern(search) },
    ];
    const list = await reviewRepository.searchForAdmin(filter);
    return list.map(sid);
  }

  async function setReviewVisibility(actorId, id, body) {
    if (typeof body.visible !== 'boolean') throw fail(400, 'visible must be boolean');
    const reason = requireText(body.reason, 500, 'reason');

    const updated = await reviewRepository.updateVisibility(id, {
      visible: body.visible,
      moderatedBy: String(actorId),
      moderationReason: reason,
      moderatedAt: new Date(),
    });
    if (!updated) throw fail(404, 'Review not found');

    const visibleReviews = await reviewRepository.listVisibleByProvider(updated.providerId);
    const { ratingAverage, reviewCount } = summarizeReviewRatings(visibleReviews);
    await providerRepository.updateRatingSummary(updated.providerId, ratingAverage, reviewCount);
    await auditRepository.record(actorId, 'REVIEW_VISIBILITY_CHANGED', 'REVIEW', updated._id, reason);
    return sid(updated);
  }

  async function listAuditEvents(query = {}) {
    const filter = {};
    const action = queryText(query, 'action', 100);
    const actorId = queryText(query, 'actorId', 100);
    const targetType = queryEnum(query, 'targetType', ['BOOKING', 'REVIEW', 'PROVIDER', 'ACCOUNT', 'USER', 'COMPLAINT']);
    const search = queryText(query, 'search');
    const from = queryDate(query, 'from');
    const to = queryDate(query, 'to');
    if (from && to && from > to) throw fail(400, 'from must not be after to');
    if (action) filter.action = searchPattern(action);
    if (actorId) filter.actorId = actorId;
    if (targetType) filter.targetType = targetType;
    if (search) filter.$or = [
      { reason: searchPattern(search) },
      { targetId: searchPattern(search) },
      { action: searchPattern(search) },
    ];
    if (from || to) {
      filter.occurredAt = {
        ...(from ? { $gte: from } : {}),
        ...(to ? { $lte: to } : {}),
      };
    }
    const list = await auditRepository.searchForAdmin(filter);
    return list.map(sid);
  }

  return {
    getDashboard,
    listRequests,
    listBookings,
    listUsers,
    listBookings,
    updateUser,
    listReviews,
    setReviewVisibility,
    listAuditEvents,
  };
}
