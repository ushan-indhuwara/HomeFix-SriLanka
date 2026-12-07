import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { createRequestService } from '../src/services/request.service.js';
import { createQuotationService } from '../src/services/quotation.service.js';
import { createMarketplaceExpiryService } from '../src/services/marketplace-expiry.service.js';
import { createRequestRepository } from '../src/repositories/request.repository.js';
import { createQuotationRepository } from '../src/repositories/quotation.repository.js';
import { OPEN_REQUEST_TTL_MS } from '../src/constants/marketplace.js';
import { createLocationService } from '../src/services/location.service.js';

function createRequestServiceHarness() {
  const requests = new Map();
  const withdrawnRequests = [];
  const service = createRequestService({
    requestRepository: {
      async insert(doc) {
        const request = { ...doc, _id: new ObjectId() };
        requests.set(String(request._id), request);
        return request;
      },
      async findDraftOwned(id, customerId) {
        const request = requests.get(String(id));
        return request?.customerId === String(customerId) && request.status === 'DRAFT' ? request : null;
      },
      async updateDraftOwned(id, customerId, patch, now) {
        const request = await this.findDraftOwned(id, customerId);
        if (!request) return null;
        Object.assign(request, patch, { updatedAt: now });
        return request;
      },
      async publishDraftOwned(id, customerId, patch) {
        const request = await this.findDraftOwned(id, customerId);
        if (!request) return null;
        Object.assign(request, patch);
        return request;
      },
      async cancelAvailableOwned(id, customerId, reason, now) {
        const request = requests.get(String(id));
        if (
          !request ||
          request.customerId !== String(customerId) ||
          !['OPEN', 'QUOTED'].includes(request.status)
        ) return null;
        Object.assign(request, { status: 'CANCELLED', cancellationReason: reason, updatedAt: now });
        return request;
      },
      async listByCustomer(customerId) {
        return [...requests.values()].filter((request) => request.customerId === String(customerId));
      },
    },
    serviceRepository: {
      async findActiveById(id) {
        return id === 'active-category' ? { _id: id } : null;
      },
    },
    providerRepository: {},
    quotationRepository: {
      async withdrawActiveByRequest(id) {
        withdrawnRequests.push(id);
      },
    },
    locationService: createLocationService(),
    uploadRepository: {
      async findByUrl(url) {
        return uploads.get(url) || null;
      },
    },
  });
  const uploads = new Map();
  return { service, requests, withdrawnRequests, uploads };
}

test('customers can save incomplete drafts, edit them, then submit into OPEN with expiry', async () => {
  const { service, requests } = createRequestServiceHarness();
  const draft = await service.createDraft('customer-1', {});
  assert.equal(draft.status, 'DRAFT');

  await assert.rejects(
    service.submitDraft('customer-1', draft.id),
    (error) => error.status === 400,
  );

  const preferredDateTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await service.updateDraft('customer-1', draft.id, {
    categoryId: 'active-category',
    description: 'Repair a leaking kitchen tap',
    area: 'Colombo',
    address: '42 Park Road',
    contactPreference: 'phone',
    preferredDateTime,
    photoUrls: ['https://example.test/tap.jpg'],
  });

  const submitted = await service.submitDraft('customer-1', draft.id);
  assert.equal(submitted.status, 'OPEN');
  assert.equal(submitted.contactPreference, 'PHONE');
  assert.equal(submitted.expiresAt.getTime() - submitted.openedAt.getTime(), OPEN_REQUEST_TTL_MS);
  assert.equal(requests.get(draft.id).status, 'OPEN');

  await assert.rejects(
    service.updateDraft('customer-1', draft.id, { description: 'No longer editable' }),
    (error) => error.status === 409,
  );
});

