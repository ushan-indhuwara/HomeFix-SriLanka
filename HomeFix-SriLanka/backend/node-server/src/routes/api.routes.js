import { Router } from 'express';

export function createApiRouter({
  healthController,
  authController,
  serviceCategoryController,
  providerController,
  favouriteController,
  marketplaceController,
  adminController,
  adminProfileController,
  messageController,
  notificationController,
  uploadController,
  paymentController,
  uploadMiddleware,
  locationController,
  authMiddleware,
  authRateLimit,
}) {
  const { authenticate, maybeAuth, requireRoles } = authMiddleware;
  const router = Router();

  // Health
  router.get('/health', healthController.check);

  // Auth
  router.post('/auth/register', authRateLimit, authController.register);
  router.post('/auth/login', authRateLimit, authController.login);
  router.post('/auth/forgot-password', authRateLimit, authController.forgotPassword);
  router.post('/auth/reset-password', authRateLimit, authController.resetPassword);
  router.get('/auth/me', authenticate, authController.getMe);
  router.put('/auth/me', authenticate, authController.updateMe);
  router.delete('/auth/me', authenticate, authController.deleteMe);

  // Service categories
  router.get('/services', serviceCategoryController.listActive);
  router.get('/admin/services', authenticate, requireRoles('ADMIN'), serviceCategoryController.listAll);
  router.post('/admin/services', authenticate, requireRoles('ADMIN'), serviceCategoryController.create);
  router.put('/admin/services/:id', authenticate, requireRoles('ADMIN'), serviceCategoryController.update);
  router.patch('/admin/services/:id/active', authenticate, requireRoles('ADMIN'), serviceCategoryController.setActive);

  // Providers & Favourites
  router.get('/providers', providerController.search);
  router.get('/providers/profile/me', authenticate, requireRoles('PROVIDER'), providerController.getMyProfile);
  router.post('/providers/profile', authenticate, requireRoles('PROVIDER'), providerController.createProfile);
  router.put('/providers/profile', authenticate, requireRoles('PROVIDER'), providerController.updateProfile);
  router.get('/providers/:id', maybeAuth, providerController.getById);
  router.get('/admin/providers', authenticate, requireRoles('ADMIN'), providerController.listForAdmin);
  router.put('/admin/providers/:id/verification', authenticate, requireRoles('ADMIN'), providerController.verify);

  router.get('/favourites', authenticate, requireRoles('CUSTOMER'), favouriteController.listMine);
  router.post('/favourites/:providerId', authenticate, requireRoles('CUSTOMER'), favouriteController.add);
  router.delete('/favourites/:providerId', authenticate, requireRoles('CUSTOMER'), favouriteController.remove);

  // Requests & quotations
  router.post('/requests', authenticate, requireRoles('CUSTOMER'), marketplaceController.createRequest);
  router.post('/requests/drafts', authenticate, requireRoles('CUSTOMER'), marketplaceController.createDraft);
  router.patch('/requests/:id', authenticate, requireRoles('CUSTOMER'), marketplaceController.updateDraft);
  router.post('/requests/:id/submit', authenticate, requireRoles('CUSTOMER'), marketplaceController.submitDraft);
  router.get('/requests/mine', authenticate, requireRoles('CUSTOMER'), marketplaceController.listMyRequests);
  router.get('/provider/requests', authenticate, requireRoles('PROVIDER'), marketplaceController.listProviderRequests);
  router.get('/requests/:id', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), marketplaceController.getRequestById);
  router.post('/requests/:id/cancel', authenticate, requireRoles('CUSTOMER'), marketplaceController.cancelRequest);
  router.post('/requests/:id/quotations', authenticate, requireRoles('PROVIDER'), marketplaceController.submitQuotation);
  router.get('/requests/:id/quotations', authenticate, requireRoles('CUSTOMER'), marketplaceController.listRequestQuotations);
  router.get('/provider/quotations', authenticate, requireRoles('PROVIDER'), marketplaceController.listProviderQuotations);
  router.post('/quotations/:id/withdraw', authenticate, requireRoles('PROVIDER'), marketplaceController.withdrawQuotation);
  router.post('/quotations/:id/accept', authenticate, requireRoles('CUSTOMER'), marketplaceController.acceptQuotation);

  // Bookings & reviews
  router.get('/bookings/mine', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), marketplaceController.listMyBookings);
  router.get('/bookings/:id/messages', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), messageController.list);
  router.post('/bookings/:id/messages', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), messageController.send);
  router.patch('/bookings/:id/status', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), marketplaceController.updateBookingStatus);
  router.get('/payments/mine', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), paymentController.listMine);
  router.get('/payments/:id/receipt', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), paymentController.getReceipt);
  router.get('/payments/bookings/:bookingId', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), paymentController.getForBooking);
  router.post('/payments/bookings/:bookingId/checkout', authenticate, requireRoles('CUSTOMER'), paymentController.createCheckout);
  router.post('/payments/bookings/:bookingId/confirm', authenticate, requireRoles('CUSTOMER'), paymentController.confirm);
  router.post('/payments/bookings/:bookingId/refund', authenticate, requireRoles('CUSTOMER', 'ADMIN'), paymentController.refund);
  router.post('/reviews', authenticate, requireRoles('CUSTOMER'), marketplaceController.createReview);
  router.get('/providers/:providerId/reviews', marketplaceController.listProviderReviews);

  // Complaints
  router.post('/complaints', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), marketplaceController.createComplaint);
  router.get('/complaints/mine', authenticate, marketplaceController.listMyComplaints);

  // Notifications
  router.get('/notifications', authenticate, notificationController.listMine);
  router.patch('/notifications/:id/read', authenticate, notificationController.markRead);

  // Uploads
  router.post('/uploads/request-photos', authenticate, requireRoles('CUSTOMER'), uploadMiddleware, uploadController.requestPhoto);
  router.post('/uploads/portfolio', authenticate, requireRoles('PROVIDER'), uploadMiddleware, uploadController.portfolio);
  router.post('/uploads/verification-evidence', authenticate, requireRoles('PROVIDER'), uploadMiddleware, uploadController.verificationEvidence);
  router.get('/uploads/:id', maybeAuth, uploadController.getFile);

  // Manual Sri Lanka location lookup and coordinate validation
  router.get('/locations/districts', locationController.listDistricts);
  router.post('/locations/validate', locationController.validate);

  // Admin
  router.post('/admin/profile', authenticate, requireRoles('ADMIN'), adminProfileController.create);
  router.get('/admin/profile/me', authenticate, requireRoles('ADMIN'), adminProfileController.getOwn);
  router.put('/admin/profile/me', authenticate, requireRoles('ADMIN'), adminProfileController.update);
  router.delete('/admin/profile/me', authenticate, requireRoles('ADMIN'), adminProfileController.deactivate);
  router.get('/admin/profile/:adminId', authenticate, requireRoles('ADMIN'), adminProfileController.getByAdminId);
  router.get('/admin/complaints', authenticate, requireRoles('ADMIN'), adminController.listComplaints);
  router.put('/admin/complaints/:id', authenticate, requireRoles('ADMIN'), adminController.updateComplaint);
  router.get('/admin/requests', authenticate, requireRoles('ADMIN'), adminController.listRequests);
  router.get('/admin/bookings', authenticate, requireRoles('ADMIN'), adminController.listBookings);
  router.get('/admin/dashboard', authenticate, requireRoles('ADMIN'), adminController.getDashboard);
  router.get('/admin/users', authenticate, requireRoles('ADMIN'), adminController.listUsers);
  router.get('/admin/bookings', authenticate, requireRoles('ADMIN'), adminController.listBookings);
  router.patch('/admin/users/:id', authenticate, requireRoles('ADMIN'), adminController.updateUser);
  router.get('/admin/reviews', authenticate, requireRoles('ADMIN'), adminController.listReviews);
  router.patch('/admin/reviews/:id/visibility', authenticate, requireRoles('ADMIN'), adminController.setReviewVisibility);
  router.get('/admin/audit', authenticate, requireRoles('ADMIN'), adminController.listAuditEvents);

  return router;
}
