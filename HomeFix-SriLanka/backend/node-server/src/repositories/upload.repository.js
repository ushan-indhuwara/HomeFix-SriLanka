import { idOf } from '../utils/validators.js';

export function createUploadRepository(uploads) {
  function findById(id) {
    const _id = idOf(id);
    if (!_id) return Promise.resolve(null);
    return uploads.findOne({ _id });
  }

  return {
    async insert(doc) {
      const result = await uploads.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },
    findByUrl(url) {
      const match = /^\/api\/uploads\/([a-f\d]{24})$/i.exec(String(url));
      return match ? findById(match[1]) : Promise.resolve(null);
    },
    findById,
  };
}