test('approved providers can see matching open requests without customer private details', async () => {
  const request = {
    _id: new ObjectId(),
    customerId: 'customer-1',
    categoryId: 'active-category',
    description: 'Repair the kitchen tap',
    area: 'Colombo',
    address: '42 Park Road',
    contactPreference: 'PHONE',
    preferredDateTime: new Date(Date.now() + 60 * 60 * 1000),
    photoUrls: ['/api/uploads/photo-id'],
    location: {
      district: 'Colombo',
      city: 'Maharagama',
      coordinates: { latitude: 6.84, longitude: 79.93 },
      source: 'MANUAL',
    },
    status: 'OPEN',
    booking: null,
    createdAt: new Date(),
  };
  const provider = {
    _id: new ObjectId(),
    categoryIds: ['active-category'],
    serviceAreas: ['Colombo 05'],
    verificationStatus: 'APPROVED',
    location: { district: 'Colombo', city: 'Nugegoda', coordinates: { latitude: 6.84, longitude: 79.93 } },
  };
  const outsideRadius = {
    ...request,
    _id: new ObjectId(),
    area: 'Kandy',
    description: 'Repair a heater in Kandy',
    location: { district: 'Kandy', city: 'Kandy', coordinates: { latitude: 7.29, longitude: 80.63 }, source: 'MANUAL' },
  };
  const service = createRequestService({
    requestRepository: {
      async listOpenMatchingProvider(categoryIds, providerAreas, providerDistrict) {
        assert.deepEqual(categoryIds, provider.categoryIds);
        assert.ok(providerAreas.includes(provider.location.district));
        assert.equal(providerDistrict, provider.location.district);
        return [request, outsideRadius].filter((row) => (
          categoryIds.includes(row.categoryId) &&
          (providerAreas.includes(row.area) || row.location?.district === providerDistrict)
        ));
      },
    },
    serviceRepository: {},
    providerRepository: {
      async findApprovedByUserId(userId) {
        return userId === 'provider-user' ? provider : null;
      },
    },
    quotationRepository: {},
    uploadRepository: {},
  });

  const visible = await service.listOpenForProvider('provider-user');
  assert.equal(visible.length, 1);
  assert.equal(visible[0].id, String(request._id));
  assert.equal(visible[0].description, request.description);
  assert.equal(visible[0].address, undefined);
  assert.equal(visible[0].customerId, undefined);
  assert.deepEqual(visible[0].photoUrls, ['/api/uploads/photo-id']);
  assert.deepEqual(visible[0].location, { district: 'Colombo', city: 'Maharagama' });
  await assert.rejects(
    service.listOpenForProvider('unapproved-provider'),
    (error) => error.status === 403,
  );
});

test('customers can create district-based requests with a validated map point and no typed street address', async () => {
  const { service, requests } = createRequestServiceHarness();
  const preferredDateTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const created = await service.createRequest('customer-1', {
    categoryId: 'active-category',
    description: 'Repair a leaking kitchen tap',
    area: 'Incorrect free-text area',
    address: '',
    preferredDateTime,
    location: {
      district: 'colombo',
      city: 'Maharagama',
      coordinates: { latitude: 6.84, longitude: 79.93 },
    },
  });
  const saved = requests.get(created.id);

  assert.equal(saved.area, 'Colombo');
  assert.equal(saved.address, '');
  assert.deepEqual(saved.location, {
    district: 'Colombo',
    city: 'Maharagama',
    coordinates: { latitude: 6.84, longitude: 79.93 },
    source: 'MANUAL',
  });
});

test('draft request photos must be owned uploads with the request-photo purpose', async () => {
  const { service, uploads } = createRequestServiceHarness();
  const url = `/api/uploads/${new ObjectId()}`;
  uploads.set(url, {
    ownerUserId: 'customer-1',
    purpose: 'REQUEST_PHOTO',
  });

  const draft = await service.createDraft('customer-1', { photoUrls: [url] });
  assert.deepEqual(draft.photoUrls, [url]);

  await assert.rejects(
    service.createDraft('customer-2', { photoUrls: [url] }),
    (error) => error.status === 400,
  );

  uploads.get(url).purpose = 'VERIFICATION_EVIDENCE';
  await assert.rejects(
    service.createDraft('customer-1', { photoUrls: [url] }),
    (error) => error.status === 400,
  );
});

test('quoted requests can be cancelled and active quotations are withdrawn', async () => {
  const { service, requests, withdrawnRequests } = createRequestServiceHarness();
  const created = await service.createRequest('customer-1', {
    categoryId: 'active-category',
    description: 'Repair a leaking kitchen tap',
    area: 'Colombo',
    address: '42 Park Road',
    preferredDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  });
  const request = requests.get(created.id);
  request.status = 'QUOTED';

  await service.cancelRequest('customer-1', created.id, { reason: 'No longer needed' });
  assert.equal(request.status, 'CANCELLED');
  assert.deepEqual(withdrawnRequests, [created.id]);
});

