export function createAuditRepository(audit) {
  return {
    record(actorId, action, targetType, targetId, reason = null) {
      return audit.insertOne({
        actorId: String(actorId),
        action,
        targetType,
        targetId: String(targetId),
        reason,
        occurredAt: new Date(),
      });
    },
    searchForAdmin(filter) {
      return audit.find(filter).sort({ occurredAt: -1 }).limit(100).toArray();
    },
  };
}
