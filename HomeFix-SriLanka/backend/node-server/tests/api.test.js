import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { createPasswordResetEmailService } from '../src/services/password-reset-email.service.js';
import { createApp } from '../src/app.js';

function createFakeRepositories() {
  const users = [];
  const providers = [];
  const passwordResets = [];
  const favourites = [];
  const audits = [];
  const uploads = [];
  let rejectUploadInsert = false;
  let seq = 1;

  return {
    users,
    providers,
    passwordResets,
    favourites,
    audits,
    uploads,
    setUploadInsertFailure(value) {
      rejectUploadInsert = value;
    },
    repositories: {
      userRepository: {
        async findActiveById(id) {
          return users.find((u) => (
            String(u._id) === String(id) &&
            u.active !== false &&
            !['SUSPENDED', 'DEACTIVATED'].includes(u.accountStatus)
          )) || null;
        },
        async findActiveByEmail(email) {
          return users.find((u) => (
            u.email === email &&
            u.active !== false &&
            !['SUSPENDED', 'DEACTIVATED'].includes(u.accountStatus)
          )) || null;
        },
        async findByEmail(email) {
          return users.find((u) => u.email === email) || null;
        },
        async insert(doc) {
          if (users.some((u) => u.email === doc.email)) {
            throw Object.assign(new Error('Duplicate'), { code: 11000 });
          }
          const created = { ...doc, _id: `507f1f77bcf86cd79943901${seq++}` };
          users.push(created);
          return created;
        },
        async updateById(id, patch) {
          const user = users.find((u) => String(u._id) === String(id));
          if (user) Object.assign(user, patch);
        },
        async findByIdForAdmin(id) {
          return users.find((u) => String(u._id) === String(id)) || null;
        },
        async findForAdmin(search) {
          return users.filter((u) => !search || u.email.includes(String(search)));
        },
        async updateByAdmin(id, patch) {
          const user = users.find((u) => String(u._id) === String(id));
          if (!user) return null;
          Object.assign(user, patch);
          return user;
        },
        async moderateByAdmin(id, patch, event) {
          const user = users.find((u) => String(u._id) === String(id));
          if (!user || user.deletedAt || user.accountStatus === 'DEACTIVATED') return null;
          Object.assign(user, patch);
          user.moderationHistory = [...(user.moderationHistory || []), event];
          return user;
        },
        async countAll() {
          return users.length;
        },
        async countByRole(role) {
          return users.filter((user) => user.role === role).length;
        },
      },
      passwordResetRepository: {
        async insert(doc) {
          passwordResets.push({ ...doc });
        },
        async consumeValidToken(tokenHash, now) {
          const row = passwordResets.find(
            (r) => r.tokenHash === tokenHash && r.usedAt === null && r.expiresAt > now,
          );
          if (!row) return null;
          row.usedAt = now;
          return row;
        },
        async deleteByUserId(userId) {
          for (let i = passwordResets.length - 1; i >= 0; i -= 1) {
            if (passwordResets[i].userId === String(userId)) passwordResets.splice(i, 1);
          }
        },
      },
      favouriteRepository: {
        async listByCustomer(customerId) {
          return favourites.filter((f) => f.customerId === String(customerId));
        },
        async add(customerId, providerId) {
          if (!favourites.some((f) => f.customerId === String(customerId) && f.providerId === String(providerId))) {
            favourites.push({ customerId: String(customerId), providerId: String(providerId), createdAt: new Date() });
          }
        },
        async remove(customerId, providerId) {
          const idx = favourites.findIndex(
            (f) => f.customerId === String(customerId) && f.providerId === String(providerId),
          );
          if (idx >= 0) favourites.splice(idx, 1);
        },
        async removeAllForCustomer(customerId) {
          for (let i = favourites.length - 1; i >= 0; i -= 1) {
            if (favourites[i].customerId === String(customerId)) favourites.splice(i, 1);
          }
        },
      },
      serviceRepository: {
        async listActive() {
          return [{ _id: 'cat-1', slug: 'electrical', name: 'Electrical', active: true, sortOrder: 1 }];
        },
      },
      providerRepository: {
        async searchApproved() { return providers.filter((p) => p.verificationStatus === 'APPROVED'); },
        async searchForAdmin() { return providers; },
        async findApprovedById(id) {
          return providers.find((p) => String(p._id) === String(id) && p.verificationStatus === 'APPROVED') || null;
        },
        async findApprovedByIds(ids) {
          return providers.filter((p) => ids.includes(String(p._id)) && p.verificationStatus === 'APPROVED');
        },
        async findApprovedWithPortfolioUrl(url) {
          return providers.find((p) => p.verificationStatus === 'APPROVED' && p.portfolioUrls?.includes(url)) || null;
        },
        async findByUserId(userId) {
          return providers.find((p) => p.userId === String(userId)) || null;
        },
        async insert(doc) {
          const created = { ...doc, _id: `507f1f77bcf86cd7994390${String(seq++).padStart(2, '0')}` };
          providers.push(created);
          return created;
        },
        async updateVerification(id, patch) {
          const provider = providers.find((item) => String(item._id) === String(id));
          if (!provider) return null;
          Object.assign(provider, patch);
          return provider;
        },
        async deactivateByUserId(userId) {
          const prov = providers.find((p) => p.userId === String(userId));
          if (prov) prov.verificationStatus = 'DEACTIVATED';
        },
        async countAll() { return providers.length; },
        async countPendingVerifications() {
          return providers.filter((provider) => provider.verificationStatus === 'PENDING').length;
        },
      },
      requestRepository: {
        async findByBookingId() { return null; },
        async findByPhotoUrl() { return null; },
        async searchForAdmin() { return []; },
        async searchBookingsForAdmin() { return []; },
        async countAll() { return 0; },
        async countBooked() { return 0; },
        async countCompletedBookings() { return 0; },
      },
      notificationRepository: {
        async listForUser() { return []; },
        async findByIdForUser() { return null; },
        async markReadForUser() { return null; },
      },
      uploadRepository: {
        async insert(doc) {
          if (rejectUploadInsert) throw new Error('Synthetic upload metadata failure');
          const created = { ...doc, _id: `507f1f77bcf86cd7994390${String(seq++).padStart(2, '0')}` };
          uploads.push(created);
          return created;
        },
        async findById(id) {
          return uploads.find((upload) => String(upload._id) === String(id)) || null;
        },
        async findByUrl(url) {
          const match = /^\/api\/uploads\/([a-f\d]{24})$/i.exec(String(url));
          return match ? this.findById(match[1]) : null;
        },
      },
      quotationRepository: {},
      reviewRepository: {
        async searchForAdmin() { return []; },
      },
      complaintRepository: {
        async searchForAdmin() { return []; },
        async countAll() { return 0; },
      },
      auditRepository: {
        async record(actorId, action, targetType, targetId, reason = null) {
          audits.push({ actorId: String(actorId), action, targetType, targetId: String(targetId), reason });
        },
        async searchForAdmin() { return []; },
      },
      adminProfileRepository: {
        async findByUserId(userId) {
          return users.find((user) => String(user._id) === String(userId) && user.role === 'ADMIN' && user.adminProfile) || null;
        },
        async findByAdminId(adminId) {
          return users.find((user) => String(user._id) === String(adminId) && user.role === 'ADMIN' && user.adminProfile) || null;
        },
        async create(userId, input) {
          const user = users.find((item) => String(item._id) === String(userId) && item.role === 'ADMIN');
          if (!user || user.adminProfile) return null;
          const now = new Date();
          user.adminProfile = {
            id: `admin-profile-${seq++}`,
            ...input,
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          };
          return user;
        },
        async update(userId, patch) {
          const user = users.find(
            (item) => String(item._id) === String(userId) && item.role === 'ADMIN' && item.adminProfile?.status === 'ACTIVE',
          );
          if (!user) return null;
          Object.assign(user.adminProfile, patch, { updatedAt: new Date() });
          return user;
        },
        async deactivate(userId) {
          const user = users.find((item) => String(item._id) === String(userId) && item.role === 'ADMIN');
          if (!user?.adminProfile) return 'not-found';
          if (user.adminProfile.status === 'DEACTIVATED') return 'already-deactivated';
          const activeProfiles = users.filter(
            (item) => item.role === 'ADMIN' && item.adminProfile?.status === 'ACTIVE',
          );
          if (activeProfiles.length <= 1) return 'last-active-admin';
          user.adminProfile.status = 'DEACTIVATED';
          return 'deactivated';
        },
      },
    },
  };
}

