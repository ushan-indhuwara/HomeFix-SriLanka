export function createPasswordResetRepository(passwordResets) {
  return {
    insert(doc) {
      return passwordResets.insertOne(doc);
    },
    consumeValidToken(tokenHash, now = new Date()) {
      return passwordResets.findOneAndUpdate(
        { tokenHash, usedAt: null, expiresAt: { $gt: now } },
        { $set: { usedAt: now } },
        { returnDocument: 'after' },
      );
    },
    deleteByUserId(userId) {
      return passwordResets.deleteMany({ userId: String(userId) });
    },
  };
}