test('the first valid quotation advances an open request to QUOTED', async () => {
  const request = {
    _id: new ObjectId(),
    customerId: 'customer-1',
    categoryId: 'active-category',
    area: 'Colombo 05',
    location: { district: 'Colombo', city: 'Nugegoda', coordinates: { latitude: 6.84, longitude: 79.93 } },
    status: 'OPEN',
  };
  const provider = {
    _id: new ObjectId(),
    categoryIds: ['active-category'],
    serviceAreas: ['Colombo 05'],
    location: { district: 'Colombo', city: 'Nugegoda', coordinates: { latitude: 6.84, longitude: 79.93 } },
  };
  let insertedQuotation;
  const notifications = [];
  const service = createQuotationService({
    requestRepository: {
      async findAvailableForQuotation(id) {
        assert.equal(id, String(request._id));
        return request;
      },
      async markQuoted(id) {
        assert.equal(id, String(request._id));
        request.status = 'QUOTED';
        return request;
      },
    },
    providerRepository: {
      async findApprovedByUserId() { return provider; },
    },
    notificationService: {
      async notify(notification) {
        notifications.push(notification);
        return true;
      },
    },
    quotationRepository: {
      async findByRequestAndProvider() { return null; },
      async insert(doc) {
        insertedQuotation = { ...doc, _id: new ObjectId() };
        return insertedQuotation;
      },
      async withdrawActive() {
        assert.fail('A valid request quotation should not be withdrawn');
      },
    },
  });

  await service.submitOrRevise('provider-user', String(request._id), {
    priceLkr: 12500,
    workScope: 'Replace the kitchen tap',
    proposedDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
  assert.equal(insertedQuotation.status, 'ACTIVE');
  assert.equal(request.status, 'QUOTED');
  assert.equal(notifications[0].type, 'QUOTE_RECEIVED');
  assert.equal(notifications[0].userId, request.customerId);
});

test('expiry service expires due requests and their remaining active quotations', async () => {
  const now = new Date('2026-12-05T00:00:00.000Z');
  const calls = [];
  const expiryService = createMarketplaceExpiryService({
    requestRepository: {
      async expireDue(timestamp) {
        calls.push(['requests', timestamp]);
        return { requestIds: ['request-1'], modifiedCount: 1 };
      },
    },
    quotationRepository: {
      async expireDue(timestamp) {
        calls.push(['due-quotations', timestamp]);
        return { modifiedCount: 2 };
      },
      async expireActiveForRequests(ids, timestamp) {
        calls.push(['request-quotations', ids, timestamp]);
        return { modifiedCount: 1 };
      },
    },
  });

  assert.deepEqual(await expiryService.expireStale(now), { requests: 1, quotations: 3 });
  assert.deepEqual(calls, [
    ['requests', now],
    ['due-quotations', now],
    ['request-quotations', ['request-1'], now],
  ]);
});

test('repositories target only due open/quoted requests and active quotations for expiry', async () => {
  const now = new Date('2026-12-05T00:00:00.000Z');
  const requestId = new ObjectId();
  const requestCalls = [];
  const requestRepository = createRequestRepository({
    find(filter, options) {
      requestCalls.push(['find', filter, options]);
      return { async toArray() { return [{ _id: requestId }]; } };
    },
    async updateMany(filter, update) {
      requestCalls.push(['updateMany', filter, update]);
      return { modifiedCount: 1 };
    },
  });
  const dueRequests = await requestRepository.expireDue(now);
  assert.deepEqual(dueRequests, { requestIds: [String(requestId)], modifiedCount: 1 });
  const requestFilter = requestCalls[0][1];
  assert.deepEqual(requestFilter.status.$in, ['OPEN', 'QUOTED']);
  assert.equal(requestFilter.$or[0].expiresAt.$lte, now);
  assert.equal(
    requestFilter.$or[1].createdAt.$lte.getTime(),
    now.getTime() - OPEN_REQUEST_TTL_MS,
  );
  assert.deepEqual(requestCalls[1][2], { $set: { status: 'EXPIRED', updatedAt: now } });

  const quotationCalls = [];
  const quotationRepository = createQuotationRepository({
    async updateMany(filter, update) {
      quotationCalls.push([filter, update]);
      return { modifiedCount: 2 };
    },
  });
  await quotationRepository.expireDue(now);
  await quotationRepository.expireActiveForRequests(dueRequests.requestIds, now);
  assert.deepEqual(quotationCalls[0][0], { status: 'ACTIVE', expiresAt: { $lte: now } });
  assert.deepEqual(quotationCalls[1][0], {
    requestId: { $in: dueRequests.requestIds },
    status: 'ACTIVE',
  });
});