async function startTestServer(rateLimitOptions, uploadDirectory, resetEmailService) {
  const logs = [];
  const errorLogs = [];
  const fake = createFakeRepositories();
  fake.users.push({
    _id: '507f1f77bcf86cd799439099',
    email: 'admin@homefix.lk',
    passwordHash: await bcrypt.hash('AdminPassword123', 4),
    role: 'ADMIN',
    active: true,
    createdAt: new Date(),
  });
  fake.providers.push({
    _id: '507f1f77bcf86cd799439088',
    userId: 'prov-user-1',
    businessName: 'Nimal Electricals',
    description: 'Certified wiring & repairs',
    verificationStatus: 'APPROVED',
    verificationEvidenceUrls: ['https://private.example/nic.jpg'],
    serviceAreas: ['Colombo 05'],
    ratingAverage: 4.9,
    reviewCount: 12,
  });

  const { app } = createApp({
    config: {
      jwtKey: Buffer.alloc(32, 5),
      jwtTtlSeconds: 3600,
      frontendOrigin: 'http://localhost:5173',
      exposeDevResetToken: !resetEmailService,
      uploadDirectory,
    },
    repositories: fake.repositories,
    resetEmailService,
    ping: async () => ({ ok: 1 }),
    logFn: (entry) => logs.push(entry),
    logError: (entry) => errorLogs.push(entry),
    rateLimitOptions,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}`, logs, errorLogs, fake };
}

test('API enforces correlation IDs, health check, role access control, and rate limiting', async () => {
  const { server, baseUrl, logs, fake } = await startTestServer({ maxAttempts: 10, windowMs: 60_000 });

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Request-Id': 'req-test-12345' },
    });
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-request-id'), 'req-test-12345');
    const healthJson = await healthRes.json();
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.data.database, 'UP');

    const unsafeIdRes = await fetch(
      `${baseUrl}/api/health?access_token=query-secret-token&evidence=private-evidence`,
      { headers: { 'X-Request-Id': 'invalid request id' } },
    );
    assert.equal(unsafeIdRes.status, 200);
    const generatedRequestId = unsafeIdRes.headers.get('x-request-id');
    assert.match(generatedRequestId, /^[a-zA-Z0-9._-]{8,64}$/);

    const unauthAdmin = await fetch(`${baseUrl}/api/admin/dashboard`);
    assert.equal(unauthAdmin.status, 401);

    // Registration rejects missing termsAccepted (FR-01)
    const missingTerms = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'customer@homefix.lk',
        password: 'CustomerPassword123',
        role: 'CUSTOMER',
      }),
    });
    assert.equal(missingTerms.status, 400);

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'customer@homefix.lk',
        password: 'CustomerPassword123',
        role: 'CUSTOMER',
        displayName: 'Kasun',
        termsAccepted: true,
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    const customerToken = regJson.data.accessToken;
    assert.equal(regJson.data.user.termsVersion, 'v1.0');
    const storedCustomer = fake.users.find((user) => user.email === 'customer@homefix.lk');
    assert.ok(storedCustomer.termsAcceptedAt instanceof Date);
    assert.equal(storedCustomer.termsVersion, 'v1.0');
    assert.notEqual(storedCustomer.passwordHash, 'CustomerPassword123');
    assert.equal(storedCustomer.accountStatus, 'ACTIVE');

    const custAdminRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(custAdminRes.status, 403);

    const customerProviderProfile = await fetch(`${baseUrl}/api/providers/profile/me`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(customerProviderProfile.status, 403);

    const customerUnknownBookingMessages = await fetch(
      `${baseUrl}/api/bookings/unknown-booking/messages`,
      { headers: { Authorization: `Bearer ${customerToken}` } },
    );
    assert.equal(customerUnknownBookingMessages.status, 404);

    const notificationsRes = await fetch(`${baseUrl}/api/notifications`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(notificationsRes.status, 200);
    assert.deepEqual((await notificationsRes.json()).data.notifications, []);

    const providerRegRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'provider@homefix.lk',
        password: 'ProviderPassword123',
        role: 'PROVIDER',
        termsAccepted: true,
      }),
    });
    assert.equal(providerRegRes.status, 201);
    const providerToken = (await providerRegRes.json()).data.accessToken;
    const providerCustomerEndpoint = await fetch(`${baseUrl}/api/favourites`, {
      headers: { Authorization: `Bearer ${providerToken}` },
    });
    assert.equal(providerCustomerEndpoint.status, 403);
    const providerDraftEndpoint = await fetch(`${baseUrl}/api/requests/drafts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${providerToken}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(providerDraftEndpoint.status, 403);

    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@homefix.lk', password: 'AdminPassword123' }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminToken = (await adminLoginRes.json()).data.accessToken;

    const createAdminProfile = await fetch(`${baseUrl}/api/admin/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        fullName: 'HomeFix Admin',
        jobTitle: 'Platform Administrator',
        department: 'Operations',
      }),
    });
    assert.equal(createAdminProfile.status, 201);
    const createdProfile = (await createAdminProfile.json()).data;
    assert.equal(createdProfile.account.role, 'ADMIN');
    assert.equal(createdProfile.fullName, 'HomeFix Admin');
    assert.equal('passwordHash' in createdProfile.account, false);

    const customerAdminProfile = await fetch(`${baseUrl}/api/admin/profile/me`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(customerAdminProfile.status, 403);

    const getAdminProfile = await fetch(`${baseUrl}/api/admin/profile/me`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(getAdminProfile.status, 200);

    const getAdminProfileById = await fetch(
      `${baseUrl}/api/admin/profile/${createdProfile.userId}`,
      { headers: { Authorization: `Bearer ${adminToken}` } },
    );
    assert.equal(getAdminProfileById.status, 200);

    const updateAdminProfile = await fetch(`${baseUrl}/api/admin/profile/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ displayName: 'HomeFix Admin' }),
    });
    assert.equal(updateAdminProfile.status, 200);

    const duplicateAdminProfile = await fetch(`${baseUrl}/api/admin/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ fullName: 'Duplicate Admin' }),
    });
    assert.equal(duplicateAdminProfile.status, 409);

    const invalidAdminProfileUpdate = await fetch(`${baseUrl}/api/admin/profile/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ role: 'CUSTOMER' }),
    });
    assert.equal(invalidAdminProfileUpdate.status, 400);

    const deactivateLastAdminProfile = await fetch(`${baseUrl}/api/admin/profile/me`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deactivateLastAdminProfile.status, 409);

    const adminDashRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminDashRes.status, 200);
    const dashJson = await adminDashRes.json();
    assert.equal(dashJson.data.userCount, 3);
    assert.equal(dashJson.data.customerCount, 1);
    assert.equal(dashJson.data.pendingVerifications, 0);
    assert.equal(dashJson.data.completedJobs, 0);

    assert.ok(logs.some((entry) => entry.requestId === 'req-test-12345'));
    assert.ok(logs.some((entry) => entry.requestId === generatedRequestId && entry.path === '/api/health'));
    assert.ok(logs.every((entry) => entry.event === 'HTTP_REQUEST_COMPLETED'));
    assert.equal(JSON.stringify(logs).includes('query-secret-token'), false);
    assert.equal(JSON.stringify(logs).includes('private-evidence'), false);
  } finally {
    server.close();
  }
});

