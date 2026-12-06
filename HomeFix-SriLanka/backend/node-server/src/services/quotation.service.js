import { randomUUID } from 'node:crypto';
import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { requireFutureDate, requireText } from '../utils/validators.js';
import { publicBooking } from './booking.service.js';
import { isWithinProviderRequestRadius } from './location.service.js';

export function createQuotationService({
  quotationRepository,
  requestRepository,
  providerRepository,
  notificationService,
}) {
  async function submitOrRevise(userId, requestId, body) {
    const now = new Date();
    const request = await requestRepository.findAvailableForQuotation(requestId, now);
    const provider = await providerRepository.findApprovedByUserId(userId);
    if (
      !request ||
      !provider ||
      !provider.categoryIds.includes(request.categoryId) ||
      !isWithinProviderRequestRadius(request.location, provider.location)
    ) {
      throw fail(403, 'This request is not available to your provider profile');
    }

    const priceLkr = Number(body.priceLkr);
    if (!Number.isFinite(priceLkr) || priceLkr < 1) {
      throw fail(400, 'priceLkr must be at least 1');
    }

    const input = {
      priceLkr,
      workScope: requireText(body.workScope, 3000, 'workScope'),
      proposedDateTime: requireFutureDate(body.proposedDateTime, 'proposedDateTime', now),
      notes: String(body.notes || '').slice(0, 1000),
      expiresAt: requireFutureDate(body.expiresAt, 'expiresAt', now),
    };

    const rid = String(request._id);
    const pid = String(provider._id);
    let quotation = await quotationRepository.findByRequestAndProvider(rid, pid);
    if (quotation?.status === 'ACCEPTED') {
      throw fail(409, 'Accepted quotations cannot be changed');
    }

    if (!quotation) {
      try {
        quotation = await quotationRepository.insert({
          requestId: rid,
          providerId: pid,
          customerId: request.customerId,
          ...input,
          status: 'ACTIVE',
          revisions: [],
          createdAt: now,
          updatedAt: now,
        });
      } catch (error) {
        if (error.code === 11000) throw fail(409, 'You already quoted on this request');
        throw error;
      }
    } else {
      quotation.revisions = [
        ...(quotation.revisions || []),
        {
          priceLkr: quotation.priceLkr,
          workScope: quotation.workScope,
          proposedDateTime: quotation.proposedDateTime,
          notes: quotation.notes,
          changedAt: now,
        },
      ];
      Object.assign(quotation, input, { status: 'ACTIVE', updatedAt: now });
      await quotationRepository.replaceById(quotation._id, quotation);
    }

    const quotedRequest = await requestRepository.markQuoted(rid, now);
    if (!quotedRequest) {
      await quotationRepository.withdrawActive(quotation._id, pid);
      throw fail(409, 'This request is no longer available for quotations');
    }
    await notificationService.notify({
      userId: request.customerId,
      type: 'QUOTE_RECEIVED',
      title: 'New quotation received',
      message: 'A provider has submitted a quotation for your service request.',
      referenceType: 'REQUEST',
      referenceId: rid,
    });

    return sid(quotation);
  }

  async function listForRequest(userId, requestId) {
    const request = await requestRepository.findOwnedById(requestId, userId);
    if (!request) throw fail(404, 'Service request not found');

    const list = await quotationRepository.listByRequest(request._id);
    return list.map(sid);
  }

  async function listForProvider(userId) {
    const provider = await providerRepository.findByUserId(userId);
    if (!provider) return [];
    const list = await quotationRepository.listByProvider(provider._id);
    return list.map(sid);
  }

  async function withdraw(userId, quotationId) {
    const provider = await providerRepository.findByUserId(userId);
    const updated = await quotationRepository.withdrawActive(quotationId, provider?._id);
    if (!updated) throw fail(409, 'Quotation cannot be withdrawn');
    return sid(updated);
  }

  async function accept(userId, quotationId) {
    const now = new Date();
    const quotation = await quotationRepository.findValidActiveForCustomer(quotationId, userId, now);
    if (!quotation) throw fail(409, 'Quotation is unavailable or expired');

    const provider = await providerRepository.findApprovedById(quotation.providerId);
    if (!provider) throw fail(409, 'Provider is no longer approved');

    const booking = {
      id: randomUUID(),
      quotationId: String(quotation._id),
      customerId: String(userId),
      providerId: String(provider._id),
      status: 'CONFIRMED',
      history: [
        {
          status: 'CONFIRMED',
          actorId: String(userId),
          reason: 'Quotation accepted',
          changedAt: now,
        },
      ],
      createdAt: now,
      completedAt: null,
    };

    const updatedRequest = await requestRepository.bookAtomically(
      quotation.requestId,
      userId,
      quotation._id,
      booking,
      now,
    );
    if (!updatedRequest) throw fail(409, 'Request is no longer available for booking');

    await quotationRepository.settleActiveAfterAccept(quotation.requestId, quotation._id, now);
    await notificationService.notify({
      userId: provider.userId,
      type: 'QUOTE_ACCEPTED',
      title: 'Quotation accepted',
      message: 'Your quotation was accepted and a booking was created.',
      referenceType: 'BOOKING',
      referenceId: booking.id,
    });
    return publicBooking(updatedRequest);
  }

  return { submitOrRevise, listForRequest, listForProvider, withdraw, accept };
}
