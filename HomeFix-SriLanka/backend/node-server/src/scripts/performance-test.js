import { MongoClient } from 'mongodb';
import { performance } from 'node:perf_hooks';

const DATABASE_NAME = 'homefix_performance_test';
const PROVIDER_COUNT = 10_000;
const CONCURRENT_USERS = 100;
const REQUESTS_PER_USER = 10;
const USER_ID_PREFIX = '__homefix_performance_test__:';
const API_URL = process.env.HOMEFIX_PERFORMANCE_API_URL || 'http://127.0.0.1:8081';

function assertSafeTarget() {
  const uri = process.env.MONGODB_URI;
  if (!uri || process.env.MONGODB_DB_NAME !== DATABASE_NAME || process.env.HOMEFIX_PERFORMANCE_CONFIRM !== 'YES') {
    throw new Error(`Set MONGODB_DB_NAME=${DATABASE_NAME} and HOMEFIX_PERFORMANCE_CONFIRM=YES to seed the local performance database.`);
  }

  const mongoUrl = new URL(uri);
  if (mongoUrl.protocol !== 'mongodb:' || !['localhost', '127.0.0.1'].includes(mongoUrl.hostname)) {
    throw new Error('Performance tests may only connect to a MongoDB instance on this computer.');
  }

  const apiUrl = new URL(API_URL);
  if (!['localhost', '127.0.0.1'].includes(apiUrl.hostname)) {
    throw new Error('Performance tests may only call an API running on this computer.');
  }
}

function percentile(samples, value) {
  return samples[Math.ceil(samples.length * value) - 1];
}

async function seedProviders(collection) {
  await collection.deleteMany({
    userId: { $regex: `^${USER_ID_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` },
  });

  const now = new Date();
  for (let offset = 0; offset < PROVIDER_COUNT; offset += 1000) {
    const docs = Array.from({ length: Math.min(1000, PROVIDER_COUNT - offset) }, (_, index) => {
      const number = offset + index;
      return {
        userId: `${USER_ID_PREFIX}${number}`,
        businessName: `Performance Provider ${number}`,
        description: 'Synthetic record for local API performance testing.',
        categoryIds: ['performance-category'],
        serviceAreas: ['Colombo'],
        portfolioUrls: [],
        verificationEvidenceUrls: [],
        availabilityNote: 'Weekdays',
        yearsExperience: number % 31,
        indicativePriceFromLkr: 1000 + (number % 50_000),
        indicativePriceToLkr: 10_000 + (number % 100_000),
        verificationStatus: 'APPROVED',
        ratingAverage: (number % 51) / 10,
        reviewCount: number % 100,
        createdAt: now,
        updatedAt: now,
      };
    });
    await collection.insertMany(docs, { ordered: false });
  }
}

async function main() {
  assertSafeTarget();
  const mongoClient = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await mongoClient.connect();

  try {
    const providers = mongoClient.db(DATABASE_NAME).collection('provider_profiles');
    await seedProviders(providers);

    const health = await fetch(`${API_URL}/api/health`);
    if (!health.ok) throw new Error(`API health check failed with HTTP ${health.status}.`);

    const samples = [];
    for (let user = 0; user < CONCURRENT_USERS; user += 1) {
      samples.push((async () => {
        const userSamples = [];
        for (let request = 0; request < REQUESTS_PER_USER; request += 1) {
          const startedAt = performance.now();
          const response = await fetch(`${API_URL}/api/providers?area=Colombo&sort=rating`);
          const body = await response.json();
          const elapsedMs = performance.now() - startedAt;
          if (!response.ok || body.success !== true || !Array.isArray(body.data)) {
            throw new Error(`Provider search failed with HTTP ${response.status}.`);
          }
          userSamples.push(elapsedMs);
        }
        return userSamples;
      })());
    }

    const latencies = (await Promise.all(samples)).flat().sort((a, b) => a - b);
    const result = {
      database: DATABASE_NAME,
      seededProviders: PROVIDER_COUNT,
      concurrentUsers: CONCURRENT_USERS,
      requests: latencies.length,
      latencyMs: {
        p50: Number(percentile(latencies, 0.50).toFixed(2)),
        p95: Number(percentile(latencies, 0.95).toFixed(2)),
        p99: Number(percentile(latencies, 0.99).toFixed(2)),
        max: Number(latencies[latencies.length - 1].toFixed(2)),
      },
      searchP95Under3000Ms: percentile(latencies, 0.95) < 3000,
    };
    console.log(JSON.stringify(result, null, 2));
    if (!result.searchP95Under3000Ms) process.exitCode = 1;
  } finally {
    await mongoClient.close();
  }
}

main().catch((error) => {
  console.error(JSON.stringify({ event: 'PERFORMANCE_TEST_FAILED', error: error.message }));
  process.exitCode = 1;
});
