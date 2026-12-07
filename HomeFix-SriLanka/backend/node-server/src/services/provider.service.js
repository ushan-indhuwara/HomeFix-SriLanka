import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { parseStringArray, parseUrls, requireText } from '../utils/validators.js';
import { queryEnum, queryText, searchPattern } from '../utils/admin-query.js';

const PROVIDER_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function parseWeeklyAvailability(value, old = {}) {
  if (value == null) return old.weeklyAvailability || [];
  if (!Array.isArray(value) || value.length !== PROVIDER_DAYS.length) {
    throw fail(400, 'weeklyAvailability must contain all seven days');
  }
  const seen = new Set();
  return value.map((item) => {
    if (!item || !PROVIDER_DAYS.includes(item.day) || seen.has(item.day) || typeof item.enabled !== 'boolean') {
      throw fail(400, 'Each availability entry must have a unique weekday and enabled value');
    }
    seen.add(item.day);
    if (typeof item.start !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.start) ||
        typeof item.end !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.end) ||
        (item.enabled && item.start >= item.end)) {
      throw fail(400, `Availability hours for ${item.day} are invalid`);
    }
    return { day: item.day, enabled: item.enabled, start: item.start, end: item.end };
  }).sort((a, b) => PROVIDER_DAYS.indexOf(a.day) - PROVIDER_DAYS.indexOf(b.day));
}

export function publicProvider(provider) {
  const {
    userId: _userId,
    verificationEvidenceUrls: _verificationEvidenceUrls,
    verificationDecisionReason: _verificationDecisionReason,
    verifiedBy: _verifiedBy,
    location,
    ...rest
  } = provider;
  return sid({
    ...rest,
    ...(location ? { location: { district: location.district, city: location.city } } : {}),
  });
}

function buildProviderInput(body, userId, old = {}, locationService) {
  const now = new Date();
  const locationInput = body.location ?? old.location;
  const location = locationInput == null ? null : locationService?.validateLocation(locationInput);
  if (!location?.district) throw fail(400, 'Choose your business district');
  return {
    ...old,
    userId,
    businessName: requireText(body.businessName ?? old.businessName, 160, 'businessName'),
    description: requireText(body.description ?? old.description, 3000, 'description'),
    categoryIds: parseStringArray(body.categoryIds ?? old.categoryIds, 'categoryIds'),
    serviceAreas: parseStringArray(body.serviceAreas ?? old.serviceAreas, 'serviceAreas'),
    location,
    portfolioUrls: parseUrls(body.portfolioUrls ?? old.portfolioUrls),
    verificationEvidenceUrls: parseUrls(body.verificationEvidenceUrls ?? old.verificationEvidenceUrls),
    availabilityNote: String(body.availabilityNote ?? old.availabilityNote ?? '').slice(0, 300),
    weeklyAvailability: parseWeeklyAvailability(body.weeklyAvailability, old),
    yearsExperience: Number(body.yearsExperience ?? old.yearsExperience ?? 0),
    indicativePriceFromLkr:
      body.indicativePriceFromLkr == null ? (old.indicativePriceFromLkr ?? null) : Number(body.indicativePriceFromLkr),
    indicativePriceToLkr:
      body.indicativePriceToLkr == null ? (old.indicativePriceToLkr ?? null) : Number(body.indicativePriceToLkr),
    verificationStatus: old.verificationStatus || 'PENDING',
    ratingAverage: old.ratingAverage || 0,
    reviewCount: old.reviewCount || 0,
    createdAt: old.createdAt || now,
    updatedAt: now,
  };
}

function queryValues(value, field, max = 20) {
  if (value == null || value === '') return [];
  if (!Array.isArray(value) && typeof value !== 'string') {
    throw fail(400, `${field} must be a comma-separated string or list`);
  }
  const values = Array.isArray(value) ? value : value.split(',');
  if (
    values.length > max ||
    values.some((item) => typeof item !== 'string' || !item.trim() || item.trim().length > 100)
  ) {
    throw fail(400, `${field} must contain up to ${max} non-empty values of at most 100 characters`);
  }
  return [...new Set(values.map((item) => item.trim()))];
}

