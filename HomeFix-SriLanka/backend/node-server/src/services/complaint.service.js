import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { parseUrls, requireText } from '../utils/validators.js';
import { queryEnum, queryText, searchPattern } from '../utils/admin-query.js';

const TARGET_TYPES = ['BOOKING', 'REVIEW', 'PROVIDER', 'ACCOUNT'];
const ADMIN_STATUSES = ['INVESTIGATING', 'RESOLVED', 'DISMISSED'];

export function createComplaintService({ complaintRepository, auditRepository, notificationService }) {
  async function createComplaint(userId, body) {
    const targetType = String(body.targetType || '').toUpperCase();
    if (!TARGET_TYPES.includes(targetType)) {
      throw fail(400, 'Invalid targetType');
    }

    const now = new Date();
    const created = await complaintRepository.insert({
      reporterId: String(userId),
      targetType,
      targetId: requireText(body.targetId, 100, 'targetId'),
      reason: requireText(body.reason, 2000, 'reason'),
      evidenceUrls: parseUrls(body.evidenceUrls),
      status: 'OPEN',
      outcome: null,
      history: [],
      createdAt: now,
      updatedAt: now,
    });
    return sid(created);
  }

  async function listMine(userId) {
    const list = await complaintRepository.listByReporter(userId);
    return list.map(sid);
  }

  async function listAll(query = {}) {
    const filter = {};
    const status = queryEnum(query, 'status', ['OPEN', 'INVESTIGATING', 'RESOLVED', 'DISMISSED']);
    const targetType = queryEnum(query, 'targetType', TARGET_TYPES);
    const search = queryText(query, 'search');
    if (status) filter.status = status;
    if (targetType) filter.targetType = targetType;
    if (search) filter.$or = [
      { reason: searchPattern(search) },
      { outcome: searchPattern(search) },
      { targetId: searchPattern(search) },
      { reporterId: searchPattern(search) },
    ];
    const list = await complaintRepository.searchForAdmin(filter);
    return list.map(sid);
  }

  async function updateByAdmin(actorId, id, body) {
    const status = String(body.status || '').toUpperCase();
    if (!ADMIN_STATUSES.includes(status)) {
      throw fail(400, 'Invalid complaint status');
    }
    const reason = requireText(body.notes, 1000, 'notes');
    const existing = await complaintRepository.findById(id);
    if (!existing) throw fail(404, 'Complaint not found');

    const now = new Date();
    const history = [
      ...(existing.history || []),
      { status, actorId: String(actorId), reason, changedAt: now },
    ];
    const updated = await complaintRepository.updateById(existing._id, {
      status,
      outcome: body.outcome || null,
      history,
      updatedAt: now,
    });
    if (!updated) throw fail(404, 'Complaint not found');

    await auditRepository.record(actorId, `COMPLAINT_${status}`, 'COMPLAINT', existing._id, reason);
    if (['RESOLVED', 'DISMISSED'].includes(status)) {
      await notificationService.notify({
        userId: updated.reporterId,
        type: 'COMPLAINT_OUTCOME',
        title: 'Complaint decision recorded',
        message: status === 'RESOLVED' ? 'Your complaint has been resolved.' : 'Your complaint has been dismissed.',
        referenceType: 'COMPLAINT',
        referenceId: existing._id,
      });
    }
    return sid(updated);
  }

  return { createComplaint, listMine, listAll, updateByAdmin };
}
