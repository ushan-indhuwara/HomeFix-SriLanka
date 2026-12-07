import { idOf } from '../utils/validators.js';

export function createUserRepository(users) {
  return {
    findActiveById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return users.findOne({
        _id,
        active: { $ne: false },
        accountStatus: { $nin: ['SUSPENDED', 'DEACTIVATED'] },
      });
    },
    findActiveByEmail(email) {
      return users.findOne({
        email,
        active: { $ne: false },
        accountStatus: { $nin: ['SUSPENDED', 'DEACTIVATED'] },
      });
    },
    findByEmail(email) {
      return users.findOne({ email });
    },
    async insert(userDoc) {
      const result = await users.insertOne(userDoc);
      return { ...userDoc, _id: result.insertedId };
    },
    updateById(id, patch) {
      return users.updateOne({ _id: idOf(id) ?? id }, { $set: patch });
    },
    findForAdmin(search) {
      const filter = search ? { email: { $regex: String(search), $options: 'i' } } : {};
      return users.find(filter, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).limit(100).toArray();
    },
    findByIdForAdmin(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return users.findOne({ _id }, { projection: { passwordHash: 0 } });
    },
    updateByAdmin(id, patch) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return users.findOneAndUpdate(
        { _id },
        { $set: patch },
        { returnDocument: 'after', projection: { passwordHash: 0 } },
      );
    },
    moderateByAdmin(id, patch, event) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return users.findOneAndUpdate(
        {
          _id,
          deletedAt: { $exists: false },
          accountStatus: { $nin: ['DEACTIVATED'] },
        },
        { $set: patch, $push: { moderationHistory: event } },
        { returnDocument: 'after', projection: { passwordHash: 0 } },
      );
    },
    countAll() {
      return users.countDocuments();
    },
    countByRole(role) {
      return users.countDocuments({ role: String(role) });
    },
  };
}
