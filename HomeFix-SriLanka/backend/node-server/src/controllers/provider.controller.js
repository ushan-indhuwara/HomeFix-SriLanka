import { ok } from '../utils/http.js';

export function createProviderController({ providerService }) {
  return {
    async search(req, res) {
      const list = await providerService.searchApproved(req.query);
      return ok(res, 'Service providers', list);
    },
    async getById(req, res) {
      const provider = await providerService.getApprovedById(req.params.id);
      return ok(res, 'Provider profile', provider);
    },
    async getMyProfile(req, res) {
      const profile = await providerService.getMyProfile(req.user._id);
      return ok(res, 'Your provider profile', profile);
    },
    async createProfile(req, res) {
      const created = await providerService.createProfile(req.user._id, req.body);
      return ok(res, 'Provider profile submitted for review', created, 201);
    },
    async updateProfile(req, res) {
      const updated = await providerService.updateProfile(req.user._id, req.body);
      return ok(res, 'Provider profile updated', updated);
    },
    async listPendingForAdmin(_req, res) {
      const list = await providerService.listPendingForAdmin();
      return ok(res, 'Provider applications', list);
    },
    async verify(req, res) {
      const updated = await providerService.verifyProvider(req.user._id, req.params.id, req.body);
      return ok(res, 'Provider verification updated', updated);
    },
  };
}
