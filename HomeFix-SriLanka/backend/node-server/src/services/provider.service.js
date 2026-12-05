import { fail } from '../utils/errors.js';
import { sid } from '../utils/http.js';
import { parseStringArray, parseUrls, requireText } from '../utils/validators.js';

export function publicProvider(provider) {
  const {
    userId: _userId,
    verificationEvidenceUrls: _verificationEvidenceUrls,
    verificationDecisionReason: _verificationDecisionReason,
    verifiedBy: _verifiedBy,
    ...rest
  } = provider;
  return sid(rest);
}

function buildProviderInput(body, userId, old = {}) {
  const now = new Date();
  return {
    ...old,
    userId,
    businessName: requireText(body.businessName ?? old.businessName, 160, 'businessName'),
    description: requireText(body.description ?? old.description, 3000, 'description'),
    categoryIds: parseStringArray(body.categoryIds ?? old.categoryIds, 'categoryIds'),
    serviceAreas: parseStringArray(body.serviceAreas ?? old.serviceAreas, 'serviceAreas'),
    portfolioUrls: parseUrls(body.portfolioUrls ?? old.portfolioUrls),
    verificationEvidenceUrls: parseUrls(body.verificationEvidenceUrls ?? old.verificationEvidenceUrls),
    availabilityNote: String(body.availabilityNote ?? old.availabilityNote ?? '').slice(0, 300),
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

export function createProviderService({ providerRepository, auditRepository }) {
  async function searchApproved(query) {
    const filter = { verificationStatus: 'APPROVED' };
    if (query.categoryId) filter.categoryIds = String(query.categoryId);
    if (query.area) filter.serviceAreas = { $regex: String(query.area), $options: 'i' };
    if (query.availability) filter.availabilityNote = { $regex: String(query.availability), $options: 'i' };
    if (query.minRating) filter.ratingAverage = { $gte: Number(query.minRating) };

    const list = await providerRepository.searchApproved(filter);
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
    const profileDoc = buildProviderInput(body, uid);
    const created = await providerRepository.insert(profileDoc);
    return sid(created);
  }

  async function updateProfile(userId, body) {
    const uid = String(userId);
    const old = await providerRepository.findByUserId(uid);
    if (!old) throw fail(404, 'Provider profile not found');

    const updatedDoc = buildProviderInput(body, uid, old);
    updatedDoc.verificationStatus = old.verificationStatus === 'APPROVED' ? 'APPROVED' : 'PENDING';
    updatedDoc.updatedAt = new Date();

    await providerRepository.replaceById(old._id, updatedDoc);
    return sid({ ...updatedDoc, _id: old._id });
  }

  async function listPendingForAdmin() {
    const list = await providerRepository.listPendingForAdmin();
    return list.map(sid);
  }

  async function verifyProvider(actorId, providerId, body) {
    const status = String(body.status || '').toUpperCase();
    if (!['APPROVED', 'REJECTED', 'CHANGES_REQUESTED'].includes(status)) {
      throw fail(400, 'Invalid verification status');
    }
    const reason = requireText(body.reason, 1000, 'reason');
    const updated = await providerRepository.updateVerification(providerId, {
      verificationStatus: status,
      verificationDecisionReason: reason,
      verifiedBy: String(actorId),
      verifiedAt: new Date(),
      updatedAt: new Date(),
    });
    if (!updated) throw fail(404, 'Provider profile not found');

    await auditRepository.record(actorId, `PROVIDER_${status}`, 'PROVIDER', updated._id, reason);
    return sid(updated);
  }

  return {
    searchApproved,
    getApprovedById,
    getMyProfile,
    createProfile,
    updateProfile,
    listPendingForAdmin,
    verifyProvider,
  };
}
