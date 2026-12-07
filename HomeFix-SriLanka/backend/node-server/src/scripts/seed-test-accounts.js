import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { loadConfig } from '../config/env.js';
import { connectDatabase } from '../db/mongo.js';
import { createUserRepository } from '../repositories/user.repository.js';
import { createServiceRepository } from '../repositories/service.repository.js';
import { createProviderRepository } from '../repositories/provider.repository.js';
import { createAuditRepository } from '../repositories/audit.repository.js';
import { createAuthService } from '../services/auth.service.js';
import { createProviderService } from '../services/provider.service.js';
import { createLocationService } from '../services/location.service.js';

const config = loadConfig();
const allowMainDatabase = String(process.env.HOMEFIX_ALLOW_MAIN_DATABASE_TEST_SEED).toLowerCase() === 'true';
if (config.dbName !== 'homefix_test' && !(config.dbName === 'homefix' && allowMainDatabase)) {
  throw new Error(
    'Refusing to seed accounts. Use homefix_test, or explicitly set HOMEFIX_ALLOW_MAIN_DATABASE_TEST_SEED=true for homefix.',
  );
}

const db = await connectDatabase(config.mongodbUri, config.dbName);

try {
  const userRepository = createUserRepository(db.collections.users);
  const serviceRepository = createServiceRepository(db.collections.services);
  const providerRepository = createProviderRepository(db.collections.providers);
  const auditRepository = createAuditRepository(db.collections.audit);
  const authService = createAuthService({
    userRepository,
    jwtKey: config.jwtKey,
    jwtTtlSeconds: config.jwtTtlSeconds,
  });
  const providerService = createProviderService({ providerRepository, auditRepository, locationService: createLocationService() });
  const runId = randomBytes(5).toString('hex');
  const credentials = [];

  for (let index = 1; index <= 2; index += 1) {
    const password = randomBytes(18).toString('base64url');
    const user = await authService.register({
      email: `qa.customer.${runId}.${index}@example.com`,
      password,
      role: 'CUSTOMER',
      displayName: `QA Test Customer ${index}`,
      termsAccepted: true,
    });
    credentials.push({
      role: 'CUSTOMER',
      email: user.user.email,
      password,
    });
  }

  const categories = await Promise.all([
    serviceRepository.insert({
      slug: `qa-electrical-${runId}`,
      name: 'QA Electrical',
      description: 'Synthetic service category for QA testing.',
      active: true,
      sortOrder: 900,
      createdAt: new Date(),
    }),
    serviceRepository.insert({
      slug: `qa-plumbing-${runId}`,
      name: 'QA Plumbing',
      description: 'Synthetic service category for QA testing.',
      active: true,
      sortOrder: 901,
      createdAt: new Date(),
    }),
  ]);

  for (let index = 1; index <= 2; index += 1) {
    const password = randomBytes(18).toString('base64url');
    const user = await authService.register({
      email: `qa.worker.${runId}.${index}@example.com`,
      password,
      role: 'PROVIDER',
      displayName: `QA Test Worker ${index}`,
      termsAccepted: true,
    });
    const category = categories[index - 1];
    const profile = await providerService.createProfile(user.user.id, {
      businessName: `QA ${index === 1 ? 'Electrical' : 'Plumbing'} Services ${runId}`,
      description: 'Synthetic provider profile created for QA testing.',
      categoryIds: [String(category._id)],
      serviceAreas: ['Colombo'],
      location: {
        district: 'Colombo',
        city: 'Colombo',
        coordinates: { latitude: 6.9271, longitude: 79.8612 },
      },
      portfolioUrls: [],
      verificationEvidenceUrls: [],
      availabilityNote: 'QA sample profile',
      yearsExperience: index,
      indicativePriceFromLkr: 2500,
      indicativePriceToLkr: 10000,
    });

    credentials.push({
      role: 'PROVIDER',
      email: user.user.email,
      password,
      businessName: profile.businessName,
      verificationStatus: profile.verificationStatus,
    });
  }

  console.log(JSON.stringify({
    event: 'QA_TEST_ACCOUNTS_CREATED',
    database: config.dbName,
    credentials,
  }, null, 2));
} finally {
  await db.close();
}
