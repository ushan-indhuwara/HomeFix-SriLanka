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
    listRecent(action) {
      const filter = action ? { action: String(action) } : {};
      return audit.find(filter).sort({ occurredAt: -1 }).limit(200).toArray();
    },
  };
}
