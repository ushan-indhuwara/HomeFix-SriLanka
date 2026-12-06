import { ok } from '../utils/http.js';

export function createServiceCategoryController({ serviceCategoryService }) {
  return {
    async listActive(_req, res) {
      const list = await serviceCategoryService.listActive();
      return ok(res, 'Service categories', list);
    },
    async listAll(_req, res) {
      const list = await serviceCategoryService.listAll();
      return ok(res, 'All service categories', list);
    },
    async create(req, res) {
      const created = await serviceCategoryService.create(req.user._id, req.body);
      return ok(res, 'Service category created', created, 201);
    },
    async update(req, res) {
      const updated = await serviceCategoryService.update(req.params.id, req.body);
      return ok(res, 'Service category updated', updated);
    },
    async setActive(req, res) {
      const updated = await serviceCategoryService.setActive(req.params.id, req.body);
      return ok(res, 'Service category status updated', updated);
    },
  };
}