function numericQuery(query, name, min, max) {
  if (query[name] == null || query[name] === '') return undefined;
  if (typeof query[name] !== 'string') throw fail(400, `${name} must be a number`);
  const value = Number(query[name]);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw fail(400, `${name} must be between ${min} and ${max}`);
  }
  return value;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createProviderService({
  providerRepository,
  auditRepository,
  notificationService,
  uploadRepository,
  locationService,
}) {
  async function validateUploads(userId, profile) {
    const uploads = [
      ...profile.portfolioUrls.map((url) => [url, 'PORTFOLIO']),
      ...profile.verificationEvidenceUrls.map((url) => [url, 'VERIFICATION_EVIDENCE']),
    ];
    for (const [url, purpose] of uploads) {
      if (!url.startsWith('/api/uploads/')) continue;
      const upload = await uploadRepository?.findByUrl(url);
      if (!upload || upload.ownerUserId !== String(userId) || upload.purpose !== purpose) {
        throw fail(400, 'Provider images and evidence must be uploads owned by your account');
      }
    }
  }

  async function searchApproved(query) {
    const categories = [
      ...queryValues(query.categoryId, 'categoryId', 1),
      ...queryValues(query.categoryIds, 'categoryIds'),
    ];
    const areas = [
      ...queryValues(query.area, 'area', 1),
      ...queryValues(query.areas, 'areas'),
    ];
    const minRating = numericQuery(query, 'minRating', 0, 5);
    const maxRating = numericQuery(query, 'maxRating', 0, 5);
    const minPriceLkr = numericQuery(query, 'minPriceLkr', 0, 1_000_000_000_000);
    const maxPriceLkr = numericQuery(query, 'maxPriceLkr', 0, 1_000_000_000_000);
    const minExperience = numericQuery(query, 'minExperience', 0, 100);
    const maxExperience = numericQuery(query, 'maxExperience', 0, 100);
    if (minRating != null && maxRating != null && minRating > maxRating) {
      throw fail(400, 'minRating cannot be greater than maxRating');
    }
    if (minPriceLkr != null && maxPriceLkr != null && minPriceLkr > maxPriceLkr) {
      throw fail(400, 'minPriceLkr cannot be greater than maxPriceLkr');
    }
    if (minExperience != null && maxExperience != null && minExperience > maxExperience) {
      throw fail(400, 'minExperience cannot be greater than maxExperience');
    }

    const sortBy = String(query.sort || 'rating').toLowerCase();
    if (!['rating', 'price', 'experience'].includes(sortBy)) {
      throw fail(400, 'sort must be rating, price, or experience');
    }
    const defaultOrder = sortBy === 'price' ? 'asc' : 'desc';
    const order = String(query.order || defaultOrder).toLowerCase();
    if (!['asc', 'desc'].includes(order)) throw fail(400, 'order must be asc or desc');

    const filter = { verificationStatus: 'APPROVED' };
    if (categories.length) filter.categoryIds = { $in: [...new Set(categories)] };
    if (areas.length) {
      filter.serviceAreas = {
        $in: areas.map((area) => new RegExp(escapeRegex(area), 'i')),
      };
    }
    if (query.availability) {
      if (typeof query.availability !== 'string') {
        throw fail(400, 'availability must be a string');
      }
      const availability = query.availability.trim();
      if (!availability || availability.length > 100) throw fail(400, 'availability must be at most 100 characters');
      filter.availabilityNote = { $regex: escapeRegex(availability), $options: 'i' };
    }
    if (minRating != null || maxRating != null) {
      filter.ratingAverage = {
        ...(minRating != null ? { $gte: minRating } : {}),
        ...(maxRating != null ? { $lte: maxRating } : {}),
      };
    }
    if (minPriceLkr != null) filter.indicativePriceToLkr = { $gte: minPriceLkr };
    if (maxPriceLkr != null) filter.indicativePriceFromLkr = { $lte: maxPriceLkr };
    if (minExperience != null || maxExperience != null) {
      filter.yearsExperience = {
        ...(minExperience != null ? { $gte: minExperience } : {}),
        ...(maxExperience != null ? { $lte: maxExperience } : {}),
      };
    }

    const list = await providerRepository.searchApproved(filter, {
      sortBy,
      direction: order === 'asc' ? 1 : -1,
    });
    return list.map(publicProvider);
  }

  async function getApprovedById(id) {
    const provider = await providerRepository.findApprovedById(id);
    if (!provider) throw fail(404, 'Provider not found');
    return publicProvider(provider);
  }

  async function getMyProfile(userId) {
    const provider = await providerRepository.findByUserId(userId);
    if (!provider) throw fail(404, 'Provider profile not found');
    return sid(provider);
  }

  async function createProfile(userId, body) {
    const uid = String(userId);
    if (await providerRepository.findByUserId(uid)) {
      throw fail(409, 'Provider profile already exists');
    }
    const profileDoc = buildProviderInput(body, uid, {}, locationService);
    await validateUploads(uid, profileDoc);
    const created = await providerRepository.insert(profileDoc);
    return sid(created);
  }

  async function updateProfile(userId, body) {
    const uid = String(userId);
    const old = await providerRepository.findByUserId(uid);
    if (!old) throw fail(404, 'Provider profile not found');
    if (old.verificationStatus === 'PENDING') {
      throw fail(409, 'Your provider application is under review. You can submit another application only if it is rejected.');
    }
    if (old.verificationStatus === 'CHANGES_REQUESTED') {
      throw fail(409, 'Your provider application has a changes requested decision. A new submission is allowed only after rejection.');
    }

    const updatedDoc = buildProviderInput(body, uid, old, locationService);
    await validateUploads(uid, updatedDoc);
    if (old.verificationStatus === 'REJECTED') {
      updatedDoc.verificationStatus = 'PENDING';
      delete updatedDoc.verificationDecisionReason;
      delete updatedDoc.verifiedAt;
      delete updatedDoc.verifiedBy;
    } else {
      updatedDoc.verificationStatus = old.verificationStatus;
    }
    updatedDoc.updatedAt = new Date();

    await providerRepository.replaceById(old._id, updatedDoc);
    return sid({ ...updatedDoc, _id: old._id });
  }

  async function listForAdmin(query = {}) {
    const filter = {};
    const verificationStatus = queryEnum(query, 'status', [
      'PENDING',
      'APPROVED',
      'REJECTED',
      'CHANGES_REQUESTED',
      'DEACTIVATED',
    ]);
    const search = queryText(query, 'search');
    const area = queryText(query, 'area', 100);
    const categoryId = queryText(query, 'categoryId', 100);
    if (verificationStatus) filter.verificationStatus = verificationStatus;
    if (search) filter.$or = [
      { businessName: searchPattern(search) },
      { description: searchPattern(search) },
    ];
    if (area) filter.serviceAreas = searchPattern(area);
    if (categoryId) filter.categoryIds = categoryId;
    const list = await providerRepository.searchForAdmin(filter);
    return list.map(sid);
  }

  async function verifyProvider(actorId, providerId, body) {
    const status = String(body.status || '').toUpperCase();
    if (!['APPROVED', 'REJECTED', 'CHANGES_REQUESTED'].includes(status)) {
      throw fail(400, 'Invalid verification status');
    }
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 1000) : '';
    const updated = await providerRepository.updateVerification(providerId, {
      verificationStatus: status,
      verificationDecisionReason: reason || null,
      verifiedBy: String(actorId),
      verifiedAt: new Date(),
      updatedAt: new Date(),
    });
    if (!updated) throw fail(404, 'Provider profile not found');

    await auditRepository.record(actorId, `PROVIDER_${status}`, 'PROVIDER', updated._id, reason || null);
    const notificationCopy = status === 'APPROVED'
      ? { title: 'Service provider profile approved', message: 'Your provider profile has been approved by HomeFix and is now visible to customers.' }
      : status === 'REJECTED'
        ? { title: 'Provider application rejected', message: 'Your provider application was rejected. Review the decision details in your profile before resubmitting.' }
        : { title: 'Provider application needs changes', message: 'HomeFix reviewed your provider application. Check the decision details in your profile.' };
    await notificationService.notify({
      userId: updated.userId,
      type: 'PROVIDER_VERIFICATION_DECIDED',
      ...notificationCopy,
      referenceType: 'PROVIDER',
      referenceId: updated._id,
    });
    return sid(updated);
  }

  return {
    searchApproved,
    getApprovedById,
    getMyProfile,
    createProfile,
    updateProfile,
    listForAdmin,
    verifyProvider,
  };
}
