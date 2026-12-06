import { ok } from '../utils/http.js';

export function createAdminController({ adminService, complaintService }) {
  return {
    async listComplaints(_req, res) {
      const list = await complaintService.listAll();
      return ok(res, 'Complaints', list);
    },
    async updateComplaint(req, res) {
      const updated = await complaintService.updateByAdmin(req.user._id, req.params.id, req.body);
      return ok(res, 'Complaint updated', updated);
    },
    async getDashboard(_req, res) {
      const data = await adminService.getDashboard();
      return ok(res, 'Admin dashboard', data);
    },
    async listUsers(req, res) {
      const list = await adminService.listUsers(req.query.search);
      return ok(res, 'Users', list);
    },
    async listBookings(_req, res) {
      const list = await adminService.listBookings();
      return ok(res, 'Bookings', list);
    },
    async updateUser(req, res) {
      const updated = await adminService.updateUser(req.user._id, req.params.id, req.body);
      return ok(res, 'User updated', updated);
    },
    async listReviews(_req, res) {
      const list = await adminService.listReviews();
      return ok(res, 'Reviews', list);
    },
    async setReviewVisibility(req, res) {
      const updated = await adminService.setReviewVisibility(req.user._id, req.params.id, req.body);
      return ok(res, 'Review visibility updated', updated);
    },
    async listAuditEvents(req, res) {
      const list = await adminService.listAuditEvents(req.query.action);
      return ok(res, 'Audit events', list);
    },
  };
}
