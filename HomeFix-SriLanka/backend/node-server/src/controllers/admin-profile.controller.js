import { ok } from '../utils/http.js';

export function createAdminProfileController({ adminProfileService }) {
  return {
    async create(req, res) {
      const profile = await adminProfileService.create(req.user._id, req.body);
      return ok(res, 'Admin profile created successfully', profile, 201);
    },
    async getOwn(req, res) {
      const profile = await adminProfileService.getOwn(req.user._id);
      return ok(res, 'Admin profile retrieved successfully', profile);
    },
    async update(req, res) {
      const profile = await adminProfileService.update(req.user._id, req.body);
      return ok(res, 'Admin profile updated successfully', profile);
    },
    async deactivate(req, res) {
      await adminProfileService.deactivate(req.user._id);
      return ok(res, 'Admin profile deactivated successfully');
    },
    async getByAdminId(req, res) {
      const profile = await adminProfileService.getByAdminId(req.params.adminId);
      return ok(res, 'Admin profile retrieved successfully', profile);
    },
  };
}