test('server error logs include correlation metadata but exclude raw error messages and credentials', async () => {
  const { server, baseUrl, errorLogs, fake } = await startTestServer({ maxAttempts: 10, windowMs: 60_000 });
  const errorSecret = 'internal-error-secret';
  const passwordSecret = 'NeverLogThisPassword123';
  fake.repositories.userRepository.findActiveByEmail = async () => {
    throw new Error(errorSecret);
  };

  try {
    const response = await fetch(`${baseUrl}/api/auth/login?reset_token=query-reset-secret`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-Id': 'error-test-123',
      },
      body: JSON.stringify({ email: 'customer@homefix.lk', password: passwordSecret }),
    });

    assert.equal(response.status, 500);
    assert.equal(errorLogs.length, 1);
    assert.deepEqual(errorLogs[0], {
      event: 'HTTP_REQUEST_FAILED',
      timestamp: errorLogs[0].timestamp,
      requestId: 'error-test-123',
      method: 'POST',
      path: '/api/auth/login',
      status: 500,
      error: 'Error',
    });
    const serializedErrorLogs = JSON.stringify(errorLogs);
    assert.equal(serializedErrorLogs.includes(errorSecret), false);
    assert.equal(serializedErrorLogs.includes(passwordSecret), false);
    assert.equal(serializedErrorLogs.includes('query-reset-secret'), false);
  } finally {
    server.close();
  }
});

