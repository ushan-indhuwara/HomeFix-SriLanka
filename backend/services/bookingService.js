export const buildStatusHistoryEntry = (userId, status, reason) => ({
  changedBy: userId,
  status,
  reason: reason || '',
  timestamp: new Date(),
})
