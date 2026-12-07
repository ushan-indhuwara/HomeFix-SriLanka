import { idOf } from '../utils/validators.js';

export function createServiceRepository(services) {
  return {
    listActive() {
      return services.find({ active: true }).sort({ sortOrder: 1, name: 1 }).toArray();
    },
    listAll() {
      return services.find({}).sort({ sortOrder: 1, name: 1 }).toArray();
    },
    findActiveById(id) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return services.findOne({ _id, active: true });
    },
    async insert(doc) {
      const result = await services.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    updateById(id, patch) {
      const _id = idOf(id);
      if (!_id) return Promise.resolve(null);
      return services.findOneAndUpdate({ _id }, { $set: patch }, { returnDocument: 'after' });
    },
  };
}