test('Step 2 supports savedLocations, favourites, password reset, and account deletion', async () => {
  const { server, baseUrl, fake, logs } = await startTestServer({ maxAttempts: 20, windowMs: 60_000 });

  try {
    // Register customer
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'saman@homefix.lk',
        password: 'SamanPassword123',
        role: 'CUSTOMER',
        displayName: 'Saman',
        termsAccepted: true,
      }),
    });
    const token = (await regRes.json()).data.accessToken;

    // 1. Update savedLocations (FR-04)
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        savedLocations: [{ label: 'Home', area: 'Colombo 05', address: '42 Park Rd' }],
      }),
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.data.savedLocations.length, 1);
    assert.equal(meJson.data.savedLocations[0].area, 'Colombo 05');

    const invalidLocation = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ savedLocations: [{ label: '', area: 'Colombo', address: 'Some address' }] }),
    });
    assert.equal(invalidLocation.status, 400);

    // 2. Favourites CRUD (FR-11)
    const addFav = await fetch(`${baseUrl}/api/favourites/507f1f77bcf86cd799439088`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(addFav.status, 201);

    const listFav = await fetch(`${baseUrl}/api/favourites`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(listFav.status, 200);
    const favListJson = await listFav.json();
    assert.equal(favListJson.data.length, 1);
    assert.equal(favListJson.data[0].businessName, 'Nimal Electricals');
    assert.equal('verificationEvidenceUrls' in favListJson.data[0], false);

    // 3. Password reset (FR-02)
    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'saman@homefix.lk' }),
    });
    assert.equal(forgotRes.status, 200);
    const resetToken = (await forgotRes.json()).data.resetToken;
    assert.ok(resetToken);

    fake.passwordResets[0].expiresAt = new Date(Date.now() - 1);
    const expiredReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, newPassword: 'ExpiredPassword123' }),
    });
    assert.equal(expiredReset.status, 400);

    const freshForgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'saman@homefix.lk' }),
    });
    assert.equal(freshForgotRes.status, 200);
    const freshResetToken = (await freshForgotRes.json()).data.resetToken;

    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: freshResetToken, newPassword: 'NewSamanPassword99' }),
    });
    assert.equal(resetRes.status, 200);

    // Token cannot be reused
    const reuseRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: freshResetToken, newPassword: 'AnotherPassword99' }),
    });
    assert.equal(reuseRes.status, 400);

    // Login succeeds with new password
    const newLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'saman@homefix.lk', password: 'NewSamanPassword99' }),
    });
    assert.equal(newLoginRes.status, 200);

    // 4. Account deletion / anonymization (FR-35)
    const delRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ password: 'NewSamanPassword99', reason: 'Testing deletion' }),
    });
    assert.equal(delRes.status, 200);
    assert.equal(fake.favourites.length, 0);
    assert.ok(fake.audits.some((a) => a.action === 'ACCOUNT_DELETED'));
    const anonymized = fake.users.find((user) => user._id === '507f1f77bcf86cd799439011');
    assert.match(anonymized.email, /@anonymized\.homefix\.local$/);
    assert.equal(anonymized.displayName, 'Deleted User');
    assert.equal(anonymized.phoneNumber, null);
    assert.deepEqual(anonymized.savedLocations, []);
    assert.equal(anonymized.active, false);
    assert.equal(anonymized.accountStatus, 'DEACTIVATED');

    const deletedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'saman@homefix.lk', password: 'NewSamanPassword99' }),
    });
    assert.equal(deletedLogin.status, 401);
    const serializedLogs = JSON.stringify(logs);
    assert.equal(serializedLogs.includes(freshResetToken), false);
    assert.equal(serializedLogs.includes('NewSamanPassword99'), false);
  } finally {
    server.close();
  }
});

