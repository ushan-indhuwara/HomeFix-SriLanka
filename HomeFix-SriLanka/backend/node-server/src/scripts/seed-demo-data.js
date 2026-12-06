import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { loadConfig } from '../config/env.js';
import { connectDatabase } from '../db/mongo.js';
import { createUserRepository } from '../repositories/user.repository.js';
import { createAuthService } from '../services/auth.service.js';

// Docker Compose keeps its environment file at the frontend project root.
dotenv.config({ path: resolve(fileURLToPath(new URL('../../../../.env', import.meta.url))) });

const config = loadConfig();
if (config.dbName !== 'homefix_demo') {
  throw new Error('Refusing to seed demo data outside the isolated homefix_demo database. Set MONGODB_DB_NAME=homefix_demo first.');
}

const demoPassword = process.env.HOMEFIX_DEMO_PASSWORD || 'HomeFixDemo!2026';
if (demoPassword.length < 12) throw new Error('HOMEFIX_DEMO_PASSWORD must be at least 12 characters.');

const demoCustomer = {
  email: 'demo.customer@example.test',
  displayName: 'Demo Customer',
  phoneNumber: '0700000001',
};

const demoProviders = [
  {
    email: 'demo.electrician@example.test',
    displayName: 'Demo Electrical Professional',
    phoneNumber: '0700000002',
    slug: 'electrical',
    category: 'Electrical',
    businessName: 'Colombo Spark Electrical',
    description: 'Demo listing: home wiring, lighting installation and electrical fault repairs around Colombo.',
    areas: ['Colombo 05', 'Colombo 07'],
    yearsExperience: 8,
    priceFrom: 2500,
    priceTo: 18000,
  },
  {
    email: 'demo.plumber@example.test',
    displayName: 'Demo Plumbing Professional',
    phoneNumber: '0700000003',
    slug: 'plumbing',
    category: 'Plumbing',
    businessName: 'Nugegoda Pipe & Tap',
    description: 'Demo listing: tap and pipe repairs, leak detection and bathroom plumbing for homes.',
    areas: ['Nugegoda', 'Colombo 06'],
    yearsExperience: 6,
    priceFrom: 3000,
    priceTo: 22000,
  },
  {
    email: 'demo.ac@example.test',
    displayName: 'Demo AC Professional',
    phoneNumber: '0700000004',
    slug: 'air-conditioning',
    category: 'Air Conditioning',
    businessName: 'CoolCare Air Conditioning',
    description: 'Demo listing: air conditioner servicing, cleaning and cooling fault repairs.',
    areas: ['Colombo 03', 'Kandy'],
    yearsExperience: 7,
    priceFrom: 4000,
    priceTo: 25000,
  },
  {
    email: 'demo.cleaner@example.test',
    displayName: 'Demo Cleaning Professional',
    phoneNumber: '0700000005',
    slug: 'home-cleaning',
    category: 'Home Cleaning',
    businessName: 'FreshNest Home Cleaning',
    description: 'Demo listing: regular home cleaning and one-time deep cleaning for apartments and houses.',
    areas: ['Galle', 'Kandy'],
    yearsExperience: 5,
    priceFrom: 5000,
    priceTo: 30000,
  },
];

const demoRequests = [
  { key: 'electrical-colombo-05', provider: 0, area: 'Colombo 05', description: 'Demo request: replace two ceiling lights and check a flickering bedroom switch.' },
  { key: 'electrical-colombo-07', provider: 0, area: 'Colombo 07', description: 'Demo request: inspect a tripping circuit breaker and provide a repair estimate.' },
  { key: 'plumbing-nugegoda', provider: 1, area: 'Nugegoda', description: 'Demo request: repair a leaking kitchen sink pipe and check the cabinet for water damage.' },
  { key: 'plumbing-colombo-06', provider: 1, area: 'Colombo 06', description: 'Demo request: replace a bathroom tap and inspect low water pressure.' },
  { key: 'ac-colombo-03', provider: 2, area: 'Colombo 03', description: 'Demo request: service a wall-mounted air conditioner that is not cooling well.' },
  { key: 'ac-kandy', provider: 2, area: 'Kandy', description: 'Demo request: clean an air conditioner and check an unusual noise from the indoor unit.' },
  { key: 'cleaning-galle', provider: 3, area: 'Galle', description: 'Demo request: quote for a deep clean of a two-bedroom home before moving in.' },
  { key: 'cleaning-kandy', provider: 3, area: 'Kandy', description: 'Demo request: arrange a one-time home cleaning for a small family house.' },
];

