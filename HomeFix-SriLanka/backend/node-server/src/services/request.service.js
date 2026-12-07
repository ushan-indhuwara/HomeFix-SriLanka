import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { parseUrls, requireFutureDate, requireText } from '../utils/validators.js';
import { OPEN_REQUEST_TTL_MS } from '../constants/marketplace.js';
import { isSameDistrict } from './location.service.js';

const draftFields = new Set([
  'categoryId',
  'description',
  'area',
  'address',
  'contactPreference',
  'preferredDateTime',
  'photoUrls',
]);

function maskRequestForUnbookedProvider(request) {
  return {
    ...request,
    address: undefined,
    customerId: undefined,
    contactPreference: undefined,
    location: request.location
      ? { district: request.location.district, city: request.location.city }
      : undefined,
    id: String(request._id),
    _id: undefined,
  };
}

function requireBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw fail(400, 'A request body is required');
  }
}

function optionalText(value, max, field) {
  if (value == null || (typeof value === 'string' && !value.trim())) return null;
  return requireText(value, max, field);
}

export function createRequestService({
  requestRepository,
  serviceRepository,
  providerRepository,
  quotationRepository,
  uploadRepository,
  locationService,
}) {
  async function validatePhotoOwnership(userId, photoUrls) {
    for (const url of photoUrls) {
      if (!url.startsWith('/api/uploads/')) continue;
      const upload = await uploadRepository?.findByUrl(url);
      if (
        !upload ||
        upload.ownerUserId !== String(userId) ||
        upload.purpose !== 'REQUEST_PHOTO'
      ) {
        throw fail(400, 'Request photos must be uploads owned by your account');
      }
    }
  }

  async function validateRequestFields(body, now) {
    const categoryId = requireText(body.categoryId, 100, 'categoryId');
    if (!(await serviceRepository.findActiveById(categoryId))) {
      throw fail(400, 'Choose an active service category');
    }

    const location = body.location == null
      ? null
      : locationService?.validateLocation(body.location);
    if (body.location != null && !location) {
      throw fail(400, 'Map location validation is unavailable');
    }
    const contactPreference = String(body.contactPreference || 'PHONE').toUpperCase();
    if (!['PHONE', 'EMAIL'].includes(contactPreference)) {
      throw fail(400, 'contactPreference must be PHONE or EMAIL');
    }

    const fields = {
      categoryId,
      description: requireText(body.description, 3000, 'description'),
      area: location?.district || locationService?.validateDistrict(body.area) || requireText(body.area, 100, 'area'),
      address: location ? (optionalText(body.address, 300, 'address') || '') : requireText(body.address, 300, 'address'),
      contactPreference,
      preferredDateTime: requireFutureDate(body.preferredDateTime, 'preferredDateTime', now),
      photoUrls: parseUrls(body.photoUrls),
      ...(location ? { location } : {}),
    };
    return fields;
  }

  async function parseDraftPatch(userId, body) {
    requireBody(body);
    for (const key of Object.keys(body)) {
      if (!draftFields.has(key)) throw fail(400, `Draft field ${key} cannot be changed`);
    }

    const patch = {};
    if ('categoryId' in body) {
      patch.categoryId = optionalText(body.categoryId, 100, 'categoryId');
      if (patch.categoryId && !(await serviceRepository.findActiveById(patch.categoryId))) {
        throw fail(400, 'Choose an active service category');
      }
    }
    if ('description' in body) patch.description = optionalText(body.description, 3000, 'description');
    if ('area' in body) patch.area = optionalText(body.area, 100, 'area');
    if ('address' in body) patch.address = optionalText(body.address, 300, 'address');
    if ('contactPreference' in body) {
      const preference = optionalText(body.contactPreference, 10, 'contactPreference');
      const normalized = preference?.toUpperCase() ?? null;
      if (normalized && !['PHONE', 'EMAIL'].includes(normalized)) {
        throw fail(400, 'contactPreference must be PHONE or EMAIL');
      }
      patch.contactPreference = normalized;
    }
    if ('preferredDateTime' in body) {
      patch.preferredDateTime = body.preferredDateTime == null || body.preferredDateTime === ''
        ? null
        : requireFutureDate(body.preferredDateTime, 'preferredDateTime');
    }
    if ('photoUrls' in body) {
      patch.photoUrls = parseUrls(body.photoUrls);
      await validatePhotoOwnership(userId, patch.photoUrls);
    }
    return patch;
  }

  async function createRequest(userId, body) {
    requireBody(body);
    const now = new Date();
    const fields = await validateRequestFields(body, now);
    await validatePhotoOwnership(userId, fields.photoUrls);
    const doc = {
      customerId: String(userId),
      ...fields,
      status: 'OPEN',
      acceptedQuotationId: null,
      booking: null,
      openedAt: now,
      expiresAt: new Date(now.getTime() + OPEN_REQUEST_TTL_MS),
      createdAt: now,
      updatedAt: now,
    };

    const created = await requestRepository.insert(doc);
    return sid(created);
  }

  async function createDraft(userId, body) {
    const patch = await parseDraftPatch(userId, body);
    const now = new Date();
    const doc = {
      customerId: String(userId),
      categoryId: null,
      description: null,
      area: null,
      address: null,
      contactPreference: null,
      preferredDateTime: null,
      photoUrls: [],
      ...patch,
      status: 'DRAFT',
      acceptedQuotationId: null,
      booking: null,
      createdAt: now,
      updatedAt: now,
    };
    return sid(await requestRepository.insert(doc));
  }

  async function updateDraft(userId, id, body) {
    const patch = await parseDraftPatch(userId, body);
    const updated = await requestRepository.updateDraftOwned(id, userId, patch, new Date());
    if (!updated) throw fail(409, 'Only your draft requests can be edited');
    return sid(updated);
  }

  async function submitDraft(userId, id) {
    const draft = await requestRepository.findDraftOwned(id, userId);
    if (!draft) throw fail(404, 'Draft request not found');
    const now = new Date();
    const fields = await validateRequestFields(draft, now);
    await validatePhotoOwnership(userId, fields.photoUrls);
    const updated = await requestRepository.publishDraftOwned(
      id,
      userId,
      {
        ...fields,
        status: 'OPEN',
        openedAt: now,
        expiresAt: new Date(now.getTime() + OPEN_REQUEST_TTL_MS),
        updatedAt: now,
      },
    );
    if (!updated) throw fail(409, 'Draft request is no longer available to submit');
    return sid(updated);
  }

  async function listMine(userId) {
    const list = await requestRepository.listByCustomer(userId);
    return list.map(sid);
  }

  async function listOpenForProvider(userId) {
    const provider = await providerRepository.findApprovedByUserId(userId);
    if (!provider) throw fail(403, 'Provider profile must be approved first');
    if (!provider.location?.district) {
      throw fail(409, 'Set your service district in your provider profile to receive requests');
    }

    const district = locationService?.listDistricts().find((item) => item.name === provider.location.district);
    const districtAliases = [provider.location.district, ...(district?.cities || [])];
    const list = await requestRepository.listOpenMatchingProvider(provider.categoryIds, districtAliases, provider.location.district);
    return list
      .filter((request) => isSameDistrict(request.location || request.area, provider.location))
      .map(maskRequestForUnbookedProvider);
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
      const isEligibleRequest =
        provider &&
        provider.verificationStatus === 'APPROVED' &&
        ['OPEN', 'QUOTED'].includes(request.status) &&
        provider.categoryIds.includes(request.categoryId) &&
        isSameDistrict(request.location || request.area, provider.location);

      if (!isBookedProvider && !isEligibleRequest) {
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
    const cancelled = await requestRepository.cancelAvailableOwned(id, userId, reason, new Date());
    if (!cancelled) throw fail(409, 'Only your open or quoted requests can be cancelled');
    await quotationRepository.withdrawActiveByRequest(id);
  }

  return {
    createRequest,
    createDraft,
    updateDraft,
    submitDraft,
    listMine,
    listOpenForProvider,
    getById,
    cancelRequest,
  };
}
