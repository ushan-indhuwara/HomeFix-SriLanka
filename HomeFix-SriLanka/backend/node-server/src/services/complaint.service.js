import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { parseUrls, requireText } from '../utils/validators.js';

const TARGET_TYPES = ['BOOKING', 'REVIEW', 'PROVIDER', 'ACCOUNT'];
const ADMIN_STATUSES = ['INVESTIGATING', 'RESOLVED', 'DISMISSED'];

export function createComplaintService({ complaintRepository, auditRepository }) {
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

  async function listAll() {
    const list = await complaintRepository.listAll();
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

    await auditRepository.record(actorId, `COMPLAINT_${status}`, 'COMPLAINT', existing._id, reason);
    return sid(updated);
  }

  return { createComplaint, listMine, listAll, updateByAdmin };
}
