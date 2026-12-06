import { fail } from '../utils/errors.js';
import { safeUser, sid } from '../utils/http.js';
import { requireText } from '../utils/validators.js';

export function createAdminService({
  userRepository,
  providerRepository,
  requestRepository,
  complaintRepository,
  reviewRepository,
  auditRepository,
}) {
  async function getDashboard() {
    const [userCount, providerCount, requestCount, complaintCount, bookingCount] = await Promise.all([
      userRepository.countAll(),
      providerRepository.countAll(),
      requestRepository.countAll(),
      complaintRepository.countAll(),
      requestRepository.countBooked(),
    ]);
    return { userCount, providerCount, requestCount, bookingCount, complaintCount };
  }

  async function listUsers(search) {
    const list = await userRepository.findForAdmin(search);
    return list.map(safeUser);
  }

  async function listBookings() {
    const list = await requestRepository.listAllBookings();
    return list.map((request) => ({ ...sid(request.booking), requestId: String(request._id), description: request.description, area: request.area, preferredDateTime: request.preferredDateTime }));
  }

  async function updateUser(actorId, id, body) {
    const patch = {};
    if ('active' in body) {
      if (typeof body.active !== 'boolean') throw fail(400, 'active must be boolean');
      patch.active = body.active;
    }
    if ('role' in body) {
      if (!['CUSTOMER', 'PROVIDER', 'ADMIN'].includes(body.role)) throw fail(400, 'Invalid role');
      patch.role = body.role;
    }
    if (!Object.keys(patch).length) throw fail(400, 'No supported fields provided');

    const updated = await userRepository.updateByAdmin(id, patch);
    if (!updated) throw fail(404, 'User not found');

    const reason = requireText(body.reason, 500, 'reason');
    await auditRepository.record(actorId, 'USER_UPDATED', 'USER', updated._id, reason);
    return safeUser(updated);
  }

  async function listReviews() {
    const list = await reviewRepository.listForAdmin();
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

    await auditRepository.record(actorId, 'REVIEW_VISIBILITY_CHANGED', 'REVIEW', updated._id, reason);
    return sid(updated);
  }

  async function listAuditEvents(action) {
    const list = await auditRepository.listRecent(action);
    return list.map(sid);
  }

  return {
    getDashboard,
    listUsers,
    listBookings,
    updateUser,
    listReviews,
    setReviewVisibility,
    listAuditEvents,
  };
}
