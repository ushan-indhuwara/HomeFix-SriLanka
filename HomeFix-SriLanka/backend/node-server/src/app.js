import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRateLimit } from './middleware/rate-limit.js';
import { createRequestLogger } from './middleware/request-logger.js';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createUserRepository } from './repositories/user.repository.js';
import { createServiceRepository } from './repositories/service.repository.js';
import { createProviderRepository } from './repositories/provider.repository.js';
import { createRequestRepository } from './repositories/request.repository.js';
import { createQuotationRepository } from './repositories/quotation.repository.js';
import { createReviewRepository } from './repositories/review.repository.js';
import { createComplaintRepository } from './repositories/complaint.repository.js';
import { createAuditRepository } from './repositories/audit.repository.js';
import { createPasswordResetRepository } from './repositories/password-reset.repository.js';
import { createFavouriteRepository } from './repositories/favourite.repository.js';
import { createAdminProfileRepository } from './repositories/admin-profile.repository.js';
import { createMessageRepository } from './repositories/message.repository.js';
import { createNotificationRepository } from './repositories/notification.repository.js';
import { createUploadRepository } from './repositories/upload.repository.js';
import { createPaymentRepository } from './repositories/payment.repository.js';
import { createAuthService } from './services/auth.service.js';
import { createServiceCategoryService } from './services/service-category.service.js';
import { createProviderService } from './services/provider.service.js';
import { createFavouriteService } from './services/favourite.service.js';
import { createRequestService } from './services/request.service.js';
import { createQuotationService } from './services/quotation.service.js';
import { createMarketplaceExpiryService } from './services/marketplace-expiry.service.js';
import { createBookingService } from './services/booking.service.js';
import { createReviewService } from './services/review.service.js';
import { createComplaintService } from './services/complaint.service.js';
import { createAdminService } from './services/admin.service.js';
import { createAdminProfileService } from './services/admin-profile.service.js';
import { createMessageService } from './services/message.service.js';
import { createNotificationService } from './services/notification.service.js';
import { createUploadService } from './services/upload.service.js';
import { createLocationService } from './services/location.service.js';
import { createPaymentService } from './services/payment.service.js';
import { createHealthController } from './controllers/health.controller.js';
import { createAuthController } from './controllers/auth.controller.js';
import { createServiceCategoryController } from './controllers/service-category.controller.js';
import { createProviderController } from './controllers/provider.controller.js';
import { createFavouriteController } from './controllers/favourite.controller.js';
import { createMarketplaceController } from './controllers/marketplace.controller.js';
import { createAdminController } from './controllers/admin.controller.js';
import { createAdminProfileController } from './controllers/admin-profile.controller.js';
import { createMessageController } from './controllers/message.controller.js';
import { createNotificationController } from './controllers/notification.controller.js';
import { createUploadController } from './controllers/upload.controller.js';
import { createLocationController } from './controllers/location.controller.js';
import { createPaymentController } from './controllers/payment.controller.js';
import { createUploadMiddleware } from './middleware/upload.js';
import { createApiRouter } from './routes/api.routes.js';

export function buildRepositories(collections, mongoClient) {
  return {
    userRepository: createUserRepository(collections.users),
    serviceRepository: createServiceRepository(collections.services),
    providerRepository: createProviderRepository(collections.providers),
    requestRepository: createRequestRepository(collections.requests),
    quotationRepository: createQuotationRepository(collections.quotations),
    reviewRepository: createReviewRepository(collections.reviews),
    complaintRepository: createComplaintRepository(collections.complaints),
    auditRepository: createAuditRepository(collections.audit),
    passwordResetRepository: createPasswordResetRepository(collections.passwordResets),
    favouriteRepository: createFavouriteRepository(collections.favourites),
    adminProfileRepository: createAdminProfileRepository(collections.users, mongoClient),
    messageRepository: createMessageRepository(collections.messages),
    notificationRepository: createNotificationRepository(collections.notifications),
    uploadRepository: createUploadRepository(collections.uploads),
    paymentRepository: createPaymentRepository(collections.payments),
  };
}

