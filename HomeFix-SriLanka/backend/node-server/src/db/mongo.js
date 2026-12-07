import { MongoClient } from 'mongodb';

export async function ensureUniqueIndex(collection, keys) {
  const keySig = JSON.stringify(keys);
  try {
    const existing = await collection.indexes();
    if (existing.some((idx) => idx.unique && JSON.stringify(idx.key) === keySig)) return;
  } catch (error) {
    if (error?.code !== 26) throw error;
  }
  await collection.createIndex(keys, { unique: true });
}

export async function connectDatabase(uri, dbName) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const db = client.db(dbName);

  const collections = {
    users: db.collection('users'),
    services: db.collection('service_categories'),
    providers: db.collection('provider_profiles'),
    requests: db.collection('service_requests'),
    quotations: db.collection('quotations'),
    messages: db.collection('booking_messages'),
    reviews: db.collection('reviews'),
    complaints: db.collection('complaints'),
    audit: db.collection('audit_events'),
    passwordResets: db.collection('password_resets'),
    favourites: db.collection('customer_favourites'),
    notifications: db.collection('user_notifications'),
    uploads: db.collection('uploads'),
    payments: db.collection('payments'),
  };

  await Promise.all([
    ensureUniqueIndex(collections.users, { email: 1 }),
    ensureUniqueIndex(collections.providers, { userId: 1 }),
    ensureUniqueIndex(collections.quotations, { requestId: 1, providerId: 1 }),
    ensureUniqueIndex(collections.reviews, { bookingId: 1 }),
    ensureUniqueIndex(collections.services, { slug: 1 }),
    ensureUniqueIndex(collections.passwordResets, { tokenHash: 1 }),
    ensureUniqueIndex(collections.favourites, { customerId: 1, providerId: 1 }),
    collections.requests.createIndex({ status: 1, expiresAt: 1 }),
    collections.requests.createIndex({ status: 1, categoryId: 1, expiresAt: 1 }),
    collections.quotations.createIndex({ status: 1, expiresAt: 1 }),
    collections.messages.createIndex({ bookingId: 1, createdAt: -1 }),
    collections.notifications.createIndex({ userId: 1, createdAt: -1 }),
    collections.uploads.createIndex({ ownerUserId: 1, createdAt: -1 }),
    collections.payments.createIndex({ bookingId: 1 }, { unique: true }),
    collections.payments.createIndex({ customerId: 1, createdAt: -1 }),
    collections.payments.createIndex({ providerId: 1, createdAt: -1 }),
  ]);

  return {
    client,
    db,
    collections,
    ping: () => db.command({ ping: 1 }),
    close: () => client.close(),
  };
}
