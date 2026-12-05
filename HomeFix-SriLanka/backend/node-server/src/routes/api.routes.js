import { Router } from 'express';

export function createApiRouter({
  healthController,
  authController,
  serviceCategoryController,
  providerController,
  favouriteController,
  marketplaceController,
  adminController,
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
  router.post('/admin/services', authenticate, requireRoles('ADMIN'), serviceCategoryController.create);
  router.put('/admin/services/:id', authenticate, requireRoles('ADMIN'), serviceCategoryController.update);
  router.patch('/admin/services/:id/active', authenticate, requireRoles('ADMIN'), serviceCategoryController.setActive);

  // Providers & Favourites
  router.get('/providers', providerController.search);
  router.get('/providers/profile/me', authenticate, requireRoles('PROVIDER'), providerController.getMyProfile);
  router.post('/providers/profile', authenticate, requireRoles('PROVIDER'), providerController.createProfile);
  router.put('/providers/profile', authenticate, requireRoles('PROVIDER'), providerController.updateProfile);
  router.get('/providers/:id', maybeAuth, providerController.getById);
  router.get('/admin/providers', authenticate, requireRoles('ADMIN'), providerController.listPendingForAdmin);
  router.put('/admin/providers/:id/verification', authenticate, requireRoles('ADMIN'), providerController.verify);

  router.get('/favourites', authenticate, requireRoles('CUSTOMER'), favouriteController.listMine);
  router.post('/favourites/:providerId', authenticate, requireRoles('CUSTOMER'), favouriteController.add);
  router.delete('/favourites/:providerId', authenticate, requireRoles('CUSTOMER'), favouriteController.remove);

  // Requests & quotations
  router.post('/requests', authenticate, requireRoles('CUSTOMER'), marketplaceController.createRequest);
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
  router.patch('/bookings/:id/status', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), marketplaceController.updateBookingStatus);
  router.post('/reviews', authenticate, requireRoles('CUSTOMER'), marketplaceController.createReview);
  router.get('/providers/:providerId/reviews', marketplaceController.listProviderReviews);

  // Complaints
  router.post('/complaints', authenticate, requireRoles('CUSTOMER', 'PROVIDER'), marketplaceController.createComplaint);
  router.get('/complaints/mine', authenticate, marketplaceController.listMyComplaints);

  // Admin
  router.get('/admin/complaints', authenticate, requireRoles('ADMIN'), adminController.listComplaints);
  router.put('/admin/complaints/:id', authenticate, requireRoles('ADMIN'), adminController.updateComplaint);
  router.get('/admin/dashboard', authenticate, requireRoles('ADMIN'), adminController.getDashboard);
  router.get('/admin/users', authenticate, requireRoles('ADMIN'), adminController.listUsers);
  router.patch('/admin/users/:id', authenticate, requireRoles('ADMIN'), adminController.updateUser);
  router.get('/admin/reviews', authenticate, requireRoles('ADMIN'), adminController.listReviews);
  router.patch('/admin/reviews/:id/visibility', authenticate, requireRoles('ADMIN'), adminController.setReviewVisibility);
  router.get('/admin/audit', authenticate, requireRoles('ADMIN'), adminController.listAuditEvents);

  return router;
}
