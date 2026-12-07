import { ok } from '../utils/http.js';

export function createMarketplaceController({
  requestService,
  quotationService,
  bookingService,
  reviewService,
  complaintService,
}) {
  return {
    async createRequest(req, res) {
      const created = await requestService.createRequest(req.user._id, req.body);
      return ok(res, 'Service request submitted', created, 201);
    },
    async createDraft(req, res) {
      const created = await requestService.createDraft(req.user._id, req.body);
      return ok(res, 'Service request draft saved', created, 201);
    },
    async updateDraft(req, res) {
      const updated = await requestService.updateDraft(req.user._id, req.params.id, req.body);
      return ok(res, 'Service request draft updated', updated);
    },
    async submitDraft(req, res) {
      const submitted = await requestService.submitDraft(req.user._id, req.params.id);
      return ok(res, 'Service request submitted', submitted);
    },
    async listMyRequests(req, res) {
      const list = await requestService.listMine(req.user._id);
      return ok(res, 'Your service requests', list);
    },
    async listProviderRequests(req, res) {
      const list = await requestService.listOpenForProvider(req.user._id);
      return ok(res, 'Available requests in your service areas', list);
    },
    async getRequestById(req, res) {
      const request = await requestService.getById(req.user, req.params.id);
      return ok(res, 'Service request', request);
    },
    async cancelRequest(req, res) {
      await requestService.cancelRequest(req.user._id, req.params.id, req.body);
      return ok(res, 'Service request cancelled');
    },
    async submitQuotation(req, res) {
      const created = await quotationService.submitOrRevise(req.user._id, req.params.id, req.body);
      return ok(res, 'Quotation submitted', created, 201);
    },
    async listRequestQuotations(req, res) {
      const list = await quotationService.listForRequest(req.user._id, req.params.id);
      return ok(res, 'Quotations for your request', list);
    },
    async listProviderQuotations(req, res) {
      const list = await quotationService.listForProvider(req.user._id);
      return ok(res, 'Your quotations', list);
    },
    async withdrawQuotation(req, res) {
      const updated = await quotationService.withdraw(req.user._id, req.params.id);
      return ok(res, 'Quotation withdrawn', updated);
    },
    async acceptQuotation(req, res) {
      const booking = await quotationService.accept(req.user._id, req.params.id);
      return ok(res, 'Booking confirmed', booking, 201);
    },
    async listMyBookings(req, res) {
      const list = await bookingService.listMine(req.user);
      return ok(res, 'Your bookings', list);
    },
    async updateBookingStatus(req, res) {
      const updated = await bookingService.updateStatus(req.user, req.params.id, req.body);
      return ok(res, 'Booking status updated', updated);
    },
    async createReview(req, res) {
      const created = await reviewService.createReview(req.user._id, req.body);
      return ok(res, 'Review submitted', created, 201);
    },
    async listProviderReviews(req, res) {
      const list = await reviewService.listForProvider(req.params.providerId);
      return ok(res, 'Provider reviews', list);
    },
    async createComplaint(req, res) {
      const created = await complaintService.createComplaint(req.user._id, req.body);
      return ok(res, 'Complaint submitted', created, 201);
    },
    async listMyComplaints(req, res) {
      const list = await complaintService.listMine(req.user._id);
      return ok(res, 'Your complaints', list);
    },
  };
}
