import { randomUUID } from 'node:crypto';
import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { requireText } from '../utils/validators.js';

const PAYMENT_METHODS = ['CARD', 'MOBILE_WALLET', 'BANK_TRANSFER'];
const TERMINAL_STATUSES = ['PAID', 'REFUNDED'];

export function publicPayment(payment) {
  if (!payment) return payment;
  const publicRecord = sid(payment);
  delete publicRecord.providerSecret;
  delete publicRecord.card;
  delete publicRecord.cardDetails;
  return publicRecord;
}

export function createPaymentService({
  paymentRepository,
  requestRepository,
  quotationRepository,
  providerRepository,
  notificationService,
  paymentProvider = 'SIMULATED',
}) {
  function paymentActorHistory(status, actorId, reason, at) {
    return { status, actorId: String(actorId), reason, changedAt: at };
  }

  async function findAuthorizedBooking(user, bookingId) {
    const request = await requestRepository.findByBookingId(bookingId);
    if (!request?.booking) throw fail(404, 'Booking not found');
    const booking = request.booking;
    const isCustomer = booking.customerId === String(user._id);
    const provider = await providerRepository.findByUserId(user._id);
    const isProvider = Boolean(provider && booking.providerId === String(provider._id));
    if (!isCustomer && !isProvider && user.role !== 'ADMIN') {
      throw fail(403, 'You cannot access payments for this booking');
    }
    return { request, booking, isCustomer, isProvider };
  }

  async function createCheckout(user, bookingId, body) {
    const { request, booking } = await findAuthorizedBooking(user, bookingId);
    if (!booking.customerId || booking.customerId !== String(user._id)) {
      throw fail(403, 'Only the booking customer can start payment');
    }
    if (['CANCELLED', 'DISPUTED'].includes(booking.status)) {
      throw fail(409, 'Payment is not available for this booking');
    }

    const existing = await paymentRepository.findByBookingId(bookingId);
    if (existing && TERMINAL_STATUSES.includes(existing.status)) {
      throw fail(409, 'Payment is already completed or refunded');
    }

    const method = String(body.method || '').toUpperCase();
    if (!PAYMENT_METHODS.includes(method)) {
      throw fail(400, 'method must be CARD, MOBILE_WALLET, or BANK_TRANSFER');
    }

    const quotation = await quotationRepository.findById(booking.quotationId);
    const amountLkr = Number(quotation?.priceLkr);
    if (!Number.isFinite(amountLkr) || amountLkr < 1) {
      throw fail(409, 'The booking amount is unavailable');
    }

    const now = new Date();
    const providerPaymentId = `${paymentProvider}-${randomUUID()}`;
    const payment = existing
      ? {
          ...existing,
          method,
          status: 'PENDING',
          providerPaymentId,
          updatedAt: now,
          history: [
            ...(existing.history || []),
            paymentActorHistory('PENDING', user._id, 'Payment checkout created', now),
          ],
        }
      : {
          id: randomUUID(),
          bookingId: String(bookingId),
          requestId: String(request._id),
          customerId: String(booking.customerId),
          providerId: String(booking.providerId),
          amountLkr,
          currency: 'LKR',
          method,
          provider: paymentProvider,
          providerPaymentId,
          status: 'PENDING',
          receipt: null,
          refund: null,
          history: [paymentActorHistory('PENDING', user._id, 'Payment checkout created', now)],
          createdAt: now,
          updatedAt: now,
        };

    const saved = existing
      ? await paymentRepository.replaceById(String(existing._id), payment)
      : await paymentRepository.insert(payment);

    return publicPayment(saved);
  }

  async function confirm(user, bookingId, body) {
    const { isCustomer } = await findAuthorizedBooking(user, bookingId);
    if (!isCustomer) throw fail(403, 'Only the booking customer can confirm payment');

    const payment = await paymentRepository.findByBookingId(bookingId);
    if (!payment) throw fail(404, 'Payment not found');
    if (payment.status === 'PAID') throw fail(409, 'Payment is already paid');
    if (payment.status === 'REFUNDED') throw fail(409, 'Payment has been refunded');

    const providerPaymentId = requireText(body.providerPaymentId, 200, 'providerPaymentId');
    if (providerPaymentId !== payment.providerPaymentId) {
      throw fail(400, 'providerPaymentId does not match this payment');
    }
    const outcome = String(body.outcome || '').toUpperCase();
    if (!['PAID', 'FAILED'].includes(outcome)) {
      throw fail(400, 'outcome must be PAID or FAILED');
    }

    const now = new Date();
    const receipt = outcome === 'PAID'
      ? {
          receiptNumber: `HF-${randomUUID().slice(0, 8).toUpperCase()}`,
          issuedAt: now,
          downloadPath: `/api/payments/${String(payment._id)}/receipt`,
        }
      : null;
    const reason = String(body.reason || '').slice(0, 500) || (outcome === 'PAID' ? 'Payment confirmed' : 'Payment failed');
    const next = {
      ...payment,
      status: outcome,
      receipt,
      failureReason: outcome === 'FAILED' ? reason : null,
      paidAt: outcome === 'PAID' ? now : null,
      updatedAt: now,
      history: [
        ...(payment.history || []),
        paymentActorHistory(outcome, user._id, reason, now),
      ],
    };
    const saved = await paymentRepository.replaceById(String(payment._id), next);
    try {
      await notificationService.notify({
        userId: payment.customerId,
        type: outcome === 'PAID' ? 'PAYMENT_COMPLETED' : 'PAYMENT_FAILED',
        title: outcome === 'PAID' ? 'Payment received' : 'Payment failed',
        message: outcome === 'PAID'
          ? `Payment of LKR ${payment.amountLkr.toLocaleString()} was received.`
          : 'Your payment could not be completed. Please try again.',
        referenceType: 'PAYMENT',
        referenceId: String(payment._id),
      });
    } catch (error) {
      notificationService.reportFailure(error, 'PAYMENT_STATUS_CHANGED');
    }
    return publicPayment(saved);
  }

  async function refund(user, bookingId, body) {
    const { booking } = await findAuthorizedBooking(user, bookingId);
    if (user.role !== 'ADMIN' && booking.customerId !== String(user._id)) {
      throw fail(403, 'Only the customer or an administrator can request a refund');
    }
    const payment = await paymentRepository.findByBookingId(bookingId);
    if (!payment) throw fail(404, 'Payment not found');
    if (payment.status !== 'PAID') throw fail(409, 'Only paid payments can be refunded');

    const now = new Date();
    const reason = requireText(body.reason, 500, 'reason');
    const next = {
      ...payment,
      status: 'REFUNDED',
      refundedAt: now,
      refund: {
        refundReference: `RF-${randomUUID().slice(0, 8).toUpperCase()}`,
        amountLkr: payment.amountLkr,
        reason,
        initiatedBy: String(user._id),
        processedAt: now,
      },
      updatedAt: now,
      history: [
        ...(payment.history || []),
        paymentActorHistory('REFUNDED', user._id, reason, now),
      ],
    };
    const saved = await paymentRepository.replaceById(String(payment._id), next);
    try {
      await notificationService.notify({
        userId: payment.customerId,
        type: 'PAYMENT_REFUNDED',
        title: 'Payment refunded',
        message: `LKR ${payment.amountLkr.toLocaleString()} was refunded.`,
        referenceType: 'PAYMENT',
        referenceId: String(payment._id),
      });
    } catch (error) {
      notificationService.reportFailure(error, 'PAYMENT_REFUND');
    }
    return publicPayment(saved);
  }

  async function listMine(user) {
    let list;
    if (user.role === 'CUSTOMER') {
      list = await paymentRepository.listByCustomer(user._id);
    } else if (user.role === 'PROVIDER') {
      const provider = await providerRepository.findByUserId(user._id);
      list = provider ? await paymentRepository.listByProvider(provider._id) : [];
    } else {
      throw fail(403, 'Payment history is not available for this account type');
    }
    return list.map(publicPayment);
  }

  async function getForBooking(user, bookingId) {
    await findAuthorizedBooking(user, bookingId);
    const payment = await paymentRepository.findByBookingId(bookingId);
    return publicPayment(payment);
  }

  async function getReceipt(user, paymentId) {
    const payment = await paymentRepository.findById(paymentId);
    if (!payment) throw fail(404, 'Payment not found');
    await findAuthorizedBooking(user, payment.bookingId);
    if (payment.status !== 'PAID' || !payment.receipt) {
      throw fail(409, 'A receipt is available only for paid payments');
    }
    return payment.receipt;
  }

  return { createCheckout, confirm, refund, listMine, getForBooking, getReceipt };
}
