import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { requireText } from '../utils/validators.js';

export function createServiceCategoryService({ serviceRepository, auditRepository }) {
  async function listActive() {
    const list = await serviceRepository.listActive();
    return list.map(sid);
  }
  async function listAll() {
    const list = await serviceRepository.listAll();
    return list.map(sid);
  }

  async function create(actorId, body) {
    const doc = {
      slug: requireText(body.slug, 80, 'slug').toLowerCase(),
      name: requireText(body.name, 120, 'name'),
      description: String(body.description || '').trim(),
      active: true,
      sortOrder: Number(body.sortOrder || 0),
      createdAt: new Date(),
    };

    try {
      const created = await serviceRepository.insert(doc);
      await auditRepository.record(actorId, 'SERVICE_CREATED', 'SERVICE', created._id);
      return sid(created);
    } catch (error) {
      if (error.code === 11000) {
        throw fail(409, 'That service slug already exists');
      }
      throw error;
    }
  }

  async function update(id, body) {
    const patch = {};
    for (const key of ['slug', 'name', 'description']) {
      if (key in body) {
        patch[key] =
          key === 'description'
            ? String(body[key] || '').trim()
            : requireText(body[key], key === 'slug' ? 80 : 120, key).toLowerCase();
      }
    }
    if ('sortOrder' in body) {
      patch.sortOrder = Number(body.sortOrder);
    }

    const updated = await serviceRepository.updateById(id, patch);
    if (!updated) throw fail(404, 'Service category not found');
    return sid(updated);
  }

  async function setActive(id, body) {
    if (typeof body.active !== 'boolean') {
      throw fail(400, 'Valid service id and active boolean are required');
    }
    const updated = await serviceRepository.updateById(id, { active: body.active });
    if (!updated) throw fail(404, 'Service category not found');
    return sid(updated);
  }

  return { listActive, listAll, create, update, setActive };
}
