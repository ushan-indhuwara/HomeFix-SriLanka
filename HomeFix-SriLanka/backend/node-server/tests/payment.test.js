import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { createPaymentService } from '../src/services/payment.service.js';

function createPaymentHarness() {
  const payments = new Map();
  const request = {
    _id: new ObjectId(),
    booking: {
      id: 'booking-1',
      customerId: 'customer-1',
      providerId: 'provider-1',
      quotationId: new ObjectId().toString(),
      status: 'COMPLETED',
    },
  };
  const notificationService = {
    async notify() { return true; },
    reportFailure() {},
  };
  const service = createPaymentService({
    paymentRepository: {
      async insert(doc) {
        const payment = { ...doc, _id: new ObjectId() };
        payments.set(payment.bookingId, payment);
        return payment;
      },
      async findByBookingId(bookingId) {
        return payments.get(String(bookingId)) || null;
      },
      async findById(id) {
        return [...payments.values()].find((payment) => String(payment._id) === String(id)) || null;
      },
      async replaceById(id, doc) {
        const payment = [...payments.values()].find((item) => String(item._id) === String(id));
        if (!payment) return null;
        Object.assign(payment, doc);
        return payment;
      },
      async listByCustomer(customerId) {
        return [...payments.values()].filter((payment) => payment.customerId === String(customerId));
      },
      async listByProvider(providerId) {
        return [...payments.values()].filter((payment) => payment.providerId === String(providerId));
      },
    },
    requestRepository: {
      async findByBookingId(id) {
        return id === 'booking-1' ? request : null;
      },
    },
    quotationRepository: {
      async findById(id) {
        return id === request.booking.quotationId ? { priceLkr: 12500 } : null;
      },
    },
    providerRepository: {
      async findByUserId(id) {
        return id === 'provider-user' ? { _id: 'provider-1' } : null;
      },
    },
    notificationService,
  });
  return { service, payments };
}

test('payments create, confirm with a receipt, and refund without card fields', async () => {
  const { service, payments } = createPaymentHarness();
  const customer = { _id: 'customer-1', role: 'CUSTOMER' };

  const checkout = await service.createCheckout(customer, 'booking-1', { method: 'CARD' });
  assert.equal(checkout.status, 'PENDING');
  assert.equal(checkout.amountLkr, 12500);
  assert.equal(checkout.currency, 'LKR');
  assert.equal(checkout.card, undefined);
  assert.equal(checkout.cardDetails, undefined);

  const paid = await service.confirm(customer, 'booking-1', {
    providerPaymentId: checkout.providerPaymentId,
    outcome: 'PAID',
  });
  assert.equal(paid.status, 'PAID');
  assert.equal(paid.receipt.receiptNumber.startsWith('HF-'), true);
  assert.equal(payments.get('booking-1').history.length, 2);

  const refunded = await service.refund(customer, 'booking-1', { reason: 'Work cancelled after completion' });
  assert.equal(refunded.status, 'REFUNDED');
  assert.equal(refunded.refund.amountLkr, 12500);
  assert.equal(refunded.history.at(-1).status, 'REFUNDED');
});

test('failed payment outcomes are retained and can be retried with a new checkout', async () => {
  const { service } = createPaymentHarness();
  const customer = { _id: 'customer-1', role: 'CUSTOMER' };
  const checkout = await service.createCheckout(customer, 'booking-1', { method: 'MOBILE_WALLET' });
  const failed = await service.confirm(customer, 'booking-1', {
    providerPaymentId: checkout.providerPaymentId,
    outcome: 'FAILED',
    reason: 'Insufficient funds',
  });
  assert.equal(failed.status, 'FAILED');
  assert.equal(failed.failureReason, 'Insufficient funds');
  const retryCheckout = await service.createCheckout(customer, 'booking-1', { method: 'MOBILE_WALLET' });
  assert.equal(retryCheckout.status, 'PENDING');
  assert.notEqual(retryCheckout.providerPaymentId, checkout.providerPaymentId);
});