export function createApp({
  config,
  repositories,
  ping,
  logFn,
  logError,
  rateLimitOptions,
  resetEmailService,
}) {
  const notificationService = createNotificationService({
    notificationRepository: repositories.notificationRepository,
    logError,
  });
  const authService = createAuthService({
    userRepository: repositories.userRepository,
    passwordResetRepository: repositories.passwordResetRepository,
    favouriteRepository: repositories.favouriteRepository,
    providerRepository: repositories.providerRepository,
    auditRepository: repositories.auditRepository,
    jwtKey: config.jwtKey,
    jwtTtlSeconds: config.jwtTtlSeconds,
    exposeDevResetToken: Boolean(config.exposeDevResetToken),
    resetEmailService,
    logError,
  });
  const serviceCategoryService = createServiceCategoryService({
    serviceRepository: repositories.serviceRepository,
    auditRepository: repositories.auditRepository,
  });
  const locationService = createLocationService();
  const providerService = createProviderService({
    providerRepository: repositories.providerRepository,
    auditRepository: repositories.auditRepository,
    notificationService,
    uploadRepository: repositories.uploadRepository,
    locationService,
  });
  const favouriteService = createFavouriteService({
    favouriteRepository: repositories.favouriteRepository,
    providerRepository: repositories.providerRepository,
  });
  const requestService = createRequestService({
    requestRepository: repositories.requestRepository,
    serviceRepository: repositories.serviceRepository,
    providerRepository: repositories.providerRepository,
    quotationRepository: repositories.quotationRepository,
    uploadRepository: repositories.uploadRepository,
    locationService,
  });
  const quotationService = createQuotationService({
    quotationRepository: repositories.quotationRepository,
    requestRepository: repositories.requestRepository,
    providerRepository: repositories.providerRepository,
    notificationService,
  });
  const marketplaceExpiryService = createMarketplaceExpiryService({
    requestRepository: repositories.requestRepository,
    quotationRepository: repositories.quotationRepository,
  });
  const bookingService = createBookingService({
    requestRepository: repositories.requestRepository,
    providerRepository: repositories.providerRepository,
    notificationService,
  });
  const messageService = createMessageService({
    messageRepository: repositories.messageRepository,
    requestRepository: repositories.requestRepository,
    providerRepository: repositories.providerRepository,
  });
  const reviewService = createReviewService({
    reviewRepository: repositories.reviewRepository,
    requestRepository: repositories.requestRepository,
    providerRepository: repositories.providerRepository,
  });
  const complaintService = createComplaintService({
    complaintRepository: repositories.complaintRepository,
    auditRepository: repositories.auditRepository,
    notificationService,
  });
  const adminService = createAdminService({
    userRepository: repositories.userRepository,
    providerRepository: repositories.providerRepository,
    requestRepository: repositories.requestRepository,
    complaintRepository: repositories.complaintRepository,
    reviewRepository: repositories.reviewRepository,
    auditRepository: repositories.auditRepository,
  });
  const adminProfileService = createAdminProfileService(repositories.adminProfileRepository);
  const uploadDirectory = config.uploadDirectory || path.resolve('private-uploads');
  const uploadService = createUploadService({
    uploadRepository: repositories.uploadRepository,
    providerRepository: repositories.providerRepository,
    requestRepository: repositories.requestRepository,
    uploadDirectory,
  });
  const paymentService = createPaymentService({
    paymentRepository: repositories.paymentRepository,
    requestRepository: repositories.requestRepository,
    quotationRepository: repositories.quotationRepository,
    providerRepository: repositories.providerRepository,
    notificationService,
    paymentProvider: config.paymentProvider,
  });

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.frontendOrigin }));
  app.use(express.json({ limit: '1mb' }));
  app.use(createRequestLogger(logFn));

  const apiRouter = createApiRouter({
    healthController: createHealthController({ ping }),
    authController: createAuthController({ authService }),
    serviceCategoryController: createServiceCategoryController({ serviceCategoryService }),
    providerController: createProviderController({ providerService }),
    favouriteController: createFavouriteController({ favouriteService }),
    marketplaceController: createMarketplaceController({
      requestService,
      quotationService,
      bookingService,
      reviewService,
      complaintService,
    }),
    adminController: createAdminController({ adminService, complaintService }),
    adminProfileController: createAdminProfileController({ adminProfileService }),
    messageController: createMessageController({ messageService }),
    notificationController: createNotificationController({ notificationService }),
    uploadController: createUploadController({ uploadService }),
    paymentController: createPaymentController({ paymentService }),
    uploadMiddleware: createUploadMiddleware(uploadDirectory),
    locationController: createLocationController({ locationService }),
    authMiddleware: createAuthMiddleware({
      jwtKey: config.jwtKey,
      userRepository: repositories.userRepository,
    }),
    authRateLimit: createAuthRateLimit(rateLimitOptions),
  });

  app.use('/api', apiRouter);
  app.use(notFoundHandler);
  app.use(createErrorHandler(logError));

  return {
    app,
    services: {
      authService,
      adminProfileService,
      marketplaceExpiryService,
      uploadService,
      locationService,
    },
  };
}
