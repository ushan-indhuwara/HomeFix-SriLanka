import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { createMessageService } from '../src/services/message.service.js';
import { createMessageRepository } from '../src/repositories/message.repository.js';

function createMessageHarness() {
  const messages = [];
  const request = {
    booking: {
      id: 'booking-1',
      customerId: 'customer-1',
      providerId: 'provider-1',
    },
  };
  const service = createMessageService({
    requestRepository: {
      async findByBookingId(id) {
        return id === 'booking-1' ? request : null;
      },
    },
    providerRepository: {
      async findByUserId(userId) {
        return String(userId) === 'provider-user-1' ? { _id: 'provider-1' } : null;
      },
    },
    messageRepository: {
      async insert(doc) {
        const message = { ...doc, _id: new ObjectId() };
        messages.push(message);
        return message;
      },
      async findByIdForBooking(bookingId, id) {
        return messages.find(
          (message) => message.bookingId === String(bookingId) && String(message._id) === String(id),
        ) || null;
      },
      async listByBooking(bookingId, { before, limit }) {
        let list = messages.filter((message) => message.bookingId === String(bookingId));
        if (before) {
          list = list.filter((message) =>
            message.createdAt < before.createdAt ||
            (
              message.createdAt.getTime() === before.createdAt.getTime() &&
              String(message._id) < String(before._id)
            ),
          );
        }
        return list
          .sort((a, b) => b.createdAt - a.createdAt || String(b._id).localeCompare(String(a._id)))
          .slice(0, limit);
      },
    },
  });
  return { service, messages };
}

test('only booking participants can send messages and read the private thread', async () => {
  const { service, messages } = createMessageHarness();
  const sent = await service.send(
    { _id: 'customer-1', role: 'CUSTOMER' },
    'booking-1',
    { content: '  Could we confirm the arrival time?  ' },
  );
  assert.equal(sent.content, 'Could we confirm the arrival time?');
  assert.equal(sent.senderId, 'customer-1');
  assert.equal(sent.senderRole, 'CUSTOMER');

  const providerPage = await service.list(
    { _id: 'provider-user-1', role: 'PROVIDER' },
    'booking-1',
  );
  assert.equal(providerPage.messages.length, 1);
  assert.equal(providerPage.messages[0].id, sent.id);

  await assert.rejects(
    service.list({ _id: 'other-customer', role: 'CUSTOMER' }, 'booking-1'),
    (error) => error.status === 403,
  );
  await assert.rejects(
    service.send({ _id: 'other-provider', role: 'PROVIDER' }, 'booking-1', { content: 'Hello' }),
    (error) => error.status === 403,
  );
  await assert.rejects(
    service.send({ _id: 'customer-1', role: 'CUSTOMER' }, 'booking-1', { content: 'x'.repeat(2001) }),
    (error) => error.status === 400,
  );
  await assert.rejects(
    service.list({ _id: 'customer-1', role: 'CUSTOMER' }, 'missing-booking'),
    (error) => error.status === 404,
  );
  assert.equal(messages.length, 1);
});

test('message history is paginated chronologically and requires a cursor from the same booking', async () => {
  const { service } = createMessageHarness();
  const customer = { _id: 'customer-1', role: 'CUSTOMER' };
  const created = [];
  for (const content of ['first', 'second', 'third']) {
    created.push(await service.send(customer, 'booking-1', { content }));
  }

  const latestPage = await service.list(customer, 'booking-1', { limit: '2' });
  assert.deepEqual(latestPage.messages.map((message) => message.content), ['second', 'third']);
  assert.equal(latestPage.nextCursor, created[1].id);

  const olderPage = await service.list(customer, 'booking-1', {
    limit: '2',
    before: latestPage.nextCursor,
  });
  assert.deepEqual(olderPage.messages.map((message) => message.content), ['first']);
  assert.equal(olderPage.nextCursor, null);

  await assert.rejects(
    service.list(customer, 'booking-1', { before: new ObjectId().toString() }),
    (error) => error.status === 400,
  );
  await assert.rejects(
    service.list(customer, 'booking-1', { limit: '101' }),
    (error) => error.status === 400,
  );
});

test('message repository queries older pages by timestamp and message id', async () => {
  let filter;
  let sort;
  let limit;
  const repository = createMessageRepository({
    find(query) {
      filter = query;
      return {
        sort(value) {
          sort = value;
          return this;
        },
        limit(value) {
          limit = value;
          return this;
        },
        async toArray() { return []; },
      };
    },
  });
  const before = {
    _id: new ObjectId(),
    createdAt: new Date('2026-12-05T00:00:00.000Z'),
  };

  await repository.listByBooking('booking-1', { before, limit: 26 });
  assert.equal(filter.bookingId, 'booking-1');
  assert.deepEqual(filter.$or, [
    { createdAt: { $lt: before.createdAt } },
    { createdAt: before.createdAt, _id: { $lt: before._id } },
  ]);
  assert.deepEqual(sort, { createdAt: -1, _id: -1 });
  assert.equal(limit, 26);
});
