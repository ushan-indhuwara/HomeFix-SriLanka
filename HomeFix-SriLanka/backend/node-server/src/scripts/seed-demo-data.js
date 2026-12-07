import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { loadConfig } from '../config/env.js';
import { connectDatabase } from '../db/mongo.js';
import { createUserRepository } from '../repositories/user.repository.js';
import { createAuthService } from '../services/auth.service.js';

// Docker Compose keeps its environment file at the frontend project root.
dotenv.config({ path: resolve(fileURLToPath(new URL('../../../../.env', import.meta.url))) });
dotenv.config();

const config = loadConfig();
if (config.dbName !== 'homefix_demo') {
  throw new Error('Refusing to seed demo data outside the isolated homefix_demo database. Set MONGODB_DB_NAME=homefix_demo first.');
}

const demoPassword = process.env.HOMEFIX_DEMO_PASSWORD || 'HomeFixDemo!2026';
if (demoPassword.length < 12) throw new Error('HOMEFIX_DEMO_PASSWORD must be at least 12 characters.');

const demoCustomers = [
  { email: 'demo.customer@example.test', displayName: 'Amaya Perera', phoneNumber: '0700000001' },
  { email: 'demo.customer2@example.test', displayName: 'Kasun Silva', phoneNumber: '0700000006' },
  { email: 'demo.customer3@example.test', displayName: 'Nadeesha Fernando', phoneNumber: '0700000007' },
];

const demoProviders = [
  {
    email: 'demo.electrician@example.test',
    displayName: 'Demo Electrical Professional',
    phoneNumber: '0700000002',
    slug: 'electrical',
    category: 'Electrical',
    businessName: 'Colombo Spark Electrical',
    description: 'Colombo Spark Electrical provides residential electrical repairs, lighting upgrades, wiring inspections and fault finding. Every visit starts with a clear inspection and a written scope before work begins.',
    services: ['Lighting installation', 'Electrical fault finding', 'Wiring inspection', 'Switch and socket repair'],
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
    description: 'Nugegoda Pipe & Tap handles household plumbing repairs, leak detection, tap replacement and bathroom fitting work. We explain the repair options and expected cost before starting.',
    services: ['Leak detection', 'Tap replacement', 'Kitchen pipe repair', 'Bathroom fittings'],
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
    description: 'CoolCare Air Conditioning offers home AC cleaning, seasonal servicing, installation support and cooling fault checks. Service includes a clear checklist and practical maintenance advice.',
    services: ['AC servicing', 'Filter and coil cleaning', 'Cooling fault checks', 'Installation support'],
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
    description: 'FreshNest Home Cleaning provides scheduled housekeeping and one-time deep cleans for apartments and family homes. Choose the rooms and tasks you need, then receive a tailored quote.',
    services: ['Deep cleaning', 'Move-in cleaning', 'Kitchen and bathroom cleaning', 'Regular housekeeping'],
    areas: ['Galle', 'Kandy'],
    yearsExperience: 5,
    priceFrom: 5000,
    priceTo: 30000,
  },
];

const demoRequests = [
  { key: 'electrical-colombo-05', customer: 0, provider: 0, area: 'Colombo 05', description: 'Demo request: replace two ceiling lights and check a flickering bedroom switch.' },
  { key: 'electrical-colombo-07', customer: 1, provider: 0, area: 'Colombo 07', description: 'Demo request: inspect a tripping circuit breaker and provide a repair estimate.' },
  { key: 'plumbing-nugegoda', customer: 2, provider: 1, area: 'Nugegoda', description: 'Demo request: repair a leaking kitchen sink pipe and check the cabinet for water damage.' },
  { key: 'plumbing-colombo-06', customer: 0, provider: 1, area: 'Colombo 06', description: 'Demo request: replace a bathroom tap and inspect low water pressure.' },
  { key: 'ac-colombo-03', customer: 1, provider: 2, area: 'Colombo 03', description: 'Demo request: service a wall-mounted air conditioner that is not cooling well.' },
  { key: 'ac-kandy', customer: 2, provider: 2, area: 'Kandy', description: 'Demo request: clean an air conditioner and check an unusual noise from the indoor unit.' },
  { key: 'cleaning-galle', customer: 0, provider: 3, area: 'Galle', description: 'Demo request: quote for a deep clean of a two-bedroom home before moving in.' },
  { key: 'cleaning-kandy', customer: 1, provider: 3, area: 'Kandy', description: 'Demo request: arrange a one-time home cleaning for a small family house.' },
];

