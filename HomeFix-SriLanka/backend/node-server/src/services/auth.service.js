import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { fail } from '../utils/errors.js';
import { safeUser } from '../utils/http.js';
import { parseSavedLocations, requireText, requireValidEmail } from '../utils/validators.js';

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
export const CURRENT_TERMS_VERSION = 'v1.0';

function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function createAuthService({
  userRepository,
  passwordResetRepository,
  favouriteRepository,
  providerRepository,
  auditRepository,
  jwtKey,
  jwtTtlSeconds,
  exposeDevResetToken = false,
  resetEmailService,
  logError = (entry) => console.error(JSON.stringify(entry)),
}) {
  function tokenFor(user) {
    const accessToken = jwt.sign({ roles: [user.role] }, jwtKey, {
      algorithm: 'HS256',
      subject: String(user._id),
      issuer: 'homefix-api',
      expiresIn: jwtTtlSeconds,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresInSeconds: jwtTtlSeconds,
      user: safeUser(user),
    };
  }

  async function register(body) {
    if (body.termsAccepted !== true) {
      throw fail(400, 'You must accept the current terms and privacy notice');
    }

    const termsVersion =
      body.termsVersion == null
        ? CURRENT_TERMS_VERSION
        : requireText(body.termsVersion, 40, 'termsVersion');
    if (termsVersion !== CURRENT_TERMS_VERSION) {
      throw fail(400, `termsVersion must be ${CURRENT_TERMS_VERSION}`);
    }

    const email = requireValidEmail(body.email);
    const password = requireText(body.password, 72, 'password');
    if (password.length < 12) {
      throw fail(400, 'Password must be at least 12 characters');
    }

    const role = String(body.role || 'CUSTOMER').toUpperCase();
    if (!['CUSTOMER', 'PROVIDER'].includes(role)) {
      throw fail(400, 'Public registration supports CUSTOMER or PROVIDER only');
    }

    const now = new Date();
    const userDoc = {
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role,
      active: true,
      accountStatus: 'ACTIVE',
      moderationHistory: [],
      displayName: body.displayName?.trim() || null,
      phoneNumber: body.phoneNumber?.trim() || null,
      savedLocations: [],
      termsAcceptedAt: now,
      termsVersion,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const created = await userRepository.insert(userDoc);
      return tokenFor(created);
    } catch (error) {
      if (error.code === 11000) {
        throw fail(409, 'An account with that email already exists');
      }
      throw error;
    }
  }

  async function login(body) {
    const email = String(body.email || '').trim().toLowerCase();
    const user = await userRepository.findActiveByEmail(email);
    if (!user || !(await bcrypt.compare(String(body.password || ''), user.passwordHash))) {
      throw fail(401, 'Email or password is incorrect');
    }
    return tokenFor(user);
  }

  function getMe(user) {
    return safeUser(user);
  }

  async function updateMe(user, body) {
    const patch = {};
    if ('displayName' in body) {
      patch.displayName = body.displayName == null ? null : requireText(body.displayName, 120, 'displayName');
    }
    if ('phoneNumber' in body) {
      patch.phoneNumber = body.phoneNumber == null ? null : requireText(body.phoneNumber, 40, 'phoneNumber');
    }
    if ('savedLocations' in body) {
      patch.savedLocations = parseSavedLocations(body.savedLocations);
    }

    await userRepository.updateById(user._id, { ...patch, updatedAt: new Date() });
    return safeUser({ ...user, ...patch });
  }

  async function forgotPassword(body) {
    const email = requireValidEmail(body.email);
    const user = await userRepository.findActiveByEmail(email);
    if (!user) {
      return { requested: true };
    }

    const rawToken = randomBytes(32).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

    await passwordResetRepository.insert({
      userId: String(user._id),
      tokenHash: hashToken(rawToken),
      expiresAt,
      usedAt: null,
      createdAt: now,
    });

    await auditRepository.record(user._id, 'PASSWORD_RESET_REQUESTED', 'USER', user._id);

    if (resetEmailService) {
      try {
        await resetEmailService.sendResetEmail(user.email, rawToken);
      } catch {
        logError({ event: 'PASSWORD_RESET_EMAIL_FAILED' });
      }
    }

    if (exposeDevResetToken) {
      return { requested: true, resetToken: rawToken, expiresAt };
    }
    return { requested: true };
  }

  async function resetPassword(body) {
    const token = requireText(body.token, 200, 'token');
    const newPassword = requireText(body.newPassword, 72, 'newPassword');
    if (newPassword.length < 12) {
      throw fail(400, 'Password must be at least 12 characters');
    }

    const now = new Date();
    const consumed = await passwordResetRepository.consumeValidToken(hashToken(token), now);
    if (!consumed) {
      throw fail(400, 'Reset token is invalid or has expired');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await userRepository.updateById(consumed.userId, { passwordHash, updatedAt: now });
    await passwordResetRepository.deleteByUserId(consumed.userId);
    await auditRepository.record(consumed.userId, 'PASSWORD_RESET_COMPLETED', 'USER', consumed.userId);

    return { reset: true };
  }

  async function deleteAccount(user, body = {}) {
    if (user.role === 'ADMIN') {
      throw fail(403, 'Administrator accounts cannot be self-deleted');
    }

    const password = requireText(body.password, 72, 'password');
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw fail(401, 'Current password is incorrect');
    }

    const reason = body.reason ? requireText(body.reason, 500, 'reason') : 'User requested account deletion';
    const uid = String(user._id);
    const now = new Date();

    await userRepository.updateById(user._id, {
      email: `deleted-${uid}@anonymized.homefix.local`,
      displayName: 'Deleted User',
      phoneNumber: null,
      savedLocations: [],
      passwordHash: 'DELETED',
      active: false,
      accountStatus: 'DEACTIVATED',
      deletedAt: now,
      deletionReason: reason,
      updatedAt: now,
    });

    await Promise.all([
      favouriteRepository?.removeAllForCustomer?.(uid),
      passwordResetRepository?.deleteByUserId?.(uid),
      user.role === 'PROVIDER' ? providerRepository?.deactivateByUserId?.(uid) : Promise.resolve(),
    ]);

    await auditRepository.record(uid, 'ACCOUNT_DELETED', 'USER', uid, reason);
    return { deleted: true, anonymizedAt: now };
  }

  async function bootstrapAdmin(adminBootstrap) {
    if (!adminBootstrap) return { created: false, reason: 'not_configured' };

    const email = requireValidEmail(adminBootstrap.email);
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      return { created: false, reason: 'already_exists' };
    }

    const now = new Date();
    await userRepository.insert({
      email,
      passwordHash: await bcrypt.hash(adminBootstrap.password, 12),
      role: 'ADMIN',
      active: true,
      accountStatus: 'ACTIVE',
      moderationHistory: [],
      displayName: 'HomeFix Administrator',
      phoneNumber: null,
      savedLocations: [],
      termsAcceptedAt: now,
      termsVersion: CURRENT_TERMS_VERSION,
      createdAt: now,
      updatedAt: now,
    });
    return { created: true, email };
  }

  return {
    register,
    login,
    getMe,
    updateMe,
    forgotPassword,
    resetPassword,
    deleteAccount,
    bootstrapAdmin,
  };
}
