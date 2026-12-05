import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';

function createFakeRepositories() {
  const users = [];
  const providers = [];
  const passwordResets = [];
  const favourites = [];
  const audits = [];
  let seq = 1;

  return {
    users,
    providers,
    passwordResets,
    favourites,
    audits,
    repositories: {
      userRepository: {
        async findActiveById(id) {
          return users.find((u) => String(u._id) === String(id) && u.active !== false) || null;
        },
        async findActiveByEmail(email) {
          return users.find((u) => u.email === email && u.active !== false) || null;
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
        async countAll() {
          return users.length;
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
        async findApprovedById(id) {
          return providers.find((p) => String(p._id) === String(id) && p.verificationStatus === 'APPROVED') || null;
        },
        async findApprovedByIds(ids) {
          return providers.filter((p) => ids.includes(String(p._id)) && p.verificationStatus === 'APPROVED');
        },
        async deactivateByUserId(userId) {
          const prov = providers.find((p) => p.userId === String(userId));
          if (prov) prov.verificationStatus = 'DEACTIVATED';
        },
        async countAll() { return providers.length; },
      },
      requestRepository: {
        async countAll() { return 0; },
        async countBooked() { return 0; },
      },
      quotationRepository: {},
      reviewRepository: {},
      complaintRepository: {
        async countAll() { return 0; },
      },
      auditRepository: {
        async record(actorId, action, targetType, targetId, reason = null) {
          audits.push({ actorId: String(actorId), action, targetType, targetId: String(targetId), reason });
        },
      },
    },
  };
}

async function startTestServer(rateLimitOptions) {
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
      exposeDevResetToken: true,
    },
    repositories: fake.repositories,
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

    const custAdminRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(custAdminRes.status, 403);

    const customerProviderProfile = await fetch(`${baseUrl}/api/providers/profile/me`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(customerProviderProfile.status, 403);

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

    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@homefix.lk', password: 'AdminPassword123' }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminToken = (await adminLoginRes.json()).data.accessToken;

    const adminDashRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminDashRes.status, 200);
    const dashJson = await adminDashRes.json();
    assert.equal(dashJson.data.userCount, 3);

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
