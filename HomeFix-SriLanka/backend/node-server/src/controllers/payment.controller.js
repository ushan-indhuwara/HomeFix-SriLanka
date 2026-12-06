import { ok } from '../utils/http.js';

export function createPaymentController({ paymentService }) {
  return {
    async listMine(req, res) {
      return ok(res, 'Your payment history', await paymentService.listMine(req.user));
    },
    async getForBooking(req, res) {
      return ok(res, 'Payment status', await paymentService.getForBooking(req.user, req.params.bookingId));
    },
    async createCheckout(req, res) {
      const payment = await paymentService.createCheckout(req.user, req.params.bookingId, req.body);
      return ok(res, 'Payment checkout created', payment, 201);
    },
    async confirm(req, res) {
      const payment = await paymentService.confirm(req.user, req.params.bookingId, req.body);
      return ok(res, 'Payment result recorded', payment);
    },
    async refund(req, res) {
      const payment = await paymentService.refund(req.user, req.params.bookingId, req.body);
      return ok(res, 'Payment refunded', payment);
    },
    async getReceipt(req, res) {
      const receipt = await paymentService.getReceipt(req.user, req.params.id);
      return ok(res, 'Payment receipt', receipt);
    },
  };
}
