import { randomUUID } from 'node:crypto';
import { idOf } from '../utils/validators.js';

export function createAdminProfileRepository(users, client) {
  function profileQuery(userId) {
    const _id = idOf(userId);
    return _id ? { _id, role: 'ADMIN', adminProfile: { $exists: true } } : null;
  }

  return {
    findByUserId(userId) {
      const filter = profileQuery(userId);
      if (!filter) return Promise.resolve(null);
      return users.findOne(filter, { projection: { passwordHash: 0 } });
    },
    findByAdminId(adminId) {
      const filter = profileQuery(adminId);
      if (!filter) return Promise.resolve(null);
      return users.findOne(filter, { projection: { passwordHash: 0 } });
    },
    create(userId, input) {
      const _id = idOf(userId);
      if (!_id) return Promise.resolve(null);
      const now = new Date();
      const adminProfile = {
        id: randomUUID(),
        ...input,
        profilePhotoUrl: input.profilePhotoUrl ?? null,
        displayName: input.displayName ?? null,
        jobTitle: input.jobTitle ?? null,
        department: input.department ?? null,
        status: 'ACTIVE',
        createdAt: now,
        updatedAt: now,
      };
      return users.findOneAndUpdate(
        { _id, role: 'ADMIN', adminProfile: { $exists: false } },
        { $set: { adminProfile, updatedAt: now } },
        { returnDocument: 'after', projection: { passwordHash: 0 } },
      );
    },
    update(userId, input) {
      const filter = profileQuery(userId);
      if (!filter) return Promise.resolve(null);
      const now = new Date();
      const patch = { 'adminProfile.updatedAt': now, updatedAt: now };
      for (const [key, value] of Object.entries(input)) {
        patch[`adminProfile.${key}`] = value;
      }
      return users.findOneAndUpdate(
        { ...filter, 'adminProfile.status': 'ACTIVE' },
        { $set: patch },
        { returnDocument: 'after', projection: { passwordHash: 0 } },
      );
    },
    async deactivate(userId) {
      const _id = idOf(userId);
      if (!_id) return 'not-found';

      const session = client.startSession();
      let result = 'not-found';
      try {
        await session.withTransaction(async () => {
          const user = await users.findOne(
            { _id, role: 'ADMIN' },
            { session, projection: { passwordHash: 0 } },
          );
          if (!user?.adminProfile) {
            result = 'not-found';
            return;
          }
          if (user.adminProfile.status === 'DEACTIVATED') {
            result = 'already-deactivated';
            return;
          }

          const activeCount = await users.countDocuments(
            { role: 'ADMIN', 'adminProfile.status': 'ACTIVE' },
            { session },
          );
          if (activeCount <= 1) {
            result = 'last-active-admin';
            return;
          }

          const update = await users.updateOne(
            { _id, role: 'ADMIN', 'adminProfile.status': 'ACTIVE' },
            { $set: { 'adminProfile.status': 'DEACTIVATED', 'adminProfile.updatedAt': new Date() } },
            { session },
          );
          result = update.modifiedCount === 1 ? 'deactivated' : 'already-deactivated';
        });
        return result;
      } finally {
        await session.endSession();
      }
    },
  };
}
