import { fail } from '../utils/errors.js';
import { requireText } from '../utils/validators.js';

export const PROVIDER_TRANSITIONS = {
  CONFIRMED: ['SCHEDULED', 'CANCELLED'],
  SCHEDULED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['AWAITING_CUSTOMER_CONFIRMATION', 'CANCELLED'],
};

export const CUSTOMER_TRANSITIONS = {
  CONFIRMED: ['CANCELLED'],
  SCHEDULED: ['CANCELLED'],
  AWAITING_CUSTOMER_CONFIRMATION: ['COMPLETED', 'DISPUTED'],
};

export function publicBooking(requestDoc) {
  const { _id, id, ...bookingFields } = requestDoc.booking;
  const bookingId = id ?? _id;
  if (bookingId == null) throw new Error('Booking record is missing its ID');
  return {
    ...bookingFields,
    id: String(bookingId),
    requestId: String(requestDoc._id),
    categoryId: requestDoc.categoryId,
    description: requestDoc.description,
    area: requestDoc.area,
    address: requestDoc.address,
    location: requestDoc.location,
    preferredDateTime: requestDoc.preferredDateTime,
  };
}

export function createBookingService({ requestRepository, providerRepository, notificationService }) {
  async function listMine(user) {
    let list;
    if (user.role === 'CUSTOMER') {
      list = await requestRepository.listBookingsForCustomer(user._id);
    } else {
      const provider = await providerRepository.findByUserId(user._id);
      const ids = provider ? [String(provider._id)] : [];
      list = await requestRepository.listBookingsForProvider(ids);
    }
    return list.map(publicBooking);
  }

  async function updateStatus(user, bookingId, body) {
    const status = String(body.status || '').toUpperCase();
    const reason = requireText(body.reason, 500, 'reason');

    const request = await requestRepository.findByBookingId(bookingId);
    if (!request) throw fail(404, 'Booking not found');

    const booking = request.booking;
    const isCustomer = booking.customerId === String(user._id);
    const provider = await providerRepository.findByUserId(user._id);
    const isProvider = Boolean(provider && booking.providerId === String(provider._id));

    if (
      (!isCustomer && !isProvider) ||
      (user.role === 'CUSTOMER' && !isCustomer) ||
      (user.role === 'PROVIDER' && !isProvider)
    ) {
      throw fail(403, 'You cannot update this booking');
    }

    const allowed = isProvider ? PROVIDER_TRANSITIONS : CUSTOMER_TRANSITIONS;
    if (!allowed[booking.status]?.includes(status)) {
      throw fail(409, 'That booking status change is not allowed');
    }

    const now = new Date();
    const previousStatus = booking.status;
    const nextBooking = {
      ...booking,
      status,
      history: [
        ...(booking.history || []),
        { status, actorId: String(user._id), reason, changedAt: now },
      ],
      completedAt: status === 'COMPLETED' ? now : booking.completedAt,
    };

    const result = await requestRepository.updateBookingOptimistic(
      request._id,
      booking.id,
      previousStatus,
      nextBooking,
      now,
    );
    if (result?.matchedCount === 0) {
      throw fail(409, 'Booking status changed concurrently; please retry');
    }

    const updated = await requestRepository.findById(request._id);
    try {
      const recipientProvider = isCustomer ? await providerRepository.findById(booking.providerId) : null;
      await notificationService.notify({
        userId: isCustomer ? recipientProvider?.userId : booking.customerId,
        type: 'BOOKING_STATUS_CHANGED',
        title: 'Booking status updated',
        message: `The booking status changed to ${status}.`,
        referenceType: 'BOOKING',
        referenceId: booking.id,
      });
    } catch (error) {
      notificationService.reportFailure(error, 'BOOKING_STATUS_CHANGED');
    }
    return publicBooking(updated);
  }

  return { listMine, updateStatus };
}