const demoReviews = [
  { provider: 0, customer: 0, rating: 5, comment: 'The electrician explained the issue clearly, replaced the fittings neatly, and checked everything before leaving.' },
  { provider: 0, customer: 1, rating: 5, comment: 'On time and professional. The written estimate matched the agreed work.' },
  { provider: 0, customer: 2, rating: 4, comment: 'Good communication and careful work on the lighting repair.' },
  { provider: 1, customer: 1, rating: 5, comment: 'Found the leak quickly and left the kitchen clean after the repair.' },
  { provider: 1, customer: 2, rating: 5, comment: 'Clear quote, quality tap replacement, and helpful advice about water pressure.' },
  { provider: 1, customer: 0, rating: 4, comment: 'Friendly service and the pipe repair was completed as promised.' },
  { provider: 2, customer: 2, rating: 5, comment: 'The AC service was thorough and the cooling issue is resolved.' },
  { provider: 2, customer: 0, rating: 5, comment: 'Professional inspection and a clear explanation of the maintenance needed.' },
  { provider: 2, customer: 1, rating: 4, comment: 'Good service and useful tips for keeping the unit clean.' },
  { provider: 3, customer: 0, rating: 5, comment: 'The team followed the agreed checklist and did a careful deep clean.' },
  { provider: 3, customer: 1, rating: 4, comment: 'Easy to arrange and the home was left tidy.' },
  { provider: 3, customer: 2, rating: 5, comment: 'Reliable cleaning service with clear communication throughout.' },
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

  const customers = await Promise.all(demoCustomers.map((account) => ensureDemoUser(account, 'CUSTOMER')));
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
      serviceNames: provider.services,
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
      ratingAverage: oldProfile?.ratingAverage || 0,
      reviewCount: oldProfile?.reviewCount || 0,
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
    const openedAt = new Date(now.getTime() - (demoRequests.length - index) * 60_000);
    await db.collections.requests.insertOne({
      demoSeedKey: key,
      isDemo: true,
      customerId: String(customers[example.customer]._id),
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

  for (const [index, example] of demoReviews.entries()) {
    const provider = demoProviders[example.provider];
    const providerProfile = await db.collections.providers.findOne({ userId: String(providerUsers[example.provider]._id) });
    const bookingId = `homefix-demo-booking:${provider.slug}:${index + 1}`;
    const key = `homefix-demo:completed:${provider.slug}:${index + 1}`;
    let request = await db.collections.requests.findOne({ demoSeedKey: key });
    if (!request) {
      const completedAt = new Date(now.getTime() - (index + 1) * 86_400_000);
      const result = await db.collections.requests.insertOne({
        demoSeedKey: key,
        isDemo: true,
        customerId: String(customers[example.customer]._id),
        categoryId: categories.get(provider.slug),
        description: `Demo completed job: ${provider.services[index % provider.services.length].toLowerCase()} for a home in ${provider.areas[index % provider.areas.length]}.`,
        area: provider.areas[index % provider.areas.length],
        address: `Demo address, ${provider.areas[index % provider.areas.length]}`,
        contactPreference: 'EMAIL',
        preferredDateTime: completedAt,
        photoUrls: [],
        status: 'BOOKED',
        acceptedQuotationId: `homefix-demo-quotation:${index + 1}`,
        booking: {
          id: bookingId,
          requestId: null,
          quotationId: `homefix-demo-quotation:${index + 1}`,
          customerId: String(customers[example.customer]._id),
          providerId: String(providerProfile._id),
          amountLkr: provider.priceFrom + (index + 1) * 500,
          status: 'COMPLETED',
          statusHistory: [{ status: 'COMPLETED', changedAt: completedAt, changedBy: String(providerUsers[example.provider]._id) }],
          completedAt,
        },
        openedAt: completedAt,
        expiresAt: completedAt,
        createdAt: completedAt,
        updatedAt: completedAt,
      });
      request = { _id: result.insertedId, booking: { id: bookingId } };
      await db.collections.requests.updateOne({ _id: result.insertedId }, { $set: { 'booking.requestId': String(result.insertedId) } });
    }
    const reviewDoc = {
      bookingId: request.booking.id,
      providerId: String(providerProfile._id),
      customerId: String(customers[example.customer]._id),
      rating: example.rating,
      comment: example.comment,
      visible: true,
      isDemo: true,
      createdAt: new Date(now.getTime() - (demoReviews.length - index) * 86_400_000),
    };
    await db.collections.reviews.updateOne({ bookingId }, { $set: reviewDoc }, { upsert: true });
  }

  for (let index = 0; index < demoProviders.length; index += 1) {
    const profile = await db.collections.providers.findOne({ userId: String(providerUsers[index]._id) });
    const reviews = await db.collections.reviews.find({ providerId: String(profile._id), visible: true }).toArray();
    const ratingAverage = reviews.length ? reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length : 0;
    await db.collections.providers.updateOne({ _id: profile._id }, { $set: { ratingAverage, reviewCount: reviews.length, updatedAt: now } });
  }

  console.log(`Seeded ${demoCustomers.length} demo customers, ${demoProviders.length} demo professionals, ${demoRequests.length} open requests and ${demoReviews.length} completed demo reviews in ${config.dbName}.`);
  console.log(`Demo customers: ${demoCustomers.map(({ email }) => email).join(', ')}`);
  console.log(`Demo professionals: ${demoProviders.map(({ email }) => email).join(', ')}`);
  console.log(`Demo password: ${demoPassword}`);
} finally {
  await db.close();
}