const db = await connectDatabase(config.mongodbUri, config.dbName);

try {
  const userRepository = createUserRepository(db.collections.users);
  await db.collections.requests.createIndex({ demoSeedKey: 1 }, { unique: true, sparse: true });
  const authService = createAuthService({
    userRepository,
    jwtKey: config.jwtKey,
    jwtTtlSeconds: config.jwtTtlSeconds,
  });

  async function ensureDemoUser(account, role) {
    const existing = await userRepository.findByEmail(account.email);
    if (existing) {
      if (existing.role !== role) throw new Error(`Demo email ${account.email} is already used by a ${existing.role} account.`);
      return existing;
    }
    const created = await authService.register({
      ...account,
      password: demoPassword,
      role,
      termsAccepted: true,
    });
    return userRepository.findByEmail(created.user.email);
  }

  const customer = await ensureDemoUser(demoCustomer, 'CUSTOMER');
  const now = new Date();
  const categories = new Map();

  for (const provider of demoProviders) {
    let category = await db.collections.services.findOne({ slug: provider.slug });
    if (!category) {
      const document = {
        slug: provider.slug,
        name: provider.category,
        description: `Demo service category for ${provider.category.toLowerCase()} work.`,
        active: true,
        sortOrder: 100,
        createdAt: now,
      };
      const result = await db.collections.services.insertOne(document);
      category = { ...document, _id: result.insertedId };
    } else if (!category.active) {
      await db.collections.services.updateOne({ _id: category._id }, { $set: { active: true } });
      category.active = true;
    }
    categories.set(provider.slug, String(category._id));
  }

  const providerUsers = [];
  for (const provider of demoProviders) {
    const user = await ensureDemoUser(provider, 'PROVIDER');
    providerUsers.push(user);
    const oldProfile = await db.collections.providers.findOne({ userId: String(user._id) });
    const profile = {
      userId: String(user._id),
      businessName: provider.businessName,
      description: provider.description,
      categoryIds: [categories.get(provider.slug)],
      categoryName: provider.category,
      serviceAreas: provider.areas,
      portfolioUrls: [],
      verificationEvidenceUrls: [],
      availabilityNote: 'Demo availability: weekdays and weekends by arrangement.',
      yearsExperience: provider.yearsExperience,
      indicativePriceFromLkr: provider.priceFrom,
      indicativePriceToLkr: provider.priceTo,
      verificationStatus: 'APPROVED',
      ratingAverage: 0,
      reviewCount: 0,
      verifiedAt: now,
      createdAt: oldProfile?.createdAt || now,
      updatedAt: now,
      isDemo: true,
    };
    await db.collections.providers.updateOne(
      { userId: String(user._id) },
      { $set: profile },
      { upsert: true },
    );
  }

  for (const [index, example] of demoRequests.entries()) {
    const provider = demoProviders[example.provider];
    const key = `homefix-demo:${example.key}`;
    const existing = await db.collections.requests.findOne({ demoSeedKey: key });
    if (existing) continue;
    const openedAt = new Date(now.getTime() + index * 60_000);
    await db.collections.requests.insertOne({
      demoSeedKey: key,
      isDemo: true,
      customerId: String(customer._id),
      categoryId: categories.get(provider.slug),
      description: example.description,
      area: example.area,
      address: `Demo address, ${example.area}`,
      contactPreference: 'EMAIL',
      preferredDateTime: new Date(now.getTime() + (index + 2) * 24 * 60 * 60 * 1000),
      photoUrls: [],
      status: 'OPEN',
      acceptedQuotationId: null,
      booking: null,
      openedAt,
      expiresAt: new Date(openedAt.getTime() + 30 * 24 * 60 * 60 * 1000),
      createdAt: openedAt,
      updatedAt: openedAt,
    });
  }

  console.log(`Seeded ${demoProviders.length} demo professionals and ${demoRequests.length} demo customer requests in ${config.dbName}.`);
  console.log(`Demo customer: ${demoCustomer.email}`);
  console.log(`Demo professionals: ${demoProviders.map(({ email }) => email).join(', ')}`);
  console.log(`Demo password: ${demoPassword}`);
} finally {
  await db.close();
}
