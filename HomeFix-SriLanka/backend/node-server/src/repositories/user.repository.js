import { idOf } from '../utils/validators.js';

export function createUserRepository(users) {
  return {
    findActiveById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return users.findOne({ _id, active: { $ne: false } });
    },
    findActiveByEmail(email) {
      return users.findOne({ email, active: { $ne: false } });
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
    updateByAdmin(id, patch) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return users.findOneAndUpdate(
        { _id },
        { $set: patch },
        { returnDocument: 'after', projection: { passwordHash: 0 } },
      );
    },
    countAll() {
      return users.countDocuments();
    },
  };
}
