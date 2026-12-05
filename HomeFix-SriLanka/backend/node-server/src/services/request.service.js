import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { parseUrls, requireFutureDate, requireText } from '../utils/validators.js';

function maskRequestForUnbookedProvider(request) {
  return {
    ...request,
    address: undefined,
    customerId: undefined,
    contactPreference: undefined,
    id: String(request._id),
    _id: undefined,
  };
}

export function createRequestService({
  requestRepository,
  serviceRepository,
  providerRepository,
  quotationRepository,
}) {
  async function createRequest(userId, body) {
    const categoryId = requireText(body.categoryId, 100, 'categoryId');
    if (!(await serviceRepository.findActiveById(categoryId))) {
      throw fail(400, 'Choose an active service category');
    }

    const contactPreference = String(body.contactPreference || 'PHONE').toUpperCase();
    if (!['PHONE', 'EMAIL'].includes(contactPreference)) {
      throw fail(400, 'contactPreference must be PHONE or EMAIL');
    }

    const now = new Date();
    const doc = {
      customerId: String(userId),
      categoryId,
      description: requireText(body.description, 3000, 'description'),
      area: requireText(body.area, 100, 'area'),
      address: requireText(body.address, 300, 'address'),
      contactPreference,
      preferredDateTime: requireFutureDate(body.preferredDateTime, 'preferredDateTime', now),
      photoUrls: parseUrls(body.photoUrls),
      status: 'OPEN',
      acceptedQuotationId: null,
      booking: null,
      createdAt: now,
      updatedAt: now,
    };

    const created = await requestRepository.insert(doc);
    return sid(created);
  }

  async function listMine(userId) {
    const list = await requestRepository.listByCustomer(userId);
    return list.map(sid);
  }

  async function listOpenForProvider(userId) {
    const provider = await providerRepository.findApprovedByUserId(userId);
    if (!provider) throw fail(403, 'Provider profile must be approved first');

    const list = await requestRepository.listOpenMatchingProvider(provider.categoryIds, provider.serviceAreas);
    return list.map(maskRequestForUnbookedProvider);
  }

  async function getById(user, id) {
    const request = await requestRepository.findById(id);
    if (!request) throw fail(404, 'Service request not found');

    if (user.role === 'CUSTOMER' && request.customerId !== String(user._id)) {
      throw fail(403, 'You cannot view this request');
    }

    if (user.role === 'PROVIDER') {
      const provider = await providerRepository.findByUserId(user._id);
      const isBookedProvider = provider && request.booking?.providerId === String(provider._id);
      const isEligibleOpen =
        provider &&
        request.status === 'OPEN' &&
        provider.categoryIds.includes(request.categoryId) &&
        provider.serviceAreas.includes(request.area);

      if (!isBookedProvider && !isEligibleOpen) {
        throw fail(403, 'You cannot view this request');
      }
      if (!isBookedProvider) {
        return maskRequestForUnbookedProvider(request);
      }
    }

    return sid(request);
  }

  async function cancelRequest(userId, id, body) {
    const reason = requireText(body.reason, 500, 'reason');
    const open = await requestRepository.findOpenOwned(id, userId);
    if (!open) throw fail(409, 'Only your open requests can be cancelled');

    await requestRepository.cancelOpen(id, reason);
    await quotationRepository.withdrawActiveByRequest(id);
  }

  return { createRequest, listMine, listOpenForProvider, getById, cancelRequest };
}