test('uploads validate content and size and restrict private media access', async () => {
  const uploadDirectory = await mkdtemp(path.join(tmpdir(), 'homefix-uploads-'));
  const { server, baseUrl, fake } = await startTestServer(
    { maxAttempts: 20, windowMs: 60_000 },
    uploadDirectory,
  );

  try {
    const register = async (email, role) => {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password: 'UploadPassword123',
          role,
          termsAccepted: true,
        }),
      });

      assert.equal(response.status, 201);
      return (await response.json()).data.accessToken;
    };
    const upload = (token, endpoint, content, type, name) => {
      const form = new FormData();
      form.append('file', new Blob([content], { type }), name);
      return fetch(`${baseUrl}${endpoint}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
    };

    const customerToken = await register('upload-customer@homefix.lk', 'CUSTOMER');
    const customerImage = await upload(
      customerToken,
      '/api/uploads/request-photos',
      Buffer.from([0xff, 0xd8, 0xff, 0x00]),
      'image/jpeg',
      'house.jpg',
    );
    assert.equal(customerImage.status, 201, await customerImage.clone().text());
    const imageData = (await customerImage.json()).data;
    assert.equal(imageData.contentType, 'image/jpeg');

    const ownImage = await fetch(`${baseUrl}${imageData.url}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(ownImage.status, 200);
    assert.equal(ownImage.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(Buffer.from(await ownImage.arrayBuffer()), Buffer.from([0xff, 0xd8, 0xff, 0x00]));

    const maxSizePng = Buffer.alloc(5 * 1024 * 1024);
    maxSizePng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const maxSizeImage = await upload(
      customerToken,
      '/api/uploads/request-photos',
      maxSizePng,
      'image/png',
      'max-size.png',
    );
    assert.equal(maxSizeImage.status, 201);
    assert.equal((await maxSizeImage.json()).data.size, 5 * 1024 * 1024);

    const anonymousImage = await fetch(`${baseUrl}${imageData.url}`);
    assert.equal(anonymousImage.status, 403);
    const wrongRole = await upload(
      customerToken,
      '/api/uploads/portfolio',
      Buffer.from([0xff, 0xd8, 0xff]),
      'image/jpeg',
      'portfolio.jpg',
    );
    assert.equal(wrongRole.status, 403);

    const invalidContent = await upload(
      customerToken,
      '/api/uploads/request-photos',
      Buffer.from('not an image'),
      'image/jpeg',
      'fake.jpg',
    );
    assert.equal(invalidContent.status, 400);
    assert.equal(fake.uploads.length, 2);

    const oversized = await upload(
      customerToken,
      '/api/uploads/request-photos',
      Buffer.alloc(5 * 1024 * 1024 + 1, 0x00),
      'image/png',
      'large.png',
    );
    assert.equal(oversized.status, 413);
    assert.equal(fake.uploads.length, 2);

    const filesBeforeMetadataFailure = await readdir(uploadDirectory);
    fake.setUploadInsertFailure(true);
    const metadataFailure = await upload(
      customerToken,
      '/api/uploads/request-photos',
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      'image/png',
      'valid.png',
    );
    fake.setUploadInsertFailure(false);
    assert.equal(metadataFailure.status, 500);
    assert.equal(fake.uploads.length, 2);
    assert.deepEqual(await readdir(uploadDirectory), filesBeforeMetadataFailure);
    assert.deepEqual(await readdir(path.join(uploadDirectory, '.staging')), []);

    const providerToken = await register('upload-provider@homefix.lk', 'PROVIDER');
    const evidence = await upload(
      providerToken,
      '/api/uploads/verification-evidence',
      Buffer.from('%PDF-1.7\n'),
      'application/pdf',
      'verification.pdf',
    );
    assert.equal(evidence.status, 201);
    const evidenceData = (await evidence.json()).data;
    const privateEvidence = await fetch(`${baseUrl}${evidenceData.url}`, {
      headers: { Authorization: `Bearer ${providerToken}` },
    });
    assert.equal(privateEvidence.status, 200);
    assert.equal(privateEvidence.headers.get('cache-control'), 'private, no-store');
    assert.equal(privateEvidence.headers.get('content-disposition'), 'attachment');

    const otherAccountEvidence = await fetch(`${baseUrl}${evidenceData.url}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(otherAccountEvidence.status, 403);

    const portfolio = await upload(
      providerToken,
      '/api/uploads/portfolio',
      Buffer.from([0xff, 0xd8, 0xff, 0x01]),
      'image/jpeg',
      'work.jpg',
    );
    assert.equal(portfolio.status, 201);
    const portfolioData = (await portfolio.json()).data;
    const profileResponse = await fetch(`${baseUrl}/api/providers/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${providerToken}`,
      },
      body: JSON.stringify({
        businessName: 'Upload Test Services',
        description: 'Provider profile used to validate portfolio media.',
        categoryIds: ['cat-1'],
        serviceAreas: ['Colombo 05'],
        location: { district: 'Colombo', city: 'Nugegoda', coordinates: { latitude: 6.84, longitude: 79.93 } },
        portfolioUrls: [portfolioData.url],
        verificationEvidenceUrls: [evidenceData.url],
      }),
    });
    assert.equal(profileResponse.status, 201);
    const profile = (await profileResponse.json()).data;

    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@homefix.lk', password: 'AdminPassword123' }),
    });
    const adminToken = (await adminLogin.json()).data.accessToken;
    const approveProfile = await fetch(`${baseUrl}/api/admin/providers/${profile.id}/verification`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'APPROVED', reason: 'Upload test approval' }),
    });
    assert.equal(approveProfile.status, 200);

    const publicPortfolio = await fetch(`${baseUrl}${portfolioData.url}`);
    assert.equal(publicPortfolio.status, 200);
    assert.equal(publicPortfolio.headers.get('cache-control'), 'public, max-age=3600');
    const publicProfileResponse = await fetch(`${baseUrl}/api/providers/${profile.id}`);
    const publicProfile = (await publicProfileResponse.json()).data;
    assert.equal('verificationEvidenceUrls' in publicProfile, false);

    const adminEvidence = await fetch(`${baseUrl}${evidenceData.url}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminEvidence.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(uploadDirectory, { recursive: true, force: true });
  }
});

test('location lookup and coordinate validation are available without authentication', async () => {
  const { server, baseUrl } = await startTestServer({ maxAttempts: 10, windowMs: 60_000 });

  try {
    const districtsResponse = await fetch(`${baseUrl}/api/locations/districts`);
    assert.equal(districtsResponse.status, 200);
    const districts = (await districtsResponse.json()).data;
    assert.equal(districts.source, 'MANUAL');
    assert.equal(districts.districts.length, 25);

    const validLocation = await fetch(`${baseUrl}/api/locations/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        district: 'gampaha',
        city: 'Katunayake',
        coordinates: { latitude: 7.18, longitude: 79.88 },
      }),
    });
    assert.equal(validLocation.status, 200);
    assert.deepEqual((await validLocation.json()).data, {
      district: 'Gampaha',
      city: 'Katunayake',
      coordinates: { latitude: 7.18, longitude: 79.88 },
      source: 'MANUAL',
    });

    const invalidLocation = await fetch(`${baseUrl}/api/locations/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        district: 'Gampaha',
        city: 'Katunayake',
        coordinates: { latitude: 20, longitude: 79.88 },
      }),
    });
    assert.equal(invalidLocation.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Admin can warn, suspend, and reactivate accounts with a recorded history', async () => {
  const { server, baseUrl, fake } = await startTestServer({ maxAttempts: 20, windowMs: 60_000 });

  try {
    const registration = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'moderation-customer@homefix.lk',
        password: 'ModerationPassword123',
        role: 'CUSTOMER',
        termsAccepted: true,
      }),
    });
    const registeredUser = (await registration.json()).data;
    const userId = registeredUser.user.id;

    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@homefix.lk', password: 'AdminPassword123' }),
    });
    const adminToken = (await adminLogin.json()).data.accessToken;
    const adminId = fake.users.find((user) => user.role === 'ADMIN')._id;
    const updateAccount = (accountStatus, reason) => fetch(`${baseUrl}/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ accountStatus, reason }),
    });

    const warn = await updateAccount('WARNED', 'Please follow the marketplace rules');
    assert.equal(warn.status, 200);
    const warnedUser = (await warn.json()).data;
    assert.equal(warnedUser.accountStatus, 'WARNED');
    assert.equal(warnedUser.active, true);
    assert.deepEqual(warnedUser.moderationHistory[0], {
      status: 'WARNED',
      reason: 'Please follow the marketplace rules',
      adminId: String(adminId),
      createdAt: warnedUser.moderationHistory[0].createdAt,
    });

    const userToken = registeredUser.accessToken;
    const warnedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(warnedMe.status, 200);

    const suspended = await updateAccount('SUSPENDED', 'Repeated policy violations');
    assert.equal(suspended.status, 200);
    assert.equal((await suspended.json()).data.moderationHistory.length, 2);
    const blockedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(blockedMe.status, 401);

    const reactivated = await updateAccount('ACTIVE', 'Appeal reviewed');
    assert.equal(reactivated.status, 200);
    assert.equal((await reactivated.json()).data.moderationHistory.length, 3);
    const activeMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(activeMe.status, 200);
    assert.equal((await activeMe.json()).data.accountStatus, 'ACTIVE');

    const adminUsers = await fetch(`${baseUrl}/api/admin/users?search=moderation-customer`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminUsers.status, 200);
    assert.equal((await adminUsers.json()).data[0].moderationHistory.length, 3);

    const directDeactivation = await updateAccount('DEACTIVATED', 'Not allowed here');
    assert.equal(directDeactivation.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Admin search routes cover providers, requests, bookings, complaints, reviews, and audit events', async () => {
  const { server, baseUrl } = await startTestServer({ maxAttempts: 10, windowMs: 60_000 });

  try {
    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@homefix.lk', password: 'AdminPassword123' }),
    });
    const adminToken = (await adminLogin.json()).data.accessToken;
    const headers = { Authorization: `Bearer ${adminToken}` };

    for (const endpoint of [
      '/api/admin/providers?status=APPROVED&area=Colombo',
      '/api/admin/requests?status=OPEN&search=repair',
      '/api/admin/bookings?status=COMPLETED&search=booking',
      '/api/admin/complaints?status=OPEN&targetType=BOOKING',
      '/api/admin/reviews?visible=false&rating=1',
      '/api/admin/audit?action=USER_UPDATED&targetType=USER',
    ]) {
      const response = await fetch(`${baseUrl}${endpoint}`, { headers });
      assert.equal(response.status, 200, endpoint);
      assert.ok(Array.isArray((await response.json()).data), endpoint);
    }

    const invalidFilter = await fetch(`${baseUrl}/api/admin/requests?status=UNKNOWN`, { headers });
    assert.equal(invalidFilter.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('password recovery sends a usable link only to a registered account', async (t) => {
  const inbox = [];
  const frontendOrigin = 'http://localhost:5173';
  const resetEmailService = createPasswordResetEmailService({
    transport: { async sendMail(message) { inbox.push(message); } },
    from: 'homefix@example.test',
    frontendOrigin,
  });
  const { server, baseUrl } = await startTestServer(undefined, undefined, resetEmailService);
  t.after(() => server.close());
  async function post(endpoint, body) {
    return fetch(`${baseUrl}/api/auth/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  const unknown = await post('forgot-password', { email: 'unknown@example.test' });
  assert.equal(unknown.status, 200);
  const publicResponse = await unknown.json();
  assert.equal(publicResponse.data, null);
  assert.equal(inbox.length, 0);

  const email = 'admin@homefix.lk';
  const known = await post('forgot-password', { email });
  assert.equal(known.status, 200);
  assert.deepEqual(await known.json(), publicResponse);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].to, email);
  const link = new URL(inbox[0].text.match(/https?:\/\/\S+/)[0]);
  assert.equal(link.origin, frontendOrigin);
  assert.equal(link.pathname, '/reset-password');

  const password = 'NewPasswordForTest123';
  const token = link.searchParams.get('token');
  assert.ok(token);
  const reset = await post('reset-password', { token, newPassword: password });
  assert.equal(reset.status, 200);
  const login = await post('login', { email, password });
  assert.equal(login.status, 200);
});
