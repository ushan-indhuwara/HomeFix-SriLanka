import { fail } from '../utils/errors.js';
import { requireText } from '../utils/validators.js';

const PROFILE_FIELDS = {
  displayName: 80,
  jobTitle: 120,
  department: 120,
};

function validateProfilePhotoUrl(value) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > 2048) {
    throw fail(400, 'profilePhotoUrl must be an HTTP(S) URL or null');
  }
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
  } catch {
    throw fail(400, 'profilePhotoUrl must be an HTTP(S) URL or null');
  }
  return value;
}

function parseProfileInput(body, partial) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw fail(400, 'Admin profile data must be an object');
  }
  const allowedFields = new Set(['fullName', 'profilePhotoUrl', ...Object.keys(PROFILE_FIELDS)]);
  if (Object.keys(body).some((key) => !allowedFields.has(key))) {
    throw fail(400, 'Admin profile contains unsupported fields');
  }

  const patch = {};
  if ('fullName' in body) {
    const fullName = requireText(body.fullName, 120, 'fullName');
    if (fullName.length < 2) throw fail(400, 'fullName must contain at least 2 characters');
    patch.fullName = fullName;
  } else if (!partial) {
    throw fail(400, 'fullName is required');
  }

  if ('profilePhotoUrl' in body) {
    patch.profilePhotoUrl = validateProfilePhotoUrl(body.profilePhotoUrl);
  } else if (!partial) {
    patch.profilePhotoUrl = null;
  }

  for (const [field, maximum] of Object.entries(PROFILE_FIELDS)) {
    if (field in body) {
      patch[field] = body[field] === null ? null : requireText(body[field], maximum, field);
    } else if (!partial) {
      patch[field] = null;
    }
  }

  if (partial && Object.keys(patch).length === 0) {
    throw fail(400, 'At least one profile field must be provided');
  }
  return patch;
}

function toView(user) {
  const profile = user.adminProfile;
  return {
    id: profile.id,
    userId: String(user._id),
    fullName: profile.fullName,
    profilePhotoUrl: profile.profilePhotoUrl,
    displayName: profile.displayName,
    jobTitle: profile.jobTitle,
    department: profile.department,
    status: profile.status,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    account: {
      id: String(user._id),
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    },
  };
}

export function createAdminProfileService(adminProfileRepository) {
  return {
    async create(userId, body) {
      if (await adminProfileRepository.findByUserId(userId)) {
        throw fail(409, 'This account already has an admin profile');
      }
      const created = await adminProfileRepository.create(userId, parseProfileInput(body, false));
      if (!created) throw fail(409, 'This account already has an admin profile');
      return toView(created);
    },
    async getOwn(userId) {
      const profile = await adminProfileRepository.findByUserId(userId);
      if (!profile) throw fail(404, 'Admin profile not found');
      return toView(profile);
    },
    async getByAdminId(adminUserId) {
      const profile = await adminProfileRepository.findByAdminId(adminUserId);
      if (!profile) throw fail(404, 'Admin profile not found');
      return toView(profile);
    },
    async update(userId, body) {
      const existing = await adminProfileRepository.findByUserId(userId);
      if (!existing) throw fail(404, 'Admin profile not found');
      if (existing.adminProfile.status === 'DEACTIVATED') {
        throw fail(409, 'A deactivated admin profile cannot be updated');
      }
      const updated = await adminProfileRepository.update(userId, parseProfileInput(body, true));
      if (!updated) throw fail(409, 'Admin profile is no longer active');
      return toView(updated);
    },
    async deactivate(userId) {
      const result = await adminProfileRepository.deactivate(userId);
      if (result === 'not-found') throw fail(404, 'Admin profile not found');
      if (result === 'already-deactivated') throw fail(409, 'Admin profile is already deactivated');
      if (result === 'last-active-admin') {
        throw fail(409, 'The last active admin profile cannot be deactivated');
      }
    },
  };
}
